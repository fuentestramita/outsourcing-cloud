# Avalúo fiscal

ASP: `lstAvaluoFiscal.asp` · API: `GET /api/avaluo-fiscal`, `GET /api/avaluo-fiscal/excel` · Web: `/avaluo-fiscal` · Scripts: 013, 010 · Permiso: `avaluoFiscal.ver` (perfiles 0, 1 y 3)

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `lstAvaluoFiscal.asp` escribía un texto con tabulaciones `.xls` en la carpeta `AvaluoFiscal` del sitio y mostraba el enlace | `GET /api/avaluo-fiscal/excel`: `.xlsx` real en streaming, sin disco | Encabezados del archivo del ASP (`PPU`, `Nro.Operacion`, `Avaluo Fiscal`, `Tasa`, `Derecho Municipal`); tasa fija 1,5 del SP | Archivo `AvaluoFiscal<aaaammdd>.xlsx` (fecha de Chile); exige sesión |
| — | `GET /api/avaluo-fiscal` | — | Listado paginado nuevo para ver los datos antes de exportar; orden por PPU (el SP no ordena) |
| `spDigitacion` | `useRegistroDigitacion('avaluoFiscal')` | Texto "Excel Avaluo Fiscal" | — |

## 2. Decisiones y excepciones

- **Seguridad:** el archivo del ASP quedaba descargable sin sesión por cualquiera que conociera el nombre; ahora se genera por petición y no se guarda.
- **`exceljs`:** dependencias con avisos de seguridad; `unzipper` y `uuid` forzados con `overrides`; quedan 5 avisos moderados de `glob` que no afectan la escritura.

## 3. Estado y deuda técnica

- **Probado:** scripts aplicados y pantalla probada por el usuario (2026-12-15). ~20.000 filas y ~0,1 s para el cliente 2.
- **Pendiente:** revisar los avisos de `exceljs` al actualizar dependencias.
