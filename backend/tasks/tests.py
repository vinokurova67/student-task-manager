from datetime import timedelta
from tempfile import TemporaryDirectory
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase, APIClient
from .models import StudyGroup, Course, Task, Submission, Review

User = get_user_model()


class LearningWorkflowTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.group = StudyGroup.objects.create(name="Группа 1")
        cls.other_group = StudyGroup.objects.create(name="Группа 2")
        cls.teacher = User.objects.create_user(
            "teacher", password="TeacherPass123!", role="teacher"
        )
        cls.other_teacher = User.objects.create_user(
            "teacher2", password="TeacherPass123!", role="teacher"
        )
        cls.student = User.objects.create_user(
            "student", password="StudentPass123!", role="student", study_group=cls.group
        )
        cls.peer = User.objects.create_user(
            "peer", password="StudentPass123!", role="student", study_group=cls.group
        )
        cls.outsider = User.objects.create_user(
            "outsider",
            password="StudentPass123!",
            role="student",
            study_group=cls.other_group,
        )
        cls.course = Course.objects.create(name="Базы данных", teacher=cls.teacher)
        cls.other_course = Course.objects.create(
            name="Программирование", teacher=cls.other_teacher
        )
        cls.task = Task.objects.create(
            title="ER-модель",
            description="Постройте модель",
            course=cls.course,
            study_group=cls.group,
            due_at=timezone.now() + timedelta(days=1),
            status="published",
        )

    def login_as(self, user):
        self.client.force_authenticate(user)

    def submit(self, **kwargs):
        return self.client.post(
            f"/api/tasks/{self.task.pk}/submit/", kwargs or {"text": "Решение"}
        )

    def review(self, pk, decision="accepted", comment=""):
        return self.client.post(
            f"/api/submissions/{pk}/review/", {"decision": decision, "comment": comment}
        )

    def test_full_return_resubmit_accept_cycle(self):
        self.login_as(self.student)
        response = self.submit(text="Первая версия")
        self.assertEqual(response.status_code, 201, response.data)
        sub_id = response.data["id"]
        self.login_as(self.teacher)
        self.assertEqual(
            self.review(sub_id, "returned", "Добавьте ключи").status_code, 200
        )
        self.login_as(self.student)
        response = self.submit(text="Исправлено: добавлены ключи")
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["revision"], 2)
        self.login_as(self.teacher)
        response = self.review(sub_id)
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data["status"], "accepted")
        self.assertEqual(Review.objects.filter(submission_id=sub_id).count(), 2)
        self.login_as(self.student)
        self.assertEqual(self.submit().status_code, 400)

    def test_anonymous_cannot_read_tasks(self):
        self.assertEqual(self.client.get("/api/tasks/").status_code, 403)

    def test_student_cannot_create_or_edit_task(self):
        self.login_as(self.student)
        self.assertEqual(self.client.post("/api/tasks/", {}).status_code, 403)
        self.assertEqual(
            self.client.patch(
                f"/api/tasks/{self.task.pk}/", {"title": "Другое"}
            ).status_code,
            403,
        )

    def test_other_group_cannot_read_or_submit_task(self):
        self.login_as(self.outsider)
        self.assertEqual(self.client.get("/api/tasks/").data, [])
        self.assertEqual(self.submit().status_code, 404)

    def test_draft_hidden_from_student(self):
        self.task.status = "draft"
        self.task.save()
        self.login_as(self.student)
        self.assertEqual(self.client.get("/api/tasks/").data, [])
        self.assertEqual(self.submit().status_code, 404)

    def test_teacher_cannot_submit(self):
        self.login_as(self.teacher)
        self.assertEqual(self.submit().status_code, 403)

    def test_other_teacher_cannot_edit_task(self):
        self.login_as(self.other_teacher)
        self.assertEqual(
            self.client.patch(
                f"/api/tasks/{self.task.pk}/", {"title": "Другое"}
            ).status_code,
            404,
        )

    def test_teacher_cannot_create_task_for_other_course(self):
        self.login_as(self.teacher)
        data = {
            "title": "Задание",
            "description": "Условие",
            "course": self.other_course.pk,
            "study_group": self.group.pk,
            "due_at": (timezone.now() + timedelta(days=1)).isoformat(),
        }
        self.assertEqual(self.client.post("/api/tasks/", data).status_code, 400)

    def test_teacher_can_create_update_delete_empty_task(self):
        self.login_as(self.teacher)
        data = {
            "title": "Новое",
            "description": "Условие",
            "course": self.course.pk,
            "study_group": self.group.pk,
            "due_at": (timezone.now() + timedelta(days=1)).isoformat(),
        }
        result = self.client.post("/api/tasks/", data)
        self.assertEqual(result.status_code, 201, result.data)
        url = f"/api/tasks/{result.data['id']}/"
        self.assertEqual(
            self.client.patch(url, {"status": "published"}).status_code, 200
        )
        self.assertEqual(self.client.delete(url).status_code, 204)

    def test_empty_solution_rejected(self):
        self.login_as(self.student)
        self.assertEqual(self.submit(text="   ").status_code, 400)
        self.assertFalse(Submission.objects.exists())

    def test_duplicate_send_rejected(self):
        self.login_as(self.student)
        self.assertEqual(self.submit().status_code, 201)
        self.assertEqual(self.submit().status_code, 400)
        self.assertEqual(Submission.objects.count(), 1)

    def test_closed_deadline_rejected(self):
        self.task.due_at = timezone.now() - timedelta(days=1)
        self.task.allow_late = False
        self.task.save()
        self.login_as(self.student)
        self.assertEqual(self.submit().status_code, 400)

    def test_late_allowed_and_flagged(self):
        self.task.due_at = timezone.now() - timedelta(days=1)
        self.task.save()
        self.login_as(self.student)
        result = self.submit()
        self.assertEqual(result.status_code, 201)
        self.assertTrue(result.data["is_late"])

    def test_archived_task_readable_but_submission_closed(self):
        self.task.status = "archived"
        self.task.save()
        self.login_as(self.student)
        self.assertEqual(
            self.client.get(f"/api/tasks/{self.task.pk}/").status_code, 200
        )
        self.assertEqual(self.submit().status_code, 400)

    def test_student_cannot_review(self):
        sub = Submission.objects.create(
            task=self.task, student=self.student, text="Решение"
        )
        self.login_as(self.student)
        self.assertEqual(self.review(sub.pk).status_code, 403)

    def test_other_teacher_cannot_review(self):
        sub = Submission.objects.create(
            task=self.task, student=self.student, text="Решение"
        )
        self.login_as(self.other_teacher)
        self.assertEqual(self.review(sub.pk).status_code, 404)

    def test_return_requires_comment(self):
        sub = Submission.objects.create(
            task=self.task, student=self.student, text="Решение"
        )
        self.login_as(self.teacher)
        self.assertEqual(self.review(sub.pk, "returned", " ").status_code, 400)
        self.assertFalse(Review.objects.exists())

    def test_cannot_review_same_revision_twice(self):
        sub = Submission.objects.create(
            task=self.task, student=self.student, text="Решение"
        )
        self.login_as(self.teacher)
        self.assertEqual(self.review(sub.pk).status_code, 200)
        self.assertEqual(self.review(sub.pk, "returned", "Исправьте").status_code, 400)
        self.assertEqual(Review.objects.count(), 1)

    def test_student_cannot_read_peers_submission_or_counts(self):
        sub = Submission.objects.create(
            task=self.task, student=self.peer, text="Чужая работа"
        )
        self.login_as(self.student)
        self.assertEqual(self.client.get("/api/submissions/").data, [])
        self.assertEqual(
            self.client.get(f"/api/submissions/{sub.pk}/").status_code, 404
        )
        data = self.client.get(f"/api/tasks/{self.task.pk}/").data
        self.assertIsNone(data["counts"])
        self.assertIsNone(data["my_submission"])

    def test_cannot_delete_task_or_move_group_with_submissions(self):
        Submission.objects.create(task=self.task, student=self.student, text="Решение")
        self.login_as(self.teacher)
        self.assertEqual(
            self.client.delete(f"/api/tasks/{self.task.pk}/").status_code, 400
        )
        self.assertEqual(
            self.client.patch(
                f"/api/tasks/{self.task.pk}/", {"study_group": self.other_group.pk}
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.patch(
                f"/api/tasks/{self.task.pk}/", {"status": "archived"}
            ).status_code,
            200,
        )

    def test_search_filter_sort_and_invalid_ids(self):
        self.login_as(self.teacher)
        self.assertEqual(
            len(self.client.get("/api/tasks/?search=ER&ordering=title").data), 1
        )
        self.assertEqual(
            len(self.client.get("/api/tasks/?search=Несуществующее").data), 0
        )
        self.assertEqual(self.client.get("/api/tasks/?course=abc").status_code, 400)
        self.assertEqual(self.client.get("/api/submissions/?task=abc").status_code, 400)

    def test_file_upload_download_and_replacement(self):
        with TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            self.login_as(self.student)
            result = self.submit(
                file=SimpleUploadedFile("answer.txt", b"first solution")
            )
            self.assertEqual(result.status_code, 201, result.data)
            sub_id = result.data["id"]
            url = result.data["download_url"]
            response = self.client.get(url)
            self.assertEqual(b"".join(response.streaming_content), b"first solution")
            response.close()
            self.assertIn("attachment", response["Content-Disposition"])
            self.login_as(self.peer)
            self.assertEqual(self.client.get(url).status_code, 404)
            self.login_as(self.teacher)
            self.assertEqual(self.client.get(url).status_code, 200)
            self.review(sub_id, "returned", "Исправьте файл")
            self.login_as(self.student)
            with self.captureOnCommitCallbacks(execute=True):
                result = self.submit(
                    file=SimpleUploadedFile("fixed.txt", b"fixed solution")
                )
            self.assertEqual(result.status_code, 200, result.data)
            self.assertEqual(result.data["original_filename"], "fixed.txt")
            self.assertEqual(result.data["revision"], 2)

    def test_disallowed_or_oversized_file_rejected(self):
        self.login_as(self.student)
        self.assertEqual(
            self.submit(file=SimpleUploadedFile("x.html", b"<script>")).status_code, 400
        )
        self.assertEqual(
            self.submit(
                file=SimpleUploadedFile("x.txt", b"a" * (10 * 1024 * 1024 + 1))
            ).status_code,
            400,
        )

    def test_csrf_required_for_login_logout_and_mutations(self):
        client = APIClient(enforce_csrf_checks=True)
        self.assertEqual(
            client.post(
                "/api/login/",
                {"username": "student", "password": "StudentPass123!"},
                format="json",
            ).status_code,
            403,
        )
        token = client.get("/api/session/").json()["csrfToken"]
        result = client.post(
            "/api/login/",
            {"username": "student", "password": "StudentPass123!"},
            format="json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(result.status_code, 200)
        self.assertEqual(
            client.post(
                f"/api/tasks/{self.task.pk}/submit/", {"text": "Решение"}
            ).status_code,
            403,
        )
        token = result.json()["csrfToken"]
        self.assertEqual(
            client.post(
                f"/api/tasks/{self.task.pk}/submit/",
                {"text": "Решение"},
                HTTP_X_CSRFTOKEN=token,
            ).status_code,
            201,
        )
        self.assertEqual(client.post("/api/logout/").status_code, 403)
        self.assertEqual(
            client.post("/api/logout/", HTTP_X_CSRFTOKEN=token).status_code, 200
        )
        self.assertIsNone(client.get("/api/session/").json()["user"])

    def test_bad_login_and_malformed_json(self):
        self.assertEqual(
            self.client.post(
                "/api/login/",
                {"username": "student", "password": "wrong"},
                format="json",
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.post("/api/login/", [], format="json").status_code, 400
        )

    def test_demo_command_repeat_preserves_existing_work(self):
        from django.core.management import call_command
        from io import StringIO

        call_command("seed_demo", stdout=StringIO())
        count = Submission.objects.count()
        demo = Submission.objects.filter(student__username="student").first()
        demo.text = "Изменённый текст"
        demo.save()
        call_command("seed_demo", stdout=StringIO())
        demo.refresh_from_db()
        self.assertEqual(Submission.objects.count(), count)
        self.assertEqual(demo.text, "Изменённый текст")
