# Reporte Valija

ASP: `lstReporteValija.asp` y `lstReporteValijaPrint.asp` · API: `GET /api/reporte-valija` · Web: `/reporte-valija` y `/reporte-valija/imprimir` · Scripts: 034 (`spListadoValija_v2`, con su EXECUTE) · Permiso: `reporteValija.ver` (perfiles 0 y 3) · Digitación: "Reporte Digitación" (texto del ASP)

> Estado: 🟨 hecho; 034 aplicado y ejecutado sin errores (2026-12-15); falta ver filas reales. Pendiente la revisión del usuario. Decisiones del usuario (2026-12-15): filtrar por el cliente activo; imprimir como el ASP, en una página aparte solo con el listado y el diálogo de impresión del navegador.

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `spListadoValija` (sin parámetros; todos los clientes) | `spListadoValija_v2(@ClienteID)` | Primera Inscripción digitadas en las últimas 24 horas (`FechaDigitado > getdate() - 1`); mismas columnas y cálculos (DE = "TRAMITA", N° de operación o contrato, PRODUCTO "TAG", "PLACAS" o "TAG / PLACAS") | **Solo el cliente activo** (decisión del usuario); orden por fecha de digitación (el original no tenía `ORDER BY`); `MaestroID` para identificar la fila |
| `lstReporteValija.asp`: tabla completa, botones Imprimir y Salir | Pantalla con la tabla completa (sin paginar) y el botón Imprimir arriba | Títulos de columna del ASP: `#`, `FECHA`, `NROVALIJA`, `DE`, `EJECUTIVO`, `SUCURSAL`, `NRO.OPERACION/CONTRATO`, `PPU` (sin dígito, como el ASP), `NRO.PLACAS`, `PRODUCTO`, `CORRELATIVO ENTREGA` | "Salir" lo reemplaza el menú; Imprimir deshabilitado si no hay filas; total de registros bajo la tabla |
| `lstReporteValijaPrint.asp`, abierta con `window.open(..., "popup=yes")`; sin `genBodyIni` (sin logo, usuario ni menú) | Ruta `/reporte-valija/imprimir` fuera del layout común, abierta en ventana aparte | Solo el listado sobre fondo blanco, con los mismos títulos | Abre el diálogo de impresión del navegador (`window.print()`) al cargar los datos (pedido del usuario); hoja horizontal y encabezado repetido en cada página |
| `spDigitacion` en las dos páginas | `useRegistroDigitacion('reporteValija')` en las dos | Texto "Reporte Digitación", copiado así en el ASP; se mantiene a propósito | — |

**Fuera de alcance:** nada.

## 2. Decisiones y excepciones

- **Cliente activo:** el SP original no filtraba por cliente aunque `home.asp` exigía elegir uno antes de abrir el reporte. Decisión del usuario: filtrar por el cliente activo (`_v2`).
- **Sin paginar:** excepción a la regla de listados paginados. Cubre las últimas 24 horas de un solo cliente y la impresión necesita todas las filas, como el ASP.
- **Perfiles 0 y 3:** en `home.asp` la opción está en el bloque de esos perfiles. En el ASP las dos páginas tenían comentado `validalogin.asp`; la API exige sesión, permiso y cliente activo.
- **Página de impresión:** comprueba la sesión (si no hay, lleva al login) y usa el mismo endpoint que la pantalla. Si no hay filas, no abre el diálogo de impresión.

## 3. Estado y deuda técnica

- **Probado:** pruebas de la API con BD falsa (perfiles 0 y 3 sí, 1 no; cliente activo obligatorio y enviado al SP; formato de las columnas) y de la web (columnas del ASP, ventana aparte para imprimir, página de impresión sin layout que llama a `window.print()`, sin impresión cuando no hay filas). Lint, typecheck y build en verde.
- **Prueba de humo de solo lectura** (BD local, 2026-12-15): el SP responde sin errores en 0,09–0,16 s, pero la copia local no tiene Primera Inscripción digitadas en las últimas 24 horas (clientes 1 a 40: 0 filas). La lectura de filas reales (tipos de columnas, PRODUCTO, N° de operación o contrato) queda probada solo con la BD falsa.
- **Falta validar:** en la UI con datos del día (en una BD con digitación reciente), comparar con el ASP filtrando por el mismo cliente, y la impresión en el navegador.
