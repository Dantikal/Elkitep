import math

from rest_framework.exceptions import Throttled
from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is not None and isinstance(exc, Throttled):
        wait = max(1, math.ceil(exc.wait or 1))
        response.data = {'detail': f'Суроо-талап өтө көп. {wait} секунддан кийин кайра аракет кылыңыз.'}
        response['Retry-After'] = str(wait)
    return response
