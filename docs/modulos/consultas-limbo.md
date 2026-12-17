# Reporte de consultas Limbo

ASP: `lstReporteConsultasLimbo.asp` · API: `GET /api/consultas-limbo?desde=&hasta=` · Web: `/consultas-limbo` · Script: 012 · Permiso: `consultasLimbo.ver` (perfiles 0, 1 y 3)

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `lstReporteConsultasLimbo.asp` + `spListaConsultasCliente` | `GET /api/consultas-limbo` + listado | SP sin cambios; sin fechas = mes actual; columnas Cliente, Fecha, Usuario, Registros obtenidos | La API ordena de la más reciente a la más antigua y pagina (el SP no ordena) |

## 2. Decisiones y excepciones

- **Error del ASP corregido:** mostraba como máximo 5 filas (`ubound` de la dimensión equivocada).
- **Datos:** `trazaLimbo` tiene 13 filas en la copia local, la última de marzo de 2012; el reporte hoy sale vacío. Se migró igual por decisión del usuario.

## 3. Estado y deuda técnica

- **Probado:** scripts aplicados y pantalla probada por el usuario (2026-12-15).
- **Pendiente:** confirmar si Limbo sigue registrando consultas (si no, la pantalla podría retirarse).
