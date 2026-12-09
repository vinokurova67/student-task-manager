from pathlib import Path
from django.utils import timezone
from rest_framework import serializers
from .models import User, StudyGroup, Course, Task, Submission, Review
from .permissions import is_admin


class UserSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()
    group_name = serializers.CharField(
        source="study_group.name", read_only=True, default=None
    )

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "name",
            "role",
            "study_group",
            "group_name",
            "is_staff",
        ]

    def get_name(self, obj):
        return obj.get_full_name() or obj.username


class GroupSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudyGroup
        fields = ["id", "name"]


class CourseSerializer(serializers.ModelSerializer):
    teacher_name = serializers.CharField(source="teacher.get_full_name", read_only=True)

    class Meta:
        model = Course
        fields = ["id", "name", "teacher", "teacher_name"]


class ReviewSerializer(serializers.ModelSerializer):
    reviewer_name = serializers.CharField(
        source="reviewer.get_full_name", read_only=True
    )

    class Meta:
        model = Review
        fields = [
            "id",
            "reviewer_name",
            "decision",
            "comment",
            "revision",
            "created_at",
        ]


class SubmissionSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="student.get_full_name", read_only=True)
    group_name = serializers.CharField(
        source="student.study_group.name", read_only=True
    )
    task_title = serializers.CharField(source="task.title", read_only=True)
    course_name = serializers.CharField(source="task.course.name", read_only=True)
    reviews = ReviewSerializer(many=True, read_only=True)
    download_url = serializers.SerializerMethodField()
    is_late = serializers.SerializerMethodField()

    class Meta:
        model = Submission
        fields = [
            "id",
            "task",
            "task_title",
            "course_name",
            "student",
            "student_name",
            "group_name",
            "text",
            "original_filename",
            "download_url",
            "status",
            "revision",
            "submitted_at",
            "updated_at",
            "is_late",
            "reviews",
        ]

    def get_download_url(self, obj):
        return f"/api/submissions/{obj.pk}/file/" if obj.file else None

    def get_is_late(self, obj):
        return obj.submitted_at > obj.task.due_at


class TaskSerializer(serializers.ModelSerializer):
    course_name = serializers.CharField(source="course.name", read_only=True)
    teacher_name = serializers.CharField(
        source="course.teacher.get_full_name", read_only=True
    )
    group_name = serializers.CharField(source="study_group.name", read_only=True)
    my_submission = serializers.SerializerMethodField()
    counts = serializers.SerializerMethodField()
    is_overdue = serializers.SerializerMethodField()

    class Meta:
        model = Task
        fields = [
            "id",
            "title",
            "description",
            "course",
            "course_name",
            "teacher_name",
            "study_group",
            "group_name",
            "due_at",
            "allow_late",
            "status",
            "created_at",
            "updated_at",
            "my_submission",
            "counts",
            "is_overdue",
        ]
        read_only_fields = ["created_at", "updated_at"]

    def get_my_submission(self, obj):
        user = self.context["request"].user
        if user.role != User.Role.STUDENT:
            return None
        sub = next((s for s in obj.submissions.all() if s.student_id == user.id), None)
        return SubmissionSerializer(sub).data if sub else None

    def get_counts(self, obj):
        if self.context["request"].user.role == User.Role.STUDENT:
            return None
        subs = list(obj.submissions.all())
        return {
            "total": len(subs),
            "submitted": sum(s.status == "submitted" for s in subs),
            "accepted": sum(s.status == "accepted" for s in subs),
            "students": obj.study_group.students.filter(
                role="student", is_active=True
            ).count(),
        }

    def get_is_overdue(self, obj):
        return obj.due_at < timezone.now()

    def validate(self, attrs):
        user = self.context["request"].user
        course = attrs.get("course", getattr(self.instance, "course", None))
        if course and not is_admin(user) and course.teacher_id != user.id:
            raise serializers.ValidationError(
                {"course": "Можно создавать задания только по своим дисциплинам"}
            )
        for key in ["title", "description"]:
            if key in attrs and not attrs[key].strip():
                raise serializers.ValidationError({key: "Поле не может быть пустым"})
        if self.instance and self.instance.submissions.exists():
            for field in ["course", "study_group"]:
                if field in attrs and attrs[field].pk != getattr(
                    self.instance, f"{field}_id"
                ):
                    raise serializers.ValidationError(
                        {
                            field: "Нельзя менять дисциплину или группу после получения работ"
                        }
                    )
        return attrs


class SubmitSerializer(serializers.Serializer):
    text = serializers.CharField(required=False, allow_blank=True, max_length=50000)
    file = serializers.FileField(required=False)
    remove_file = serializers.BooleanField(required=False, default=False)

    def validate_file(self, value):
        if value.size > 10 * 1024 * 1024:
            raise serializers.ValidationError("Максимальный размер файла: 10 МБ")
        if Path(value.name).suffix.lower() not in {
            ".pdf",
            ".docx",
            ".txt",
            ".py",
            ".xlsx",
            ".csv",
            ".png",
            ".jpg",
            ".jpeg",
            ".zip",
        }:
            raise serializers.ValidationError(
                "Допустимы PDF, DOCX, TXT, PY, XLSX, CSV, PNG, JPG, ZIP"
            )
        return value


class ReviewInputSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=["accepted", "returned"])
    comment = serializers.CharField(required=False, allow_blank=True, max_length=10000)

    def validate(self, attrs):
        if attrs["decision"] == "returned" and not attrs.get("comment", "").strip():
            raise serializers.ValidationError(
                {"comment": "Укажите, что нужно исправить"}
            )
        return attrs
