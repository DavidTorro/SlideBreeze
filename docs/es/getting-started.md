# Primeros pasos

Necesitas Node 22.18 o posterior y pnpm.

## Crear un proyecto

```bash
pnpm create slidebreeze mi-charla
```

> **Antes de la primera versión** los paquetes todavía no están en npm: los proyectos se crean desde
> un clon del repositorio. Ejecuta `pnpm install` una vez en el repositorio y después, desde la
> carpeta donde quieras el proyecto:
>
> ```bash
> node <repositorio>/packages/create-slidebreeze/src/bin.ts mi-charla
> ```
>
> El proyecto nuevo usa el `slidebreeze` del repositorio con una dependencia `link:`.

`mi-charla` es la carpeta y el `id` de la presentación, que da nombre al archivo final: letras,
cifras, `-` y `_`. El título empieza siendo «Mi Charla»; se cambia en `presentation.json`.

| Opción              | Significado                                                                     |
| ------------------- | ------------------------------------------------------------------------------- |
| `--lang <etiqueta>` | Idioma de la presentación, como `es` o `pt-BR`: fija `lang`. Por defecto, `en`. |

Sin nombre, el comando lo pregunta; si no hay terminal donde preguntar (lo lanza un agente de IA),
se para y pide que se le pase el nombre. Una carpeta que ya existe y no está vacía nunca se toca. El
comando no instala nada.

Obtienes:

```text
mi-charla/
├── presentation.json     orden de las slides, tema (colores y fuentes), título e idioma
├── slides/01-intro/
│   ├── slide.tsx         el diseño de la slide de ejemplo
│   └── text.yaml         sus textos y las notas del ponente
├── assets/fonts/         las fuentes del tema con sus licencias, para que funcione sin conexión
├── AGENTS.md             cómo hacer la presentación, para tu agente de IA (CLAUDE.md lo importa)
├── README.md
├── package.json          scripts: dev, build, validate, check, typecheck
├── tsconfig.json
└── .gitignore            node_modules/, output/, .slidebreeze/
```

Sin `vite.config.ts` ni configurar Tailwind: los dos vienen dentro de `slidebreeze`.

## Previsualizar

```bash
cd mi-charla
pnpm install
pnpm dev
```

`pnpm dev` imprime una dirección local. Ábrela: → y ← recorren la slide y sus pasos, F pasa a
pantalla completa y H enseña todas las slides. Al guardar un archivo la página se actualiza; un
error sale en su propia slide con el archivo, la línea y una pista.

## Hacer la presentación

- **Con un agente de IA:** abre la carpeta con tu agente de programación y describe la charla: tema,
  fuentes, público, duración y el estilo que quieres. `AGENTS.md` le explica SlideBreeze y cómo
  revisar sus propias slides.
- **A mano:** cada slide es una carpeta en `slides/` con su diseño en `slide.tsx` y todos sus textos
  en `text.yaml`. `pnpm slidebreeze add slide datos` añade una al final.

Cualquiera puede cambiar los textos de `text.yaml` sin tocar el diseño. Funcionan `**negrita**` y
`*cursiva*`, y `notes` son las notas del ponente, que nunca salen en la slide.

## Revisarla

```bash
pnpm validate   # revisa todos los archivos sin navegador, en menos de un segundo
pnpm check      # captura cada slide en cada paso y busca problemas
```

`check` guarda sus capturas en `.slidebreeze/check/` e informa del texto que no cabe, el contraste
bajo, las imágenes que no cargan y los errores, con el archivo y la clave de `text.yaml` que hay que
arreglar. La primera vez descarga Chromium (unos 150 MB). Todas las reglas están en la
[referencia de la CLI](cli.md).

## Compartirla

```bash
pnpm build
```

Escribe `output/mi-charla.html`: un único archivo con las slides, los estilos, las fuentes y las
imágenes dentro. Se abre con doble clic y funciona sin conexión.

Para tener un PDF, abre ese archivo e imprímelo (Ctrl+P, o Cmd+P en Mac) eligiendo **Guardar como
PDF**. Cada slide va en su propia página 16:9 de 1920 × 1080 px, en su estado final: todos los pasos
revelados y todas las animaciones terminadas, sin la barra de progreso ni la vista general. Los
vídeos se imprimen como su portada o, si no tienen, como su primer fotograma. Al cerrar el diálogo de
impresión, la presentación sigue donde estaba. Se ve mejor en Chrome y Edge.
