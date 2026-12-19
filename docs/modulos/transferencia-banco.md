# Formulario Transferencia a Banco

ASP: `frmTransferenciaBanco.asp` · API: las mismas rutas de [transferencia.md](transferencia.md) en `/api/transferencia-banco` · Web: `/transferencia-banco` y `/transferencia-banco?ppu=X` (menú INTERFACES, y las filas "B" de Productos) · Script: 056 · Permisos: `transferencia.ver`, `transferencia.editar`, `transferencia.eliminar` · Digitación: sí, "Formulario Transferencia" (texto del ASP)

> Estado: 🟨 hecho; Claude aplicó el 056 en la BD local y lo probó en lectura (2026-12-18). **Pendiente la revisión del usuario** (crear, modificar y eliminar escriben en la BD). La copia local no tiene trámites "B".

## 1. Mapeo ASP → sistema nuevo

`frmTransferenciaBanco.asp` es una copia antigua de `frmTransferencia.asp` que guarda trámites con `TipoSolicitudID = 'B'`. Se migra como **el mismo módulo de Transferencia con configuración** (`TRANSFERENCIA_BANCO` en `transferencia.config.ts` y en `tipos.ts` del web). Aquí solo van las diferencias.

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| "buscar": `spTraeDatosTransferenciaBanco` | `spTraeDatosTransferencia_v2` con `@TipoSolicitudID = 'B'` | Sin trámite "B", se llena con la Primera Inscripción de la placa | El original solo encontraba la "B" si la placa tenía además una "T" |
| Título "TRANSFERENCIA A BANCO" | "Transferencia a Banco" o "Nueva Transferencia a Banco" | — | — |
| Valores de una nueva | Igual | Notario 102, Notaria 2000, Transferencia 21.330, Tramita 0,7 (clientes 2 y 5) o 0,75, CAV 1.680 (cliente 2) u 840, Alzamiento marcado, oficina "ALAMEDA". Emisor del documento y Adquirente con los datos del cliente | Un monto que ya no está en la lista de `ValoresCobro` se reemplaza por el primero de la lista, como hacía el navegador. **Hoy pasa con Tramita 0,7** (clientes 2 y 5): no está en la lista y queda en 0, igual que en el ASP |
| Propietario Actual vacío | Se muestra y se guarda con los datos del cliente, también el Complemento | Igual que el ASP | — |
| Adquirente | Lo guardado | Igual que el ASP | — |
| "Guardar": `spInsertTransferenciaBanco` con tipo "B" | `POST` o `PUT /:ppu` | El SP, sin cambios, y el Alzamiento automático en estado 6 | La página del ASP ya no podía guardar: pasa menos argumentos de los que pide la función de `odbc.asp` |
| Casilla "Solicitud de Alzamiento" | Guarda su propio valor | — | El ASP guardaba el de "Solicitud de Transferencia" (error) |
| "Imprimir Solicitud", "Imprimir TGR23", "Impr.Sol.Alzamiento" | `BotonesImpresos` | Los tres de Transferencia | `spDatosImpresoTransferencia_v2` acepta "T" y "B" |
| Cert.L. y Cert.Copec | No se muestran | El ASP no los tiene en este formulario | — |

## 2. Decisiones y excepciones

- **Se migra** aunque su enlace en `home.asp` está comentado (decisión del usuario, 2026-12-18). Tiene opción propia en INTERFACES.
- **Campos que el formulario antiguo no tenía** (Año Filtro, RUT/EC, valija, ejecutivo y sucursal, F88, Fecha Padrón, Multas, documentos extra): se muestran como en Transferencia, porque el SP actual los guarda todos. Las casillas de documentos que no tenía parten sin marcar.
- **No se crea una "B" si el cliente ya tiene una "T" de la patente** (409): `spInsertTransferenciaBanco` sobrescribiría esa "T" y la convertiría en "B". **Por confirmar** si deben convivir; haría falta un `_v2` para guardar.

## 3. Estado y deuda técnica

- **Probado:** API con BD falsa (abrir, valores de una nueva, crear, modificar y eliminar solo "B", rechazo sobre una "T"). Web: abrir, botones, digitación y guardar.
- **Prueba de solo lectura** (BD local, 2026-12-18): el 056 devuelve lo mismo que 046 y 049 para 80 placas (60 con "T" y 20 con solo Primera Inscripción). Como usuario de la API, 15 placas con solo Primera Inscripción llenan una "B" nueva y 15 con "T" no aparecen como "B".
- **Falta** la revisión del usuario creando, modificando y eliminando una, y las impresiones.
