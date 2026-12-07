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
| `slidebreeze check [carpeta]`    | Pinta cada slide en cada paso, hace capturas y mide problemas    |

`validate` y `pdf` se añadirán a esta página cuando lleguen.

## Comportamiento común

- **Qué proyecto.** `dev`, `build` y `check` trabajan en la carpeta actual o en la que se les pase:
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

El archivo lleva dentro el runtime, las slides, los estilos, las imágenes y las fuentes, y se abre
sin conexión. Cualquier error (en `presentation.json`, un `text.yaml`, un `style.css`, una slide que
no compila) detiene el build con el mensaje y el código de salida 1.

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

## `slidebreeze check [carpeta]`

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
error   slides/01-intro/text.yaml:2:7  key title  intro@0  [text-overflow]
        "Slides that breathe, even with a much longer title" is cut off by its box <div.h-[200px].overflow-hidden> by 96 px.
        Hint: Shorten the text in text.yaml, or give its box more room in slide.tsx (a larger or automatic size, a smaller font).

1 error, 0 warnings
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
      "column": 7,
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

`line` cuenta desde 1 y `column` desde 0. `line`, `column`, `key`, `slide`, `step` y `hint` solo
aparecen cuando aplican. `screenshots` lista todas las capturas de la ejecución, relativas al
proyecto.

### Chromium

`check` necesita Chromium; `dev` y `build` no lo cargan nunca. La primera vez, `check` lo descarga
(unos 150 MB) en la caché de Playwright de tu equipo, que comparten todos los proyectos, con un aviso
antes de empezar y su progreso. Sin conexión, el error lo dice: vuelve a ejecutar
`slidebreeze check` cuando tengas conexión.
