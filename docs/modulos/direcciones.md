# Búsqueda de direcciones

ASP: `lstBuscaDireccion.asp` · API: `GET /api/direcciones?rut=&nroOperacion=` · Web: `/direcciones` · Script: 011 · Permiso: `direcciones.ver` (perfiles 0, 1 y 3)

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `lstBuscaDireccion.asp` + `spTraeDireccionPorRut` | `GET /api/direcciones` + listado | SP sin cambios; direcciones del cliente (P), adquirente (T) y mero tenedor (M, A); títulos del ASP ("Rut", "Razón Social", "Numero", "eMail Contacto") | Se exige RUT o N° de operación (sin filtros el SP devuelve todo `Maestro`); paginación en la API; columna "Producto" agregada |

## 2. Decisiones y excepciones

- **Busca en todos los clientes, como el ASP** (decisión del usuario): el SP no filtra por cliente y la pantalla no exige cliente activo. En la copia local, 41 RUT aparecen en más de un cliente.
- **RUT:** máscara `12.345.678-5`, se envía sin puntos y con guion; se valida el formato pero **no el dígito verificador** (hay registros con el DV mal digitado).
- **Sin registro de digitación:** el ASP no lo hace aquí.

## 3. Estado y deuda técnica

- **Probado:** scripts aplicados y pantalla probada por el usuario (2026-12-15). Medido: por RUT ~0,15 s, por N° de operación ~2,6 s.
- **Pendiente:** si la búsqueda por N° de operación molesta, evaluar un índice (sin pedido por ahora).
