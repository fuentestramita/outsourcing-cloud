# Propuestas y Contratos (bloque `documentos-producto`)

ASP: `lstPropuestas.asp`, `frmPropuestas.asp`, `lstContratos.asp`, `frmContratos.asp` · API: `/api/propuestas`,
`/api/contratos` · Web: `/propuestas`, `/contratos` · Scripts: 003, 004 · Permisos: `propuestas.*`, `contratos.*` ·
Diseño del piloto: [../piloto-propuestas.md](../piloto-propuestas.md)

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `lstPropuestas.asp` / `lstContratos.asp` (`spu_SEL_Propuestas`, `spu_SEL_ContratosAnexos`) | `GET /api/{propuestas,contratos}` | Filtro de producto, columnas y títulos | Cliente de la sesión; sin paginar (pocos registros por cliente) |
| `frm*.asp` con postback `argAccion` | `GET/POST/PUT/DELETE /api/.../:id` + formulario | Campos; nombre del PDF calculado como el botón "?" | Validación zod en API y web; confirmación al eliminar y al descartar cambios |
| Dos páginas casi idénticas | Bloque genérico `documentos-producto` (API y web) configurado por SP, textos y permisos | — | Un solo código y un solo juego de pruebas |

**Fuera de alcance:** descarga del PDF. El ASP solo muestra el nombre, sin enlace ni carpeta conocida, así que se mantiene como texto (2026-12-17).

## 2. Decisiones y excepciones

- **Permisos:** perfiles 0 y 3 completos, perfil 4 solo consulta, perfil 1 sin acceso. (2026-12-14, usuario)
- **Pertenencia al cliente:** `spu_INS_*` modifica sin filtrar por cliente; la API busca el registro en el listado del cliente antes de modificar o eliminar (404 si no está).
- **`spu_DEL_Propuesta` y `spu_DEL_ContratoAnexo` no asignan `@Status`:** la API lo ignora.
- **Listado sin paginar** (excepción a `CLAUDE.md` §5.7): pocos registros por cliente.

## 3. Estado y deuda técnica

- **Probado:** pruebas de servicio y rutas (401, 409 sin cliente, 403 perfiles 1 y 4, 404 otro cliente, 400, flujo completo) y de web. Propuestas revisada por el usuario en el navegador (2026-12-14).
- **Falta validar:** Contratos, revisión del usuario.
- **Pendiente:** nada del PDF, salvo que el usuario indique en qué carpeta están estos archivos.
