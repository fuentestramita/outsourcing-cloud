# CLAUDE.md — Migración "tramita / outsourcing" (ASP 3.0 → Node + React)

Este archivo se lee al iniciar cada sesión. Es la fuente de verdad de las decisiones
de arquitectura. Si algo aquí contradice una petición, pregunta antes de seguir.
El avance se registra en `MIGRACION.md`.

## 1. Objetivo

Reemplazar el sistema ASP 3.0 (VBScript) por una API en Node + TypeScript y un
frontend en React + TypeScript, **siguiendo las mejores prácticas actuales de cada
tecnología, no replicando el estilo del código antiguo**. La lógica de negocio
vive en SQL Server y se conserva.

## 2. Sistema origen (solo lectura)

- Ruta del ASP: `D:\ARCHIVOS\PROYECTOS\TRAMITA\outsourcing` (carpeta `outsourcing`). **No modificar.**
- ~121 archivos `.asp` en la raíz. Prefijos: `frm*` (formularios), `lst*`
  (listados), `vw*` (vistas/exportaciones), `print*`, `carga*` (importaciones),
  `ajax*` (endpoints auxiliares), `Certificado*`.
- `common/`: includes compartidos (`general.asp` conexión y layout,
  `header.asp`, `footer.asp`, `validalogin.asp`, `menu.asp`, `paginamiento.asp`,
  `utilidades.asp`, `fpdf.asp`, `constantes.asp`). `generales.js` es JS de cliente.
- `odbc.asp`: capa de datos. ~181 funciones `spXxx`, una por procedimiento
  almacenado. **Es el catálogo de qué SP existe, con qué parámetros y tipos.**
- Carpetas de apoyo (ignorar salvo que se pida): `Documentacion`, `REQUERIMIENTOS`,
  `SQLs`, `DVD`, `SPIEV`, `ExportaLimbo`, `Registro`, `prett_mayo.xls_archivos`.
- Proyecto de referencia `<RUTA_EXTRANET>` (ASP.NET WebForms, misma BD): **solo
  lectura**, para consultar cómo se llaman los SP. No copiar sus patrones.

## 3. Base de datos (SQL Server)

- **No modificar tablas ni SP existentes.** Los comparten el ASP viejo y la Extranet.
  Si hace falta un cambio, crear un SP nuevo con sufijo `_v2` y avisar.
- La API solo ejecuta procedimientos almacenados. Sin SQL embebido en el código.
- Hay ~21 funciones en `odbc.asp` que arman la llamada concatenando texto y una
  (`spCambiaClave`) que hace `SELECT/UPDATE` directo sobre `Users`. En la API
  **todo va parametrizado**; la lógica de `spCambiaClave` requiere un SP nuevo.
- Usuario de BD de la API: solo `EXECUTE` sobre los SP necesarios.
- Credenciales: nunca en el código. Variables de entorno (`.env` fuera de Git).
  La clave actual aparece en `general.asp`: **debe rotarse antes de publicar**.
- **Scripts nuevos en la BD local (autorizado por el usuario, 2026-12-16):** Claude escribe el
  script numerado en `db/scripts/` y **lo aplica él mismo en la BD local de desarrollo**
  (`localhost\SQLEXPRESS`, base `outsourcing`, autenticación de Windows), y luego hace la prueba
  de humo sin esperar al usuario. Comando: `sqlcmd -S "localhost\SQLEXPRESS" -E -C -d outsourcing -b -i <script>`.
  Límites: solo esa instancia local (comprobar antes `@@SERVERNAME` y que sea Express);
  **nunca** otro servidor, pruebas ni producción; solo scripts del repositorio, ya escritos y
  repetibles (`CREATE OR ALTER`, `GRANT`). Siguen prohibidos los cambios a tablas y SP existentes:
  si hace falta, crear un `_v2`, como siempre. Al terminar, avisar al usuario qué script se aplicó.
- **Fechas:** los SP reciben `dd/mm/aaaa` como `varchar(10)` y convierten internamente.

## 4. Estructura

```
/
├── api/    Node + TypeScript (proyecto independiente)
├── web/    React + Vite + TypeScript (proyecto independiente)
├── db/     scripts SQL versionados (db/scripts/) y datos de prueba anonimizados
├── docker-compose.yml   solo para desarrollo (SQL Server local)
├── CLAUDE.md
└── MIGRACION.md
```

Dos `package.json`, sin acoplamiento. En desarrollo, Vite hace proxy de `/api` a la API.

## 4.1 Nube y despliegue (decidido: Azure, con API y web separadas)

**Por ahora todo se desarrolla y prueba en local.** El destino final es Azure: el código no
debe depender de nada local que no tenga equivalente allí (sin disco local, sin servicios de
Windows, configuración solo por variables). Equivalentes previstos: secretos en Key Vault,
archivos en Blob Storage (privado, con SAS de corta duración), logs en Azure Monitor. Los
servicios concretos se eligen al momento de desplegar.

- **Dos unidades de despliegue independientes**, cada una con su pipeline de CI/CD,
  su versión y sus entornos (desarrollo, pruebas, producción). Un cambio en `web/`
  no redespliega `api/`, y al revés.
- **`web/`:** `npm run build` genera archivos estáticos que se publican en hosting
  estático con CDN. SPA con redirección de rutas a `index.html`, HTTPS, cabeceras
  de seguridad y caché largo para los archivos con hash.
- **`api/`:** empaquetada como **contenedor** (Dockerfile multi-etapa, usuario no
  root, imagen mínima) en un servicio administrado de contenedores o similar.
- **API sin estado:** nada en memoria que deba sobrevivir (sesiones, cachés
  críticos) y nada escrito en disco local. Debe poder correr con varias instancias
  y reiniciarse en cualquier momento, con cierre ordenado (`SIGTERM`).
- **Configuración y secretos** solo por variables de entorno inyectadas por la
  plataforma o un gestor de secretos. Ninguna credencial en la imagen ni en Git.
  `.env.example` documenta las variables y el arranque falla si falta alguna.
- **Salud:** `GET /health` (proceso vivo) y `GET /ready` (BD accesible) para el balanceador.
- **Logs** a la salida estándar en JSON (pino), recolectados por la plataforma.
  Alertas básicas: errores 5xx, latencia y conexiones a la BD.
- **Archivos:** lo que hoy va a `temporal`, las subidas y las exportaciones no
  pueden vivir en el disco de la API. Usar almacenamiento de objetos, privado, con
  URLs firmadas de corta duración o descarga a través de la API.
- **Base de datos:** hoy el ASP se conecta a `Server=(local)`, es decir, SQL Server
  está en el mismo servidor que IIS. La API en la nube debe llegar a la BD con
  conexión **cifrada** (`encrypt=true`), acceso restringido por firewall o red
  privada y **sin exponerla a internet**. Cómo llegar a la BD (migrarla o usar
  VPN o túnel) es la decisión pendiente más importante (§9).
- **Dominio y cookies:** web y API como **subdominios del mismo dominio**
  (`app.<dominio>` y `api.<dominio>`), o bajo un mismo dominio con `/api` mediante
  un proxy inverso. Así la cookie de sesión es del mismo sitio. CORS con **lista
  blanca explícita** del origen del web y `credentials: true`; nunca `*`.
- **Detrás de proxy:** configurar `trust proxy` para que el rate limit y los logs
  vean la IP real. HTTPS se termina en el balanceador y las cookies son `Secure`.
- **Entornos separados**, cada uno con su BD y sus secretos. Nunca probar contra producción.
- **Infraestructura como código** (Bicep o Terraform) al preparar el despliegue en Azure.
- **Windows:** los componentes COM/ActiveX de la carpeta `DLL` no corren en
  contenedores Linux. Hay que reemplazarlos, no migrarlos.

## 4.2 Desarrollo local (la BD migrará a la nube más adelante)

- **BD local:** SQL Server Developer o Express, o un contenedor definido en
  `docker-compose.yml` (solo para desarrollo). La clave del administrador sale de
  `.env`, que no se versiona; `.env.example` sí.
- **Datos:** restaurar un respaldo de `outsourcing` **anonimizado** (RUT, nombres,
  direcciones, correos y teléfonos). Prohibido subir respaldos o datos reales al
  repositorio, a chats o a servicios externos. Verificar la versión de SQL Server
  de producción antes de restaurar.
- **Usuario de la API en local:** solo `EXECUTE` sobre los SP necesarios. La API
  nunca usa `sa` ni el dueño de la base.
- **Cambios en la BD** (SP `_v2`, índices, etc.): siempre como scripts SQL
  numerados y repetibles en `db/scripts/` (`001_descripcion.sql`), con una línea que
  diga qué hacen. Nunca cambios manuales sin script: los mismos scripts se aplican
  luego en la BD de la nube.
- **Mismo código en local y en la nube:** la conexión sale solo de variables de entorno:
  **`CONECTION_STRING`** (cadena completa, la que usa Azure; también se lee con los prefijos
  `SQLAZURECONNSTR_`, `SQLCONNSTR_` y `CUSTOMCONNSTR_` de App Service) o, si no está, `DB_SERVER`,
  `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_ENCRYPT`, `DB_TRUST_SERVER_CERT`. El nombre se escribe
  con una sola N, igual que en Azure. `TrustServerCertificate=True` solo en local, nunca en la
  nube (el arranque lo rechaza en producción).
- **Scripts:** `npm run dev` en `api/` y en `web/`; Vite hace proxy de `/api`.
  Las pruebas de integración usan una BD de pruebas local, nunca la de producción.

## 5. Backend (`api/`) — buenas prácticas

**Stack:** Node.js LTS activo, TypeScript en modo `strict`, Express 5, `mssql`,
`zod` (validación), `jose` o `jsonwebtoken` (JWT), `helmet`, `cors`,
`express-rate-limit`, `pino` (logs), `dotenv`/validación de entorno con `zod`,
`vitest` + `supertest` (pruebas), ESLint + Prettier.

**Estructura por módulo (feature), no por tipo técnico:**

```
api/src/
├── app.ts / server.ts        # app separada de listen() para poder probar
├── config/                   # env validado con zod, falla al arrancar si falta algo
├── db/                       # pool único, helper execProc<T>() tipado
├── middleware/               # auth, permisos, horario, validate, errorHandler
├── modules/<modulo>/
│   ├── <modulo>.routes.ts    # solo define rutas y middlewares
│   ├── <modulo>.controller.ts# traduce HTTP ↔ servicio, sin lógica
│   ├── <modulo>.service.ts   # reglas, orquesta llamadas a repositorio
│   ├── <modulo>.repository.ts# única capa que llama a los SP
│   └── <modulo>.schemas.ts   # schemas zod + tipos inferidos
└── shared/                   # errores, utilidades, tipos
```

**Reglas:**

1. **Un pool de conexiones** (`mssql.ConnectionPool`) creado al inicio y reutilizado.
2. **Un único helper** `execProc(nombre, params, outputs?)` que usa `.input()` /
   `.output()` con tipos explícitos (`sql.VarChar(50)`, `sql.Int`…). Los tipos
   salen de `odbc.asp` (`adInteger` → `sql.Int`, `adVarchar,50` → `sql.VarChar(50)`).
   Prohibido concatenar valores en un comando.
3. **Validar toda entrada con zod** (body, query, params) en un middleware antes
   del controlador. Rechazar con 400 y mensaje claro. No confiar en el tamaño o
   formato que "ya valida el formulario".
4. **Errores:** clases de error propias (`AppError`, `NotFoundError`,
   `ValidationError`, `ForbiddenError`) y un `errorHandler` central. Nunca
   devolver mensajes SQL ni stack traces al cliente; se registran en el log.
5. **Parámetro `Status` (OUTPUT)** de los SP: interpretarlo en el repositorio y
   traducirlo a errores de dominio o a un resultado tipado. No pasarlo crudo al frontend.
6. **Respuestas JSON consistentes** y objetos con nombres, no arrays por posición.
   Los `getRows()` por índice de columna (`cnsColUserID=0`) se reemplazan por
   interfaces tipadas con nombres de campo.
7. **Listados:** paginación en servidor (`page`, `pageSize` con máximo),
   nunca devolver tablas completas.
8. **Async/await** siempre, sin callbacks. Los errores de handlers async llegan
   al `errorHandler` (Express 5 lo hace nativo).
9. **Logs estructurados** (pino) con id de request; sin contraseñas ni tokens.
10. **Pruebas:** servicios con unit tests; rutas críticas (login, permisos) con
    supertest. Todo SP nuevo del repositorio se prueba contra una BD de pruebas.
11. **Subida de archivos** (`carga*`, `upload*`): `multer` con límite de tamaño,
    lista blanca de tipos MIME y extensión, nombre generado por el servidor.
    Los archivos se guardan en almacenamiento de objetos privado, no en el
    disco de la API (§4.1).
12. **Excel / Word / PDF:** generar en el servidor con librerías (`exceljs`,
    `docx`, `pdfkit` o `pdf-lib`), con streaming para archivos grandes. No
    reproducir el truco de ASP de emitir HTML con cabecera de Excel.

## 6. Autenticación y autorización

Cómo funciona hoy (verificado en el código):

- Login: `spLogin(usuario, clave)` devuelve `UserID, password, UserName, Nombre,
  Perfil` solo si usuario y clave coinciden **y** la hora y el día están dentro
  del horario del usuario (`HoraInicio/HoraFin/DiasSemana`). Fuera de horario
  el error es el mismo que clave incorrecta.
- Cada página protegida revisa la sesión y llama a `spValidaHorario(UserID)`.
  **La API debe comprobar el horario en cada petición autenticada** (middleware).
- Los permisos se deciden con `Session("PerfilUsuario")` (valores vistos: 0, 1,
  3, 4) y con listas fijas de `UserID` en `home.asp`.
- `Session("ClienteID")` se fija con lo que envía el navegador, sin validar
  que el usuario pueda acceder a ese cliente.

Cómo debe quedar:

1. **Login** `POST /api/auth/login`: validar con zod, rate limit estricto por IP
   y usuario, mensaje genérico de error, registrar `spInsertUserTrace`.
2. **Sesión:** JWT de corta duración en **cookie `httpOnly`, `Secure`,
   `SameSite=Lax` o `Strict`**, o sesión de servidor. Nunca `localStorage`.
   Al usar cookies, proteger mutaciones contra CSRF (cabecera personalizada o token).
   Con web y API en hosts distintos (§4.1), la cookie va con `Domain` del dominio
   común, `SameSite=Lax` y el cliente envía `credentials: 'include'`.
3. **Autorización en el servidor, en cada endpoint.** Un solo módulo
   `permissions` traduce `Perfil` a permisos con nombre (`solicitudes.crear`).
   Reemplazar las listas fijas de `UserID` por perfiles o permisos en BD (decisión pendiente).
4. **Cliente activo:** al seleccionarlo, validar en el servidor que el usuario
   tiene acceso (confirmar con el SP existente) y guardarlo en el token o la sesión de servidor.
5. **Redirecciones:** nunca redirigir a una URL que llegue del cliente
   (`argForm` en `home.asp`). Usar identificadores de pantalla de una lista blanca.
6. **Contraseñas:** hoy se comparan en texto plano (`Password=@Clave`) y
   `Clave` es `varchar(20)`. El sistema nuevo debe usar hash (argon2id o bcrypt).
   Requiere SP nuevos y un plan de migración de claves coordinado con el ASP y
   la Extranet. **No inventar el cambio: queda como decisión pendiente (§9).**

## 7. Frontend (`web/`) — buenas prácticas

**Stack:** React (versión estable actual), TypeScript `strict`, Vite, React Router,
TanStack Query (datos del servidor), React Hook Form + zod (formularios),
Vitest + React Testing Library, ESLint + Prettier. Librería de UI: **Ant Design**
(versión estable actual, `antd` + `@ant-design/icons`), ver §7.2.

**Estructura por feature:**

```
web/src/
├── app/            # router, providers, layout
├── features/<modulo>/{api,components,hooks,pages,schemas,types}
├── shared/{components,hooks,lib,ui}
└── main.tsx
```

**Reglas:**

1. Solo **componentes de función y hooks**. Sin clases.
2. Estado del servidor con **TanStack Query**; estado local con `useState`.
   No copiar datos del servidor a `useState` ni a un store global sin motivo.
3. Un cliente HTTP único (`fetch` envuelto) con manejo de 401 (redirigir a login)
   y errores tipados. Los componentes no llaman a `fetch` directamente. La URL base
   de la API sale de una variable de build (`VITE_API_URL`), con `credentials: 'include'`;
   el web no contiene secretos, todo lo que está en el build es público.
4. Formularios con React Hook Form y los **mismos schemas zod** que valida la
   API (compartir tipos copiando o con un paquete común, decisión pendiente).
5. **Accesibilidad:** HTML semántico, `label` asociados, foco gestionado, navegación
   por teclado, contraste. Sin tablas para maquetar (el ASP las usa en todo).
6. Los permisos en la UI **solo ocultan opciones**; la seguridad real está en la API.
7. Listados: paginación, orden y filtros enviados a la API. Estados de carga,
   vacío y error en cada pantalla.
8. Sin `alert()`; usar notificaciones o diálogos del sistema de UI.
9. Nada de lógica de negocio en el frontend que no exista ya en el SP o la API.
10. Validación de RUT: utilidad propia pequeña y probada, no un plugin jQuery.
11. Rutas con carga diferida (`React.lazy`) por módulo.

## 7.1 Diseño de interfaz

Estilo aprobado: **formulario de escritorio, moderno y denso**. Etiquetas siempre
visibles junto al campo, grupos con título, poco espacio vacío. Pensado para
usuarios que digitan muchos datos con el teclado. La maqueta de referencia es
"Maqueta formularios tramita" (dos pantallas: formulario y listado); si falta
algún detalle, seguir su criterio y preguntar.

**Reglas de formularios**

1. **Etiqueta visible a la izquierda del campo** (ancho fijo de ~132 px, texto
   alineado a la izquierda). **Prohibido usar `placeholder` o etiqueta flotante
   como reemplazo de la etiqueta.** El `placeholder` solo puede dar un ejemplo
   de formato (por ejemplo `dd/mm/aaaa`), nunca el nombre del campo.
2. Cada control con su `<label htmlFor>` real. Campos obligatorios marcados con `*`
   al final de la etiqueta, y una línea que lo explique bajo el título de la pantalla.
3. Agrupar con `<fieldset>` y `<legend>` (título en mayúsculas pequeñas, color de
   acento). Una pantalla se organiza en 1 a 3 columnas que se apilan en pantallas
   angostas (`flex-wrap`), no con anchos fijos.
4. **Componente único `Campo`** (etiqueta + control + error + ayuda) y
   `GrupoCampos` (el `fieldset`). Todas las pantallas lo usan; no se maquetan
   campos a mano. Aquí se concentra el estilo y se puede cambiar la librería de UI sin tocar las pantallas.
5. **Errores de validación bajo el campo**, en texto (no solo color), con
   `aria-invalid` y `aria-describedby`. Nunca `alert()`.
6. Campos de solo lectura con fondo gris claro y `readOnly`, no `disabled`
   (así se pueden seleccionar y copiar).
7. **Teclado:** Enter avanza al siguiente campo de texto (hook `useEnterAsTab`),
   salvo en `textarea`, botones, listas abiertas y el último campo. Orden de
   tabulación lógico. Atajos: Ctrl+G guardar, F3 buscar, Esc cancelar. Mostrarlos
   en la barra de botones y en la barra de estado.
8. Foco siempre visible (contorno de 2 px de acento). Contraste de texto mínimo 4,5:1.
9. Máscaras y validación de RUT y fechas (`dd/mm/aaaa`, el mismo formato que esperan
   los SP) con utilidades propias
   probadas (reemplazan `maskara()` y el plugin jQuery de `generales.js`). **Todo campo de
   fecha usa `CampoFecha`** (máscara + calendario de ayuda, valor `dd/mm/aaaa`), nunca
   `CampoTexto` ni el `DatePicker` de Ant Design directamente.

**Estructura de pantalla (layout común)**

- Barra superior oscura: marca "tramita", nombre del sistema, usuario conectado (sin perfil: los perfiles no tienen nombre),
  **cliente activo** y salir.
- Menú principal horizontal con la sección activa marcada.
- Barra de botones de la pantalla (Nuevo, Guardar, Eliminar, Buscar), **alineada a la derecha**, con
  el botón principal en color de acento.
- Título de la pantalla (`<h1>` único) con una línea de ayuda.
- Contenido en grupos. En los **formularios**, al final va **la misma barra de botones que arriba**
  (mismos botones, alineados a la derecha; componente `BarraAcciones`). En los **listados** (pantallas
  con Filtros) los botones van **solo arriba**, sin repetirlos abajo. Cada pantalla define sus botones
  una sola vez.
- Barra de estado inferior con el estado ("Listo", "1 error de validación") y los atajos.

**Listados**

- Filtros dentro de un `fieldset` "Filtros", con etiquetas a la izquierda, en 4 columnas
  que se apilan; botones Buscar, Limpiar y, a la derecha, Exportar a Excel.
- Tabla HTML real (`<table>`, `<th scope>`), con la primera columna como identificador en
  negrita, filas alternas, encabezado fijo en gris claro y desplazamiento horizontal
  en pantallas angostas. Paginación, orden y filtros **en el servidor**.
- Estado como chip con **texto y color** (el color nunca es la única señal).
- Pie con "Mostrando X–Y de N" y paginador (`aria-current="page"` en la actual).
- Estados de carga, vacío y error en cada listado.

**Valores de diseño (variables CSS o tokens del tema)**

| Elemento | Valor |
|---|---|
| Tipografía | Inter (o la fuente del sistema), 13 px base, títulos 20 px |
| Fondo de página / panel | `#eef1f5` / `#ffffff` |
| Texto / texto secundario | `#1b2430` / `#5a6676` |
| Borde de panel / de campo | `#cfd6df` / `#9aa6b5` |
| Acento (botón principal, foco, sección activa) | `#1f5fbf` (texto de acento `#1f4f99`) |
| Barra superior / barra de estado | `#1f2a37` / `#dfe5ec` |
| Error | `#b42318` sobre fondo `#fff7f6` |
| Alto de campo y botón | 30 px |
| Radio de borde | 4 px campos, 8 px paneles |
| Espacio entre campos / entre grupos | 10 px / 16 px |

Estados de chip: Ingresada (azul), En proceso (ámbar), Observada (rojo), Finalizada (verde),
siempre con el texto del estado. Modo oscuro opcional, después del primer módulo.

**No hacer:** campos con etiqueta flotante, tablas para maquetar, fondos con
gradientes, iconos de emoji, animaciones largas, ni formularios a ancho completo con campos de 600 px para un número.

## 7.2 Ant Design (decidido 2026-12-14)

Ant Design se adapta al estilo de §7.1; no se usa su aspecto por defecto donde choque con él.

1. **Tema único** en `web/src/app/theme.ts`, aplicado con `ConfigProvider` en los providers.
   Los valores de la tabla de §7.1 van como tokens: `colorPrimary`, `colorText`,
   `colorTextSecondary`, `colorBorder`, `colorBgLayout`, `colorBgContainer`, `colorError`,
   `fontFamily`, `fontSize: 13`, `controlHeight: 30`, `borderRadius: 4`, `borderRadiusLG: 8`.
   Ajustes por componente en `components` del tema, no con CSS que pise clases `.ant-*`.
   El modo oscuro, cuando toque, con `theme.darkAlgorithm`.
2. **Idioma:** `locale` `es_ES` en `ConfigProvider` y `dayjs` en español. Fechas
   con formato `DD/MM/YYYY` en `DatePicker`.
3. **Formularios: React Hook Form + zod siguen mandando.** No usar el estado ni la
   validación de `Form` de Ant Design (`Form.Item` con `name`/`rules`). Los controles de
   Ant Design (`Input`, `Select`, `DatePicker`, `InputNumber`…) se conectan con
   `Controller` de React Hook Form **dentro de `Campo`**, que pinta su propio
   `<label htmlFor>` a la izquierda (132 px), el error con `aria-describedby` y el `*`
   de obligatorio. Pasar siempre `id` al control para que la etiqueta apunte a él
   (en `Select` y `DatePicker` también).
4. **`GrupoCampos`** sigue siendo un `<fieldset>` con `<legend>` nativos (Ant Design no tiene
   equivalente; `Card` no lo reemplaza).
5. **Las pantallas importan `Campo`, `GrupoCampos` y los componentes de `shared/ui`**, no
   controles de formulario de `antd` directamente. Así el cambio de librería queda acotado.
6. **Listados:** `Table` de Ant Design (genera `<table>` real) en modo controlado:
   `pagination`, orden y filtros se envían a la API desde `onChange`; `sticky` para el
   encabezado fijo y `scroll.x` en pantallas angostas; `showTotal` para "Mostrando X–Y de N".
   Los filtros no usan los desplegables de filtro de las columnas; van en el `fieldset` "Filtros".
7. **Estados** con `Tag` con texto (componente `EstadoChip` en `shared/ui`).
8. **Mensajes y confirmaciones** con `App.useApp()` (`message`, `notification`, `modal`).
   Nunca `alert()` ni `confirm()`.
9. **Layout** con `Layout` y `Menu` horizontal; la barra superior y la barra de estado son
   componentes propios con los colores de §7.1.
10. Iconos solo de `@ant-design/icons`, siempre junto a texto o con `aria-label`.

## 8. Convenciones

- **Idioma:** código, nombres técnicos y commits en inglés; **términos de dominio
  y textos de la UI en español** (Cliente, Solicitud, Propuesta…), igual que en la BD.
- Nombres: `camelCase` variables y funciones, `PascalCase` componentes y tipos,
  `kebab-case` archivos de módulo.
- Sin `any`. Si un tipo es desconocido, `unknown` y se valida.
- Funciones pequeñas, sin código muerto ni comentado. Un commit por cambio lógico.
- No migrar tal cual: `*.old.asp`, `copia.asp`, `ejemplo2.asp`, `prueba.asp` y
  duplicados (`contribuciones2`, `EtiquetasExcel2`). Preguntar antes de decidir.
- Estilo antiguo que **no** se replica: layout con tablas, estado en `Session`,
  postback a la misma página con `argAccion`, `getRows()` por posición,
  `Option Explicit` ausente en páginas, mensajes con `response.write "<script>alert"`.

## 9. Decisiones pendientes (preguntar al usuario, no asumir)

1. ~~Librería de UI~~ → **resuelta: Ant Design** (2026-12-14), reglas en §7.2.
2. ~~Estrategia de claves~~ → **resuelta: argon2id en `dbo.UserClave`** (2026-12-18), sin tocar `Users` ni la
   Extranet, que tiene otros usuarios. Ver `docs/modulos/cambio-clave.md`.
3. Permisos por perfil en BD frente a listas fijas de `UserID`.
4. Compartir tipos/schemas entre `api/` y `web/`.
5. Convivencia con el ASP durante la migración (login compartido o no).
6. ~~Proveedor de nube~~ → **Azure** (2026-12-14), al terminar la migración. Mientras tanto se
   trabaja en local. Pendiente: servicio para la API (p. ej. Container Apps o App Service),
   hosting del web (p. ej. Static Web Apps), dominio y herramienta de CI/CD.
7. Base de datos en la nube: migrar SQL Server a un servicio administrado o a una
   VM, o dejarla donde está con conexión privada (VPN o túnel). Afecta también al
   ASP viejo y a la Extranet mientras convivan.
8. Qué hacer con los componentes de la carpeta `DLL` (ver `MIGRACION.md`). Los
   COM solo corren en Windows.

## 10. Flujo de trabajo

1. Leer `MIGRACION.md` y continuar con la siguiente tarea pendiente.
2. Para cada pantalla: leer el `.asp`, listar los SP que llama (buscar en `odbc.asp`),
   proponer endpoint(s) y componente(s), **esperar aprobación en el piloto**, implementar.
3. Escribir pruebas, ejecutar `lint`, `typecheck` y tests antes de dar algo por terminado.
4. Actualizar `MIGRACION.md` (estado, SP usados, decisiones, dudas) y la **ficha del módulo** en
   `docs/modulos/<modulo>.md` (plantilla `_plantilla.md`): mapeo ASP → nuevo (conservado, cambiado,
   fuera de alcance), decisiones y excepciones, estado y deuda técnica. Actualizar el índice `docs/modulos/README.md`.
5. No tocar `<RUTA_ASP>`, `<RUTA_EXTRANET>` ni los SP.
6. Ante una regla de negocio dudosa, preguntar. No adivinar.

## 10.1 Patrones que salieron del piloto (aplicar en cada módulo)

- **Revisar el SP antes de usarlo:** `npm run db:describe -- <sp>` (o `--like "patrón"`) en `api/`
  lee del catálogo la definición, los parámetros y las columnas, sin ejecutarlo. Los tipos del
  `execProc` salen de ahí; los ID son `numeric(18,0)` → `sql.Numeric(18, 0)`.
- **Filas del SP validadas con zod** (`parseRow`), con nombres de campo, nunca por posición.
- **Cliente activo siempre de la sesión** (`requireCliente`, `getCliente(req)`), nunca del navegador.
- **Pertenencia al cliente:** al acceder por ID, buscarlo en el listado del cliente; si no está, 404
  (los SP de guardar y eliminar suelen no filtrar por cliente).
- **`@Status` OUTPUT:** comprobar en el catálogo si el SP lo asigna; varios `DEL` no lo hacen y
  entonces se ignora.
- **Pantallas iguales salvo SP y textos → un bloque genérico con configuración.** Ejemplo:
  `documentos-producto` (API `createDocumentosProductoRouter(db, requireAuth, config)` y web
  `DocumentosListPage`/`DocumentoFormPage`), usado por Propuestas y Contratos; y `documentos-periodo`
  (listado paginado en la API + formulario), usado por Liquidaciones y Facturas.
- **Permisos:** uno por acción (`<modulo>.ver/editar/eliminar`) en `permissions.ts` y en el tipo
  `Permiso` del web; en el menú (`main-menu.ts`, agrupado en CONSULTAS, INTERFACES, ENTREGAS, REPORTES y PROCESOS) completar la opción pendiente que corresponde con su `path` y el permiso `ver`. Actualizar `docs/permisos.md`.
- **Pantalla:** `EncabezadoPantalla` + `BarraAcciones` (a la derecha; en formularios los mismos
  botones arriba y abajo, en listados solo arriba), `ErrorCarga` para errores (incluye "sin cliente"), `useAtajos` para Ctrl+G, F3 y Esc.
- **PDF** (diseño en `docs/modulos/archivos.md`, decidido 2026-12-17): la API arma los nombres
  posibles con datos de la BD y en el mismo orden que el ASP, y llama a
  `ArchivosService.enlaces(contextoCliente(req, '<modulo>.ver'), …)` una vez por página. Solo los que
  existen llevan enlace (`{ nombre, ref }`). Formularios: endpoint `GET …/archivos` aparte, que el web
  lee con su propia consulta y muestra con `CampoPdf`. Listados: los enlaces van en la respuesta de la
  página y se muestran con `CeldaPdf` en una columna con `...columnaPdf('<título>')`. **Regla para toda tabla, en módulos migrados y futuros** (listados y tablas dentro de formularios; decisión del usuario, 2026-12-17): icono PDF rojo centrado si el archivo existe, celda vacía si no, nunca el nombre como texto; ancho en píxeles calculado del título, porque el encabezado fijo deja la tabla con anchos fijos. Excepción: Propuestas y Contratos muestran el nombre guardado (el ASP no los enlaza ni dice su carpeta). Nunca leer disco desde la API ni enviar nombres de archivo
  desde el web. La descarga es un botón (`EnlacePdf` → `abrirArchivo`): `POST /api/archivos/abrir` da un token de
  `api-file` que se envía por POST, nunca por la URL.
- **Listados con muchas filas:** paginar en SQL con un SP `_v2` (`@Pagina`, `@TamanoPagina`, `Total`) y medir con una consulta de solo lectura antes de proponerlo. Utilidades: `shared/ppu.ts` (PPU con dígito verificador), `shared/fecha.ts` y `web/src/shared/lib/fecha.ts` (`dd/mm/aaaa` y máscara).
- **Registro de digitación:** si el `.asp` llama a `spDigitacion` (y `marcaHorario.asp` al salir), la
  pantalla migrada lo mantiene: agregar la pantalla en `PANTALLAS` de
  `api/src/modules/digitacion/digitacion.schemas.ts` con el **mismo texto de `Formulario` que el ASP** y su
  permiso `ver`, sumarla al tipo `PantallaDigitacion` del web y llamar `useRegistroDigitacion('<pantalla>')`.
- **Exportar a Excel:** API con `enviarExcel` de `api/src/shared/excel.ts` (nunca escribir a disco) y
  web con `descargarArchivo` de `shared/lib/http.ts`. Mantener los encabezados de columna que generaba
  el ASP. Con pocas filas, pasarle un arreglo ya leído; con decenas de miles, un generador asíncrono que
  lea la BD por bloques (ejemplo: `excel()` de `documentos.service.ts` con `@AntesDeID`). En listados
  con filtros, el botón va en el `fieldset` Filtros, a la derecha, y exporta con los mismos filtros.
- **Títulos de columnas (tablas y Excel) exactamente como en el ASP**, con su texto, abreviaturas y
  mayúsculas, y distintos por producto cuando el ASP los distingue: el cliente llama al mismo dato de
  distinta manera según el producto (decisión del usuario, 2026-12-15). No normalizarlos ni
  "corregirlos" aunque el dato mostrado no coincida con el título.
- **Datos personales fijos en el ASP** (firmas, nombres y RUT de funcionarios, textos legales con datos de
  personas): nunca al repositorio. Van en una carpeta privada leída por la API (ejemplo: certificados, con
  `CERTIFICADOS_DIR`, plantilla validada con zod y ejemplo ficticio en `api/certificados.ejemplo/`), y sus
  imágenes se sirven con sesión y solo las del cliente activo. Datos sueltos de una persona: variables de entorno.
- **Casillas Sí/No** con `CampoCasilla` de `shared/ui/form` (etiqueta a la izquierda como los demás campos).
- **EXECUTE de los SP nuevos** en un script numerado `db/scripts/NNN_permisos_api_<modulo>.sql`.
- **Pruebas de humo contra la BD local:** Claude aplica el script del módulo (§3) y prueba en solo
  lectura; las escrituras de datos las prueba el usuario en la UI.
- **Con los servidores de desarrollo activos**, editar archivos con Edit/Write, nunca con `cat >`
  (Vite toma el archivo vacío a mitad de escritura).
