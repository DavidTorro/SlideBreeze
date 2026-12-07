# Referencia de la CLI

El comando `slidebreeze` viene con el paquete `slidebreeze`. Dentro de un proyecto de presentación se
ejecuta con `pnpm slidebreeze <comando>` o desde los scripts del `package.json` del proyecto:

```json
{
  "scripts": {
    "dev": "slidebreeze dev",
    "build": "slidebreeze build"
  }
}
```

Un proyecto solo necesita `presentation.json` y sus slides: ni `vite.config.ts`, ni instalar Vite o
Tailwind.

| Comando                          | Qué hace                                                         |
| -------------------------------- | ---------------------------------------------------------------- |
| `slidebreeze dev [carpeta]`      | Vista previa que se actualiza al guardar; errores sobre su slide |
| `slidebreeze build [carpeta]`    | Genera `output/<id>.html`, un único archivo autocontenido        |
| `slidebreeze add slide <nombre>` | Crea la carpeta de una slide con archivos base y la añade        |

`validate`, `check` y `pdf` se añadirán a esta página cuando lleguen.

## Comportamiento común

- **Qué proyecto.** `dev` y `build` trabajan en la carpeta actual o en la que se les pase:
  `slidebreeze build charlas/q3`. `add slide` trabaja en la carpeta actual. Si ahí no hay
  `presentation.json`, el comando lo dice y propone `pnpm create slidebreeze`.
- **Ayuda y versión.** `slidebreeze --help` lista los comandos, `slidebreeze <comando> --help`
  muestra las opciones de uno y `slidebreeze --version` imprime la versión.
- **Errores.** Un problema se imprime como un mensaje que nombra el archivo y dice qué hacer, sin
  traza interna, y el comando sale con código 1. Un comando mal escrito recibe una sugerencia:
  `slidebreeze biuld` → «Did you mean `build`?». Si todo va bien, sale con código 0.
- **Node.** Node 22.18 o posterior.

## `slidebreeze dev [carpeta]`

Arranca la vista previa e imprime su dirección. Al guardar un archivo, la página se actualiza.

| Opción          | Significado                                                                |
| --------------- | -------------------------------------------------------------------------- |
| `--port <port>` | Puerto. Por defecto, 5173 o el siguiente libre. `0` toma cualquiera libre. |
| `--open`        | Abre la presentación en el navegador.                                      |

También escribe los tipos de cada `text.yaml` en `.slidebreeze/types/` al arrancar y cada vez que se
guarda un `text.yaml`, para que el editor autocomplete `text.` en `slide.tsx`.

### Errores en `dev`

Siempre hay un único sitio donde mirar: la propia presentación.

- **Una slide que no compila** (`slide.tsx` mal escrito, un `text.yaml` que no se puede leer, una
  imagen que no existe, un `style.css` con errores) muestra su error **en lugar de esa slide**:
  `archivo:línea:columna`, el mensaje, las líneas de código de alrededor y una pista cuando la hay.
  Las demás slides siguen funcionando y se puede navegar entre ellas.

  ```text
  slides/02-data/text.yaml:4:8: Image not found: `images/chart.png` (key `photo`). Check the path, which starts at the slide folder, or add the image.

    2 | subtitle: Last quarter
    3 | notes: Talk about growth.
  > 4 | photo: images/chart.png
      |        ^
  ```

- **Los errores al pintar** (un texto que la slide usa y no está en `text.yaml`, un `step` o un
  `animate` mal puestos) también salen en lugar de la slide.
- **Los errores de toda la presentación** (`presentation.json`, el tema, `styles/global.css`) salen
  sobre el lienzo, con el mismo aspecto.
- **Al guardar el arreglo**, el error desaparece. Una slide vuelve sin recargar la página; un arreglo
  de toda la presentación la recarga.
- **La terminal** de `dev` imprime el mismo mensaje, para que una IA que haya lanzado `dev` lo lea.

Nada de esto llega al HTML final: con errores, `build` no genera el archivo.

## `slidebreeze build [carpeta]`

Genera la presentación en `output/<id>.html`, donde `<id>` es el `id` de `presentation.json`, e
imprime su ruta y su peso:

```text
slidebreeze: wrote output/mi-charla.html (207.4 KB)
```

El archivo lleva dentro el runtime, las slides, los estilos, las imágenes, las fuentes y los vídeos,
y se abre sin conexión: no hace ninguna petición de red. Por el camino, `build`:

- **Optimiza las imágenes.** Cada imagen que llega al archivo (rutas de `text.yaml`, imports de
  `slide.tsx`, `url()` de un CSS) se reduce a 3840 px como mucho en su lado mayor (el doble del
  lienzo, nítida en una pantalla 4K) y pasa a WebP si así pesa menos, conservando su transparencia.
  SVG y GIF animados se quedan como están. `dev` enseña los archivos originales.
- **Descarga las fuentes del tema.** Una fuente de `theme.fonts` sin archivos en `assets/fonts/` se
  descarga una vez de Google Fonts a `assets/fonts/` (pesos 400, 600, 700 y cursiva 400, un archivo
  por subconjunto de idioma, como `Fraunces-600.latin-ext.woff2`) con su licencia
  (`OFL-Fraunces.txt`). `dev` también lo hace. Sube esos archivos al repositorio: los siguientes
  builds no necesitan conexión.
- **Recorta las fuentes** a los idiomas que usa el deck: lee todos los textos de cada `text.yaml`
  (notas incluidas) y solo deja los subconjuntos de cada fuente que necesitan esos caracteres
  (`latin`, `latin-ext`, `cyrillic`…), más las cifras y los signos de `count`. Un deck en inglés no
  lleva la parte `latin-ext` de Inter.
- **Descarga los archivos remotos.** Una imagen remota en `text.yaml` (`photo: https://…/foto.jpg`),
  en un `src` de `slide.tsx` o en un `url()` de CSS se descarga, se comprueba (tiene que ser de
  verdad una imagen o una fuente, de 25 MB como mucho) y se incrusta. Las descargas se guardan en
  `.slidebreeze/cache/`, así que el siguiente build funciona sin conexión.
- **Incrusta los vídeos.** Una ruta `.mp4` o `.webm` en `text.yaml` (desde la carpeta de la slide,
  como las imágenes) o un vídeo importado en `slide.tsx` entra en el archivo tal cual.

Los enlaces (`<a href="https://…">`) se permiten: no cargan nada hasta que alguien hace clic, y el
clic en un enlace lo abre sin cambiar de slide.

### Avisos

Los avisos no detienen el build: el archivo se escribe y el código de salida es 0.

- **Tamaño.** A partir de 25 MB, `build` lista lo que más pesa, de mayor a menor:

  ```text
  slidebreeze: warning: The final HTML weighs 31.4 MB, over 25 MB: it can be slow to send and to open. What weighs most:
    29.8 MB  image  slides/03-data/images/scan.png
     1.2 MB  video  slides/04-demo/demo.mp4
     0.2 MB  code
  Hint: use smaller or fewer images, and short looping clips for video (spec §13).
  ```

- **Vídeo largo.** Un vídeo de más de 30 s (o, si no se puede leer su duración, de más de 5 MB): se
  recomiendan clips cortos en bucle.

### Errores

Cualquier error detiene el build con el mensaje y el código de salida 1, y no se escribe ningún
archivo:

- un error en `presentation.json`, un `text.yaml`, un `style.css` o `styles/global.css`, o una slide
  que no compila;
- una fuente del tema sin archivos que no se puede descargar (sin conexión, o un nombre que Google
  Fonts no tiene): el mensaje dice qué archivo añadir a mano en `assets/fonts/`;
- un archivo remoto que no se puede descargar o que no es lo que dice (una página web con nombre de
  `.png`): el mensaje dice el archivo, la línea, la clave de `text.yaml` y la dirección;
- un `@import` de una hoja de estilos de internet, como el CSS de Google Fonts: pon la fuente en
  `theme.fonts`, o copia el archivo al proyecto;
- un vídeo de internet en `text.yaml`: guarda un clip corto en la carpeta de la slide;
- cualquier dirección que quede en el archivo final y que el navegador cargaría solo: el mensaje dice
  dónde está escrita.

## `slidebreeze add slide <nombre>`

Crea una slide y la añade a la presentación:

```bash
pnpm slidebreeze add slide datos
pnpm slidebreeze add slide datos --after intro
```

- `<nombre>` es el `id` de la slide nueva: letras, cifras, `-` y `_`, empezando por letra o cifra.
  No puede repetir el id de otra slide.
- Crea `slides/NN-<nombre>/`, con `NN` el siguiente número de dos cifras según las carpetas que ya
  hay en `slides/`. La carpeta lleva un `slide.tsx` y un `text.yaml` base: un título que sale del
  YAML (el código no lleva texto propio) y `notes` para el ponente.
- La añade al final de `slides` en `presentation.json`, o justo detrás de otra slide con
  `--after <id>`, sin tocar las demás. El orden de la presentación es siempre el de
  `presentation.json`, no el nombre de las carpetas.
- Escribe los tipos del `text.yaml` nuevo. Con `dev` abierto, la slide nueva aparece sin reiniciar.
- Un nombre no válido, un id repetido, una slide de `--after` que no existe o un `presentation.json`
  roto dan error, y no se cambia nada.
