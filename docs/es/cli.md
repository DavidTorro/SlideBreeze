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
