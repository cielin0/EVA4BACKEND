# Modelo de Datos – App `seguridad`

Diagrama entidad-relación basado exactamente en [models.py](file:///C:/proyecto-ruta-segura/backend/seguridad/models.py).

## Diagrama ER

```mermaid
erDiagram
    AUTH_USER {
        int id PK
        string username
        string email
        string password
        bool is_staff
        bool is_superuser
    }

    SECTOR {
        int id PK
        string nombre UK
        string comuna
        text descripcion
        decimal latitud_centro
        decimal longitud_centro
        bool activo
    }

    PERFIL {
        int id PK
        int user_id FK, UK
        string nombre_completo
        string telefono
        string tipo_usuario
        int sector_id FK
        datetime fecha_registro
    }

    TIPO_RIESGO {
        int id PK
        string nombre UK
        text descripcion
        int nivel_gravedad
        string icono
        bool activo
    }

    PUNTO_RIESGO {
        int id PK
        string titulo
        text descripcion
        decimal latitud
        decimal longitud
        string horario_critico
        string estado
        datetime fecha_reporte
        int tipo_id FK
        int sector_id FK
        int reportado_por_id FK
    }

    VALIDACION {
        int id PK
        int punto_id FK
        int perfil_id FK
        bool confirma
        string comentario
        datetime fecha
    }

    RUTA {
        int id PK
        string nombre
        text descripcion
        string origen
        string destino
        int distancia_metros
        int duracion_min
        bool activa
        int sector_id FK
        int creada_por_id FK
        datetime fecha_creacion
    }

    RECORRIDO {
        int id PK
        int ruta_id FK
        int perfil_id FK
        datetime fecha_inicio
        datetime fecha_fin
        string estado
        int calificacion_seguridad
        text comentario
    }

    AUTH_USER ||--|| PERFIL : "1:1 (user)"
    SECTOR ||--o{ PERFIL : "1:N (perfiles)"
    SECTOR ||--o{ PUNTO_RIESGO : "1:N (puntos_riesgo)"
    SECTOR ||--o{ RUTA : "1:N (rutas)"
    TIPO_RIESGO ||--o{ PUNTO_RIESGO : "1:N (puntos)"
    PERFIL ||--o{ PUNTO_RIESGO : "1:N (puntos_reportados)"
    PERFIL ||--o{ RUTA : "1:N (rutas_creadas)"
    PUNTO_RIESGO ||--o{ VALIDACION : "1:N (validaciones)"
    PERFIL ||--o{ VALIDACION : "1:N (validaciones)"
    RUTA }o--o{ PUNTO_RIESGO : "M:N (puntos_riesgo)"
    RUTA ||--o{ RECORRIDO : "1:N (recorridos)"
    PERFIL ||--o{ RECORRIDO : "1:N (recorridos)"
```

## Políticas `on_delete` y justificación

| Modelo | Campo | Destino | `on_delete` | Justificación |
|---|---|---|---|---|
| `Perfil` | `user` | `AUTH_USER_MODEL` (`OneToOne`) | `CASCADE` | Un perfil no tiene sentido sin su cuenta de usuario asociada. |
| `Perfil` | `sector` | `Sector` | `PROTECT` | Impide borrar un sector si aún hay vecinos registrados en él (responde `409`). |
| `PuntoRiesgo` | `tipo` | `TipoRiesgo` | `PROTECT` | Protege el catálogo de tipos de riesgo mientras existan reportes históricos. |
| `PuntoRiesgo` | `sector` | `Sector` | `PROTECT` | Evita dejar puntos de riesgo huérfanos sin sector geográfico. |
| `PuntoRiesgo` | `reportado_por` | `Perfil` | `PROTECT` | Conserva la trazabilidad del autor del reporte. |
| `Validacion` | `punto` | `PuntoRiesgo` | `CASCADE` | Si se elimina un punto de riesgo, sus votos ya no tienen objeto. |
| `Validacion` | `perfil` | `Perfil` | `CASCADE` | Si se elimina un perfil, se eliminan sus votos asociados. |
| `Ruta` | `sector` | `Sector` | `PROTECT` | Evita eliminar un sector que todavía contiene rutas registradas. |
| `Ruta` | `creada_por` | `Perfil` | `PROTECT` | Mantiene la autoría de las rutas creadas en la plataforma. |
| `Recorrido` | `ruta` | `Ruta` | `CASCADE` | Los recorridos dependen directamente de la ruta recorrida. |
| `Recorrido` | `perfil` | `Perfil` | `CASCADE` | Los recorridos pertenecen al historial personal del perfil. |
