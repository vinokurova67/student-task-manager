from pathlib import Path
from uuid import uuid4
from django.contrib.auth.models import AbstractUser
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q


class StudyGroup(models.Model):
    name = models.CharField("Название", max_length=40, unique=True)

    class Meta:
        verbose_name = "Учебная группа"
        verbose_name_plural = "Учебные группы"
        ordering = ["name"]

    def __str__(self):
        return self.name


class User(AbstractUser):
    class Role(models.TextChoices):
        STUDENT = "student", "Студент"
        TEACHER = "teacher", "Преподаватель"
        ADMIN = "admin", "Администратор"

    role = models.CharField(
        "Роль", max_length=10, choices=Role.choices, default=Role.STUDENT
    )
    study_group = models.ForeignKey(
        StudyGroup,
        verbose_name="Группа",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="students",
    )

    def clean(self):
        super().clean()
        if self.role == self.Role.STUDENT and not self.study_group_id:
            raise ValidationError({"study_group": "Укажите группу студента"})
        if self.role != self.Role.STUDENT and self.study_group_id:
            raise ValidationError(
                {"study_group": "Группа указывается только для студента"}
            )

    def __str__(self):
        return self.get_full_name() or self.username


class Course(models.Model):
    name = models.CharField("Название", max_length=120)
    teacher = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name="courses",
        verbose_name="Преподаватель",
        limit_choices_to={"role": User.Role.TEACHER},
    )

    class Meta:
        verbose_name = "Дисциплина"
        verbose_name_plural = "Дисциплины"
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["name", "teacher"], name="unique_course_teacher"
            )
        ]

    def clean(self):
        if self.teacher_id and self.teacher.role != User.Role.TEACHER:
            raise ValidationError(
                {"teacher": "Назначьте пользователя с ролью преподавателя"}
            )

    def __str__(self):
        return self.name


class Task(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Черновик"
        PUBLISHED = "published", "Опубликовано"
        ARCHIVED = "archived", "В архиве"

    title = models.CharField("Название", max_length=180)
    description = models.TextField("Условие")
    course = models.ForeignKey(
        Course,
        on_delete=models.PROTECT,
        related_name="tasks",
        verbose_name="Дисциплина",
    )
    study_group = models.ForeignKey(
        StudyGroup,
        on_delete=models.PROTECT,
        related_name="tasks",
        verbose_name="Группа",
    )
    due_at = models.DateTimeField("Срок сдачи")
    allow_late = models.BooleanField("Принимать после срока", default=True)
    status = models.CharField(
        "Состояние", max_length=10, choices=Status.choices, default=Status.DRAFT
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Задание"
        verbose_name_plural = "Задания"
        ordering = ["due_at", "id"]

    def __str__(self):
        return self.title


def submission_path(instance, filename):
    return f"submissions/{uuid4().hex}{Path(filename).suffix.lower()}"


class Submission(models.Model):
    class Status(models.TextChoices):
        SUBMITTED = "submitted", "На проверке"
        ACCEPTED = "accepted", "Принято"
        RETURNED = "returned", "На доработке"

    task = models.ForeignKey(
        Task,
        on_delete=models.PROTECT,
        related_name="submissions",
        verbose_name="Задание",
    )
    student = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name="submissions",
        verbose_name="Студент",
        limit_choices_to={"role": User.Role.STUDENT},
    )
    text = models.TextField("Решение", blank=True)
    file = models.FileField("Файл", upload_to=submission_path, blank=True)
    original_filename = models.CharField(max_length=255, blank=True)
    status = models.CharField(
        "Состояние", max_length=10, choices=Status.choices, default=Status.SUBMITTED
    )
    revision = models.PositiveIntegerField("Версия", default=1)
    submitted_at = models.DateTimeField("Отправлено", auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Работа студента"
        verbose_name_plural = "Работы студентов"
        ordering = ["-submitted_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["task", "student"], name="unique_task_student"
            ),
            models.CheckConstraint(
                condition=Q(revision__gte=1), name="submission_revision_positive"
            ),
        ]

    def __str__(self):
        return f"{self.student}: {self.task}"


class Review(models.Model):
    submission = models.ForeignKey(
        Submission,
        on_delete=models.CASCADE,
        related_name="reviews",
        verbose_name="Работа",
    )
    reviewer = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name="reviews",
        verbose_name="Проверяющий",
    )
    decision = models.CharField(
        "Решение",
        max_length=10,
        choices=[("accepted", "Принять"), ("returned", "Вернуть на доработку")],
    )
    comment = models.TextField("Комментарий", blank=True)
    revision = models.PositiveIntegerField("Проверенная версия")
    created_at = models.DateTimeField("Дата", auto_now_add=True)

    class Meta:
        verbose_name = "Проверка"
        verbose_name_plural = "Проверки"
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["submission", "revision"], name="unique_review_revision"
            )
        ]

    def __str__(self):
        return f"{self.submission}: {self.get_decision_display()}"
