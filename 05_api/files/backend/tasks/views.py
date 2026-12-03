import json
from pathlib import Path
from django.contrib.auth import authenticate, login, logout
from django.db import transaction
from django.http import FileResponse, JsonResponse
from django.middleware.csrf import get_token
from django.utils import timezone
from django.views.decorators.http import require_http_methods
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from .models import User, StudyGroup, Course, Task, Submission, Review
from .permissions import is_admin, TaskPermission
from .serializers import (
    UserSerializer,
    GroupSerializer,
    CourseSerializer,
    TaskSerializer,
    SubmissionSerializer,
    SubmitSerializer,
    ReviewInputSerializer,
)


@require_http_methods(["GET"])
def session_view(request):
    return JsonResponse(
        {
            "user": (
                UserSerializer(request.user).data
                if request.user.is_authenticated
                else None
            ),
            "csrfToken": get_token(request),
        }
    )


@require_http_methods(["POST"])
def login_view(request):
    try:
        data = json.loads(request.body)
        if not isinstance(data, dict):
            raise ValueError
    except (ValueError, UnicodeDecodeError):
        return JsonResponse({"detail": "Ожидается JSON-объект"}, status=400)
    username, password = data.get("username"), data.get("password")
    if not isinstance(username, str) or not isinstance(password, str):
        return JsonResponse({"detail": "Укажите логин и пароль"}, status=400)
    user = authenticate(request, username=username, password=password)
    if not user:
        return JsonResponse({"detail": "Неверный логин или пароль"}, status=400)
    login(request, user)
    return JsonResponse(
        {"user": UserSerializer(user).data, "csrfToken": get_token(request)}
    )


@require_http_methods(["POST"])
def logout_view(request):
    logout(request)
    return JsonResponse(
        {"detail": "Вы вышли из системы", "csrfToken": get_token(request)}
    )


def visible_tasks(user):
    qs = Task.objects.select_related("course__teacher", "study_group").prefetch_related(
        "submissions__reviews__reviewer", "submissions__student__study_group"
    )
    if is_admin(user):
        return qs
    if user.role == User.Role.TEACHER:
        return qs.filter(course__teacher=user)
    return qs.filter(study_group=user.study_group, status__in=["published", "archived"])


class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = [TaskPermission]

    def get_queryset(self):
        qs = visible_tasks(self.request.user)
        if self.action != "list":
            return qs
        params = self.request.query_params
        for key in ["course", "study_group"]:
            if params.get(key):
                try:
                    value = int(params[key])
                except ValueError:
                    raise ValidationError({key: "Ожидается числовой идентификатор"})
                qs = qs.filter(**{f"{key}_id": value})
        if params.get("status"):
            qs = qs.filter(status=params["status"])
        if params.get("search"):
            qs = qs.filter(title__icontains=params["search"])
        ordering = params.get("ordering", "due_at")
        if ordering in [
            "due_at",
            "-due_at",
            "created_at",
            "-created_at",
            "title",
            "-title",
        ]:
            qs = qs.order_by(ordering, "id")
        return qs

    def perform_destroy(self, instance):
        if instance.submissions.exists():
            raise ValidationError(
                {"detail": "У задания есть работы. Переведите его в архив"}
            )
        instance.delete()

    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        if request.user.role != User.Role.STUDENT:
            raise PermissionDenied("Работу отправляет только студент")
        serializer = SubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        with transaction.atomic():
            # Блокируем пользователя, чтобы две параллельные отправки не создали дубликат
            User.objects.select_for_update().get(pk=request.user.pk)
            task = self.get_object()
            if task.status != Task.Status.PUBLISHED:
                raise ValidationError({"detail": "Приём работ по заданию закрыт"})
            if task.due_at < timezone.now() and not task.allow_late:
                raise ValidationError(
                    {"detail": "Срок сдачи истёк, поздняя сдача запрещена"}
                )
            sub = (
                Submission.objects.select_for_update()
                .filter(task=task, student=request.user)
                .first()
            )
            if sub and sub.status != Submission.Status.RETURNED:
                raise ValidationError(
                    {
                        "detail": "Повторная отправка доступна только после возврата на доработку"
                    }
                )
            text = data.get("text", sub.text if sub else "").strip()
            old_file = sub.file if sub and sub.file else None
            file = data.get("file") or (old_file if not data["remove_file"] else None)
            if not text and not file:
                raise ValidationError({"detail": "Добавьте текст решения или файл"})
            created = sub is None
            if created:
                sub = Submission(task=task, student=request.user)
            else:
                sub.revision += 1
            sub.text = text
            sub.file = file or ""
            if data.get("file"):
                sub.original_filename = Path(data["file"].name).name[:255]
            elif not file:
                sub.original_filename = ""
            sub.status = Submission.Status.SUBMITTED
            sub.submitted_at = timezone.now()
            sub.save()
            if old_file and (data.get("file") or data["remove_file"]):
                transaction.on_commit(lambda f=old_file: f.delete(save=False))
        return Response(
            SubmissionSerializer(sub).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class SubmissionViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = SubmissionSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Submission.objects.select_related(
            "student__study_group", "task__course"
        ).prefetch_related("reviews__reviewer")
        if not is_admin(user):
            qs = (
                qs.filter(task__course__teacher=user)
                if user.role == User.Role.TEACHER
                else qs.filter(student=user)
            )
        if self.action == "list":
            for key in ["task", "status"]:
                value = self.request.query_params.get(key)
                if value:
                    if key == "task":
                        try:
                            value = int(value)
                        except ValueError:
                            raise ValidationError(
                                {"task": "Ожидается числовой идентификатор"}
                            )
                    qs = qs.filter(**{key: value})
        return qs

    @action(detail=True, methods=["post"])
    def review(self, request, pk=None):
        if request.user.role != User.Role.TEACHER and not is_admin(request.user):
            raise PermissionDenied("Проверка доступна преподавателю")
        serializer = ReviewInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            sub = self.get_queryset().select_for_update().get(pk=self.get_object().pk)
            if sub.status != Submission.Status.SUBMITTED:
                raise ValidationError({"detail": "Эта версия работы уже проверена"})
            Review.objects.create(
                submission=sub,
                reviewer=request.user,
                revision=sub.revision,
                **serializer.validated_data,
            )
            sub.status = serializer.validated_data["decision"]
            sub.save(update_fields=["status", "updated_at"])
        return Response(SubmissionSerializer(sub).data)

    @action(detail=True, methods=["get"], url_path="file")
    def download(self, request, pk=None):
        sub = self.get_object()
        if not sub.file:
            return Response({"detail": "Файл не прикреплён"}, status=404)
        try:
            response = FileResponse(
                sub.file.open("rb"),
                as_attachment=True,
                filename=sub.original_filename,
                content_type="application/octet-stream",
            )
        except FileNotFoundError:
            return Response({"detail": "Файл недоступен"}, status=404)
        response["X-Content-Type-Options"] = "nosniff"
        return response


class CourseViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = CourseSerializer

    def get_queryset(self):
        user = self.request.user
        qs = Course.objects.select_related("teacher")
        if is_admin(user):
            return qs
        if user.role == User.Role.TEACHER:
            return qs.filter(teacher=user)
        return qs.filter(
            tasks__study_group=user.study_group,
            tasks__status__in=["published", "archived"],
        ).distinct()


class GroupViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = GroupSerializer

    def get_queryset(self):
        user = self.request.user
        return (
            StudyGroup.objects.all()
            if is_admin(user) or user.role == User.Role.TEACHER
            else StudyGroup.objects.filter(pk=user.study_group_id)
        )
