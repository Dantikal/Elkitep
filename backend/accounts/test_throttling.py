from unittest.mock import patch

from django.core.cache import cache
from rest_framework.test import APITestCase

from .throttling import LoginAccountThrottle, LoginIPThrottle, PublicAnonThrottle, RegistrationIPThrottle, RegistrationAccountThrottle


class ThrottleIsolationTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def test_course_reads_over_old_hourly_limit_do_not_block_auth(self):
        for _ in range(40):
            self.assertEqual(self.client.get('/api/auth/registration-courses/').status_code, 200)
        self.assertEqual(self.client.post('/api/auth/login/', {}).status_code, 400)
        self.assertEqual(self.client.post('/api/auth/register/', {}).status_code, 400)

    def test_login_limit_is_normalized_and_isolated_from_other_users_and_registration(self):
        with patch.object(LoginAccountThrottle, 'rate', '2/minute'):
            for email in ['test@gmail.com', ' TEST@GMAIL.COM ']:
                self.assertEqual(self.client.post('/api/auth/login/', {'email': email}).status_code, 400)
            blocked = self.client.post('/api/auth/login/', {'email': 'test@gmail.com'})
            self.assertEqual(blocked.status_code, 429)
            self.assertGreater(int(blocked['Retry-After']), 0)
            self.assertIn('секунддан кийин', str(blocked.data['detail']))
            self.assertNotIn('Expected available', str(blocked.data))
            self.assertEqual(self.client.post('/api/auth/login/', {'email': 'other@gmail.com'}).status_code, 400)
            self.assertEqual(self.client.post('/api/auth/register/', {'email': 'test@gmail.com'}).status_code, 400)
            self.assertEqual(self.client.get('/api/auth/registration-courses/').status_code, 200)

    def test_login_ip_burst_still_blocks_rotating_emails(self):
        with patch.object(LoginIPThrottle, 'rate', '2/minute'):
            for email in ['first@gmail.com', 'second@gmail.com']:
                self.assertEqual(self.client.post('/api/auth/login/', {'email': email}).status_code, 400)
            self.assertEqual(self.client.post('/api/auth/login/', {'email': 'third@gmail.com'}).status_code, 429)
            self.assertEqual(self.client.post('/api/auth/register/', {}).status_code, 400)

    def test_registration_limit_is_not_consumed_by_reads_or_login(self):
        with patch.object(RegistrationIPThrottle, 'rate', '2/minute'):
            for _ in range(2):
                self.assertEqual(self.client.post('/api/auth/register/', {}).status_code, 400)
            self.assertEqual(self.client.post('/api/auth/register/', {}).status_code, 429)
            self.assertEqual(self.client.post('/api/auth/login/', {}).status_code, 400)
            self.assertEqual(self.client.get('/api/auth/registration-courses/').status_code, 200)

    def test_public_read_limit_does_not_block_registration(self):
        with patch.object(PublicAnonThrottle, 'rate', '2/minute'):
            for _ in range(2):
                self.assertEqual(self.client.get('/api/auth/registration-courses/').status_code, 200)
            self.assertEqual(self.client.get('/api/auth/registration-courses/').status_code, 429)
            self.assertEqual(self.client.post('/api/auth/register/', {}).status_code, 400)

    def test_registration_account_limit_does_not_block_other_applicants(self):
        with patch.object(RegistrationAccountThrottle, 'rate', '1/minute'):
            self.assertEqual(self.client.post('/api/auth/register/', {'email': 'test@gmail.com'}).status_code, 400)
            self.assertEqual(self.client.post('/api/auth/register/', {'email': ' TEST@GMAIL.COM '}).status_code, 429)
            self.assertEqual(self.client.post('/api/auth/register/', {'email': 'other@gmail.com'}).status_code, 400)

    def test_throttle_expires_after_short_window(self):
        with patch.object(LoginAccountThrottle, 'rate', '1/minute'), patch.object(LoginAccountThrottle, 'timer', return_value=1000):
            self.assertEqual(self.client.post('/api/auth/login/', {'email': 'test@gmail.com'}).status_code, 400)

            self.assertEqual(self.client.post('/api/auth/login/', {'email': 'test@gmail.com'}).status_code, 429)
        with patch.object(LoginAccountThrottle, 'rate', '1/minute'), patch.object(LoginAccountThrottle, 'timer', return_value=1061):
            self.assertEqual(self.client.post('/api/auth/login/', {'email': 'test@gmail.com'}).status_code, 400)

    def test_malformed_registration_is_not_a_throttle_server_error(self):
        self.assertEqual(self.client.post('/api/auth/register/', ['invalid'], format='json').status_code, 400)
