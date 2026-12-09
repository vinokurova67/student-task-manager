from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User, StudyGroup, Course, Task, Submission, Review


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (
        ("Учебная информация", {"fields": ("role", "study_group")}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ("Учебная информация", {"fields": ("role", "study_group")}),
    )
    list_display = ["username", "first_name", "last_name", "role", "study_group"]
    list_filter = ["role", "study_group"]


@admin.register(StudyGroup)
class GroupAdmin(admin.ModelAdmin):
    search_fields = ["name"]


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ["name", "teacher"]
    search_fields = ["name"]


# Изменение состояния работ выполняется только через API с проверкой бизнес-правил
class ReadOnlyAdmin(admin.ModelAdmin):
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Task)
class TaskAdmin(ReadOnlyAdmin):
    list_display = ["title", "course", "study_group", "status", "due_at"]
    list_filter = ["status", "course", "study_group"]


@admin.register(Submission)
class SubmissionAdmin(ReadOnlyAdmin):
    list_display = ["task", "student", "status", "revision"]
    exclude = ["file"]


@admin.register(Review)
class ReviewAdmin(ReadOnlyAdmin):
    list_display = ["submission", "reviewer", "decision", "revision", "created_at"]


admin.site.site_header = "Учебные задачи: администрирование"
admin.site.site_title = "Учебные задачи"
admin.site.index_title = "Управление справочниками"
