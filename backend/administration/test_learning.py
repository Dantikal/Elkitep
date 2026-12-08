import io
from tempfile import TemporaryDirectory
from datetime import timedelta
from PIL import Image
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase
from accounts.models import User, CourseSection, CourseEnrollment, TrainingQuiz, QuizAttempt
from accounts.module_results import learning_results


class LearningResultsTests(APITestCase):
    def setUp(self):
        self.admin = self.user('admin', is_superuser=True, is_staff=True)
        self.head = self.user('head', role='course_head')
        self.student = self.user('student')
        self.course = CourseSection.objects.create(title='Course', owner=self.head)
        self.student.registration_course = self.course; self.student.save()
        self.one = self.quiz(1); self.two = self.quiz(2)

    def user(self, name, **fields):
        return User.objects.create_user(username=name, email=f'{name}@gmail.com', study_number=name,
            military_unit='2022', status='approved', password='Testing!274Strong', **fields)

    def quiz(self, module):
        return TrainingQuiz.objects.create(course=self.course, module=module, title=f'Module {module}', duration_seconds=120, questions=[])

    def attempt(self, quiz, correct=5, status='submitted'):
        now = timezone.now()
        return QuizAttempt.objects.create(quiz=quiz, user=self.student, snapshot=[{'id': str(i), 'correct_id': 'a'} for i in range(5)],
            answers={str(i): 'a' for i in range(correct)}, started_at=now, last_seen=now, deadline=now+timedelta(minutes=2),
            finished_at=None if status=='active' else now, status=status)

    def result(self, viewer=None):
        return learning_results([self.student], viewer)[self.student.pk]

    def test_both_modules_required_and_latest_attempt_controls_result(self):
        self.assertFalse(self.result()['passed'])
        self.attempt(self.one)
        result = self.result()
        self.assertEqual([m['state'] for m in result['courses'][0]['modules']], ['passed', 'not_started'])
        self.assertFalse(result['passed'])
        self.attempt(self.two, 3)
        self.assertTrue(self.result()['passed'])
        self.attempt(self.one, 2)
        self.assertFalse(self.result()['passed'])
        self.attempt(self.one)
        self.assertTrue(self.result()['passed'])

    def test_failed_attempt_cannot_pass_with_correct_answers_and_active_is_explicit(self):
        self.attempt(self.one, 5, 'failed')
        self.attempt(self.two, 5, 'active')
        modules = self.result()['courses'][0]['modules']
        self.assertEqual([m['state'] for m in modules], ['failed', 'in_progress'])
        self.assertEqual(modules[0]['tests'][0]['grade'], 0)
        self.assertNotIn('correct_id', str(modules))

    def test_every_test_in_module_required_and_missing_module_is_not_passed(self):
        extra = self.quiz(1)
        self.attempt(self.one); self.attempt(self.two)
        self.assertEqual(self.result()['courses'][0]['modules'][0]['state'], 'partial')
        self.attempt(extra)
        self.assertTrue(self.result()['passed'])
        empty = CourseSection.objects.create(title='Empty')
        CourseEnrollment.objects.create(course=empty, user=self.student)
        self.assertFalse(self.result()['passed'])
        empty_row = next(c for c in self.result()['courses'] if c['id']==empty.pk)
        self.assertEqual(empty_row['modules'][1]['state'], 'not_available')

    def test_head_sees_only_owned_courses_and_queries_are_batched(self):
        other = CourseSection.objects.create(title='Other')
        CourseEnrollment.objects.create(course=other, user=self.student)
        self.assertEqual(len(self.result()['courses']), 2)
        self.assertEqual([c['id'] for c in self.result(self.head)['courses']], [self.course.pk])
        with self.assertNumQueries(4):
            learning_results([self.student, self.head, self.admin])

    def test_detail_list_self_and_scoped_photo_access(self):
        self.attempt(self.one); self.attempt(self.two)
        self.client.force_authenticate(self.admin)
        detail = self.client.get(f'/api/auth/admin/users/{self.student.pk}/')
        self.assertTrue(detail.data['modules_passed'])
        self.assertTrue(detail.data['learning']['passed'])
        listing = self.client.get('/api/auth/admin/unit-users/?military_unit=2022')
        self.assertTrue(next(u for u in listing.data if u['id']==self.student.pk)['modules_passed'])
        applications = self.client.get('/api/auth/admin/applications/?status=approved')
        self.assertTrue(next(u for u in applications.data['results'] if u['id']==self.student.pk)['modules_passed'])
        self.client.force_authenticate(self.student)
        self.assertTrue(self.client.get('/api/auth/course-progress/').data['passed'])
        self.assertEqual(self.client.get(f'/api/auth/admin/users/{self.head.pk}/').status_code, 403)
        with TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            image = io.BytesIO(); Image.new('RGB', (3, 3)).save(image, format='PNG')
            self.student.photo.save('photo.png', SimpleUploadedFile('photo.png', image.getvalue(), content_type='image/png'))
            self.assertTrue(self.client.get('/api/auth/me/').data['has_photo'])
            own = self.client.get('/api/auth/photo/'); self.assertEqual(own.status_code, 200); own.close()
            self.client.force_authenticate(self.admin)
            photo = self.client.get(f'/api/auth/admin/applications/{self.student.pk}/photo/')
            self.assertEqual(photo.status_code, 200); self.assertEqual(photo['Cache-Control'], 'private, no-store'); photo.close()
            self.client.force_authenticate(self.head)
            self.assertEqual(self.client.get(f'/api/auth/admin/applications/{self.admin.pk}/photo/').status_code, 404)
