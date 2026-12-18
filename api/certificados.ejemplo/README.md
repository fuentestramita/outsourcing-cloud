# Plantillas de certificados (ejemplo con datos ficticios)

Los certificados Leasing, Copec y TAG llevan firmas y datos personales de funcionarios de los bancos,
por eso **no van en el repositorio**. La API los lee de la carpeta privada `CERTIFICADOS_DIR`:

```
<CERTIFICADOS_DIR>/
├── plantillas.json   # formato de este ejemplo (validado al leerlo)
└── imagenes/         # encabezados y firmas (.jpg, .jpeg, .png), nombres sin espacios
```

- `parrafosTag`: cuerpo del certificado TAG para todos los clientes (cada cliente puede tener el suyo en
  `clientes.<id>.parrafosTag`). Marcas: `{tipoVehiculo}`, `{marca}`, `{modelo}`, `{ano}`, `{ppu}`,
  `{razonSocialCliente}`, `{rutCliente}`, `{domicilioCliente}`, `{comunaCliente}`.
- `clientes.<id>.encabezado`: `{ "texto": … }` o `{ "imagen": …, "ancho": px }`.
- `clientes.<id>.firmas.<leasing|copec|tag>`: lista de firmas. Solo la imagen, o con `lineas` (nombre y
  cargo escritos sobre la imagen, en un recuadro de 277×189 px) y `margenSuperior` en px.

Un usuario solo puede cargar las imágenes que nombra la plantilla de su cliente activo.
