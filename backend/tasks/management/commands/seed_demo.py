from datetime import timedelta
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from tasks.models import User, StudyGroup, Course, Task, Submission, Review


class Command(BaseCommand):
    help = "Создать демонстрационные данные. Повторный запуск не перезаписывает работы"

    @transaction.atomic
    def handle(self, *args, **options):
        group, _ = StudyGroup.objects.get_or_create(name="ДЭ 22-24")
        other_group, _ = StudyGroup.objects.get_or_create(name="ДЭ 23-25")

        def user(login, first, last, role, group=None, staff=False):
            obj, created = User.objects.get_or_create(
                username=login,
                defaults={
                    "first_name": first,
                    "last_name": last,
                    "role": role,
                    "study_group": group,
                    "is_staff": staff,
                    "is_superuser": staff,
                },
            )
            if created:
                obj.set_password("StudyDemo2026!")
                obj.save()
            return obj

        teacher = user("teacher", "Анна", "Соколова", "teacher")
        teacher2 = user("teacher2", "Павел", "Морозов", "teacher")
        student = user("student", "Александра", "Лебедева", "student", group)
        student2 = user("student2", "Михаил", "Орлов", "student", group)
        user("student3", "Мария", "Белова", "student", other_group)
        user("admin", "Администратор", "Системы", "admin", staff=True)
        courses = []
        for name, owner in [
            ("Проектирование информационных систем", teacher),
            ("Базы данных", teacher),
            ("Веб-разработка", teacher),
            ("Программирование", teacher2),
        ]:
            course, _ = Course.objects.get_or_create(name=name, teacher=owner)
            courses.append(course)
        examples = [
            (
                "Описание предметной области",
                0,
                2,
                "Опишите предметную область выбранной системы. Выделите пользователей, проблему, границы автоматизации и не менее трёх пользовательских сценариев. Результат оформите в Markdown.",
            ),
            (
                "Логическая модель базы данных",
                1,
                4,
                "Разработайте ER-диаграмму: укажите сущности, первичные и внешние ключи, кратности связей. Подготовьте словарь данных и обоснуйте ограничения целостности.",
            ),
            (
                "Вёрстка страницы личного кабинета",
                2,
                6,
                "Создайте адаптивную страницу личного кабинета студента. Добавьте список заданий, сроки сдачи и состояния выполнения. Прикрепите архив с исходным кодом.",
            ),
            (
                "Запросы с группировкой",
                1,
                -2,
                "Составьте SQL-запросы с GROUP BY, HAVING и агрегатными функциями. Для каждого запроса приведите условие и объясните полученный результат.",
            ),
            (
                "Модель бизнес-процесса BPMN",
                0,
                8,
                "Постройте BPMN-диаграмму процесса отправки и проверки учебной работы. Покажите основной сценарий и возврат на доработку.",
            ),
            (
                "Обработка текстовых файлов",
                3,
                3,
                "Напишите программу Python для чтения текстового файла, подсчёта строк и поиска наиболее частого слова. Обработайте отсутствие файла и пустой ввод.",
            ),
        ]
        now = timezone.now()
        tasks = []
        for title, ci, days, description in examples:
            task, _ = Task.objects.get_or_create(
                title=title,
                course=courses[ci],
                study_group=group,
                defaults={
                    "description": description,
                    "due_at": now + timedelta(days=days),
                    "status": "published",
                    "allow_late": True,
                },
            )
            tasks.append(task)
        Task.objects.get_or_create(
            title="Итоговая презентация проекта",
            course=courses[0],
            study_group=group,
            defaults={
                "description": "Подготовить демонстрацию проекта и ответы на вопросы",
                "due_at": now + timedelta(days=12),
                "status": "draft",
            },
        )
        for task, author, state, text in [
            (
                tasks[0],
                student,
                "submitted",
                "Предметная область: учёт учебных заданий группы. Пользователи: студент, преподаватель, администратор.",
            ),
            (
                tasks[1],
                student,
                "returned",
                "Выделены сущности: группа, дисциплина, задание, работа, проверка.",
            ),
            (
                tasks[2],
                student,
                "accepted",
                "Страница кабинета свёрстана. Предусмотрены список заданий и адаптивное меню.",
            ),
            (
                tasks[0],
                student2,
                "submitted",
                "Описание предметной области и пользовательских сценариев подготовлено.",
            ),
        ]:
            sub, created = Submission.objects.get_or_create(
                task=task, student=author, defaults={"status": state, "text": text}
            )
            if created and state != "submitted":
                Review.objects.create(
                    submission=sub,
                    reviewer=teacher,
                    revision=1,
                    decision=state,
                    comment=(
                        "Добавьте кратности связей и ограничения уникальности"
                        if state == "returned"
                        else "Работа соответствует условию. Зачтено"
                    ),
                )
        self.stdout.write(
            self.style.SUCCESS(
                "Данные готовы. Логины: teacher, teacher2, student, student2, student3, admin. Пароль новых пользователей: StudyDemo2026!"
            )
        )
