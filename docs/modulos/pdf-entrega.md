# PDF Entrega

ASP: `lstPDFEntrega.asp` · API: `/api/pdf-entrega` · Web: `/pdf-entrega` · Scripts: — (no usa la BD) · Permisos: `pdfEntrega.ver`

## 1. Mapeo ASP → sistema nuevo

| Original (página, acción o SP) | Nuevo (endpoint, pantalla o SP) | Se conserva | Cambia |
|---|---|---|---|
| Filtro Producto, Nro. Entrega y Año proceso; botón "buscar" | `GET /api/pdf-entrega?producto&nroEntrega&ano` y pantalla con `fieldset` Filtros | Mismos productos y orden del combo (sin Despacho Correo); año desde 2008 hasta el actual | La búsqueda queda en la URL; F3 busca |
| Nombre `<producto>E<n°>-<año>.pdf` y `FileExists` en `\\fsrv01\PDFs\<cliente>` | La API arma el mismo nombre y pregunta a `api-file` ([archivos.md](archivos.md)) | Nombre y carpeta del cliente activo | El enlace abre el PDF con URL firmada; nunca se envía el nombre desde el web |
| Enlace "Ver PDF Entrega …" o "No existe PDF de entrega para el cliente …" | Campo de solo lectura "PDF entrega" con enlace (`CampoPdf`), o aviso con el nombre buscado | Mismo mensaje | El aviso dice qué archivo se buscó |
| `spDigitacion` "PDF de Entrega" y `marcaHorario.asp` | `useRegistroDigitacion('pdfEntrega')` | Mismo texto de `Formulario` | — |
| Botón "Salir" | Menú principal | — | No hace falta un botón propio |

**Fuera de alcance:** nada.

## 2. Decisiones y excepciones

- **Año "Todos" no se ofrece** (2026-12-17): en el ASP armaba `PE12--1.pdf`, un nombre que no puede existir. El año es obligatorio.
- **Nro. entrega solo con dígitos (hasta 6):** el ASP llamaba a una validación de teclado que no existe (`txtPPU_KeyPress`), así que aceptaba cualquier texto; el correlativo de entrega es numérico.
- **Perfiles:** `home.asp` muestra la opción a los perfiles 0, 1 y 3 en un menú y al 4 en el otro: todos la tienen.
- El nombre lo arma una sola función (`pdfEntrega` en `archivos.contexto.ts`), que usa también Control de entregas.

## 3. Estado y deuda técnica

- **Probado:** pruebas de la API (enlace, archivo inexistente, filtros inválidos, sin cliente, perfil 4) y del web (búsqueda con F3 en la URL, enlace, aviso, error bajo el campo, lectura de la URL).
- **Falta validar:** revisión del usuario y una prueba con un archivo real cuando `api-file` v2 esté publicado.
- **Pendiente o temporal:** —
