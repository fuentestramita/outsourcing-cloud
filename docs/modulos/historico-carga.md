# Histórico de carga

ASP: `lstHistoricoCarga.asp` · API: `GET /api/historico-carga` · Web: `/historico-carga` · Scripts: 007 (`spListaHistoricoCarga_v2`), 008 (índice), 009 (EXECUTE), 010 (digitación) · Permiso: `historicoCarga.ver` (perfiles 0, 1, 3 y 4)

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `spListaHistoricoCarga` | `spListaHistoricoCarga_v2` (paginado en SQL) | Filtros: producto, año, PPU de la entrega, N° operación, N° factura, correlativo de carga 1–6, fechas de carga (sin "hasta" = mismo día) | Devuelve columnas con nombre (el original repetía `PPU` y tenía una columna sin nombre); el cruce con `Maestro` filtra por cliente |
| Listado completo | Página a página, con total | Títulos del ASP ("Fecha Carga", "Nro.Operación", "Nro.Entrega"…) | Año **obligatorio** (por defecto el actual; se quitó "Todos") |
| `prnPPUDV` | `api/src/shared/ppu.ts` | Mismo cálculo del dígito, con sus particularidades | Probado contra `MAESTRO.PPUDV` (38.839 de 38.844 coinciden) |
| `spDigitacion` | `useRegistroDigitacion('historicoCarga')` | Texto "Histórico de Carga" | — |

## 2. Decisiones y excepciones

- **Volumen:** `HistoricoCarga` tiene ~18,8 millones de filas (cliente 2: 8,8 millones solo en 2022). Sin índice por cliente una página tardaba 5 s o más: índice en 008 y año obligatorio.
- **Datos repetidos de 2022:** no se limpian (decisión del usuario).
- **Filtro por cliente en el cruce con `Maestro`:** decisión del usuario (el original no lo hacía).

## 3. Estado y deuda técnica

- **Probado:** scripts aplicados y pantalla probada por el usuario (2026-12-15); pruebas de API y web.
- **Pendiente:** nada propio del módulo.
