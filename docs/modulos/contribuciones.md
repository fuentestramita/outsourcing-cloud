# Contribuciones

ASP: `contribuciones.asp` · API: `GET /api/contribuciones` y `PUT /api/contribuciones` · Web: `/contribuciones` · Scripts: 036 (`spListaContribuciones_v2`, paginado, y EXECUTE sobre él y sobre `spActualizaContribucion`) · Permisos: `contribuciones.ver` y `contribuciones.editar` (perfiles 0, 1 y 3) · Digitación: no (el ASP no la registra)

> Estado: 🟨 hecho; 036 aplicado y probado en lectura (2026-12-16): igual al original. Pendiente la revisión del usuario (grabar se prueba en la UI). Decisión del usuario (2026-12-16): migrarla igual, aunque en la copia local solo hay datos de 2013 a 2016.

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `spListaContribuciones(@Ano, @TipoCarga)`: el año completo (unas 20 mil filas); rol y subrol sin nombre | `spListaContribuciones_v2(@Ano, @TipoCarga, @Pagina, @TamanoPagina)` | Filtro por año y tipo de carga (`ANUAL` = `'A'`, `CUOTA` = vacío), mismas columnas, rol y subrol separados por el guion | Paginado en SQL con `Total`; `Rol` y `SubRol` con nombre (si no hay guion, el rol completo y subrol vacío, en vez de fallar); orden por comuna, `[rol-final]` e `ID` (el original seguía con los códigos digitados, así que una fila cambiaba de lugar al grabarla) |
| Filtro: año (año actual hasta 2013), ANUAL/CUOTA y rango de filas "Inicio"/"Fin" en bloques de 1000 | `fieldset` Filtros: Año, Tipo Carga, Buscar (F3) y Limpiar; paginador de 25, 50 o 100 filas | Años y tipos del ASP; por defecto, año actual y CUOTA | El rango de filas lo reemplaza la paginación |
| Grilla de cuadros de texto, botón Grabar que graba las filas del rango | Grilla editable (`CeldaTexto`, componente compartido nuevo), Grabar (Ctrl+G) | Títulos y orden de columnas del ASP (`#`, `ID`, `Revisado`, `Region`, `Comuna`, `Comuna ID`, `Cuota`, `Rol`, `Sub Rol`, columna sin título con el enlace "Click", `AP Cod91`…`Cod94`, `Cod02014`…`Cod92011`, `Observaciones`); `ID` y `Revisado` en rojo cuando la fila está revisada ("R") | Graba **solo las filas modificadas** de la página que se muestra; avisa si se cambia de página, filtro o tamaño con cambios sin grabar; máximo 50 caracteres por campo (el largo de la columna) |
| `spActualizaContribucion` por cada fila | El mismo, sin cambios, una llamada por fila modificada | Código vacío → `NULL`; observación vacía → texto vacío, como `chkEmpty` del ASP | `@Status` (OUTPUT obligatorio que el SP nunca asigna) se envía y se ignora |
| Año 2016: no muestra las columnas `Cod0201x`/`Cod9201x` | Igual | Columnas ocultas en 2016 | El ASP, al grabar en 2016, mandaba esas columnas vacías y las dejaba en `NULL`; ahora se graban con el valor que ya tenían |
| Enlace "Click" por fila y botón "Ingresar a TGR" | Igual, en ventana nueva | Misma dirección y parámetros del sitio de la Tesorería (rol, subrol, región y código de comuna de la Tesorería) | `https` en vez de `http`. La columna sin título tiene un nombre solo para lectores de pantalla |
| Página sin `validalogin.asp` | Sesión, horario y permiso en cada petición | — | — |

**Fuera de alcance:** `contribuciones2.asp` y `contribucionesN.asp` (copias; CLAUDE.md §8). El formulario oculto `formCom` que enviaba a `ContribucionesPorRolWEB/listaDeudasReca` solo lo usaba un enlace comentado.

## 2. Decisiones y excepciones

- **Migrar aunque parezca en desuso:** decisión del usuario. En la copia local hay datos solo de 2013 a 2016 (unas 20 mil filas por año) y ninguna pantalla del ASP carga la tabla `Contribuciones`.
- **Perfiles 0, 1 y 3:** `home.asp` muestra la opción en el bloque de esos perfiles. El perfil 4 no la ve.
- **Sin cliente activo:** la tabla no tiene cliente.
- **Grabado no transaccional:** como el ASP, una llamada por fila. Cada llamada graba la fila completa, así que si algo falla a mitad de camino se puede volver a grabar sin riesgo.

## 3. Estado y deuda técnica

- **Probado:** API con BD falsa (401, 403 al perfil 4, perfil 1 sí, página pedida al SP con año, tipo y paginación, valores por defecto del ASP, grabado con vacíos a `NULL` y observación vacía, 400 para filas vacías, campos de más de 50 caracteres, campos faltantes o de más). Web: columnas del ASP, grabar solo lo modificado, 2016 sin las columnas anteriores pero conservando sus valores, sin llamada cuando no hay cambios, lectura de la URL y enlace a la Tesorería. Lint, typecheck y build en verde.
- **Prueba de humo de solo lectura** (BD local, 2026-12-16): para cada año y tipo con datos (2013 cuota, 2014 cuota y anual, 2015 anual, 2016 cuota y anual; 4.224 a 23.208 filas), se leyeron todas las páginas de 100 del `_v2` y se compararon con el original: mismas filas, sin repetidas ni faltantes, y los mismos valores en rol, subrol, comuna, región, código de comuna, cuota, revisado y los 20 campos. Cada página tarda 0,04–0,18 s. Un año sin datos (2020) devuelve 0 filas.
- **Falta:** que el usuario pruebe grabar en la UI.
- **Por verificar:** que las direcciones de la Tesorería sigan funcionando (son las del ASP; el sitio pudo cambiar).
