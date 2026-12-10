"""
URL configuration for config project.
"""

from django.contrib import admin
from django.urls import path, include
from drf_spectacular.utils import extend_schema, extend_schema_view
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from seguridad.views import RegistroView, MiPerfilView

TaggedTokenObtainPairView = extend_schema_view(
    post=extend_schema(tags=['Autenticación'])
)(TokenObtainPairView)
TaggedTokenRefreshView = extend_schema_view(
    post=extend_schema(tags=['Autenticación'])
)(TokenRefreshView)

urlpatterns = [
    path('admin/', admin.site.urls),
    # OpenAPI schema and Swagger UI
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    # JWT authentication endpoints
    path('api/token/', TaggedTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/token/refresh/', TaggedTokenRefreshView.as_view(), name='token_refresh'),
    # Registration endpoint
    path('api/registro/', RegistroView.as_view(), name='registro'),
    # Profile endpoint (current user)
    path('api/perfil/me/', MiPerfilView.as_view(), name='mi_perfil'),
    # Include seguridad app routes under /api/
    path('api/', include('seguridad.urls')),
]
