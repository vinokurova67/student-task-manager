# Матрица трассируемости

Матрица связывает требования, модели и конкретные элементы реализации. Все перечисленные ниже функции реализованы; подготовка решения и содержательная оценка остаются действиями человека

## Требования

| Требование | Где описано | Где реализовано и проверено |
| --- | --- | --- |
| FR-01 Вход и выход | project-description, API | session_view, login_view, logout_view, Login, тест CSRF и выхода |
| FR-02 Справочники | project-description, ER, DFD P1 | admin.py, StudyGroup/User/Course, UC-04 |
| FR-03 Задания | IDEF0 A2, UC-01 | TaskViewSet, TaskSerializer, TaskForm, тест CRUD |
| FR-04 Публикация и архив | IDEF0 A2 | visible_tasks, Task.status, тесты draft и archived |
| FR-05 Отбор | DFD F3/F5 | TaskViewSet.get_queryset, App, тест поиска и фильтра |
| FR-06 Отправка | IDEF0 A3, BPMN | submit, SubmitSerializer, TaskDetail, тесты текста и файла |
| FR-07 Срок | IDEF0 C2, BPMN шлюз | due_at, allow_late, тесты запрета и поздней сдачи |
| FR-08 Проверка | IDEF0 A4, BPMN | review, ReviewInputSerializer, SubmissionDetail |
| FR-09 Повторная сдача | IDEF0 A33, BPMN цикл | submit, revision, тест полного цикла |
| FR-10 История | ER Review, DFD D4 | ReviewSerializer, ReviewHistory, тест полного цикла |
| FR-11 Права | IDEF0 C1, DFD D1 | permissions, visible_tasks, get_queryset, тесты чужого доступа |
| FR-12 Обзор | Ментальная карта | App, OverviewIntro, StudyRail, доступные выборки API |

## Функции IDEF0

| Элемент | Где описан | Где реализован |
| --- | --- | --- |
| A0 Управлять выполнением | idef0, A-0 | Система в целом, App и tasks |
| A1 Подготовить данные и доступ | idef0 A0 | Django auth/admin, session/login, User, StudyGroup, Course |
| A2 Управлять заданиями | idef0 A0 | TaskViewSet, TaskSerializer, TaskForm |
| A3 Принимать решения | idef0 A0, A3 | TaskViewSet.submit, TaskDetail |
| A4 Проверять работы | idef0 A0 | SubmissionViewSet.review, SubmissionDetail |
| A31 Проверить условия | idef0 A3 | TaskPermission, visible_tasks, SubmitSerializer, submit |
| A32 Сохранить решение | idef0 A3 | Submission.save, файловое хранилище |
| A33 Установить версию и состояние | idef0 A3 | submit: revision, status, submitted_at |

## Сущности ER и хранилища

| ER-сущность | Django-модель | Таблица | DFD |
| --- | --- | --- | --- |
| Учебная группа | tasks.StudyGroup | tasks_studygroup | D1 |
| Пользователь | tasks.User | tasks_user | D1 |
| Дисциплина | tasks.Course | tasks_course | D1 |
| Задание | tasks.Task | tasks_task | D2 |
| Работа студента | tasks.Submission | tasks_submission и media/submissions | D3 |
| Проверка | tasks.Review | tasks_review | D4 |

Связи ER реализованы ForeignKey в models.py, ограничения уникальности и версии в migrations/0001_initial.py. Служебные auth/session/admin таблицы Django не являются предметными хранилищами диаграммы

## Потоки DFD

| Поток | Где описан | API, хранилище или административная операция |
| --- | --- | --- |
| F1 Условия и назначения | DFD-0/1 | POST/PUT/PATCH tasks/ |
| F2 Решение проверки | DFD-0/1 | POST submissions/{id}/review/ |
| F3 Задания и работы преподавателя | DFD-0/1 | GET tasks/, GET submissions/ |
| F4 Решение студента | DFD-0/1 | POST tasks/{id}/submit/ |
| F5 Задания и результаты студента | DFD-0/1 | GET tasks/, submissions/, submissions/{id}/file/ |
| F6 Справочные данные | DFD-0/1 | Формы Django Admin |
| F7 Состояние справочников | DFD-0/1 | Списки и формы Django Admin |
| F8 Записи справочников | DFD-1 | User, StudyGroup, Course в D1 |
| F9 Права и справочники | DFD-1 | D1, TaskSerializer.validate, admin |
| F10 Задание | DFD-1 | D2, TaskViewSet.create/update |
| F11 Условия, группа и срок | DFD-1 | D2, Task, visible_tasks, submit |
| F12 Актуальная работа | DFD-1 | D3, Submission.save, FileField |
| F13 Состояние работы | DFD-1 | D3, SubmissionSerializer, TaskSerializer |
| F14 Права и группа студента | DFD-1 | D1, User, TaskPermission |
| F15 Работа к проверке | DFD-1 | D3, SubmissionViewSet.get_queryset |
| F16 Результат и версия | DFD-1 | D4, Review.objects.create |
| F17 История проверок | DFD-1 | D4, SubmissionSerializer.reviews |
| F18 Состояние работы | DFD-1 | D3, review: Submission.status |
| F19 Права преподавателя | DFD-1 | D1, Course.teacher, is_admin, queryset |

## Задачи и события BPMN

| Элемент | Где реализован / выполняется |
| --- | --- |
| Старт: задание опубликовано | Предусловие: Task.status=published, студент вошёл |
| Подготовить и отправить решение | Подготовка человеком, форма TaskDetail и submit |
| Проверить доступ, срок и решение | TaskPermission, visible_tasks, SubmitSerializer, submit |
| Шлюз допустимости | Валидация либо ответ 400/403/404, интерфейс ErrorBox |
| Исправить данные отправки | Действие студента в форме после отказа |
| Сохранить работу submitted | Submission.save в транзакции |
| Проверить содержание | Действие преподавателя, чтение текста и скачивание файла |
| Шлюз принятия | Выбор decision в SubmissionDetail, ReviewInputSerializer |
| Указать замечание | Ввод комментария преподавателем |
| Сохранить returned и комментарий | review, Review и Submission |
| Исправить решение и отправить повторно | Работа студента, TaskDetail, submit, revision+1 |
| Сохранить accepted | review, Review и Submission |
| Конец: работа принята | Submission.status=accepted, повторная отправка закрыта |

## Перспективное развитие

Уведомления, балльные оценки, полноценный архив содержимого прежних решений, внешние интеграции и пагинация не реализованы. Они не включены в диаграммы как действующие функции. Репозиторий опубликован на [GitHub](https://github.com/vinokurova67/student-task-manager), интерактивная демоверсия доступна на [GitHub Pages](https://vinokurova67.github.io/student-task-manager/). Демоверсия хранит данные и файлы в браузере посетителя. Полная версия с Django и общей базой данных запускается локально; серверная часть на GitHub Pages не размещается
