# <Módulo>

ASP: `<pagina>.asp`, … · API: `/api/<modulo>` · Web: `/<ruta>` · Scripts: `db/scripts/NNN…` · Permisos: `<modulo>.ver`, …

## 1. Mapeo ASP → sistema nuevo

| Original (página, acción o SP) | Nuevo (endpoint, pantalla o SP) | Se conserva | Cambia |
|---|---|---|---|
| | | | |

**Fuera de alcance:** …

## 2. Decisiones y excepciones

- **<Tema>** (fecha, quién decidió): qué se decidió y por qué.
- **Datos heredados:** particularidades de los datos que el código respeta (sin limpiarlos).
- **Dependencias delicadas:** SP compartidos con el ASP o la Extranet, servicios externos.

## 3. Estado y deuda técnica

- **Probado:** pruebas automáticas (API y web), mediciones de solo lectura en la BD local, revisión del usuario.
- **Falta validar:** …
- **Pendiente o temporal:** …
