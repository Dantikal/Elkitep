import hashlib
import os
from collections.abc import Mapping

from rest_framework.throttling import AnonRateThrottle, SimpleRateThrottle, UserRateThrottle


class PublicAnonThrottle(AnonRateThrottle):
    scope = 'public_read'
    rate = os.getenv('API_PUBLIC_RATE', '600/minute')


class LoginIPThrottle(SimpleRateThrottle):
    scope = 'login_ip'
    rate = os.getenv('API_LOGIN_IP_RATE', '120/minute')

    def get_cache_key(self, request, view):
        return self.cache_format % {'scope': self.scope, 'ident': self.get_ident(request)}


class LoginAccountThrottle(LoginIPThrottle):
    scope = 'login_account'
    rate = os.getenv('API_LOGIN_ACCOUNT_RATE', '10/minute')

    def get_cache_key(self, request, view):
        if not isinstance(request.data, Mapping):
            return None
        email = request.data.get('email')
        if not isinstance(email, str) or not email.strip():
            return None
        identity = f'{self.get_ident(request)}\0{email.strip().lower()}'
        digest = hashlib.sha256(identity.encode()).hexdigest()
        return self.cache_format % {'scope': self.scope, 'ident': digest}


class RegistrationIPThrottle(LoginIPThrottle):
    scope = 'registration_ip'
    rate = os.getenv('API_REGISTRATION_IP_RATE', '30/minute')


class RegistrationAccountThrottle(LoginAccountThrottle):
    scope = 'registration_account'
    rate = os.getenv('API_REGISTRATION_ACCOUNT_RATE', '5/minute')


class AccountEditThrottle(UserRateThrottle):
    scope = 'user_account_edit'
    rate = os.getenv('API_ACCOUNT_EDIT_RATE', '10/minute')

    def get_cache_key(self, request, view):
        return super().get_cache_key(request, view) if request.method == 'PATCH' else None
