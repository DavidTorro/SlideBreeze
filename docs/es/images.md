# Workflow de coordenadas de imágenes

Guarda imágenes y coordenadas juntas en `text.yaml`. El inspector es una herramienta local de
autoría: ni su servidor, ni su interfaz ni las anotaciones SVG viajan en el runtime exportado.

## 1. Añadir una imagen

Desde la carpeta de la presentación:

```bash
pnpm slidebreeze add image intro ./screenshots/workflow.png --key workflow_screenshot
```

Copia `workflow.png` a la carpeta de la slide `intro` y añade:

```yaml
workflow_screenshot:
  file: workflow.png
```

Sin `--key`, la clave es `image`. Una slide inexistente, una clave ocupada o un nombre de destino
existente producen un error; no se sobrescribe nada. Elige otra clave o renombra antes el archivo
origen. No cambia el manifiesto. Se conservan los comentarios y las otras claves del YAML.
`validate` comprueba también las rutas `file` anidadas; el build las incrusta como las demás rutas
de imagen del YAML.

## 2. Inspeccionar a tamaño original

```bash
pnpm slidebreeze inspect intro --key workflow_screenshot
```

Un servidor de loopback arranca en un puerto libre y abre el navegador. La imagen se muestra a su
tamaño original en píxeles sobre un fondo neutro, sin escalar al lienzo de la slide. Desplázate para
ver imágenes grandes. Solo se sirve la imagen elegida, no la carpeta del proyecto. Mantén abierta
la terminal; Ctrl+C detiene el servidor.

- **Crop:** arrastra un rectángulo. Son `[x, y, ancho, alto]` en píxeles de la imagen original.
- **Zoom target:** arrastra un rectángulo menor dentro del crop. Cambiar crop borra el destino anterior.
- **Hotspot:** escribe una etiqueta, selecciona Hotspot y haz clic en un punto.
- **Group:** escribe una etiqueta y arrastra un rectángulo. Se permiten como máximo ocho grupos.
- **Reset:** borra las anotaciones y restaura el crop a la imagen completa.
- **C / Copy:** imprime YAML en la terminal sin modificar el archivo.
- **S / Save:** guarda las coordenadas dentro del objeto de imagen seleccionado en `text.yaml`,
  conservando `file`, los otros campos, el contenido ajeno y los comentarios. Cada guardado relee
  el archivo para conservar cambios hechos mientras el inspector estaba abierto. Si cambió la
  referencia al archivo, vuelve a abrir inspect.

Los atajos C/S no se activan al escribir en un campo. Las coordenadas deben quedar dentro de la
imagen; zoom debe ser menor que crop y estar dentro. Hotspots y grupos necesitan etiqueta.

También puedes inspeccionar una imagen suelta, incluso fuera de una presentación:

```bash
pnpm slidebreeze inspect ./screenshot.png
```

El modo de imagen suelta permite copiar a la terminal. No tiene destino YAML, por lo que Save
explica que debes usar el modo slide para guardar automáticamente. Copia tú el YAML impreso si
lo necesitas.

## 3. Usar las coordenadas

El objeto guardado tiene esta forma (sin otro nivel `inspect`):

```yaml
workflow_screenshot:
  file: screenshot.png
  crop: [120, 80, 1600, 820]
  zoom_target: [340, 200, 480, 320]
  hotspots:
    - { x: 450, y: 310, label: "Nodo Schedule" }
    - { x: 820, y: 310, label: "GET GitHub" }
  groups:
    - { box: [340, 200, 480, 320], label: "Lectura" }
    - { box: [860, 180, 520, 360], label: "IA local" }
```

`zoom_target` es opcional hasta dibujarlo; hotspots y grupos pueden ser listas vacías. Lee los
valores de `text.workflow_screenshot` en `slide.tsx`. Por ejemplo, una imagen usa
`<img src={text.workflow_screenshot.file} alt={text.workflow_screenshot.alt} />` tras añadir una
descripción `alt` al YAML. Pasa las tuplas crop y zoom a `ZoomPan` o usa los puntos y cajas
etiquetados en tu propia capa; consulta los [componentes visuales](visuals.md). Las coordenadas de
imagen no son las del lienzo: escala/traslada una capa propia junto con la imagen.

Ejecuta `pnpm slidebreeze validate` y `pnpm slidebreeze check` tras integrar la imagen.
Consulta las opciones y previews thumbnail en la [referencia CLI](cli.md).
