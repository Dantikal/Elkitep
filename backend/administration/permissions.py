from rest_framework.permissions import BasePermission

class IsAdministrator(BasePermission):
    message = 'Бул бөлүм администратор үчүн гана жеткиликтүү.'

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_superuser)

class CanReviewApplications(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and
                    (user.is_superuser or (user.role in ('course_head', 'deputy') and user.status == 'approved')))

def reviewable_applications(user):
    from accounts.models import User
    queryset = User.objects.filter(is_staff=False, is_superuser=False)
    if not user.is_superuser and user.role == 'deputy':
        queryset = queryset.filter(military_unit=user.military_unit).exclude(role='deputy')
    elif not user.is_superuser:
        queryset = queryset.filter(role='user', registration_course__parent__isnull=True,
                                   registration_course__owner=user)
    return queryset
