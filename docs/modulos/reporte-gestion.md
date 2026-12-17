# Reporte de Gestión

ASP: `lstReporteGestion.asp` · API: `GET /api/reporte-gestion` · Web: `/reporte-gestion` · Scripts: 031 (EXECUTE sobre `spuSelInformeGestion`, sin cambios en el SP) · Permiso: `reporteGestion.ver` (solo perfil 0) · Digitación: "Reporte de Entregas" (texto del ASP)

> Estado: 🟨 hecho; 031 aplicado y probado en lectura (2026-12-15). Pendiente la revisión del usuario. Decisiones del usuario (2026-12-15): tablas y un gráfico por producto, también para Transferencia; el año "Todos" se deja como en el ASP.

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `spuSelInformeGestion(TipoProducto, ClienteID, AnoProceso, Mes)`, una llamada por producto | El mismo SP; con "Todos" la API llama a los cuatro productos en paralelo | Conteos por mes: Solicitadas Banco, Entregadas, Aceptadas, Ingresadas, Rechazadas, Reparos. Primera Inscripción y Alzamiento por `FechaRecepcionBanco`, Mera Tenencia por `FechaIngresoRNVM` | Meses ordenados en la API (el SP no tiene `ORDER BY`); productos sin filas no se muestran |
| Tablas HTML por producto | `Table` de Ant Design por producto, sin paginar (máximo 12 meses) | Títulos de la primera columna: "1° Inscripción", "Anotación MT", "Transferencias", "Alzamiento"; columnas del ASP; fila "Total" | — |
| Transferencia: por mes, fila del mes (suma), "A Banco" (TB) y "A Cliente" (TC) | Igual | Las tres filas por mes | **Se agrega la fila "Total"** (el ASP no la tenía) |
| Gráficos por producto (Primera Inscripción, Mera Tenencia y Alzamiento) | Gráfico de barras horizontales con los totales, junto a cada tabla, en HTML/CSS (sin librería de gráficos) | Un gráfico por producto | **Se agrega el de Transferencia**; el de Alzamiento se titulaba "Primera Inscripción" en el ASP (error), ahora "Alzamiento" |
| Filtros: Tipo Producto, Año Proceso, Mes; botones buscar y Salir | Fieldset "Filtros" y Buscar (F3) | Mismas opciones: Todos y los cuatro productos; años del actual a 2008 y "Todos"; Todos y los doce meses | Filtros en la URL; "Salir" lo reemplaza el menú |
| `spDigitacion` | `useRegistroDigitacion('reporteGestion')` | Texto "Reporte de Entregas", copiado así en el ASP; se mantiene a propósito | — |

**Fuera de alcance:** `onUnload="HoraCierre()"` del ASP llama a una función que no existe; no hace nada y no se migra.

## 2. Decisiones y excepciones

- **Solo perfil 0:** en `home.asp` la opción está solo en el bloque del perfil 0.
- **Año "Todos" no devuelve datos:** el SP compara `year(fecha) = -1`. Se deja igual que el ASP (decisión del usuario); la pantalla muestra "No hay solicitudes para los filtros seleccionados".
- **Segundo conjunto de resultados:** para P y A el SP también ejecuta la rama de Mera Tenencia (su `IF / ELSE`) y devuelve un segundo conjunto; se usa solo el primero, como el ASP.
- **Meses de Transferencia:** salen solo de la parte "A Cliente" (TC), a la que se une "A Banco" (TB) con `left join`, como en el SP. Un mes con solo envíos a banco no aparece.
- **Estados contados por el SP:** Aceptadas = 1, Ingresadas = 2, Rechazadas = 3, Reparos = 20 o 5 con N° de operación o PPU.
- **Gráfico:** una sola serie en el color de acento (`#1f5fbf`, validado), barras de 16 px, valor en texto junto a cada barra y detalle al pasar el mouse. La tabla de al lado es la vista de datos accesible.

## 3. Estado y deuda técnica

- **Probado:** pruebas de la API con BD falsa (solo perfil 0, una llamada por producto con "Todos", "Todos" = -1 en año y mes, suma de Transferencia, meses ordenados, productos vacíos omitidos, validaciones) y de la web (tabla y gráfico por producto con los títulos del ASP, filas de Transferencia, sin datos, filtros en la URL). Lint, typecheck y build en verde.
- **Prueba de humo de solo lectura** (BD local, cliente 2, 2026-12-15): los cuatro productos en paralelo en 0,56–0,72 s (2022, 2024, 2025); un producto 0,03–0,55 s. Meses ordenados, totales iguales a la suma de los meses y, en Transferencia, cada mes igual a "A Banco" + "A Cliente". Año actual y año "Todos" sin datos (el primero porque la copia local no tiene 2026; el segundo, como el ASP).
- **Falta validar:** comparar las cifras con el ASP en la UI.
