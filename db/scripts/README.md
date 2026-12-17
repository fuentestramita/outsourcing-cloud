# Scripts de base de datos

Todo cambio en la BD se hace con un script de esta carpeta. Los mismos scripts se aplican después,
en orden, en cada entorno de la nube.

- Nombre: `NNN_descripcion.sql` (número correlativo de 3 dígitos). La primera línea dice qué hace.
- **Repetibles:** se pueden ejecutar dos veces sin error ni efectos duplicados
  (`IF NOT EXISTS`, `CREATE OR ALTER`).
- No modifican tablas ni SP existentes (los usan el ASP y la Extranet). Si un SP necesita otro
  contrato, se crea uno nuevo con sufijo `_v2`.
- Los ajustes a SP los aplica el usuario (ver `CLAUDE.md` §3). Nadie ejecuta cambios en la BD desde
  el asistente.
- Los valores por entorno (claves) se pasan como variables de `sqlcmd` (`-v NOMBRE=valor`), nunca
  escritos en el script.

Ejemplo:

```bash
sqlcmd -S localhost -U sa -C -d outsourcing -i db/scripts/001_crear_usuario_api.sql \
  -v API_DB_USER=tramita_api API_DB_PASSWORD='<clave>'
```
