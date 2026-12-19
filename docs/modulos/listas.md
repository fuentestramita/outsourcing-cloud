# Agregar a las listas de los formularios (botones "?")

ASP: `ajaxInsertValorCombo.asp`, `js/ajax.js` (`openWinFormNewItemCombo`) · API: `POST /api/listas/:lista` · Web: botón "+" junto a la lista, en Primera Inscripción, Transferencia, Alzamiento, Mera Tenencia y Reingreso Mera Tenencia · Scripts: 054 (solo EXECUTE) · Permiso: el `editar` de alguno de los formularios que tienen el botón (perfiles 0, 1 y 3)

## 1. Mapeo ASP → sistema nuevo

| ASP | Nuevo | Conservado | Cambiado |
|---|---|---|---|
| Botón "?" que abre un recuadro con un texto | `CampoLista` (`formulario-producto/`): botón "+" y diálogo "Agregar a …" | Las mismas listas en los mismos formularios; al agregar, el ítem queda elegido | No se pierde lo digitado. Deshabilitado en solo lectura |
| `spCMBInsert` + lo que mande el navegador | Lista blanca de 21 nombres (`listas.config.ts`) | Los mismos SP, sin cambios | El ASP aceptaba cualquier nombre y no revisaba sesión ni perfil |
| Modelo: se agrega a la Marca elegida | Igual, con `marcaId` | — | Sin Marca, el botón está deshabilitado |
| Status -100 (existe) y -200 (error) | 409 con "ya existe en la lista" bajo el campo, y error genérico | — | — |

## 2. Decisiones y excepciones

- **La lista blanca son los botones del ASP.** Quedan fuera `Moneda` y `ValorPrimera`: tienen SP, pero ninguna página los usa.
- **Los montos solo aceptan números.** `spListadoMonto` convierte todos los montos a número: un texto mal escrito dejaba sin listas de montos a todos los usuarios. Valor Tramita y Valor Despacho Correo admiten decimales con coma; los demás son pesos enteros. Se quitan los ceros sobrantes ("0,70" → "0,7") para que el SP reconozca los repetidos.
- **`spInsertValorCombo` definida dos veces en `odbc.asp`:** VBScript usa la última (`valorNombre`). Las dos llaman al mismo SP y ADO pasa los parámetros por posición, así que no había diferencia.
- No hay pantalla para corregir ni borrar ítems; el ASP tampoco la tiene.

## 3. Estado y deuda técnica

- **Probado:** API con BD falsa (6 pruebas) y web (1 prueba: repetido, agregar, elegir y guardar sin perder lo digitado).
- **Falta:** que el usuario agregue un ítem real en la UI (escribe en la BD, en listas compartidas con el ASP).
