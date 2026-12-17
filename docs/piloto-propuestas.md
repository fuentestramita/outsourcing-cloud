# Piloto: módulo Propuestas

> Aprobado como piloto y diseño el 2026-12-14. **Implementado** (Fase 2). Diferencias con el diseño al
> verificar los SP en el catálogo: ver sección 7.

## 1. Qué hace hoy

| Página | Qué hace |
|---|---|
| `lstPropuestas.asp` | Filtro por producto (o todos) y tabla con #, Producto, Descripción y PDF. El producto es un enlace que abre la propuesta. Botones Agregar y Salir. Sin paginación. |
| `frmPropuestas.asp` | Alta y modificación (mismo formulario; `PropuestaID = -1` es alta). Campos: Tipo de solicitud (combo), Descripción (máx. 128) y PDF (solo lectura, se llena con el botón "?"). Botones Grabar, Borrar (solo si existe) y Volver. |

Reglas observadas:

- Ambas exigen sesión con horario válido (`validalogin`) y un **cliente activo** (si no hay, vuelven a `home.asp`).
- El menú solo muestra Propuestas a los **perfiles 0, 3 y 4**; las páginas no lo comprueban.
- Productos (código → texto), fijos en las dos páginas: `P` Primera Inscripción, `T` Transferencia,
  `M` Mera Tenencia, `R` Reingreso, `A` Alzamiento, `D` Reingreso MT, `C` Despacho Correo.
- Nombre del PDF (JavaScript del navegador):
  `<producto><ClienteID>_PROPUESTAS_<descripción con espacios cambiados por _>`. Es solo texto: no hay
  archivo subido ni enlace de descarga en estas páginas.
- Tras grabar, el valor `Status` que devuelve `spu_INS_Propuesta` se usa como `PropuestaID`: es el ID
  de la propuesta insertada o el de la modificada (confirmado por el usuario).

## 2. Procedimientos

| SP | Parámetros | Devuelve | Problema |
|---|---|---|---|
| `spu_SEL_PropuestasServicios` | `TipoSolicitudID` varchar(1) (vacío = todos), `ClienteID` int | filas: PropuestaID, TipoSolicitudID, Descripcion, PDF | Hoy se llama concatenando texto. Devuelve todo, sin paginar. |
| `spu_SEL_Propuesta` | `PropuestaID` int | 1 fila: PropuestaID, TipoSolicitudID, Descripcion, PDF | No recibe cliente (el ID es identity). La API comprueba la pertenencia (§3). |
| `spu_INS_Propuesta` | `PropuestaID` int (-1 = alta), `TipoSolicitudID` varchar(1), `Descripcion` varchar(128), `PDF` varchar(255), `ClienteID` int, `Status` int OUTPUT | `Status` = ID de la propuesta insertada o modificada | Recibe `ClienteID` (confirmado por el usuario). |
| `spu_DEL_Propuesta` | `PropuestaID` int, `Status` int OUTPUT | `Status` = ID del registro eliminado | No recibe cliente. La API comprueba la pertenencia (§3). |

Los tipos y columnas exactos se confirman con las consultas de `catalogo-sp.md` §5.

## 3. API (`api/src/modules/propuestas/`)

Todas las rutas exigen sesión, horario válido, cliente activo en la sesión (nunca enviado por el
navegador) y permiso. Mutaciones con protección CSRF.

| Método y ruta | Permiso | Cuerpo / query (zod) | Respuesta |
|---|---|---|---|
| `GET /api/propuestas` | `propuestas.ver` | `producto?` (enum P,T,M,R,A,D,C) | `{ items: Propuesta[], total }` — **sin paginación** (excepción a CLAUDE.md §5.7: pocas propuestas por cliente, decisión del usuario) |
| `GET /api/propuestas/:id` | `propuestas.ver` | `id` entero > 0 | `Propuesta` o 404 si no existe **o no es del cliente activo** |
| `POST /api/propuestas` | `propuestas.editar` | `{ producto, descripcion (1–128) }` | 201 + `Propuesta` |
| `PUT /api/propuestas/:id` | `propuestas.editar` | igual que POST | 200 + `Propuesta` |
| `DELETE /api/propuestas/:id` | `propuestas.eliminar` | — | 204 |

```ts
type Propuesta = { id: number; producto: CodigoProducto; productoNombre: string; descripcion: string; pdf: string | null };
```

- `propuestas.repository.ts`: única capa que llama a los 4 SP con `execProc` y tipos explícitos.
  Los SP no devuelven códigos de error: `Status` es siempre el ID (insertado, modificado o eliminado).
  Un fallo llega como excepción de SQL, se registra en el log y el cliente recibe un 500 genérico.
- `propuestas.service.ts`: comprueba que la propuesta pertenece al cliente activo antes de leer,
  modificar o borrar, buscando el ID en `spu_SEL_PropuestasServicios('', ClienteID)` (pocas filas, sin
  cambiar SP). Si no está, responde 404; arma el nombre del PDF con la regla actual
  (`<producto><ClienteID>_PROPUESTAS_<descripción con espacios cambiados por _>`) al crear y modificar,
  en vez del botón "?"; devuelve el listado completo ordenado. `Status` de `spu_INS_Propuesta` es el ID que se devuelve.
- El catálogo de productos (código → nombre) queda en un solo lugar compartido (`shared/productos.ts`),
  no repetido en cada pantalla.

## 4. Web (`web/src/features/propuestas/`)

| Pieza | Contenido |
|---|---|
| `pages/PropuestasListPage.tsx` (`/propuestas`) | Barra de botones (Nuevo, Buscar F3). `fieldset` "Filtros" con Producto (`Campo` + `Select`, opción "Todos"), Buscar y Limpiar. `Table` con columnas Producto (enlace, negrita), Descripción, PDF; **sin paginador** (se muestran todas); orden por columna en el navegador sobre los datos ya cargados; pie "N propuestas"; estados de carga, vacío y error. El filtro va en la URL (`?producto=T`) para que el botón Atrás funcione. |
| `pages/PropuestaFormPage.tsx` (`/propuestas/nueva`, `/propuestas/:id`) | `GrupoCampos` "Propuesta" con Producto `*` (`Select`), Descripción `*` (`Input`, máx. 128) y PDF (solo lectura). Botones Cancelar, Eliminar (solo al editar, con confirmación en `modal`) y Guardar. Atajos Ctrl+G, Esc. Mensaje con `message.success` al guardar y vuelta al listado. |
| `api/propuestas.api.ts`, `hooks/` | Llamadas a través del cliente HTTP único; `useQuery` para listado y detalle, `useMutation` para guardar y eliminar con invalidación del listado. |
| `schemas/propuesta.schema.ts` | Mismo schema zod que la API (copia hasta decidir §9.4). |

Permisos (decisión del usuario, 2026-12-14):

| Perfil | `propuestas.ver` | `propuestas.editar` | `propuestas.eliminar` |
|---|---|---|---|
| 0 | sí | sí | sí |
| 3 | sí | sí | sí |
| 4 | sí | no | no |
| 1 | no | no | no |

El menú muestra "Propuestas" solo con `propuestas.ver`. Con perfil 4 el formulario se abre en solo
lectura (campos `readOnly`, sin Guardar ni Eliminar) y no aparece "Nuevo". La API rechaza con 403.

## 5. Pruebas

- API: servicio (pertenencia al cliente, traducción de `Status`, nombre del PDF) con unit tests; rutas con
  supertest (401 sin sesión, 403 sin permiso y perfil 4 intentando guardar o eliminar, 404 con ID de otro cliente, 400 con datos inválidos, flujo completo).
- Repositorio contra la BD local de pruebas.
- Web: listado (carga, vacío, error, filtro) y formulario (validación bajo el campo, guardar, eliminar).

## 6. Preguntas para el usuario

Resueltas el 2026-12-14:

1. ~~`Status` de `spu_INS_Propuesta`~~ → devuelve el ID de la propuesta insertada (alta) o el
   `PropuestaID` recibido (modificación).
2. `spu_INS_Propuesta` ya recibe `ClienteID`.
3. ~~Nombre del PDF~~ → se mantiene la regla; la calcula la API al guardar. Es solo texto (sin archivo).
4. ~~Permisos~~ → perfiles 0 y 3 todo; perfil 4 solo consulta; perfil 1 sin acceso (como el menú actual).
5. ~~Paginación~~ → sin paginación: cada cliente tiene pocas propuestas.
6. ~~`Status` de `spu_DEL_Propuesta`~~ → devuelve el ID eliminado. Ningún SP devuelve códigos de error.
7. ~~`ClienteID` en `spu_SEL_Propuesta`/`spu_DEL_Propuesta`~~ → no se cambian los SP (el ID es identity).
   La API comprueba que la propuesta sea del cliente activo usando el listado del cliente.

Sin preguntas pendientes. **Diseño listo para aprobar.**

## 7. Ajustes al implementar (2026-12-14)

- Tipos reales: todos los ID son `numeric` (`sql.Numeric(18, 0)`), no `int`.
- `spu_DEL_Propuesta` **no asigna `@Status`** (siempre NULL). La API no lo usa: antes de eliminar ya comprobó
  que la propuesta existe y es del cliente activo.
- `spu_SEL_Propuesta` no se usa: `spu_SEL_PropuestasServicios('', ClienteID)` trae las mismas columnas y
  sirve a la vez para leer y para comprobar la pertenencia (una consulta en vez de dos).
- El SP no ordena: la API devuelve el listado por `PropuestaID`; el usuario puede ordenar por columna.
- El campo PDF se muestra en solo lectura; la API lo genera al guardar (reemplaza el botón "?").
