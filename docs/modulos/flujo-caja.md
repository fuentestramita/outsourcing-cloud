# Flujo de caja

ASP: `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp` · API: `/api/flujo-caja` · Web: `/flujo-caja` · Script: 022 (EXECUTE) ·
Permisos: `flujoCaja.ver` (0, 3, 4), `flujoCaja.resultados` (0), `flujoCaja.editar` (0, 3)

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| Tablas Valores Servicio / Reembolso y detalle por producto (`spListaClientesFlujo`, `spValoresServicio`, `spValoresReembolso`, `spValoresProducto` P/T/A/M/R) | `GET /api/flujo-caja/reporte` (y `/clientes`) | SP sin cambios; títulos de filas y columnas del ASP; fila "Reingreso" de Reembolso con `ValorNotaria` | Los 7 SP en paralelo (~0,3–0,5 s por año); total general corregido |
| UF del período (`spSelectValorUF`, `spInsertValorUF`) | `PUT /api/flujo-caja/uf` al buscar o exportar | Mismo cálculo: UF grabada del mes o la escrita; mes -1 con "Todos"; detalle con la UF del último mes con datos | — |
| Costos adicionales (`spListaCostosAdicionales`, `spInsertCostoMensual`) | `GET/PUT /api/flujo-caja/costos` | Grilla de 12 meses | Totales en vivo; solo se graban los meses que cambiaron; ids desconocidos → 400 |
| `lstFlujoCajaExcel.asp` | `GET /api/flujo-caja/excel` | Todas las tablas y los costos, una bajo otra | `.xlsx` con celdas combinadas (`enviarExcelTablas`) |

**Fuera de alcance:** gráfico COM `MSGraph.Chart` (el ASP lo creaba sin usarlo); `sp_Meses` (nombres de mes fijos); `lstAjusteCaja.asp` (copia huérfana).

## 2. Decisiones y excepciones

- **Resultados y Excel solo perfil 0**, costos para 0, 3 y 4 (el 4 solo lectura). (2026-12-15, usuario)
- **UF igual que el ASP**, incluido el mes -1 de "Todos". (usuario)
- **Despacho Correo × UF en los cinco productos** (usuario): la pantalla del ASP no lo hacía en Anotación MT y Reingreso; el Excel sí.
- **Total general de Valores Servicio corregido:** el ASP sumaba dos veces la fila Reingreso (no reiniciaba el acumulador).
- **Reporte de todos los clientes**, no del cliente activo.

## 3. Estado y deuda técnica

- **Probado:** 11 pruebas de API y 3 de web; tiempos medidos con solo lectura.
- **Falta validar:** 022 aplicado por Claude en la BD local (2026-12-18); falta la revisión del usuario (grabar UF y costos).
- **Pendiente:** nada propio del módulo.
