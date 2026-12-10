# c:\proyecto-ruta-segura\backend\seguridad\permissions.py
"""Permisos personalizados para la app Seguridad."""

from rest_framework import permissions


class EsDuenioOSoloLectura(permissions.BasePermission):
    """Permite solo‑lectura a cualquier usuario.
    Operaciones de escritura (POST, PUT, PATCH, DELETE) solo son permitidas
    al propietario del objeto o a un superusuario.
    """

    message = "No tienes permiso para modificar este recurso."

    def has_permission(self, request, view):
        # Métodos seguros siempre permitidos
        if request.method in permissions.SAFE_METHODS:
            return True
        # Para escribir, el usuario debe estar autenticado
        return request.user and request.user.is_authenticated

    def has_object_permission(self, request, view, obj):
        # Lectura siempre permitida
        if request.method in permissions.SAFE_METHODS:
            return True
        # Superusuario siempre tiene permiso
        if request.user.is_superuser:
            return True
        # Obtener perfil del usuario
        try:
            perfil_actual = request.user.perfil
        except Exception:
            return False
        # Determinar el propietario del objeto según el modelo
        owner = (
            getattr(obj, "reportado_por", None)
            or getattr(obj, "creada_por", None)
            or getattr(obj, "perfil", None)
        )
        return owner == perfil_actual


class StaffOnly(permissions.BasePermission):
    """Sólo usuarios con is_staff pueden crear, actualizar o eliminar."""

    message = "Solo el personal del sitio puede realizar esta operación."

    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return request.user and request.user.is_authenticated and request.user.is_staff


class PerfilPermission(permissions.BasePermission):
    """Permisos para PerfilViewSet:
    - Listar y ver: cualquier usuario autenticado.
    - Crear (POST /api/perfiles/): solo staff.
    - Modificar o eliminar: solo el dueño del perfil o superusuario.
    """

    message = "No tienes permiso para realizar esta operación sobre este perfil."

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method == "POST":
            return bool(request.user.is_staff)
        return True

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        if request.user.is_superuser:
            return True
        return obj.user_id == request.user.id
