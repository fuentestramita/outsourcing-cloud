# Liquidaciones y Facturas (bloque `documentos-periodo`)

ASP: `lstLiquidaciones.asp`, `frmLiquidaciones.asp`, `lstCargaFacturas.asp`, `frmCargaFacturas.asp` · API: `/api/liquidaciones`,
`/api/facturas` · Web: `/liquidaciones`, `/facturas` · Script: 006 · Permisos: `liquidaciones.*`, `facturas.*`

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `lst*.asp` (`spu_SEL_Liquidaciones`, `spu_SEL_FacturasEmitidas`) | `GET /api/{liquidaciones,facturas}` | Filtros producto, mes, año, correlativo (y N° factura); títulos "Tipo Producto", "Mes", "Año", "Nro.Factura" | Orden y paginación en la API |
| `frm*.asp` (`spu_INS_*`, `spu_DEL_*`) | `GET/POST/DELETE /api/.../:id` + formulario | Correlativos como texto libre; botones "Agregar liquidación/factura" | N° factura obligatorio y limitado a letras, números y guion (forma parte del nombre del PDF) |
| Botón "?" que arma el nombre del PDF | La API arma el nombre al guardar (`P2_Liquidacion_062013`, `P2062013_520`) | Mismo formato | Ya no lo decide el navegador |
| Ícono PDF del listado (`FileExists` en `DOCUMENTOS BANCO\<PDF>.pdf`) | Enlace `<PDF>.pdf` en la columna PDF (`enlacePdf` de cada fila, `EnlacePdf`) | Misma carpeta y nombre; enlace solo si el archivo existe | Una consulta a `api-file` por página ([archivos.md](archivos.md)); se abre en otra pestaña |

## 2. Decisiones y excepciones

- **Perfil 4 solo consulta** (2026-12-14, usuario), aunque el ASP no distinguía perfil en estas páginas.
- **Filtro de correlativo del SP** busca `"n,"` dentro del texto: no encuentra números escritos como rango ("116 a la 142"). Se mantiene igual que el ASP.
- **Pertenencia:** `spu_INS_Liquidacion` no filtra por cliente y `spu_DEL_*` no asignan `@Status`; la API comprueba el registro en el listado del cliente.

## 3. Estado y deuda técnica

- **Probado:** pruebas de API y web; volumen local ~170 y ~330 registros por cliente.
- **Falta validar:** revisión del usuario.
- **Pendiente:** probar la descarga con un archivo real cuando `api-file` v2 esté publicado.
