from django.conf import settings
from django.contrib import admin
from django.http import FileResponse, JsonResponse
from django.urls import include, path, re_path
from django.views.static import serve
from rest_framework.routers import DefaultRouter
from tasks.views import (
    TaskViewSet,
    SubmissionViewSet,
    CourseViewSet,
    GroupViewSet,
    session_view,
    login_view,
    logout_view,
)

router = DefaultRouter()
router.register("tasks", TaskViewSet, basename="task")
router.register("submissions", SubmissionViewSet, basename="submission")
router.register("courses", CourseViewSet, basename="course")
router.register("groups", GroupViewSet, basename="group")
DIST = settings.BASE_DIR.parent / "frontend" / "dist"


def index(request):
    file = DIST / "index.html"
    if file.exists():
        return FileResponse(file.open("rb"), content_type="text/html")
    return JsonResponse(
        {
            "detail": "Запустите frontend на http://localhost:5173 или выполните npm run build"
        }
    )


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/session/", session_view),
    path("api/login/", login_view),
    path("api/logout/", logout_view),
    path("api/", include(router.urls)),
    re_path(r"^assets/(?P<path>.*)$", serve, {"document_root": DIST / "assets"}),
    path("", index),
]
