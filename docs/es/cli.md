# Referencia de la CLI

El comando `slidebreeze` viene con el paquete `slidebreeze`. Dentro de un proyecto de presentación se
ejecuta con `pnpm slidebreeze <comando>` o desde los scripts del `package.json` del proyecto:

```json
{
  "scripts": {
    "dev": "slidebreeze dev",
    "build": "slidebreeze build",
    "validate": "slidebreeze validate",
    "pdf": "slidebreeze pdf"
  }
}
```

Un proyecto solo necesita `presentation.json` y sus slides: ni `vite.config.ts`, ni instalar Vite o
Tailwind.

| Comando                                | Qué hace                                                         |
| -------------------------------------- | ---------------------------------------------------------------- |
| `slidebreeze dev [carpeta]`            | Vista previa que se actualiza al guardar; errores sobre su slide |
| `slidebreeze build [carpeta]`          | Genera `output/<id>.html`, un único archivo autocontenido        |
| `slidebreeze add slide <nombre>`       | Crea la carpeta de una slide con archivos base y la añade        |
| `slidebreeze validate [carpeta]`       | Revisa la presentación sin navegador, en menos de un segundo     |
| `slidebreeze check [carpeta]`          | Pinta cada slide en cada paso, hace capturas y mide problemas    |
| `slidebreeze pdf [carpeta]`            | Genera el HTML y lo imprime en un PDF en `output/pdf/`           |
| `slidebreeze outline [carpeta]`        | Revisa el plan editorial opcional de `outline.yaml`              |
| `slidebreeze add image <slide> <path>` | Copia una imagen y registra su objeto YAML                       |
| `slidebreeze inspect <slide-or-image>` | Abre el inspector local de coordenadas de imagen                 |
| `slidebreeze thumbnail [carpeta]`      | Exporta previews PNG tras pasar validate y check                 |

## Comportamiento común

- **Qué proyecto.** `dev`, `build`, `validate`, `check`, `pdf`, `outline` y `thumbnail` trabajan en la carpeta actual o en la que
  se les pase: `slidebreeze build charlas/q3`. `add slide`, `add image` e `inspect` en modo slide trabajan en la carpeta actual. Si ahí no hay
  `presentation.json`, el comando lo dice y propone `pnpm create slidebreeze`.
- **Ayuda y versión.** `slidebreeze --help` lista los comandos, `slidebreeze <comando> --help`
  muestra las opciones de uno y `slidebreeze --version` imprime la versión.
- **Errores.** Un problema se imprime como un mensaje que nombra el archivo y dice qué hacer, sin
  traza interna, y el comando sale con código 1. Un comando mal escrito recibe una sugerencia:
  `slidebreeze biuld` → «Did you mean `build`?». Si todo va bien, sale con código 0.
- **Node.** Node 22.18 o posterior.

## `slidebreeze dev [carpeta]`

Arranca la vista previa e imprime su dirección. Al guardar un archivo, la página se actualiza.
Los cambios de `presentation.json` (incluidos los colores del tema) y la creación, edición o eliminación
de `styles/global.css` regeneran la vista previa sin reiniciar el servidor, en Windows, macOS y Linux.
Al guardar, las carpetas de proyecto abiertas mediante alias del sistema de archivos se comparan por su ruta real.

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

Opciones:

- `--no-index` quita la vista general (tecla H).
- `--no-toggle` quita el botón claro/oscuro y la tecla T de los decks con `theme.dark`
  ([temas](themes.md)); el deck se queda en su tema base.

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

## `slidebreeze validate [carpeta]`

Revisa la presentación sin navegador y sin arrancar un servidor: lee los archivos y los analiza, así
que tarda bastante menos de un segundo. Es el primer paso del bucle que sigue un agente de IA:
escribir → `validate` → `check` → corregir.

```bash
pnpm slidebreeze validate
pnpm slidebreeze validate --slide intro --json
```

| Opción         | Significado                                                 |
| -------------- | ----------------------------------------------------------- |
| `--slide <id>` | Informa solo de esa slide (y de `presentation.json`).       |
| `--json`       | Imprime el informe como un único objeto JSON, para agentes. |

También escribe los tipos de cada `text.yaml` que se puede leer en `.slidebreeze/types/`, como
`dev`, aunque encuentre problemas. Ejecútalo antes de `tsc` en un clon nuevo o en CI.

### El informe

Por defecto, texto legible, con colores en una terminal (`NO_COLOR=1` los quita). Cada problema
lleva su gravedad, `archivo:línea:columna`, la regla, el mensaje, la clave del YAML si la hay y una
pista; la última línea los cuenta.

```text
error slides/02-data/slide.tsx:6:9 [missing-key]
  Missing text `subtitle` in slides/02-data/text.yaml.
  key: subtitle
  hint: Add it to the YAML or remove it from slide.tsx.

warning slides/02-data/text.yaml:2:8 [unused-key]
  `extra` is in slides/02-data/text.yaml but slide.tsx does not use it.
  key: extra
  hint: Use it in the design or remove it from the YAML (`notes` is the place for speaker notes).

1 error, 1 warning.
```

Con `--json`, un objeto: `{ ok, errors, warnings, issues }`. Cada problema es
`{ severity, rule, file, line?, column?, key?, slide?, message, hint? }`: `severity` es `"error"` o
`"warning"`, `rule` es uno de los nombres cortos de abajo, `line` y `column` cuentan desde 1. `check`
usa el mismo formato.

Los errores terminan con código de salida 1; solo avisos, con 0.

### Reglas

| Regla             | Gravedad | Qué encuentra                                                                                                                                                                                                   |
| ----------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `manifest`        | error    | `presentation.json`: esquema, ids repetidos, carpetas que no existen o sin `slide.tsx`/`text.yaml`                                                                                                              |
| `syntax`          | error    | Un archivo de código de la carpeta de una slide que no se puede analizar                                                                                                                                        |
| `yaml-syntax`     | error    | Un `text.yaml` que no se puede leer                                                                                                                                                                             |
| `missing-key`     | error    | Un texto que el diseño lee y `text.yaml` no tiene (`text.title`, `text.a.b`, elementos de una lista)                                                                                                            |
| `unused-key`      | aviso    | Una clave de `text.yaml` que el diseño nunca lee (`notes` vale)                                                                                                                                                 |
| `literal-text`    | aviso    | Texto escrito en el código en vez de en `text.yaml` (texto JSX, `alt`, `title`, `aria-label`…)                                                                                                                  |
| `missing-file`    | error    | Una ruta de imagen de `text.yaml` que no existe                                                                                                                                                                 |
| `graphic-alt`     | aviso    | SVG/canvas o contenido con rol de imagen sin alternativa textual demostrable; excluye decoración, nombres válidos y atributos dinámicos desconocidos. Consulta [diagnósticos gráficos](graphics-validation.md). |
| `img-alt`         | error    | Un `<img>` sin `alt`; `alt=""` solo para imágenes decorativas, y la descripción en `text.yaml` para las demás                                                                                                   |
| `tabindex`        | aviso    | Un `tabindex` literal mayor que 0, que desordena el recorrido del teclado                                                                                                                                       |
| `count-number`    | error    | Un valor de `count` que no se puede leer como número con el `lang` de la presentación                                                                                                                           |
| `css-scope`       | error    | `html`, `body` o `:root` en un `style.css` o en `styles/global.css`                                                                                                                                             |
| `css-theme`       | error    | `@theme` en esos archivos: el tema vive en `presentation.json`                                                                                                                                                  |
| `css-syntax`      | error    | CSS que no se puede leer                                                                                                                                                                                        |
| `vw-vh`           | error    | Unidades de la ventana (`vw`, `vh`, `dvh`…) o clases como `h-screen`: el lienzo mide 1920×1080                                                                                                                  |
| `device-variant`  | aviso    | `sm:`…`2xl:`, `max-md:`, `dark:` (no hacen nada) y `min-[800px]:` (siguen a la ventana)                                                                                                                         |
| `media-query`     | aviso    | `@media` sobre la ventana o el equipo en CSS (`prefers-reduced-motion` y `print` valen)                                                                                                                         |
| `repeated-color`  | aviso    | Un color hexadecimal escrito a mano en varias slides: llévalo a `theme.colors`                                                                                                                                  |
| `external-link`   | aviso    | `<a href="https://…">`: se permite, pero necesita internet al hacer clic                                                                                                                                        |
| `remote-resource` | aviso    | Una imagen o `url()` de internet: el build la descarga e incrusta; mejor una copia local                                                                                                                        |
| `remote-import`   | error    | Un `@import` remoto en CSS: pon la fuente en `theme.fonts` o copia el archivo                                                                                                                                   |

Un texto leído con una clave que solo existe al ejecutar el código (`text[clave]`) no se revisa. Los
errores de tipos son cosa del editor y de `tsc`; lo que necesita un navegador (texto que se sale,
contraste) es de `check`.

## `slidebreeze check [carpeta]`

En un proyecto recién instalado, Vite puede recargar la vista previa al descubrir dependencias.
`check` espera a que la presentación y sus fuentes estén listas incluso tras esa navegación de
arranque, antes de medir o capturar imágenes; un error real de la página sigue haciendo fallar la
comprobación. El SDK, que ya se distribuye como ESM compilado, no se preempaqueta de nuevo; Vite
puede seguir optimizando las dependencias CommonJS del proyecto.

Mira la presentación como la verá el público. La abre en un Chromium sin interfaz a 1920×1080,
muestra cada slide en cada paso, del paso 0 (nada revelado) al último, cada uno en su estado final
con las animaciones terminadas, guarda una captura de cada uno y mide problemas visuales. Es la
segunda mitad del bucle con el que un agente de IA corrige sus propias slides: escribir → `check` →
leer el informe y mirar las capturas → corregir → repetir.

| Opción         | Significado                                                       |
| -------------- | ----------------------------------------------------------------- |
| `--slide <id>` | Comprueba solo esa slide (más rápido tras editar solo una).       |
| `--json`       | Imprime el informe como un único objeto JSON, para agentes de IA. |

- Arranca el mismo servidor que `dev` dentro de su propio proceso y no escribe nada en `output/`.
- Nada sale de tu equipo: se bloquea toda petición que no vaya a ese servidor local.
- **Código de salida:** 1 si hay al menos un error; con solo avisos, 0.

### Capturas

Una por slide y paso, en `.slidebreeze/check/<slide>@<paso>.png` (`intro@0.png`,
`problem@3.png`), a 1920×1080. Cada ejecución borra antes las capturas de las slides que comprueba,
así que nunca queda una vieja; con `--slide`, las de las demás slides se quedan.

### Qué informa

| Regla                | Gravedad      | Cuándo                                                                                                                                                                                                                                 |
| -------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `text-off-canvas`    | error         | Un texto visible se sale del lienzo de 1920×1080.                                                                                                                                                                                      |
| `text-overflow`      | error         | Un texto visible se sale de una caja que lo recorta (`overflow` distinto de `visible`) o de una caja que lo tiene en su flujo y no puede crecer (un tamaño fijo). Un texto posicionado o movido puede salir de las cajas de alrededor. |
| `contrast`           | error o aviso | Texto por debajo de WCAG AA: 4,5:1, o 3:1 para texto grande (48 px, o 37 px en negrita, en el lienzo de 1920). Error sobre un fondo liso; aviso sobre una imagen o un degradado.                                                       |
| `image-not-loaded`   | error         | Una imagen que no carga: un `<img>` o un `url()` de CSS.                                                                                                                                                                               |
| `slide-error`        | error         | Una slide muestra su caja de error en vez de su diseño (los errores de `dev`).                                                                                                                                                         |
| `presentation-error` | error         | Toda la presentación muestra un error (`presentation.json`, el tema, `styles/global.css`). No se comprueba nada más hasta arreglarlo.                                                                                                  |
| `console-error`      | error         | La página escribe `console.error`.                                                                                                                                                                                                     |
| `uncaught-error`     | error         | La página lanza una excepción que nadie captura.                                                                                                                                                                                       |
| `slide-title`        | aviso         | En el último paso no hay un encabezado `h1`–`h6` visible o accesible para lectores de pantalla. Una caja de error se informa con `slide-error`.                                                                                        |
| `console-warning`    | aviso         | La página escribe `console.warn`.                                                                                                                                                                                                      |
| `remote-resource`    | aviso         | Una imagen o un archivo de internet. `check` lo bloquea, así que no sale en las capturas; el build lo incrusta.                                                                                                                        |

- El texto solo se mide cuando ya se ve: un paso aún no revelado o un texto sin opacidad se dejan
  fuera. La tolerancia es 1 px. El texto solo para lectores de pantalla (`sr-only`) no se mide.
- El contraste se mide en la propia captura, contra los píxeles que hay debajo del texto, así que
  también vale sobre imágenes y degradados. Sobre un fondo que cambia, toma la razón que alcanza el
  90 % de esos píxeles.
- Cada problema nombra el archivo, la clave del `text.yaml` cuando el texto o la imagen vienen de
  uno, la slide y el paso en que aparece por primera vez, y una pista. El texto escrito en
  `slide.tsx` se informa en `slide.tsx`.

```text
error slides/01-intro/text.yaml:2:8 [text-overflow]
  "Slides that breathe, even with a much longer title" is cut off by its box <div.h-[200px].overflow-hidden> by 96 px.
  key: title
  step: intro@0
  hint: Shorten the text in text.yaml, or give its box more room in slide.tsx (a larger or automatic size, a smaller font).

1 error, 0 warnings.
13 screenshots in .slidebreeze/check/ (<slide>@<step>.png): open them to see each step.
```

Los mensajes del informe están en inglés, como los de los demás comandos.

### `--json`

Un único objeto JSON en stdout y nada más (los avisos van a stderr):

```json
{
  "ok": false,
  "errors": 1,
  "warnings": 0,
  "issues": [
    {
      "severity": "error",
      "rule": "text-overflow",
      "file": "slides/01-intro/text.yaml",
      "line": 2,
      "column": 8,
      "key": "title",
      "slide": "intro",
      "step": 0,
      "message": "\"Slides that breathe, even with a much longer title\" is cut off by its box <div.h-[200px].overflow-hidden> by 96 px.",
      "hint": "Shorten the text in text.yaml, or give its box more room in slide.tsx (a larger or automatic size, a smaller font)."
    }
  ],
  "screenshots": [".slidebreeze/check/intro@0.png", "…"]
}
```

El informe tiene el mismo formato que el de `validate`, más el paso: `line` y `column` cuentan desde 1. `line`, `column`, `key`, `slide`, `step` y `hint` solo
aparecen cuando aplican. `screenshots` lista todas las capturas de la ejecución, relativas al
proyecto.

### Chromium

`check` y `pdf` necesitan Chromium; `dev` y `build` no lo cargan nunca. La primera vez, el comando lo
descarga (unos 150 MB) en la caché de Playwright de tu equipo, que comparten todos los proyectos, con
un aviso antes de empezar y su progreso. Sin conexión, el error lo dice: vuelve a ejecutar el mismo
comando cuando tengas conexión.

## `slidebreeze outline [carpeta]`

Revisa el `outline.yaml` opcional de la raíz del proyecto: el plan editorial de la presentación
(público, propósito, duración, fuentes, capítulos, y una intención y una composición por slide).
Solo lee archivos: no escribe, no usa la red y no genera texto. El formato, las reglas y sus límites
están en [Planificar la presentación con `outline.yaml`](outline.md).

```bash
pnpm slidebreeze outline
pnpm slidebreeze outline --deck --json
```

| Opción   | Significado                                                                     |
| -------- | ------------------------------------------------------------------------------- |
| `--deck` | Compara además el plan con las slides de `presentation.json` cuando ya existen. |
| `--json` | Imprime `{ ok, errors, warnings, issues, plan }`, para agentes.                 |

- El informe tiene el formato de `validate`, más una última línea sobre el plan (`Plan: 36 slides
  in 6 chapters for 45 minutes, target 30 to 50 slides.`).
- Sin `--deck`, las slides del plan no necesitan existir todavía. El número de slides solo se
  compara con un `target` que eligió el plan: no hay un mínimo fijo.
- Revisa la estructura, no los datos ni el aspecto. Los errores salen con código 1; los avisos
  solos, con 0. Un proyecto sin `outline.yaml` recibe un error que dice que el archivo es opcional.

## `slidebreeze pdf [carpeta]`

Hace un PDF de la presentación para compartirla o imprimirla. Genera el HTML final igual que `build`
(también escribe `output/<id>.html`), abre ese archivo en un Chromium sin interfaz y lo imprime; al
terminar dice dónde está el PDF, sus páginas, su peso y cuánto ha tardado:

```text
slidebreeze: wrote output/mi-charla.html (151.1 KB)
slidebreeze: wrote output/pdf/mi-charla.pdf (5 pages, 395.2 KB, 0.5 s)
```

Por defecto el PDF es ráster: cada slide se captura a 3840×2160 y se imprime como captura de
pantalla, por lo que el texto no se puede seleccionar ni buscar. Añade `--vector` para el modo
vectorial: el texto se puede seleccionar y buscar, los enlaces se pueden pulsar y las fuentes del
tema van incrustadas, aunque los efectos que no se imprimen bien (filtros, mezclas) pueden verse
distintos. Un vídeo se imprime como su portada o, si no tiene, como su primer fotograma.

También puedes imprimir el HTML con **Ctrl+P / Cmd+P**. Si el sistema de impresión sustituye
el papel por uno más estrecho (por ejemplo A4 horizontal), la slide fija se reduce al ancho
imprimible en vez de recortar su borde derecho, una slide completa por página. Esto no cambia
el tamaño del PDF del comando por defecto (1440×810 puntos). La verificación nativa de impresión
en Safari y Firefox sigue siendo independiente de las pruebas de Chromium.

La impresión nativa de WebKit/Quartz puede perder la transparencia de los degradados incluso
con paradas RGBA en sRGB u opacidad SVG; cambiar solo el espacio de color no resuelve esa ruta.
El resplandor de cierre del showcase usa una regla `@media print` local: precompone cada color
central con `color-mix(in srgb, …, var(--color-bg))` y lo degrada hasta el fondo opaco del tema.
Sus áreas de desvanecimiento no se solapan, lo que permite recuadros recortados independientes
sin tapar otro resplandor; degradados solapados necesitarían otra composición. Los estilos OKLab
de pantalla y las variables del tema se conservan. No es una solución genérica que elimine
filtros. Verifica por separado el PDF nativo generado.

```bash
pnpm slidebreeze pdf
pnpm slidebreeze pdf --steps --slides 2-4
pnpm slidebreeze pdf --notes
```

| Opción             | Significado                                                                                                                       |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `--steps`          | Una página por paso: cada slide desde el paso 0 (nada revelado) hasta el último.                                                  |
| `--notes`          | Páginas A4 verticales: la slide arriba y debajo sus `notes` del `text.yaml`.                                                      |
| `--slides <lista>` | Solo esas slides, contadas desde 1 como en la dirección: `3`, `2-4` o `1,3,5-7`.                                                  |
| `--vector`         | PDF vectorial con texto seleccionable y buscable; enlaces y fuentes incrustadas. Úsalo cuando necesites copiar texto de la slide. |
| `--raster`         | Capturas ráster a 3840×2160 (valor por defecto; se conserva por compatibilidad hacia atrás).                                      |

### Archivos

Cada ejecución escribe un solo PDF en `output/pdf/`, con el `id` de `presentation.json`:

| Opciones  | Archivo                     |
| --------- | --------------------------- |
| ninguna   | `output/pdf/<id>.pdf`       |
| `--steps` | `output/pdf/<id>-steps.pdf` |
| `--notes` | `output/pdf/<id>-notes.pdf` |

`--slides`, `--raster` y `--vector` mantienen el mismo nombre (todo lo de `output/` se vuelve a generar); con
`--slides`, la última línea dice además qué slides tiene el PDF: `with slides 2-3: problem, data`.
`--steps` y `--notes` juntos son un error: ejecuta `pdf` una vez para cada uno.

### Páginas de notas

Con `--notes`, cada slide tiene una página A4 vertical: la slide a todo el ancho de la página y
debajo sus `notes`, en negro sobre blanco, con la fuente `body` del tema, con `**negrita**`,
`*cursiva*` y los saltos de línea del YAML. Las notas nunca se leen como HTML. Una slide sin `notes`
tiene su página con el espacio de debajo vacío. Unas notas que no caben en una página siguen en la
siguiente, sin repetir la slide.

### `--vector`

Activa el modo vectorial: una página de 1920×1080 px por slide, con texto seleccionable y buscable,
enlaces pulsables y fuentes del tema incrustadas. Úsalo cuando necesites copiar texto del PDF.
Ten en cuenta que los efectos (filtros, mezclas) pueden verse distintos en modo vectorial.

### `--raster`

Confirma el modo ráster por defecto (se conserva por compatibilidad hacia atrás). Cada slide se
captura a 3840×2160 y las capturas se imprimen con el mismo Chromium en páginas del mismo tamaño
(las páginas A4 de `--notes` mantienen sus notas como texto). El texto de la slide no se puede
seleccionar y el archivo pesa más. Vale con `--steps`, `--notes` y `--slides`.

### Errores

Cualquier error sale con código 1 y no deja ningún PDF (uno anterior no se toca):

- el build falla: el mismo mensaje que `build`;
- un `--slides` incorrecto (`--slides 9: the presentation has 5 slides, numbered from 1 to 5.`), un
  rango al revés (`4-2`) o `--steps` con `--notes`: se comprueban antes de generar o escribir nada;
- la página falla al imprimirse: una slide que lanza una excepción al pintarse (con su
  `slide.tsx`), una excepción sin capturar, un `console.error` o un archivo que no carga. Ejecuta
  `slidebreeze check` para ver el problema sobre su slide;
- la página pide algo que no es su propio archivo: la petición se bloquea y se informa, porque el
  HTML final no debe hacer ninguna petición. Nada sale de tu equipo.

## `slidebreeze add image <slide-id> <path> [--key <key>]`

Copia la imagen a la carpeta de una slide existente y registra `<key>: { file: <filename> }` en
su `text.yaml`. La clave por defecto es `image`. Una slide inexistente, una clave ocupada o un
nombre de destino existente fallan sin sobrescribir contenido. Se conservan comentarios y otras claves.

## `slidebreeze inspect <slide-id-or-image-path> [--key <key>]`

Arranca un servidor de loopback y abre la imagen a tamaño original sobre un fondo neutro con una
capa SVG interactiva. Dibuja un crop, un destino de zoom menor dentro de él, hotspots etiquetados
y hasta ocho rectángulos de grupo etiquetados. **C** imprime YAML en la terminal; **S** guarda
`crop`, `zoom_target`, `hotspots` y `groups` dentro del mismo objeto de imagen de `text.yaml`
(clave por defecto: `image`), conservando el resto del contenido y los comentarios. Las rutas de
imagen suelta solo permiten copiar, al no tener destino YAML asociado. Ctrl+C detiene el servidor.
La herramienta nunca se incluye en el runtime. Consulta el [workflow completo de imágenes](images.md).

```bash
pnpm slidebreeze add image intro ./workflow.png --key workflow_screenshot
pnpm slidebreeze inspect intro --key workflow_screenshot
pnpm slidebreeze inspect ./screenshot.png
```

## `slidebreeze thumbnail [carpeta]`

Exige que **validate y check pasen con cero errores en todo el deck**, incluso con `--slide`.
Los avisos no bloquean la exportación. Reutiliza las capturas del primer paso (paso 0) de Chromium,
con fuentes cargadas y animaciones terminadas. Escribe `output/thumbnails/<slide-id>.png` a
1280×720 por defecto. No genera el HTML final. Si falla la revisión previa, no toca los thumbnails
existentes; check sí escribe sus capturas habituales en `.slidebreeze/check/`.

| Opción         | Significado                                                                                     |
| -------------- | ----------------------------------------------------------------------------------------------- |
| `--width <px>` | Ancho entero positivo; el alto se redondea al píxel más cercano, manteniendo 16:9.              |
| `--slide <id>` | Exporta solo esta slide; la revisión previa sigue siendo de todo el deck.                       |
| `--og`         | Escribe además `output/og.png` a 1200×630 de la primera slide, independientemente de `--slide`. |

OG conserva las proporciones con bandas neutras, sin estirar ni recortar la slide. Thumbnail
necesita la misma instalación de Chromium que check. Usa los previews en un README o blog:

```bash
pnpm slidebreeze thumbnail
pnpm slidebreeze thumbnail talks/q3 --width 640 --slide intro --og
```

```markdown
![Preview de la presentación](output/thumbnails/intro.png)
```
