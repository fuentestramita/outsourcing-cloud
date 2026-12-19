# Claves con hash y Cambio de Clave

ASP: `CambioClave.asp`, `spLogin` · API: `POST /api/auth/login`, `PUT /api/auth/clave` · Web: `/cambio-clave` (enlace "Cambiar Clave" en la barra superior) · Script: 058 · Permisos: cualquier usuario con sesión, solo su propia clave · Digitación: no (el ASP tampoco)

> Estado: 🟨 hecho; script 058 aplicado y las 40 claves de la BD local convertidas y comprobadas (2026-12-18). **Pendiente** que el usuario pruebe el ingreso y el cambio de clave, y la conversión en producción.

## 1. Cómo funciona

- **Tabla nueva `dbo.UserClave`** (`UserID`, `ClaveHash`, `IgnoraMayusculas`, `FechaCambio`). `Users` no cambia: el ASP sigue entrando con `Users.password`.
- **argon2id** con los parámetros mínimos de OWASP (19 MiB, 2 pasadas), con el módulo `crypto` de Node (24.7 o superior), sin dependencias.
- **El hash es portable:** lleva su sal y sus parámetros y no depende de ningún secreto del servidor. Copiado a otra base, sirve igual.
- **Ingreso:** con hash, la API solo compara el hash. Sin hash, valida con `spLogin` y guarda el hash en ese momento: cada usuario se convierte solo la primera vez que entra.
- **Mayúsculas:** `spLogin` no las distingue, así que alguien puede estar escribiendo su clave en minúsculas sin saberlo. Las claves heredadas siguen igual (`IgnoraMayusculas = 1`); las cambiadas en el sistema nuevo son exactas.
- **Horario** y mensaje de error genérico, como antes.

## 2. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| Clave Antigua, Clave Nueva, Confirmar Clave | Igual | Textos y mensajes | Mínimo 8 caracteres (máximo 128) y distinta de la antigua; el ASP no exigía nada |
| `spCambiaClave` de `odbc.asp`: `SELECT`/`UPDATE` concatenado sobre `Users` | `spGuardaClaveHash_v2` | Pide la clave antigua | Guarda solo el hash, en `UserClave`. Máximo 5 intentos fallidos cada 15 minutos |

El SP `spCambiaClave` de la BD es de la Extranet (tabla `LimboLogin`), no de este sistema. Los usuarios de la Extranet son otros y no se tocan.

## 3. Pasar las claves a producción

Primero aplicar el script 058. Después hay tres caminos, que se pueden combinar:

**A. No hacer nada más.** Cada usuario se convierte al entrar por primera vez al sistema nuevo.

**B. Convertir todas en producción (recomendado).** Usa las claves reales de producción. Desde `api/`, con las variables de conexión de producción:

1. Un administrador da el permiso temporal: `ALTER ROLE rol_migra_claves ADD MEMBER [<usuario de la API>];`
2. `npm run claves:migrar` muestra el servidor y cuántas faltan, sin guardar nada.
3. `npm run claves:migrar -- --aplicar` las convierte.
4. Quitar el permiso: `ALTER ROLE rol_migra_claves DROP MEMBER [<usuario de la API>];`

**C. Llevar los hash de otra base.** Sirve si las claves de origen son las correctas, por ejemplo si se cambiaron en ese servidor:

1. En el origen (con el mismo permiso temporal): `npm run claves:migrar -- --exportar C:\carpeta-privada\hash.sql`
2. En el destino: `sqlcmd -S <servidor> -d outsourcing -b -i hash.sql`
3. Borrar el archivo: contiene credenciales. La herramienta no lo escribe dentro del repositorio.

El script exportado solo agrega a usuarios con el mismo `UserID` y `UserName`, y nunca reemplaza un hash que ya exista en el destino. Los tres caminos se pueden repetir.

## 4. Decisiones y límites

- **Mientras convivan los dos sistemas:** una clave cambiada en el sistema nuevo no cambia en el ASP, y una cambiada en el ASP después de la conversión no llega al nuevo.
- **`Users.password` sigue en texto plano** hasta que se apague el ASP. Ese día hay que vaciarla; hasta entonces el riesgo sigue.
- **RUT repetidos:** hay 2 nombres de usuario con dos cuentas y claves distintas. Entra la cuenta cuya clave coincide, como antes.
- Cambiar la clave no cierra las sesiones abiertas en otros equipos: terminan al vencer (`SESSION_IDLE_MINUTES`, `SESSION_MAX_HOURS`).
- No hay "olvidé mi clave" ni creación de usuarios: el ASP tampoco los tiene.

## 5. Estado

- **Pruebas automáticas:** conversión en el primer ingreso, uso exclusivo del hash después, horario, cambio de clave, clave antigua errónea, límite de intentos y la pantalla.
- **BD local (2026-12-18):** 40 usuarios convertidos; los 40 abren con su clave escrita en minúsculas, y el horario coincide con `spLogin` en los 40. Exportar e importar comprobado en una transacción que se deshizo.
- **Permisos:** con un usuario temporal del rol de la API, `spLogin_v2` y `spGuardaClaveHash_v2` se pueden ejecutar; leer las claves en texto plano, `Users` o `UserClave`, no.
