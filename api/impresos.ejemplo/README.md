# Datos privados de los formularios impresos (ejemplo)

La API lee `impresos.json` de la carpeta que indica `IMPRESOS_DIR`, **fuera del repositorio**: tiene datos de
personas que el ASP tenía fijos en el código.

- `solicitante`: nombre, domicilio, RUN, teléfono, comuna y correo del solicitante (antes `cnsNombreSolicitante`,
  `cnsDomicilioSolicitante`, `cnsRUNSolicitante`, `cnsTelefonoSolicitante`, `cnsComunaSolicitante` y
  `cnsMailSolicitante` de `common/constantes.asp`). Se imprime en todas las solicitudes; comuna y correo solo
  en la de Mera Tenencia.
- `meraTenencia`: "Dº Inscripción" y "Total" de la Solicitud de Mera Tenencia (antes `cnsDInscripcion` y
  `cnsTotalDInscripcion`), tal como se imprimen.
- `notarios`: los notarios que se eligen al imprimir el TGR23 (antes fijos en `printTGR23.asp`). `id` es el
  `NotarioID` de la BD: si el registro tiene uno de ellos, queda elegido al abrir el impreso.

Este archivo de ejemplo tiene datos ficticios. Los fondos de los formularios (formularios oficiales en
blanco, sin datos de personas) están en `api/assets/impresos/`.
