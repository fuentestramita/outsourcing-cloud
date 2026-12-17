# Reporte de Digitación

ASP: `lstReporteDigitacion.asp` · API: `GET /api/reporte-digitacion` · Web: `/reporte-digitacion` · Scripts: 032 (EXECUTE sobre el original, solo para comparar), 033 (`spListaDiasDigitacion_v2`, paginado, con su EXECUTE) · Permiso: `reporteDigitacion.ver` (solo perfil 0) · Digitación: "Reporte Digitación"

> Estado: 🟨 hecho; 032 y 033 aplicados; el `_v2` comparado con el original (2026-12-15). Pendiente la revisión del usuario.

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `spListaDiasDigitacion(FechaInicio, FechaFin)`, llamado concatenando texto | `spListaDiasDigitacion_v2`, parametrizado | Mismo filtro (sesiones con duración, día de inicio y de fin, estilo 103), misma agrupación y mismo orden (usuario, día como texto, hora, pantalla); lectura `READ UNCOMMITTED` como el original | Paginado en SQL con `Total`; el filtro de fechas se escribe como rango de fecha y hora (mismas filas, sin convertir cada fila a texto); `HostName` desempata el orden |
| Tabla completa sin paginar | Página a página (25, 50 o 100), con "Mostrando X–Y de N" | Columnas y títulos del ASP: `#`, `Usuario`, `Formulario`, `Tiempo` (hh:mm), `Fecha Hora Inicio`, `Equipo` | El `#` sigue la numeración de la lista completa |
| Filtro Fecha Inicio / Fecha Fin; botones Filtrar y Salir | Fieldset "Filtros", Buscar (F3) y Limpiar | Por defecto, del primer al último día del mes en curso | Fechas obligatorias y validadas; filtros en la URL; "Salir" lo reemplaza el menú |
| `spDigitacion` | `useRegistroDigitacion('reporteDigitacion')` | Texto "Reporte Digitación" | — |

**Fuera de alcance:** nada.

## 2. Decisiones y excepciones

- **Solo perfil 0:** en `home.asp` la opción está solo en el bloque del perfil 0. En el ASP la página tenía comentado `validalogin.asp` (cualquiera con la URL podía abrirla); la API exige sesión y permiso.
- **No depende del cliente activo:** el reporte abarca a todos los usuarios, igual que el ASP; la API no exige cliente.
- **Paginado en SQL (`_v2`):** medido con el original en la BD local: un mes 1.600–2.200 filas (0,4 s), un año 25.895 (0,64 s) y 2008 a hoy 499.778 (5,4 s). Con el original la API tendría que cargar todo el rango en memoria por cada página; por eso el `_v2`.
- **Sin validación de rango:** si Fecha Inicio es posterior a Fecha Fin, el listado sale vacío, como en el ASP.

## 3. Estado y deuda técnica

- **Probado:** pruebas de la API con BD falsa (solo perfil 0, sin cliente activo, mes en curso por defecto incluido febrero bisiesto, paginación y numeración, formato de tiempo y fecha, validación) y de la web (columnas del ASP, mes en curso, fechas en la URL). Lint, typecheck y build en verde.
- **Prueba de humo con el original** (BD local, 2026-12-15): mes en curso 9 filas; marzo 2025 (día mayor que 12) 1.664; junio 2024 2.199 (página 3 de 100 numerada 201–300); rango invertido 0 filas, como el ASP. Formato de Tiempo y Fecha Hora Inicio correcto en todas las filas.
- **`_v2` comparado con el original** (BD local, 2026-12-15), recorriendo todas las páginas de 100: marzo 2025 (1.664 filas), junio 2024 (2.199) y el mes en curso (10) traen las mismas filas y en el mismo orden. Una página tarda 0,06–0,07 s (el original, 0,4 s por el rango completo); un año 0,28 s. **2008 a hoy sigue tardando 4,9 s** (499.779 filas): el SP agrupa todo el rango para contar el total. Se acepta: es un caso raro y ya no carga las filas en la API.
- **Falta validar:** revisión del usuario en la UI.
