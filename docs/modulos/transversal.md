# Transversal: login, sesión, permisos, cliente activo y digitación

ASP: `login.asp`, `home.asp`, `common/validalogin.asp`, `marcaHorario.asp` · API: `/api/auth`, `/api/clientes`,
`/api/digitacion`, `/health`, `/ready` · Web: `/login`, `/` (inicio) · Scripts: 001, 002, 010 · Matriz de permisos:
[../permisos.md](../permisos.md)

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `login.asp` + `spLogin` (texto concatenado) | `POST /api/auth/login` | Mismo SP; horario del usuario en el login; `spInsertUserTrace`; usuario recortado | Llamada parametrizada (el ASP era inyectable); RUT validado y normalizado `8.956.722-K`; mensaje genérico; rate limit por IP y por IP+usuario |
| `Session(...)` | JWT HS256 en cookie `httpOnly` `tramita_sesion` | Datos de sesión: usuario, perfil, cliente activo | Sin estado en el servidor; 30 min de inactividad, 12 h máximo; CSRF con cabecera `X-Requested-With: tramita` |
| `validalogin.asp` + `spValidaHorario` en cada página | Middleware `requireAuth` | Revisión de horario en cada petición | Fuera de horario: 401 `OUTSIDE_SCHEDULE` y se borra la cookie |
| `Session("PerfilUsuario")` y listas fijas de `UserID` en `home.asp` | `permissions.ts` (perfil → permisos con nombre) | Perfiles 0, 1, 3, 4 | Permiso comprobado en el servidor en cada endpoint; la UI solo oculta opciones |
| `Session("ClienteID")` fijado desde el navegador | `GET /api/clientes`, `PUT /api/auth/cliente` | Logos y orden de `spListaClientes` | El servidor valida el cliente y lo guarda en la sesión; los módulos lo leen con `getCliente(req)` |
| `spDigitacion` al abrir + `marcaHorario.asp` al salir | `POST /api/digitacion`, `POST /api/digitacion/fin` + hook `useRegistroDigitacion` | Mismo texto de `Formulario` por pantalla | Registro firmado con HMAC (nadie cierra el de otro); cierre con `pagehide` + `fetch keepalive` |
| — | `GET /health`, `GET /ready` | — | Nuevos, para el balanceador |

**Fuera de alcance por ahora:** alertas del inicio (`spHayAlertas`) y procedimientos por usuario
(`spu_SEL_Procedimientos`), que se migran con sus módulos; cambio de clave (`spCambiaClave`, requiere SP nuevo).

## 2. Decisiones y excepciones

- **Usuario = RUT** con formato `8.956.722-K`; el perfil es el número de `spLogin`; la barra muestra solo el nombre (los perfiles no tienen nombre). (2026-12-14, usuario)
- **`spValidaHorario`** devolvía la hora en vez de 1/0 y en el ASP nunca rechazaba: el usuario corrigió el SP; la API usa el original corregido, sin `_v2`.
- **Un perfil desconocido no inicia sesión.**
- **Redirección tras login** solo a rutas internas (el ASP usaba `argForm` del cliente).
- **Digitación:** se registra solo si el usuario tiene el permiso `ver` de la pantalla. En desarrollo, `StrictMode` crea una fila extra de duración cero.
- **Logos** copiados a `web/public/logos-clientes/` en minúsculas (el hosting de Azure distingue mayúsculas: la BD dice `bitau.jpg` y el archivo era `bItau.jpg`).

## 3. Estado y deuda técnica

- **Probado:** pruebas de API (login, inyección como parámetro, CSRF, rate limit, sesión manipulada, horario, cliente activo, permisos) y de web; login completo revisado por el usuario en local (2026-12-14).
- **Pendiente o temporal:**
  - Rate limit en memoria → Redis con varias instancias.
  - Contraseñas en texto plano (`CLAUDE.md` §9.2) y convivencia de sesión con el ASP (§9.5).
  - Permisos por perfil en código; pasar a BD es decisión pendiente (§9.3).
  - `login.asp` tiene comentada una restricción por red de origen (duda abierta).
