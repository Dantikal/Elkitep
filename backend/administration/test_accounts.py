from django.contrib.admin.models import LogEntry
from django.core.cache import cache
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from accounts.models import User, CourseSection
from accounts.throttling import AccountEditThrottle
from unittest.mock import patch


class UserAccountManagementTests(APITestCase):
    def setUp(self):
        cache.clear(); self.addCleanup(cache.clear)
        self.password = 'Operator!Strong274'
        self.admin = self.user('admin', is_staff=True, is_superuser=True)
        self.head = self.user('head', role='course_head')
        self.other_head = self.user('other', role='course_head')
        self.course = CourseSection.objects.create(title='Course', owner=self.head)
        self.other_course = CourseSection.objects.create(title='Other', owner=self.other_head)
        self.student = self.user('student', registration_course=self.course)
        self.other_student = self.user('other-student', registration_course=self.other_course)
        self.url = f'/api/auth/admin/users/{self.student.pk}/'

    def user(self, name, **fields):
        return User.objects.create_user(username=name, email=f'{name}@gmail.com', study_number=name, military_unit='2022',
            password=self.password, status='approved', **fields)

    def test_global_directory_search_is_admin_only(self):
        self.client.force_authenticate(self.admin)
        for query in ['STUDENT', 'student@gmail']:
            response = self.client.get('/api/auth/admin/unit-users/', {'search': query})
            self.assertEqual(response.status_code, 200)
            self.assertIn(self.student.pk, [row['id'] for row in response.data])
            self.assertNotIn(self.admin.pk, [row['id'] for row in response.data])
        self.client.force_authenticate(self.user('deputy-search', role='deputy'))
        self.assertNotEqual(self.client.get('/api/auth/admin/unit-users/', {'search': 'student'}).status_code, 200)

    def test_users_and_admins_can_edit_own_profile(self):
        for user in (self.student, self.admin):
            old_token, _ = Token.objects.get_or_create(user=user)
            self.client.force_authenticate(user)
            denied = self.client.patch('/api/auth/me/', {'email': f'changed-{user.pk}@gmail.com', 'operator_password': 'wrong'}, format='json')
            self.assertEqual(denied.status_code, 400)
            forbidden = self.client.patch('/api/auth/me/', {'role': 'deputy'}, format='json')
            self.assertEqual(forbidden.status_code, 400)
            duplicate = self.client.patch('/api/auth/me/', {'study_number': self.head.study_number}, format='json')
            self.assertEqual(duplicate.status_code, 400)
            response = self.client.patch('/api/auth/me/', {'full_name': 'Жаңы ат', 'study_number': f'number-{user.pk}', 'email': f'changed-{user.pk}@gmail.com', 'operator_password': self.password}, format='json')
            self.assertEqual(response.status_code, 200, response.data)
            self.assertEqual(response.data['user']['full_name'], 'Жаңы ат')
            self.assertEqual(response.data['user']['study_number'], f'number-{user.pk}')
            self.assertNotEqual(response.data['token'], old_token.key)
            self.assertFalse(Token.objects.filter(key=old_token.key).exists())

    def test_delete_respects_management_scope(self):
        deputy = self.user('deputy-delete', role='deputy')
        other_unit = self.user('other-unit')
        other_unit.military_unit = '2021'; other_unit.save()
        self.client.force_authenticate(self.head)
        self.assertEqual(self.client.delete(f'/api/auth/admin/users/{self.other_student.pk}/').status_code, 404)
        self.assertEqual(self.client.delete(f'/api/auth/admin/users/{self.student.pk}/').status_code, 204)
        self.assertFalse(User.objects.filter(pk=self.student.pk).exists())
        self.client.force_authenticate(deputy)
        for protected in (other_unit, deputy, self.admin):
            self.assertEqual(self.client.delete(f'/api/auth/admin/users/{protected.pk}/').status_code, 404)
        self.assertEqual(self.client.delete(f'/api/auth/admin/users/{self.other_student.pk}/').status_code, 204)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.delete(f'/api/auth/admin/users/{self.admin.pk}/').status_code, 404)
        self.assertEqual(self.client.delete(f'/api/auth/admin/users/{other_unit.pk}/').status_code, 204)

    def test_admin_changes_email_name_and_password_and_revokes_old_session(self):
        token = Token.objects.create(user=self.student)
        self.client.force_authenticate(self.admin)
        response = self.client.patch(self.url, {'email': ' New.Student@gmail.com ', 'full_name': 'Асан Үсөн уулу',
            'new_password': 'NewLearning!582', 'operator_password': self.password}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['full_name'], 'Асан Үсөн уулу')
        self.assertEqual(response.data['email'], 'new.student@gmail.com')
        unit = self.client.get('/api/auth/admin/unit-users/?military_unit=2022')
        self.assertEqual(next(row for row in unit.data if row['id'] == self.student.pk)['full_name'], 'Асан Үсөн уулу')
        self.student.refresh_from_db()
        self.assertTrue(self.student.check_password('NewLearning!582'))
        self.assertFalse(Token.objects.filter(key=token.key).exists())
        self.assertNotIn('password', response.data)
        self.assertNotIn('NewLearning!582', str(response.data))
        self.assertNotIn('NewLearning!582', LogEntry.objects.get().change_message)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post('/api/auth/login/', {'email': 'student@gmail.com', 'password': self.password}).status_code, 401)
        login = self.client.post('/api/auth/login/', {'email': 'new.student@gmail.com', 'password': 'NewLearning!582'})
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.data['user']['full_name'], 'Асан Үсөн уулу')

    def test_head_changes_own_student_but_cannot_access_other_accounts(self):
        self.client.force_authenticate(self.head)
        self.assertEqual(self.client.patch(self.url, {'full_name': 'New Name'}, format='json').status_code, 200)
        for target in [self.other_student, self.admin, self.head, self.other_head]:
            url = f'/api/auth/admin/users/{target.pk}/'
            self.assertEqual(self.client.get(url).status_code, 404)
            self.assertEqual(self.client.patch(url, {'full_name': 'Forbidden'}, format='json').status_code, 404)
        special = self.user('doctor', role='doctor', registration_course=self.course)
        self.assertEqual(self.client.patch(f'/api/auth/admin/users/{special.pk}/', {'full_name': 'Forbidden'}).status_code, 404)

    def test_sensitive_updates_require_operator_password(self):
        self.client.force_authenticate(self.admin)
        for data in [{'email': 'another@gmail.com'}, {'new_password': 'NewLearning!582'},
                     {'email': 'another@gmail.com', 'operator_password': 'wrong'}]:
            response = self.client.patch(self.url, data, format='json')
            self.assertEqual(response.status_code, 400)
            self.assertIn('operator_password', response.data)
        self.student.refresh_from_db()
        self.assertEqual(self.student.email, 'student@gmail.com')

    def test_validation_does_not_change_account_or_session(self):
        token = Token.objects.create(user=self.student)
        self.client.force_authenticate(self.admin)
        for data in [{'email': 'bad'}, {'email': self.other_student.email.upper()},
                     {'new_password': '123', 'operator_password': self.password}, {'role': 'course_head'},
                     {'is_superuser': True}, {'status': 'approved'}, {}]:
            self.assertEqual(self.client.patch(self.url, data, format='json').status_code, 400)
        self.student.refresh_from_db()
        self.assertEqual(self.student.email, 'student@gmail.com')
        self.assertEqual(self.student.role, 'user')
        self.assertTrue(Token.objects.filter(key=token.key).exists())

    def test_name_only_preserves_session_and_approval_status(self):
        self.student.is_active = False
        self.student.status = 'rejected'
        self.student.save()
        token = Token.objects.create(user=self.student)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.patch(self.url, {'full_name': 'Name Only'}, format='json').status_code, 200)
        self.student.refresh_from_db()
        self.assertFalse(self.student.is_active)
        self.assertEqual(self.student.status, 'rejected')
        self.assertTrue(Token.objects.filter(key=token.key).exists())

    def test_regular_and_disabled_operators_have_no_access(self):
        disabled = self.user('disabled-head', role='course_head', is_active=False)
        for operator in [self.student, disabled, None]:
            self.client.force_authenticate(operator)
            self.assertIn(self.client.patch(self.url, {'full_name': 'Forbidden'}, format='json').status_code, [401, 403])

    def test_email_only_revokes_session_and_keeps_password(self):
        token = Token.objects.create(user=self.student)
        self.client.force_authenticate(self.head)
        self.assertEqual(self.client.patch(self.url, {'email': 'changed@gmail.com', 'operator_password': self.password}, format='json').status_code, 200)
        self.student.refresh_from_db()
        self.assertTrue(self.student.check_password(self.password))
        self.assertFalse(Token.objects.filter(key=token.key).exists())

    def test_password_reset_does_not_approve_rejected_account(self):
        self.student.status = 'rejected'; self.student.is_active = False; self.student.save()
        self.client.force_authenticate(self.admin)
        response = self.client.patch(self.url, {'new_password': 'NewLearning!582', 'operator_password': self.password}, format='json')
        self.assertEqual(response.status_code, 200)
        self.student.refresh_from_db()
        self.assertEqual(self.student.status, 'rejected')
        self.assertFalse(self.student.is_active)

    def test_account_changes_are_rate_limited_per_operator(self):
        self.client.force_authenticate(self.admin)
        with patch.object(AccountEditThrottle, 'rate', '1/minute'):
            self.assertEqual(self.client.patch(self.url, {'full_name': 'First'}, format='json').status_code, 200)
            self.assertEqual(self.client.patch(self.url, {'full_name': 'Second'}, format='json').status_code, 429)
            self.assertEqual(self.client.get(self.url).status_code, 200)
        self.student.refresh_from_db()
        self.assertEqual(self.student.get_full_name(), 'First')

    def test_deputy_manages_only_own_unit_even_for_course_applicants(self):
        deputy = self.user('deputy', role='deputy')
        colleague = self.user('colleague', role='deputy')
        outsider = self.user('outsider')
        outsider.military_unit = '2021'; outsider.save()
        self.client.force_authenticate(deputy)
        listed = self.client.get('/api/auth/admin/applications/?status=all')
        ids = [row['id'] for row in listed.data['results']]
        self.assertIn(self.student.pk, ids)
        for protected in [deputy, colleague, outsider, self.admin]:
            self.assertNotIn(protected.pk, ids)
            self.assertEqual(self.client.patch(f'/api/auth/admin/users/{protected.pk}/', {'full_name': 'Forbidden'}).status_code, 404)
            self.assertEqual(self.client.post(f'/api/auth/admin/applications/{protected.pk}/decision/', {'decision': 'approved'}).status_code, 404)
        self.assertEqual(self.client.patch(self.url, {'new_password': 'NewLearning!582', 'operator_password': self.password}).status_code, 200)
        self.student.status = 'pending'; self.student.is_active = False; self.student.save()
        self.assertEqual(self.client.post(f'/api/auth/admin/applications/{self.student.pk}/decision/', {'decision': 'approved'}).status_code, 200)
        self.student.refresh_from_db()
        self.assertTrue(self.student.is_active)
        self.assertEqual(self.client.get('/api/auth/admin/unit-users/?military_unit=2022').status_code, 200)
        self.assertEqual(self.client.get('/api/auth/admin/unit-users/?military_unit=2021').status_code, 404)
        self.assertEqual(self.client.get('/api/auth/admin/unit-deputies/').status_code, 403)
