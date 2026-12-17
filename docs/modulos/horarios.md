# Horarios de Acceso

ASP: `horariosUsuarios.asp` · API: `GET /api/horarios` y `PUT /api/horarios/:id` · Web: `/horarios` · Scripts: 035 (`spListaHorariosUsuarios_v2` y EXECUTE sobre él y sobre `spUpdateHorarios`) · Permisos: `horarios.ver` y `horarios.editar` (solo perfil 0) · Digitación: no (el ASP no la registra)

> Estado: 🟨 hecho; 035 aplicado y probado en lectura (2026-12-16). Pendiente la revisión del usuario (guardar un horario se prueba en la UI).

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `spListaHorariosUsuarios` (horas como columnas sin nombre) | `spListaHorariosUsuarios_v2` | Usuarios habilitados (`Habilitado = 1`), mismas columnas, horas `hh:mi:ss` (estilo 108) | Las horas se llaman `HoraInicio` y `HoraFin` (sin nombre, el driver las junta en una sola columna); orden por nombre (el original no tenía `ORDER BY`) |
| `spUpdateHorarios` | El mismo, sin cambios | `UsuarioID`, `HoraInicio`, `HoraFin` (`hh:mm:ss`) y `Dias` (7 caracteres `1`/`0`, lunes primero) | La API solo acepta usuarios que estén en el listado (habilitados): el SP actualiza cualquier `UserID`. `@Status` es OUTPUT obligatorio que el SP nunca asigna: se envía y se ignora |
| Lista de usuarios (muestra el nombre) | `CampoSelect` con búsqueda | Muestra el nombre; al elegir un usuario se cargan sus días y horas (`cambiaUsuario()`) | Se puede escribir para filtrar |
| Casillas Lunes a Domingo | `CampoCasillas` (nuevo componente compartido, grupo con etiqueta a la izquierda) | Mismos textos ("Miercoles", "Sabado" sin tilde, como el ASP) | — |
| Listas "Horadio" y "Hasta": cada media hora; "Hasta" agrega `23:59:59` | "Hora Inicio" y "Hora Fin" | Mismas opciones | Si el usuario tiene guardada una hora que no es media hora exacta, se agrega a la lista para no cambiarla al guardar (el ASP dejaba seleccionada la hora del usuario anterior) |
| Botones Grabar y Salir | Guardar (Ctrl+G) y Salir (Esc), arriba y abajo | — | Mensaje de éxito o error; aviso si se sale con cambios sin guardar |

**Fuera de alcance:** nada.

## 2. Decisiones y excepciones

- **Solo perfil 0:** `home.asp` muestra la opción solo a ese perfil. La API lo exige en las dos rutas.
- **Sin cliente activo:** los horarios son de los usuarios, no de un cliente.
- **Sin reglas nuevas:** como el ASP, no se valida que la hora de fin sea posterior a la de inicio ni que haya al menos un día marcado (sin días, el usuario no puede ingresar: la pantalla lo avisa en la ayuda del campo). Si se quiere validar, es una regla de negocio que debe decidir el usuario.
- **Efecto inmediato:** la API revisa el horario en cada petición (`spValidaHorario`), así que un cambio vale desde la siguiente petición del usuario afectado.

## 3. Estado y deuda técnica

- **Probado:** API con BD falsa (401, 403 al perfil 3 en las dos rutas, listado con días como booleanos y usuario sin horario, guardado con el formato del SP, 404 para un usuario no habilitado, 400 para horas inválidas, días incompletos o campos de más). Web: elegir un usuario muestra sus días y horas, guardar envía el cambio, usuario obligatorio, error de carga y opciones de hora. Lint, typecheck y build en verde.
- **Prueba de humo de solo lectura** (BD local, 2026-12-16): `spListaHorariosUsuarios_v2` responde en 0,06 s con los 10 usuarios habilitados; mismas horas que el original para todos; formato `hh:mm:ss`, ordenado por nombre. Una hora de fin guardada (`23:59:00`) no está entre las opciones del ASP: la pantalla la agrega a la lista. Hay usuarios con `00:00:00` a `00:00:00` (en la práctica sin acceso, porque `spLogin` y `spValidaHorario` comparan con `BETWEEN` y no contemplan horarios que crucen la medianoche); se muestran tal cual.
- **Falta:** que el usuario pruebe guardar en la UI (comparando con el ASP).
