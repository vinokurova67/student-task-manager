from rest_framework.permissions import BasePermission, SAFE_METHODS
from .models import User


def is_admin(user):
    return user.is_superuser or user.role == User.Role.ADMIN


class TaskPermission(BasePermission):
    def has_permission(self, request, view):
        if view.action == "submit":
            return (
                request.user.is_authenticated and request.user.role == User.Role.STUDENT
            )
        return request.user.is_authenticated and (
            request.method in SAFE_METHODS
            or is_admin(request.user)
            or request.user.role == User.Role.TEACHER
        )

    def has_object_permission(self, request, view, obj):
        if view.action == "submit":
            return (
                request.user.role == User.Role.STUDENT
                and obj.study_group_id == request.user.study_group_id
            )
        return (
            request.method in SAFE_METHODS
            or is_admin(request.user)
            or obj.course.teacher_id == request.user.id
        )
