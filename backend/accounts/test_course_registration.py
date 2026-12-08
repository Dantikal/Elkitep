import io
from tempfile import TemporaryDirectory
from unittest.mock import patch

from PIL import Image
from django.contrib.admin.sites import AdminSite
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.cache import cache
from django.test import override_settings
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from .admin import AccountAdmin
from .models import User, CourseSection, CourseEnrollment
from .throttling import RegistrationAccountThrottle


class CourseRegistrationTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        media = TemporaryDirectory()
        self.addCleanup(media.cleanup)
        settings = override_settings(MEDIA_ROOT=media.name)
        settings.enable()
        self.addCleanup(settings.disable)
        self.admin = self.user('admin', is_superuser=True, is_staff=True)
        self.head = self.user('head', role='course_head')
        self.other_head = self.user('other-head', role='course_head')
        self.course = CourseSection.objects.create(title='First course', owner=self.head)
        self.other_course = CourseSection.objects.create(title='Other course', owner=self.other_head)
        self.applicant = self.user('applicant', registration_course=self.course, status='pending', is_active=False)
        self.other_applicant = self.user('other-applicant', registration_course=self.other_course, status='pending', is_active=False)
        self.unassigned = self.user('unassigned', status='pending', is_active=False)

    def user(self, name, **fields):
        defaults = dict(status='approved', is_active=True, military_unit='2022')
        defaults.update(fields)
        return User.objects.create_user(username=name, email=f'{name}@gmail.com',
            study_number=name, password='Training!Strong274', **defaults)

    def decision(self, applicant, value='approved'):
        return self.client.post(f'/api/auth/admin/applications/{applicant.pk}/decision/', {'decision': value})

    def registration(self, **extra):
        image = io.BytesIO()
        Image.new('RGB', (5, 5)).save(image, format='PNG')
        data = dict(email='new@gmail.com', study_number='new', military_unit='2022',
            training_category='officers', password='Training!Strong274', registration_course=self.course.pk,
            photo=SimpleUploadedFile('photo.png', image.getvalue(), content_type='image/png'))
        data.update(extra)
        return self.client.post('/api/auth/register/', data, format='multipart')

    def test_public_choices_exclude_topics_and_inactive_heads(self):
        CourseSection.objects.create(title='Topic', parent=self.course, owner=self.head)
        inactive = self.user('inactive', role='course_head', status='pending', is_active=False)
        CourseSection.objects.create(title='Inactive course', owner=inactive)
        CourseSection.objects.create(title='Admin course', owner=self.admin)
        response = self.client.get('/api/auth/registration-courses/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual({row['id'] for row in response.data}, {self.course.pk, self.other_course.pk})
        self.assertNotIn('email', response.data[0])

    def test_head_can_only_list_and_review_own_regular_applicants(self):
        specialist = self.user('specialist', role='doctor', registration_course=self.course, status='pending', is_active=False)
        self.client.force_authenticate(self.head)
        response = self.client.get('/api/auth/admin/applications/')
        self.assertEqual([row['id'] for row in response.data['results']], [self.applicant.pk])
        self.assertEqual(response.data['results'][0]['registration_course_title'], self.course.title)
        for applicant in [self.other_applicant, self.unassigned, specialist, self.admin, self.head]:
            self.assertEqual(self.decision(applicant).status_code, 404)
            self.assertEqual(self.client.get(f'/api/auth/admin/applications/{applicant.pk}/photo/').status_code, 404)
        self.assertEqual(self.client.get('/api/auth/admin/unit-deputies/').status_code, 403)

    def test_registration_approval_login_enrollment_and_revocation(self):
        self.assertEqual(self.registration().status_code, 201)
        applicant = User.objects.get(email='new@gmail.com')
        credentials = dict(email=applicant.email, password='Training!Strong274')
        self.assertFalse(applicant.is_active)
        self.assertEqual(applicant.registration_course, self.course)
        self.assertEqual(self.client.post('/api/auth/login/', credentials).status_code, 401)
        self.client.force_authenticate(self.head)
        photo = self.client.get(f'/api/auth/admin/applications/{applicant.pk}/photo/')
        self.assertEqual(photo.status_code, 200)
        photo.close()
        self.assertEqual(self.decision(applicant).status_code, 200)
        self.assertEqual(self.decision(applicant).status_code, 200)
        self.assertEqual(CourseEnrollment.objects.filter(user=applicant, course=self.course).count(), 1)
        self.client.force_authenticate(None)
        login = self.client.post('/api/auth/login/', credentials)
        self.assertEqual(login.status_code, 200)
        self.assertTrue(Token.objects.filter(user=applicant).exists())
        self.client.force_authenticate(self.head)
        self.assertEqual(self.decision(applicant, 'rejected').status_code, 200)
        self.assertFalse(Token.objects.filter(user=applicant).exists())
        applicant.refresh_from_db()
        self.assertFalse(applicant.is_active)

    @patch.object(RegistrationAccountThrottle, 'rate', '60/minute')
    def test_invalid_course_and_special_role_cannot_be_routed_to_head(self):
        topic = CourseSection.objects.create(title='Topic', parent=self.course, owner=self.head)
        for invalid in [topic.pk, 999999]:
            self.assertEqual(self.registration(registration_course=invalid).status_code, 400)
        self.head.is_active = False
        self.head.save()
        self.assertEqual(self.registration().status_code, 400)
        self.head.is_active = True
        self.head.save()
        for role in ['doctor', 'deputy', 'course_head']:
            response = self.registration(role=role)
            self.assertEqual(response.status_code, 400)
            self.assertIn('registration_course', response.data)

    def test_admin_can_review_all_and_enroll(self):
        self.client.force_authenticate(self.admin)
        response = self.client.get('/api/auth/admin/applications/')
        self.assertTrue({self.applicant.pk, self.other_applicant.pk, self.unassigned.pk}.issubset(
            {row['id'] for row in response.data['results']}))
        self.assertEqual(self.decision(self.other_applicant).status_code, 200)
        self.assertTrue(CourseEnrollment.objects.filter(user=self.other_applicant, course=self.other_course).exists())
        self.assertEqual(self.decision(self.unassigned).status_code, 200)

    def test_specialists_keep_selected_training_category_and_require_approval(self):
        for role in ['doctor', 'course_head']:
            response = self.registration(role=role, training_category='warrant-sergeants',
                registration_course='', email=f'{role}.new@gmail.com', study_number=f'{role}-new')
            self.assertEqual(response.status_code, 201, response.data)
            account = User.objects.get(email=f'{role}.new@gmail.com')
            self.assertEqual(account.training_category, 'warrant-sergeants')
            self.assertEqual(account.role, role)
            self.assertEqual(account.status, 'pending')
            self.assertFalse(account.is_active)

    def test_ownership_transfer_removes_previous_head_access(self):
        self.course.owner = self.other_head
        self.course.save()
        self.client.force_authenticate(self.head)
        self.assertEqual(self.decision(self.applicant).status_code, 404)
        self.client.force_authenticate(self.other_head)
        self.assertEqual(self.decision(self.applicant).status_code, 200)

    def test_regular_and_inactive_heads_cannot_review(self):
        for user in [self.user('regular'), self.user('pending-head', role='course_head', status='pending'),
                     self.user('disabled-head', role='course_head', is_active=False)]:
            self.client.force_authenticate(user)
            self.assertEqual(self.client.get('/api/auth/admin/applications/').status_code, 403)
            self.assertEqual(self.decision(self.applicant).status_code, 403)

    def test_django_admin_approval_also_enrolls(self):
        AccountAdmin(User, AdminSite()).approve(None, User.objects.filter(pk=self.applicant.pk))
        self.assertTrue(CourseEnrollment.objects.filter(user=self.applicant, course=self.course).exists())
