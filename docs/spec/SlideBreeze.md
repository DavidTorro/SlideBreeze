# SlideBreeze

> **Framework open source para crear presentaciones web visuales, animadas y portables con ayuda de agentes de IA.**
>
> **Dominio:** [slidebreeze.com](https://slidebreeze.com) (adquirido por el fundador).
> **Estado:** fases 0 y 1 implementadas (motor completo y demo de 5 slides); la siguiente es la fase 2.
> **Versión del documento:** 0.2 · 5 de diciembre de 2026.

---

## 1. Resumen del proyecto

**SlideBreeze** es un **framework**, no una aplicación tradicional, un _skill_ ni un servidor MCP. Permite que agentes de programación como **Claude Code** y **Codex** creen, modifiquen y empaqueten presentaciones web de alta calidad a partir de instrucciones en lenguaje natural y, cuando estén disponibles, fuentes como PDF, páginas web o documentos.

La premisa: **la IA diseña y genera; SlideBreeze aporta la estructura, el motor, las convenciones y las herramientas para ver, comprobar, empaquetar y exportar.**

El resultado final es **un único archivo HTML autocontenido** que se abre con doble clic en cualquier ordenador, sin internet y sin instalar nada. También se puede exportar a **PDF** o subir a cualquier hosting como web estática.

### Propuesta de valor

- **Diseño con libertad:** presentaciones únicas, no una colección rígida de plantillas.
- **Animación como parte del sistema:** pasos, entradas y transiciones coherentes con una sola palabra.
- **Textos editables por cualquiera:** el contenido vive en archivos YAML separados del diseño.
- **Editable por diapositiva:** cambios locales sin regenerar el proyecto y con menos consumo de contexto.
- **La IA comprueba su propio trabajo:** `check` hace capturas y mide errores visuales.
- **Distribución trivial:** un solo archivo HTML para enviar por email, copiar a un USB o subir a una web.
- **Open source:** licencia MIT, extensible y documentado en inglés y español.

## 2. Qué es y qué no es

| SlideBreeze **sí es**                                  | SlideBreeze **no es**                                      |
| ------------------------------------------------------ | ---------------------------------------------------------- |
| Un framework y motor para presentaciones web           | Un editor visual tipo PowerPoint                           |
| Una base técnica que los agentes pueden utilizar       | Un _skill_ obligatorio o dependiente de un agente concreto |
| Un formato de proyecto y una biblioteca de capacidades | Un MCP obligatorio                                         |
| Un sistema de comprobación, empaquetado y exportación  | Una plataforma SaaS                                        |
| Una forma de generar presentaciones distintas          | Un generador que impone una única plantilla                |

**Distinción fundamental:** la generación inteligente vive en el agente que escribe los archivos del proyecto. SlideBreeze no incorpora un modelo de IA propio.

## 3. Público y escenarios

### Público inicial

- Personas que encargan presentaciones a Claude Code o Codex.
- Desarrolladores que quieren presentaciones HTML de nivel profesional.
- Estudiantes, docentes, ponentes y equipos técnicos que necesitan resultados cuidados sin maquetar a mano.
- Personas no técnicas que solo retocan textos de una presentación ya creada.

### Escenarios representativos

1. «Crea una presentación de 12 diapositivas sobre el proyecto a partir de este PDF, con estética editorial y transiciones suaves».
2. «Convierte esta URL y estas notas en una exposición de 10 minutos».
3. «Rediseña solo la diapositiva 4; no toques las demás».
4. «Añade un gráfico animado a la diapositiva 7».
5. Una persona no técnica corrige una cifra y un título directamente en el `text.yaml`.
6. «Genera el HTML para enviarlo por email y un PDF con mis notas para ensayar».

## 4. Principios de diseño

1. **El contenido manda:** narración y jerarquía antes que efectos ornamentales.
2. **Libertad visual por diapositiva:** composiciones distintas dentro de un sistema coherente.
3. **Convenciones legibles para la IA:** estructura predecible, archivos pequeños y contratos claros.
4. **Edición localizada:** una carpeta por diapositiva; contenido y diseño separados.
5. **Se ve igual en todas partes:** lienzo fijo, fuentes incluidas, mismo resultado en portátil, proyector y PDF.
6. **Portable y offline:** el archivo final no depende de internet ni de nada instalado.
7. **Accesibilidad y degradación elegante:** movimiento reducido cuando se pide y contenido legible sin animaciones.
8. **Mínima fricción para quien presenta:** abrir, avanzar, retroceder y cerrar.
9. **Verificable:** todo lo que la IA hace se puede comprobar con una herramienta, no solo suponer.

## 5. Experiencia de uso

### 5.1 Creación mediante un agente

1. El usuario da una instrucción y, opcionalmente, materiales de referencia.
2. El agente analiza fuentes, organiza la historia y decide el lenguaje visual.
3. El agente crea el proyecto (`pnpm create slidebreeze`) y añade diapositivas.
4. El agente ejecuta `validate` y `check`, mira las capturas y corrige hasta que todo sale en verde.
5. El usuario pide cambios concretos («cambia el diseño de la 3»).
6. El agente modifica únicamente los archivos de esa diapositiva y vuelve a comprobarla.
7. Se genera el HTML único y, si se quiere, el PDF.

**Aclaración:** la lectura de PDFs y URLs la realiza el agente. El motor no implementa OCR, extracción web ni generación de contenido.

### 5.2 Edición de textos por personas no técnicas

- Los textos, rutas de imagen y notas viven en `text.yaml`, uno por diapositiva.
- Se edita con cualquier editor de texto; admite **negrita** y _cursiva_ sencillas.
- Tras editar, se regenera el HTML (con `slidebreeze dev` abierto se actualiza solo, o se le pide a la IA).
- El HTML final nunca se edita a mano.

### 5.3 Reproducción

- Se abre el archivo HTML con doble clic en cualquier navegador moderno.
- Se navega con teclado, clic, gestos táctiles o un mando de presentación.
- No hay instalación, servidor ni proceso que cerrar: es un archivo.

### 5.4 Publicación online

El mismo archivo HTML puede subirse a cualquier hosting estático. El hosting **no** es requisito.

## 6. Decisiones técnicas

| Área                      | Decisión                                                                      |
| ------------------------- | ----------------------------------------------------------------------------- |
| Lenguaje                  | **TypeScript**                                                                |
| Renderizado               | **HTML y CSS** sobre un lienzo fijo de 1920×1080                              |
| Sintaxis de diapositivas  | **TSX con un runtime JSX propio que genera DOM**, sin React                   |
| Contenido                 | **YAML** por diapositiva (`text.yaml`)                                        |
| Estilos                   | **Tailwind v4** de serie + tema en `presentation.json` + CSS aislado opcional |
| Animaciones               | **Web Animations API (WAAPI)**                                                |
| Desarrollo y build        | **Vite**                                                                      |
| Formato de salida         | **Un único HTML autocontenido** + PDF                                         |
| Comprobación visual y PDF | **Playwright + Chromium** (solo al construir, nunca en el archivo final)      |
| CLI                       | **Node.js / TypeScript**                                                      |
| Plataforma                | **Windows, macOS y Linux**                                                    |
| Idioma                    | Código en inglés; documentación en inglés y español                           |
| Licencia                  | **MIT**                                                                       |

## 7. El proyecto de una presentación

### 7.1 Estructura

```text
mi-presentacion/
├── presentation.json        ← orden, tema y datos generales
├── slides/
│   ├── 01-intro/
│   │   ├── slide.tsx        ← diseño (lo escribe la IA)
│   │   ├── text.yaml        ← textos, imágenes y notas (lo edita cualquiera)
│   │   ├── style.css        ← opcional, aislado a esta slide
│   │   └── images/          ← opcional
│   └── 02-datos/
│       └── ...
├── styles/
│   └── global.css           ← opcional, piezas compartidas
├── assets/
│   └── fonts/               ← opcional, fuentes propias
├── AGENTS.md                ← instrucciones para la IA que hace la presentación
└── output/                  ← todo lo generado (no se edita)
    ├── mi-presentacion.html
    └── pdf/
        ├── mi-presentacion.pdf
        ├── mi-presentacion-steps.pdf
        └── mi-presentacion-notes.pdf
```

- **`slide.tsx` y `text.yaml` siempre existen**; `style.css` e `images/` solo si hacen falta.
- **El orden lo decide `presentation.json`**, no el nombre de las carpetas.
- **`output/`** se puede borrar y regenerar en cualquier momento; se ignora en git.
- Las capturas de `check` se guardan aparte, en la carpeta oculta `.slidebreeze/check/`, y los tipos
  generados de cada `text.yaml`, en `.slidebreeze/types/` (ver §8.3).
- **Un proyecto nuevo** (`pnpm create slidebreeze`, §14.5) trae `presentation.json` con un tema
  completo (colores y fuentes) y una slide de ejemplo en `slides/01-intro/` que enseña lo esencial
  (texto del YAML, pasos, presets, `stagger` y un icono); las fuentes del tema en `assets/fonts/`
  con su licencia, para funcionar sin conexión desde el principio; `AGENTS.md` (§16) y un
  `CLAUDE.md` que lo importa; un `README.md` corto para personas; `package.json` con la dependencia
  `slidebreeze` y los scripts `dev`, `build`, `validate`, `check` y `typecheck`; `tsconfig.json`
  como pide §8.3; y `.gitignore` (`node_modules/`, `output/`, `.slidebreeze/`). Ni
  `vite.config.ts` ni CSS propio.

### 7.2 `presentation.json`

```json
{
  "$schema": "./node_modules/slidebreeze/schema/presentation.schema.json",
  "id": "demo-slidebreeze",
  "title": "Una nueva forma de presentar",
  "lang": "es",
  "theme": {
    "colors": { "bg": "#14141F", "text": "#F1EFE8", "accent": "#5DCAA5", "muted": "#B4B2A9" },
    "fonts": { "heading": "Fraunces", "body": "Inter" },
    "letterbox": "#0B0B12",
    "dark": { "colors": { "bg": "#090910", "text": "#FFFFFF" } }
  },
  "transition": "fade",
  "progress": true,
  "slides": [
    { "id": "intro", "dir": "slides/01-intro", "section": "Apertura" },
    { "id": "datos", "dir": "slides/02-datos", "section": "Contexto", "transition": "zoom" }
  ]
}
```

- **Obligatorios:** `id`, `title` y `slides` (al menos una slide, cada una con `id` y `dir`). El
  resto es opcional.
- `id` de la presentación y de cada slide: letras, cifras, `-` y `_`, empezando por letra o cifra.
  El de la presentación nombra el archivo final (§13); los de las slides no se pueden repetir.
- `dir`: carpeta de la slide, relativa al proyecto y dentro de él (sin `..` ni rutas absolutas, ni
  enlaces hacia fuera; §19). Debe existir y contener `slide.tsx` y `text.yaml` (§7.1). Dos slides no
  pueden compartir carpeta.
- `lang` (por defecto `"en"`) decide el formato de números de `count` (§11.2) y el idioma del
  documento; debe ser una etiqueta de idioma válida (`es`, `es-ES`, `pt-BR`…).
- `theme.colors` y `theme.fonts` usan claves con nombres simples (`accent`, `body`); los nombres de
  fuente, solo letras, cifras, espacios y `-` (§12.1). Si no hay `theme.letterbox`, `theme.colors.bg`
  debe ser hexadecimal para derivar el color de las bandas; `theme.letterbox` es opcional (ver §9).
- `theme.dark` es opcional: overrides de `colors`, `fonts` y `letterbox`; los tokens no indicados
  heredan el tema base. Solo si existe se habilitan el botón ☀/🌙 y la tecla T (§10.2). Empieza en
  el tema base, no en la preferencia del sistema; recuerda la elección por ID de presentación en
  localStorage (si no está disponible, funciona durante la sesión). Las fuentes de ambos modos
  se incrustan. Las bandas usan `dark.letterbox`, o el del tema base; sin ninguno, se derivan del
  fondo efectivo, que debe ser hexadecimal.
- `transition` (por defecto `"fade"`) es la transición por defecto; cada slide puede tener la suya.
  Valores: `none`, `fade`, `slide` o `zoom` (§11.1).
- `progress` (por defecto `false`): con `true` se ve una barra de progreso fina en el borde inferior
  del lienzo (§10.2).
- `section` agrupa diapositivas en la vista general. Cada slide indica su sección por su nombre; las
  slides consecutivas con el mismo nombre forman un grupo y una slide sin `section` no pertenece a
  ninguno. Una sección no puede volver a aparecer tras otras slides (A, B, A es un error), así que
  reordenar no cambia la sección de las demás (§7.3).
- `sections` de nivel superior es opcional e incompatible con `section` por slide. Es una lista no
  vacía de `{ "title": "Contexto", "slides": ["intro", "datos"] }`, con listas de IDs no vacías:
  todos deben existir y cada slide debe aparecer exactamente una vez. El orden de secciones y de
  sus IDs manda sobre el de `slides`. Genera una portada antes de cada sección, sin carpeta ni
  YAML, con los tokens del tema y sin pasos ni notas. Sus IDs son `section-1`, `section-2`…;
  si uno ya existe, se añade `-cover` tantas veces como haga falta.
- `showSectionProgress: true` muestra progreso segmentado por sección, independiente de `progress`.
  `sectionBreak: "pause"` pide una segunda pulsación en la misma dirección para cruzar de sección
  (§10.2). Ambos son opcionales.
- Una clave desconocida es un error (atrapa erratas como `"transtion"` y sugiere la buena), salvo
  `$schema`.
- Cada error indica el archivo, la ruta del campo y qué escribir, por ejemplo:
  «presentation.json: `slides[1].dir` must be a folder path like "slides/02-data"». En `dev` se
  pinta sobre el lienzo, con el mismo aspecto que los errores de una slide, y sale también en la
  terminal; al guardar el arreglo la presentación vuelve (§14.3). `build` termina con error.
- El esquema se define con Zod y se publica en el paquete como JSON Schema
  (`schema/presentation.schema.json`, generado desde Zod) para autocompletado en el editor. Zod solo
  se usa al construir: nunca viaja en el HTML final.

Ejemplo mínimo con portadas automáticas:

```json
{
  "id": "capitulos",
  "title": "Por capítulos",
  "slides": [
    { "id": "intro", "dir": "slides/01-intro" },
    { "id": "datos", "dir": "slides/02-datos" }
  ],
  "sections": [{ "title": "Contexto", "slides": ["datos", "intro"] }],
  "showSectionProgress": true,
  "sectionBreak": "pause"
}
```

### 7.3 Identidad y estabilidad

- Cada diapositiva tiene un **ID estable**.
- Se pueden reordenar, cambiar y añadir diapositivas sin reescribir las restantes.

### 7.4 Plan editorial opcional

`outline.yaml`, en la raíz, describe público, propósito, duración en minutos, fuentes y capítulos
con una intención y composición por slide. Es un artefacto de autoría: no cambia `presentation.json`
ni `text.yaml`, no se incrusta y puede planear slides todavía inexistentes. Un `target` opcional
expresa mínimo, máximo y razón del número elegido; no hay mínimo universal ni regla de una slide
por minuto. El agente decide la profundidad leyendo las fuentes y nunca añade relleno.

## 8. Escribir una diapositiva

### 8.1 `text.yaml`

```yaml
title: Presentamos **SlideBreeze**
subtitle: Slides que *respiran*
points:
  - Diseño libre
  - Animación integrada
  - Un solo archivo HTML
photo: images/hero.jpg
notes: |
  Saludar y explicar en 30 segundos de qué va.
```

### 8.2 `slide.tsx`

```tsx
import { defineSlide } from "slidebreeze";
import type { Text } from "./text.yaml";

export default defineSlide<Text>(({ text }) => (
  <section class="grid grid-cols-[1.3fr_1fr] gap-24 p-32 bg-bg text-text">
    <div>
      <h1 animate="fade-up" class="font-heading text-8xl">
        {text.title}
      </h1>
      <p class="text-muted">{text.subtitle}</p>
      <ul stagger={80}>
        {text.points.map((p, i) => (
          <li step={i + 1} animate="fade-up">
            {p}
          </li>
        ))}
      </ul>
    </div>
    <img step={3} src={text.photo} alt="" />
  </section>
));
```

### 8.3 Reglas

- El framework lee el `text.yaml` de la carpeta y lo pasa a la slide como `text`.
- `**negrita**` y `*cursiva*` del YAML se convierten solas al colocar el valor en JSX.
  - Un asterisco solo es marca si toca el texto que envuelve: `5 * 3` y cualquier asterisco sin
    pareja se muestran tal cual.
  - El texto nunca se interpreta como HTML: un `<script>` escrito en el YAML se ve como texto.
  - En atributos (`alt`, `title`…) el valor se usa sin marcas.
- Las listas del YAML llegan como listas.
- Las rutas de imagen y de vídeo se resuelven desde la carpeta de la slide y se incrustan en el HTML
  final. Un valor es ruta de imagen si es relativo y acaba en `.png`, `.jpg`, `.jpeg`, `.gif`,
  `.webp`, `.avif` o `.svg`, y ruta de vídeo si acaba en `.mp4` o `.webm`; si el archivo no existe,
  `dev` da error en lugar de la slide indicando archivo, línea y clave, y `build` termina con error.
- Una dirección `http(s)://` cuya ruta acaba en una extensión de imagen (`https://…/foto.jpg?w=800`)
  es una imagen remota: `build` la descarga y la incrusta (§13); `dev` la deja como está. Una
  dirección de vídeo es un error de `build`. Las demás direcciones son texto o destino de un enlace.
- Se escribe `class`, no `className`.
- `defineSlide` da tipado: el editor y `validate` saben qué textos existen.
  - SlideBreeze genera un archivo de tipos por slide a partir de su `text.yaml` en
    `.slidebreeze/types/<carpeta de la slide>/text.d.yaml.ts`; `dev` lo crea al arrancar y lo
    actualiza al guardar el YAML, y `validate` lo escribe cada vez que se ejecuta (también con
    errores), así que en un clon nuevo o en CI basta `slidebreeze validate` antes de `tsc`. No se
    edita a mano ni se sube a git.
  - La slide lo usa con `import type { Text } from "./text.yaml"` y `defineSlide<Text>(…)`. Así el
    editor autocompleta `text.` y marca en rojo una clave que no existe. El `<Text>` es opcional:
    sin él la slide funciona igual, pero sin esa ayuda.
  - Para que funcione, el `tsconfig.json` del proyecto lleva `"allowArbitraryExtensions": true` y
    `"rootDirs": [".", ".slidebreeze/types"]`, e incluye `.slidebreeze/types`.
- Si el diseño usa un texto que no está en el YAML, `validate` da error indicando archivo, línea y
  clave; en `dev` el mismo error aparece en lugar de la slide. `validate` sigue los textos desde el
  `text` de `defineSlide` (`text.a.b`, desestructuración y elementos de una lista recorrida con
  `.map`); un acceso que solo se conoce al ejecutar (`text[clave]`) no se revisa.
- Una clave del YAML que el diseño no usa es un aviso de `validate`, salvo `notes`. El texto escrito
  directamente en el código (texto JSX, `alt`, `title`, `aria-label`…) también es un aviso (§16).
- Una slide que no compila (`slide.tsx` mal escrito, un `text.yaml` que no se puede leer, una imagen
  que no existe, un `style.css` con errores) muestra en `dev` su error en lugar de la slide, con
  `archivo:línea:columna`, el trozo de código y la pista; las demás siguen funcionando (§14.3).
- `notes` son las notas del ponente: no se pintan en la slide.

### 8.4 Primitivas visuales opcionales

`slidebreeze/visuals` es un subpath opcional: solo se incrusta si el deck lo importa. No añade
Three.js ni coste al runtime predeterminado; todo su código vive en `runtime/visuals/`.

- `Diagram` combina nodos HTML medibles y conectores SVG; `BarChart` ofrece barras y una tabla
  semántica alternativa; `Matrix` es una tabla con encabezados opcionales. Etiquetas, datos y
  descripciones vienen del autor/YAML. No incrustan HTML sin escapar. Los datos no se mutan; se
  rechazan geometría no finita, IDs duplicados, enlaces inexistentes y matrices irregulares antes
  de construir contenido parcial. Las barras admiten ceros y valores no negativos.
- `ProgressBar`: `value` finito de 0 a 100 y `label` obligatorio; `sublabel`, `showValue`, `color`
  y `duration` opcionales (1.200 ms). Relleno con ancho final fijo y entrada `scaleX`; el porcentaje
  usa `count`. Admite `stagger` desde el contenedor y semántica `progressbar`.
- `Timeline`: lista no vacía de eventos con `date`, `title` y descripción/icono/color opcionales;
  horizontal por defecto o vertical. `revealSteps` deja el primero visible y asigna pasos 1, 2…
  a los siguientes (un paso explícito gana); sin él, `stagger` de 100 ms. Conectores con su evento,
  anteriores visibles en `muted` y último en `activeColor`.
- `Hotspot`: punto en coordenadas del lienzo (`x`: 0–1920, `y`: 0–1080), con `label` y cuerpo,
  imagen e icono opcionales. Hover, foco o toque abre un tooltip limitado al lienzo; Esc lo cierra.
  El punto predeterminado tiene un pulso de entrada gestionado, no un bucle infinito.
- `Compare`: imágenes `before` y `after`, `initial` de 0 a 1 (0,5 por defecto), dirección horizontal
  o vertical y etiquetas opcionales. Separador con range nativo para ratón, tacto y teclado,
  sin transiciones animadas; las copias estáticas conservan la comparación actual.
- `ZoomPan`: `file`, `label`, `crop` y `zoom_target` como `[x, y, ancho, alto]` en píxeles de imagen;
  tamaños positivos y objetivo dentro del recorte. Ajusta el recorte y amplía/desplaza al objetivo
  sin deformar. `width` y `height` por defecto del recorte; `duration`, 1.200 ms.

Los cinco aceptan `class`, `step` y `animate`; sus animaciones siguen el ciclo del runtime y el
fundido de 200 ms con movimiento reducido (§11.3). `validate` revisa imágenes PNG/JPG/WebP/SVG de
`Compare`, `Hotspot` y `ZoomPan` (`visual-image`, error), archivos inexistentes (`missing-file`) y
límites de coordenadas de `Hotspot` (`hotspot-coordinate`, error), cuando puede leer los valores
JSX/YAML estáticamente, incluidos spreads de listas YAML. No adivina expresiones calculadas; el
resto de restricciones se comprueba al construir el componente en runtime.

- `Box`, `Point`, `scaleBox`, `regionOf`, `centerOf`, `edgePath` y `place` ayudan a componer gráficos
  con geometría verificable. `VisualError` comunica entradas inválidas.
- `sequence` calcula retrasos para animaciones de una misma entrada o paso, con `every` (separación
  entre inicios) o `after` (distancia al final anterior, negativa para solapar), nunca ambos.
  Conserva las tuplas y no crea relojes ni navegación propios. `zoomFrom` une dos cajas de igual
  proporción mediante una animación personalizada y su origen de transformación; el contenido
  ampliado se distribuye a su tamaño final para preservar la impresión.
- `sceneElement` y `createScene` ofrecen un ciclo de escena con renderer proporcionado por el deck:
  primer dibujo síncrono, estados `loading`/`ready`/`fallback`/`still`, pausa al ocultarse, movimiento
  reducido, controles expresos, desconexión y liberación de recursos. Las copias para vista general
  y PDF se detectan antes de crear GPU/renderer. El autor aporta una alternativa estática y una
  descripción semántica. `sceneCommand` conecta controles y `animationProgress`/`revealProgress`
  exponen progreso semántico sin duplicar la lógica interna en cada presentación.

La firma y ejemplos están en `docs/en/visuals.md`, `docs/es/visuals.md` y sus guías de escenas.
Radar usa geometría, secuencias y zoom públicos; Adapter Lab conserva su geometría Three.js local
pero delega el ciclo de vida al framework. No hay un formato nuevo de slide ni cambios a `animate`.

#### Producto y coordinación explicativa reutilizables

`matrixProduct(left, right, row?, column?)` crea un modelo numérico separado e inmutable: valida matrices rectangulares finitas, dimensiones compatibles y coordenadas de base cero; conserva los factores, el producto, los términos y la suma seleccionada. No calcula rangos ni interpreta álgebra simbólica. `MatrixProduct` lo presenta con las tablas semánticas existentes, etiquetas del YAML, ejes opcionales con significado propio, selección y suma parcial explícitas. No contiene tipos de LoRA ni presupone que los factores ahorren memoria.

`cueStage({ cues, views, onError? })` reutiliza `sceneElement`: una vista base y una por cue, cues estables fuera de las vistas cambiantes, solo la fase más reciente revelada visible. No añade reloj, navegación ni observadores independientes. Las copias estáticas resuelven sus propios cues. Los selectores deben sobrevivir a las copias sin IDs: usar atributos `data-*` o clases estables, no selectores dependientes de IDs. `CodePanel` muestra código literal escapado, con selección de líneas de base uno y caption del autor; no ejecuta ni depura ese código. Las fases y las líneas activas se reemplazan, no se acumulan.

Guías: `docs/en/matrix-products.md`, `docs/es/matrix-products.md`, `docs/en/explanation-cues.md`, `docs/es/explanation-cues.md`. La referencia `examples/explanatory-lab/` utiliza las mismas APIs para matrices/LoRA y pedidos de cafeterías por recetas, sin otro controlador de dominio. El runtime predeterminado no importa estas utilidades.

### 8.5 Escenas dirigidas y recursos bajo demanda

`direct` compone poses de cámara/capas según cues de los pasos existentes; `directedStage` aplica
transform/opacity/filter a un escenario DOM/SVG y proyecta anotaciones sin escalarlas. `cameraMatrix`
y `project` permiten usar el mismo recorrido en un renderer propio. Las copias usan `still` para
su pose estática; no crean renderer. La matriz se exporta como tipo `CameraMatrix`, sin colisionar
con el componente `Matrix`.

El ciclo opcional añade `suspended`: slides ocultas no crean renderer y liberan el suyo al salir;
solo conservan su watcher de visibilidad. Al volver recrean el renderer para sus pasos actuales,
en pausa. La pestaña en segundo plano pausa sin recrearlo; un fallo real mantiene fallback
permanente. El primer dibujo visible sigue siendo previo a la pintura. Se evitan escrituras de
estilo idénticas que realimentarían el observer. Guías: `docs/en/direction.md`, `docs/es/direction.md`.

### 8.6 Continuidad visual opcional

`continuityElement`/`createContinuity` conectan entidades con la misma clave `data-continuity`
única por slide. En navegación adyacente, dos instantáneas inertes viajan entre sus cajas lógicas,
con transform/opacity; avance y retroceso mantienen la relación. Saltos lejanos, movimiento
reducido, elementos ocultos por pasos o animados por el runtime aterrizan sin vuelo conflictivo.
La geometría se refresca tras cambios de contenido/estilo y carga de fuentes. Interrupción,
impresión, vista general y desconexión cancelan las animaciones y liberan la capa. No se modifica
el navegador ni se exige View Transitions. Opciones/claves inválidas fallan claramente; un fallo
parcial de Web Animations limpia lo ya creado. Es continuidad de contenido autosuficiente, no
morph arbitrario de mallas ni captura perfecta de cualquier selector CSS/SVG externo. Guías:
`docs/en/continuity.md`, `docs/es/continuity.md`.

### 8.7 Explicaciones interactivas opcionales

`Interactive` crea un fieldset DOM nativo aceptado como hijo JSX, con parámetros numéricos,
etiquetas visibles, valores formateados y explicación derivada por `compute`/`view` puros. Valida
rango, paso y nombres antes de calcular; prepara la vista antes de confirmar el estado. Un fallo
conserva el último valor/salida/revisión y se rechazan actualizaciones reentrantes. El `step`
del parámetro es el intervalo HTML del range, no un `data-step` de navegación. Los mismos
valores no recalculan. El teclado sigue siendo nativo sin activar el atajo de slides al pulsar
Espacio en un botón. No hay reloj, red, almacenamiento ni registro global.

`updateInteractive`, `resetInteractive`, `interactiveState` y `disposeInteractive` ofrecen control
explícito. Las copias conservan atributos y explicación actuales pero no listeners/controlador:
no reinician ni recalculan. CLI PDF exporta los valores iniciales de una página nueva; impresión
del navegador copia los valores de esa página, sin recuperar sesiones anteriores. La topología
de pasos/animaciones pertenece al contenedor estable, no a una vista de datos regenerada. Guías:
`docs/en/interactive.md`, `docs/es/interactive.md`.

## 9. Lienzo y escalado

- Cada diapositiva se diseña **para un lienzo fijo de 1920×1080 píxeles**.
- El framework escala el lienzo entero para que quepa en la ventana, lo centra y recalcula al cambiar el tamaño. El texto no se recoloca: lo que se ve al preparar es lo que verá el público.
- Dentro de la slide se mide en píxeles normales. **No se usan unidades relativas a la ventana** (`vw`, `vh`) ni _media queries_; `validate` avisa si aparecen.
- **Bandas (_letterbox_):** el espacio sobrante se rellena con un color derivado automáticamente de `theme.colors.bg` (mismo tono, algo más oscuro y apagado). Se puede fijar con `theme.letterbox`. Un único color para toda la presentación.
  - La derivación se hace en OKLCH al construir: luminosidad `L' = max(L × (0,7 + 0,22 × L), 0,12)`, croma `C' = 0,75 × C` y el mismo tono. Los fondos oscuros dan un casi negro con el tono del tema y los claros, una versión algo más apagada. Nunca da negro puro: con fondos casi negros, las bandas quedan un poco más claras que el fondo.
  - Para derivar, `theme.colors.bg` debe ser un color hexadecimal (`#14141F` o `#FFF`). Con otro formato hay que indicar `theme.letterbox`, que admite cualquier color CSS.
  - Sin `theme.colors.bg`, el lienzo es blanco y las bandas se derivan del blanco.
- Formato único en la v0.1: **16:9**.
- Se recomienda que las imágenes tengan algo más de resolución de la que ocupan, para verse nítidas en pantallas 4K.

## 10. Pasos y navegación

### 10.1 Pasos

- Un elemento con `step={n}` aparece al pulsar «siguiente». Sin `step`, se ve desde que entra la slide.
- `n` es un entero mayor que 0. Otro valor (`step={0}`, `step={1.5}`) es un error que `dev` muestra
  en lugar de la slide, con el archivo.
- Los pasos de una slide son sus números distintos, en orden: con `step={1}`, `step={3}` y
  `step={3}` hay dos pasos (1 y 3). Los huecos no cuentan.
- Elementos con el mismo número aparecen a la vez.
- Un paso oculto conserva su sitio: revelarlo no mueve nada de la slide. Un paso dentro de otro que
  sigue oculto también se ve oculto.
- «Siguiente» revela el próximo paso; cuando no quedan, pasa a la siguiente slide sin ningún paso
  revelado. En el último paso de la última slide no hace nada (no vuelve al principio).
- «Anterior» oculta el último paso revelado; sin pasos revelados, vuelve a la slide anterior:
  **al volver a una slide anterior, aparece completa**. En el principio de la primera slide no hace
  nada.
- Cada pulsación se aplica al momento: la navegación nunca hace cola. El runtime avisa de cada
  cambio a las animaciones (§11.3): entrar en una slide (hacia delante, hacia atrás o por salto) y
  revelar u ocultar un paso.

### 10.2 Controles

| Acción                   | Teclado           | Otros                                                       |
| ------------------------ | ----------------- | ----------------------------------------------------------- |
| Siguiente (paso o slide) | →                 | Clic en la mitad derecha · deslizar a la izquierda en móvil |
| Anterior                 | ←                 | Clic en la mitad izquierda · deslizar a la derecha          |
| Pantalla completa        | F                 | —                                                           |
| Vista general            | H (abre y cierra) | Esc para cerrar · clic en una slide para ir a ella          |
| Tema claro/oscuro        | T                 | Botón ☀/🌙, solo con `theme.dark`                           |

- **Sin anunciar:** AvPág / RePág también funcionan, para los mandos de presentación. Espacio,
  Inicio y Fin no hacen nada fuera de la vista general.
- Las teclas con Ctrl, Cmd o Alt no se interceptan (el navegador conserva sus atajos), y ninguna
  tecla navega si el foco está en un campo de texto.
- F entra y sale de pantalla completa; si el navegador lo impide, no pasa nada.
- El clic cuenta por mitades de la ventana. Un deslizamiento cuenta si es sobre todo horizontal y de
  al menos 50 px en pantalla.
- Los clics sobre elementos interactivos (enlaces, botones, vídeo, audio, campos de formulario,
  `summary`, contenido editable y lo que contienen) no navegan, ni el clic que termina una selección
  de texto.
- La dirección (`#/3/2` = slide 3, paso 2) guarda la posición al recargar o al compartir un enlace,
  también abriendo el archivo sin conexión.
  - Las portadas generadas por `sections` cuentan como slides en la dirección, vista general y
    selección del PDF.
  - La slide se cuenta desde 1 y el paso es cuántos pasos están revelados (0 = ninguno). `#/3`
    equivale a `#/3/0`, y así se escribe el paso 0.
  - Se actualiza sin crear entradas en el historial: el botón «atrás» del navegador sale de la
    presentación en vez de deshacer pasos.
  - Al abrir o recargar con una dirección, la slide aparece en ese paso en su estado final, sin
    animación (sin dirección, la primera slide reproduce su entrada; §11.3). Editar la dirección a
    mano lleva a la nueva posición.
  - Una posición que no existe se ajusta a la más cercana válida (`#/99` → última slide). Una
    dirección que no se entiende abre el principio; si cambia a algo que no es una posición (un
    ancla como `#notas`), la presentación no se mueve.
- **Vista general:** todas las slides en miniatura, completas y sin animar, en una rejilla de cuatro
  columnas dentro del lienzo, agrupadas por sección con su nombre (las slides sin sección van sin
  título). Cada miniatura lleva número de dos cifras y el primer encabezado, o su ID si no hay
  ninguno. Marca la slide actual y, si no caben, se desplaza en vertical.
  - Un clic en una miniatura, Enter o Espacio abre esa slide al principio (paso 0). H o Esc la cierran y
    vuelven a la posición de antes, sin cambios.
  - Teclado (§18): las flechas mueven la selección, que tiene un foco visible.
  - Mientras está abierta, los clics y deslizamientos no navegan.
- `sectionBreak: "pause"` exige una segunda pulsación en la misma dirección antes de cruzar una
  sección, al avanzar o retroceder. Los pasos de una slide no se pausan; los saltos por dirección
  o vista general tampoco.
- Sin controles del player que tapen el diseño salvo el botón de tema ☀/🌙 arriba a la derecha
  cuando existe `theme.dark`; se oculta en impresión, PDF y capturas de `check`.
  Barra de progreso fina opcional (`"progress": true`, §7.2): en el borde inferior del lienzo,
  crece al avanzar de slide. `showSectionProgress` añade el progreso segmentado por sección.

## 11. Animaciones

### 11.1 Tres niveles

1. **Catálogo con nombre:** `animate="fade-up"`. `animate` dice **cómo** aparece; `step` dice **cuándo**.
   - Básicas: `fade`, `fade-up`, `fade-down`, `fade-left`, `fade-right`, `zoom`, `blur`, `pop`. Los
     `fade-*` llevan el nombre de hacia dónde se mueven (`fade-left` entra desde la derecha) y
     recorren 48 px del lienzo.
   - Especiales para datos: `draw`, `count`, `grow` y `grow-x` (ver 11.2).
   - Texto, fotografía y código: `split-words`, `typewriter`, `ken-burns` y `code-reveal` (§11.4).
   - `pop` entra desde `scale(.85)` con `cubic-bezier(.3, 1.6, .5, 1)`; escala en 600 ms y
     opacidad en 500 ms.
   - Atributos opcionales para cualquier preset: `animate-delay={ms}` y `animate-duration={ms}`,
     números finitos no negativos. Sustituyen el retraso y duración predeterminados; el retraso se
     suma al de `stagger`. En typewriter, duración es solo el tiempo de escritura. Si un contenedor
     reparte su animación entre hijos, también reparte estos tiempos; los propios del hijo ganan.
   - Cada animación empieza en su primer fotograma y termina exactamente en el diseño de la slide.
   - **Cuándo empieza:** sin `step`, al entrar en la slide hacia delante; con `step`, al revelar su
     paso. Un elemento sin `step` dentro de un paso empieza con ese paso, porque antes no se ve.
   - Un paso sin `animate` aparece con `fade`.
   - Antes de empezar, el elemento ya está en su primer fotograma: nunca se ve un instante en su
     estado final (sin parpadeo), tampoco mientras espera su retraso.
   - Un nombre que no existe es un error que `dev` muestra en lugar de la slide, con el archivo y una
     sugerencia («Did you mean `fade-up`?»). El editor también lo marca, porque `animate` solo
     admite los nombres del catálogo o un objeto a medida.
   - **`stagger={ms}`** en un elemento retrasa a sus hijos directos que aparecen a la vez (al entrar
     la slide o en el mismo paso): el primero empieza sin retraso, el segundo `ms` después, y así en
     el orden del documento. Los hijos que no se animan no cuentan, y el retraso de un hijo pasa a lo
     que contiene (un `stagger` anidado continúa la secuencia).
     - Si el elemento también tiene `animate`, esa animación se aplica a cada hijo en vez de a él, que
       queda visible: `<ul animate="fade-up" stagger={80}>` hace entrar los `<li>` uno tras otro. Un
       hijo con su propio `animate` conserva el suyo. Sin hijos elemento, se anima él mismo.
     - `ms` es un número de 0 o más; otro valor es un error en lugar de la slide.
2. **Transiciones entre slides:** en `presentation.json`, por defecto y por slide (§7.2): `none`,
   `fade` (por defecto), `slide`, `zoom`.
   - Se usa la transición de la slide a la que se llega. `fade` es un fundido cruzado; `slide`
     desplaza el lienzo entero y se invierte al ir hacia atrás (en un salto, va hacia delante si la
     slide de destino está después); `zoom` entra creciendo y la otra sale ampliándose.
   - Durante la transición conviven la slide que sale y la que entra (esta, encima); la que sale no
     responde a clics ni foco. Solo se animan `transform` y `opacity`.
   - Al abrir la presentación, o al recargar, no hay transición.
3. **A medida:** `animate={{ from: { opacity: 0, rotate: -8, scale: 1.2 }, duration: 800 }}`.
   - Claves de `from`: `opacity`, `x` e `y` (px del lienzo), `scale`, `rotate` (grados) y `blur` (px).
     Todas se traducen a `transform` (en el orden `translate`, `scale`, `rotate`), `opacity` o
     `filter`.
   - Opciones: `duration` y `delay` en ms (el `delay` se suma al de `stagger`) y `easing` (una curva
     CSS, como `"ease-in-out"`).
   - Cualquier otra clave (p. ej. `width`) es un error de tipos en el editor y un error en lugar de la
     slide en `dev`, porque solo se animan propiedades baratas (§11.3). También lo son un valor que no
     es un número o una `easing` que el navegador no entiende.

### 11.2 Especiales para datos

- **`draw`:** dibuja trazos SVG del principio al final. En un trazo (`path`, `line`, `polyline`,
  `polygon`, `circle`, `ellipse`, `rect`) lo dibuja a él; en un `<svg>` (o un `<g>`), a todos sus
  trazos a la vez, o uno tras otro si lleva `stagger`.
  - **Única excepción a §11.3:** anima `stroke-dashoffset` (con un `stroke-dasharray` temporal), que
    no es `transform`, `opacity` ni `filter`. Al terminar, el trazo vuelve a ser el original, con sus
    guiones si los tenía.
  - Respeta `pathLength`; un trazo que el navegador no puede medir se ve sin animar.
- **`count`:** un número sube desde 0 hasta su valor. El número vive en el `text.yaml` escrito tal
  como debe verse (`"+12.500"`, `"4,8"`, `"98 %"`).
  - Se separan prefijo, número y sufijo, y el número se lee con los separadores del `lang` de
    `presentation.json`: en `es`, `12.500` es doce mil quinientos; en `en`, `12.5` es doce y medio.
    Los grupos de miles deben ser de tres cifras (en `es`, `"12.5"` no se entiende). Un `-` o `−`
    justo delante lo hace negativo y se conserva como prefijo.
  - Los valores intermedios conservan prefijo, sufijo, decimales y separadores (`"+6.250"`).
  - Los dígitos tienen ancho fijo (`tabular-nums`, también en el estado final) y se reserva el ancho
    final desde el principio: la cuenta se dibuja sobre una copia invisible del valor final, alineada
    al final, así que nada se mueve mientras cuenta.
  - Dura **1.200 ms**, más que el resto, para que dé tiempo a leer la cuenta.
  - Si el valor no se entiende, se muestra sin animar y `dev` avisa en la consola; `validate` lo da
    como error, con el archivo y la clave del YAML (§14.1).
- **`grow`** y **`grow-x`:** barras que crecen desde su base con `transform: scale`: `grow` en
  vertical desde abajo y `grow-x` en horizontal desde la izquierda. Como el contenido se escala con
  la barra, la barra no debe contener texto (la etiqueta va fuera).

### 11.3 Comportamiento automático

- Sobrias por defecto: **500 ms** y `cubic-bezier(0.33, 1, 0.68, 1)` (salida suave), salvo los
  tiempos y curvas específicos de `pop`, `count` y los presets de §11.4.
- **La navegación rápida salta al final:** al pulsar mientras algo se anima, todo lo que está en curso
  termina al instante en su estado final y empieza lo nuevo. Nunca se acumulan.
- Al volver atrás no se anima nada de la slide: aparece completa en su estado final. La transición
  entre slides sí se ve. Ocultar un paso es instantáneo.
- Abrir la presentación **sin** posición en la dirección reproduce la entrada de la primera slide;
  con posición (también al recargar) se ve en su estado final (§10.2). Un salto al paso 0 (un clic en
  la vista general) reproduce la entrada de la slide; un salto a un paso mayor la muestra en su
  estado final.
- Al salir de una slide se terminan sus animaciones, y queda lista para animarse otra vez si se
  vuelve a entrar hacia delante.
- Las animaciones no dejan estilos: el estado final es la propia slide sin animaciones. El runtime lo
  ofrece con todos los pasos visibles para las miniaturas de la vista general y, más adelante,
  `check` y el PDF.
- Con `prefers-reduced-motion: reduce`, todo (presets, a medida, especiales y transiciones) pasa a un
  fundido de **200 ms** solo con `opacity`, conservando los retrasos de `stagger`; `draw`, `count` y
  `grow` se ven directamente en su estado final, con ese fundido.
- Solo se animan propiedades baratas (`transform`, `opacity`, `filter`), salvo la excepción de `draw`.
- Las animaciones usan la Web Animations API; un navegador sin ella muestra el estado final.

Las secuencias y el zoom de §8.4 generan valores normales de `CustomAnimation`: siguen el paso y
la navegación existentes, incluido el estado final al retroceder, saltar o imprimir. Las escenas
optativas no ejecutan fotogramas de slides ocultas ni pestañas en segundo plano y ofrecen pausa
visible cuando el autor permite movimiento persistente.

### 11.4 Texto, fotografía y código

- **`split-words`:** en `h1`–`h3`, palabras que suben desde máscaras (`translateY(1.1em)` → 0),
  separadas 55 ms por defecto (`stagger` lo cambia). Envuelve solo el DOM vivo, conserva negrita
  y cursiva del YAML y restaura el contenido al terminar; no divide el HTML exportado.
- **`typewriter`:** revela un carácter Unicode cada 38 ms, empieza a los 900 ms y muestra un
  cursor `▍` intermitente hasta 1.200 ms después de escribir. `animate-speed` cambia los ms por
  carácter; `animate-duration` fija el tiempo total de escritura. Una copia invisible reserva
  el tamaño final.
- **`ken-burns`:** en imágenes, 2.200 ms con `ease-out`, tras 200 ms. `animate-direction` admite
  `zoom-in` (por defecto, escala 1,06 → 1), `zoom-out` (1 → 1,06), `pan-left` (x: 3 % → 0) o
  `pan-right` (x: −3 % → 0). Un contenedor con recorte limita la fotografía si hace falta.
- **`code-reveal`:** en `CodePanel` o su contenedor, líneas desde x: −16 px con opacidad, tras
  400 ms y separadas 70 ms. Las líneas resaltadas reciben un wipe de 700 ms con capa temporal
  `scaleX`, nunca `width` ni `background-size`; restaura código y resaltado originales.

Todos usan el ciclo gestionado de Web Animations: avance, retroceso, final inmediato, limpieza
y copias de vista general. No usan `.active` ni timers independientes. Con movimiento reducido,
contenido completo y fundido de 200 ms, sin cursor, máscaras ni capas de wipe (§11.3).

## 12. Estilos

- **Tema** en `presentation.json` (`theme.colors`, `theme.fonts`): se convierte en variables CSS y en clases de Tailwind. Cambiarlo en un sitio cambia todas las slides, también con `dev` abierto.
  - Cada `theme.colors.<nombre>` crea `--color-<nombre>` y todas las clases de color de Tailwind con ese nombre (`text-accent`, `bg-bg`, `border-muted`…); cada `theme.fonts.<rol>` crea `--font-<rol>` y `font-<rol>`.
  - La paleta de Tailwind sigue disponible. Un color del tema con el nombre de uno de Tailwind lo sustituye, tonos incluidos (`red` del tema deja sin `red-500`).
  - Las variables del tema van siempre en el CSS, aunque ninguna clase las use: el lienzo se pinta con `--color-bg`, `--color-text` y `--font-body`.
  - Un color que contiene `;`, `{`, `}`, `\`, saltos de línea o `/*` es un error del build.
- **Tailwind v4 de serie**, dentro del paquete: quien hace presentaciones no lo instala. Lee las clases del código de cada carpeta de slide (`.tsx`, `.ts`, `.jsx`, `.js`) y de `styles/global.css`, nunca de `text.yaml`, y solo genera el CSS de las clases usadas, que va incrustado en el HTML.
- **Escala ×2 para 1920 px:** la raíz del documento mide 32 px (1 rem = 32 px), así que las clases se llaman igual que en Tailwind y miden el doble: `text-base` 32 px, `p-1` 8 px, `text-8xl` 192 px, `gap-24` 192 px. Regla para el agente: «diseña como una web de 960 px». Los valores escritos a mano se respetan (`text-[40px]` mide 40 px); cualquier `rem`, también en `style.css`, mide 32 px.
- **Sin variantes que dependan del equipo:** las de pantalla (`sm:` a `2xl:`, `max-md:`…) no generan CSS, para que una slide se vea igual en cualquier pantalla (§4, principio 5). `dark:` solo funciona con `theme.dark` y la clase explícita del player, nunca con el modo del sistema; sin ese campo no genera CSS. `motion-safe:` y `motion-reduce:` funcionan. Las de valor escrito a mano (`min-[800px]:`) sí generan CSS, pero dependen de la ventana: `validate` avisa de todas ellas (§14.1).
- **Base mínima:** el reinicio de Tailwind (márgenes a cero, `box-sizing: border-box`) y, para los elementos sin clases, `h1` 96 px, `h2` 72 px y `h3` 48 px (interlineado 1,1, 1,1 y 1,2) y texto de 32 px. El grosor de los títulos es el del texto. Todo está en la capa `base`, así que cualquier clase lo sustituye.
- **`style.css` por slide** (opcional): CSS normal, sin Tailwind, para lo que las clases no cubren bien. El build lo aísla a su slide:
  - Antepone `[data-slide="<id>"]` a cada selector de primer nivel, también dentro de `@media` y `@supports`; las reglas anidadas siguen a su padre.
  - Renombra sus `@keyframes x` a `slide-<id>--x`, junto con los `animation` y `animation-name` del archivo que los usan, para que dos slides no choquen.
  - Sus reglas quedan fuera de las capas de Tailwind, así que ganan a las clases de Tailwind en el mismo elemento.
- **`styles/global.css`** (opcional) para piezas compartidas: pasa por Tailwind, así que puede definir componentes con `@apply` y `@utility`, y se aplica dentro del lienzo (`[data-slidebreeze-canvas]`). Sus `@keyframes` son comunes a todas las slides.
- Ni `style.css` ni `global.css` pueden tocar `html`, `body` ni `:root` (tampoco dentro de `:is()` o `:not()`; una clase `.body` sí vale), ni usar `@theme`, porque el tema vive en un solo sitio. Son errores de `dev` y del build con `archivo:línea:columna`, igual que el CSS mal escrito.
- `validate` sugiere mover al tema los colores escritos a mano repetidos en varias slides (aviso; §14.1).

### 12.1 Tipografías

- Se incrustan en el HTML final.
- En el tema basta el nombre: `dev` y `build` la descargan una vez de Google Fonts y la guardan en
  `assets/fonts/` con su licencia (los pesos 400, 600 y 700 y la cursiva 400 que tenga la familia,
  un archivo por subconjunto de idioma). Fuentes propias en `assets/fonts/`.
- Solo fuentes con licencia libre.
- Nunca se usa la fuente del sistema por defecto (cambia entre ordenadores).
- **Fuente por defecto: Inter** (licencia OFL), incluida en el paquete en los pesos 400, 600 y 700 y la
  cursiva 400, con los subconjuntos `latin` y `latin-ext` (cada `@font-face` lleva su
  `unicode-range`). Si el tema no tiene `fonts.body`, el lienzo usa Inter; los demás roles solo
  existen si el tema los define. Un tema que nombra Inter sin archivos propios usa la incluida; los
  archivos de `assets/fonts/` siempre ganan. `dev` la sirve desde el paquete y el HTML final la
  incrusta.
- Archivos de `assets/fonts/`: uno por peso y estilo, con el nombre `<Familia>-<peso>[-italic].<ext>`
  (`Inter-400.woff2`, `Fraunces-600-italic.woff2`; los espacios del nombre se pueden quitar:
  `PlayfairDisplay-400.woff2`). Una fuente partida por idiomas lleva un archivo por subconjunto, con
  su nombre antes de la extensión: `Fraunces-600.latin-ext.woff2`; su `unicode-range` se lee de los
  caracteres que tiene el propio archivo. Formatos: `woff2`, `woff`, `ttf` y `otf`. Junto a cada
  fuente se guarda su licencia (por ejemplo, `OFL-Inter.txt`; las descargadas, `OFL-<Familia>.txt`).
- Cada fuente del tema crea la variable `--font-<rol>` y la clase `font-<rol>` en el tema de Tailwind
  (§12); la fuente `body` es la del lienzo.
- Sin conexión, o con un nombre que Google Fonts no tiene, una fuente del tema sin archivos en
  `assets/fonts/` hace fallar `dev` y el build con un mensaje que dice qué archivo añadir.
- El HTML final solo lleva la parte de cada fuente que necesitan los textos del deck (§13, paso 5);
  `dev` sirve los archivos enteros.

## 13. Build a un solo HTML

`slidebreeze build` genera `output/<id>.html`, con el `id` de `presentation.json` (letras, cifras, `-`
y `_`):

1. Lee `presentation.json`.
2. Compila cada `slide.tsx`, lee su `text.yaml` y aísla su `style.css`.
3. Genera el CSS de Tailwind con las clases usadas.
4. Optimiza imágenes: como mucho 3840 px en su lado mayor (el doble del lienzo, nítidas en 4K) y
   WebP, con su transparencia, solo si así pesa menos. SVG y GIF animados se quedan como están.
   Vale para las rutas de `text.yaml`, las imágenes importadas en `slide.tsx` y los `url()` de los
   CSS. `dev` sirve los originales.
5. Recorta las fuentes a los subconjuntos de idioma (`latin`, `latin-ext`, `cyrillic`…) que
   necesitan los caracteres del deck: todos los textos de los `text.yaml` (notas incluidas), los
   nombres de sección y lo que escribe `count` (cifras, signos y los separadores del `lang`). Un
   archivo con subconjunto entra si el deck usa alguno de sus caracteres; una fuente en un solo
   archivo se recorta a esos subconjuntos, enteros, en WOFF2.
6. Incrusta todo: código, estilos, imágenes, fuentes y vídeos.
7. Revisa el HTML antes de escribirlo: si queda una dirección que el navegador cargaría solo, falla
   y dice dónde está escrita.

Opciones: `--no-index` elimina la vista general (H); `--no-toggle` elimina el botón de tema y la
tecla T, mantiene el tema base e ignora la preferencia guardada. No cambian el contenido del deck.
Previews PNG e inspección de imágenes son comandos aparte (§14.7, §14.8), no recursos del HTML.

Lo procesado y lo descargado se guarda en `.slidebreeze/cache/`, así que construir otra vez sin
cambios no repite el trabajo y funciona sin conexión.

Reglas:

- **Nada de internet:** los recursos remotos se descargan e incrustan; si no se pueden descargar, el build falla.
  - Se descarga lo que el navegador cargaría solo: imágenes remotas de `text.yaml` (§8.3), los `src`
    y `poster` de `slide.tsx` escritos con una dirección y los `url()` remotos de los CSS (imágenes o
    fuentes). Si no se puede, el error dice el archivo, la línea, la clave del YAML y la dirección.
  - Un `@import` de CSS remoto (por ejemplo, de Google Fonts) es un error, también en `dev`: la
    fuente va en `theme.fonts`; cualquier otra cosa, copiada al proyecto.
  - El archivo final lleva el código en un único `<script type="module">` y los estilos en `<style>`;
    imágenes, fuentes y vídeos van como _data URI_. No contiene rutas a otros archivos ni direcciones
    `http://` o `https://` que el navegador cargue solo. Se permiten los enlaces (`<a href>`), que no
    cargan nada hasta que alguien hace clic (y el clic abre el enlace sin cambiar de slide); las
    direcciones escritas en los textos de `text.yaml`, que son texto o destino de un enlace; los
    nombres de espacio de nombres XML que necesita el DOM (`http://www.w3.org/2000/svg`,
    `…/1999/xhtml`, `…/1998/Math/MathML`), que son identificadores; y los comentarios de licencia,
    como el de Tailwind.
  - Si algo no se puede incrustar (un segundo archivo de código, un recurso que quedaría fuera), el
    build falla.
  - Se comprueba con Playwright: abierto por `file://` con la red bloqueada, no hace ninguna petición
    aparte del propio documento y su captura coincide con la de `dev`.
- **Aviso por tamaño** a partir de 25 MB, con desglose de lo que más pesa: código, CSS y cada fuente,
  imagen y vídeo con su archivo, de mayor a menor. No bloquea: el código de salida sigue siendo 0.
- El vídeo se permite y entra tal cual, con aviso si dura más de 30 s (leído de su cabecera) o, si
  no se puede leer, si pesa más de 5 MB; se recomiendan clips cortos en bucle. Un vídeo remoto no
  se descarga: hay que guardarlo en el proyecto.
- En el HTML solo viaja el runtime (escalado, navegación, animaciones); las herramientas de build nunca acaban en el archivo.

## 14. CLI

| Comando                                | Qué hace                                                                    |
| -------------------------------------- | --------------------------------------------------------------------------- |
| `pnpm create slidebreeze`              | Crea un proyecto con slide de ejemplo, tema, Tailwind y AGENTS.md           |
| `slidebreeze dev`                      | Previsualización con recarga al guardar; errores sobre la propia slide      |
| `slidebreeze add slide <nombre>`       | Crea la carpeta con `slide.tsx` y `text.yaml` base y la añade al manifiesto |
| `slidebreeze add image <slide> <ruta>` | Copia una imagen y registra su objeto en `text.yaml`                        |
| `slidebreeze inspect <slide-o-imagen>` | Inspector local de coordenadas de imagen                                    |
| `slidebreeze thumbnail [carpeta]`      | Genera previews PNG tras `validate` y `check`                               |
| `slidebreeze validate`                 | Revisión estática, sin navegador (~1 s)                                     |
| `slidebreeze check`                    | Renderiza cada slide en cada paso, hace capturas y mide problemas visuales  |
| `slidebreeze build`                    | Genera el HTML único                                                        |
| `slidebreeze pdf`                      | Genera el PDF                                                               |

- El comando lo instala el paquete `slidebreeze` (campo `bin`): en un proyecto se ejecuta con
  `pnpm slidebreeze <comando>` o desde los scripts de su `package.json`. El proyecto no necesita
  `vite.config.ts` ni instalar Vite o Tailwind: los trae el paquete.
- `dev`, `build`, `validate` y `check` trabajan en la carpeta actual o en la que se les pase
  (`slidebreeze build charlas/q3`); sin `presentation.json`, el error lo dice y explica cómo crear
  un proyecto.
- `--help` (general y por comando) y `--version`. Un comando desconocido da error con sugerencia
  («Did you mean `build`?»).
- Los errores salen como un mensaje con el archivo y qué hacer, sin traza interna, y código de
  salida 1; el éxito, con 0.
- La referencia de uso está en `docs/en/cli.md` y `docs/es/cli.md`; crear un proyecto, en
  `docs/en/getting-started.md` y `docs/es/getting-started.md`.

### 14.1 `validate`

- Revisión estática: lee los archivos y los analiza (el código, con el analizador de Vite), sin
  navegador, sin arrancar Vite y sin ejecutar nada. Tarda bastante menos de 1 s (el showcase, unos
  0,2 s de principio a fin). No revisa tipos de TypeScript (eso es del editor y de `tsc`) ni lo que
  necesita un navegador (`check`).
- `slidebreeze validate [carpeta]`; `--slide <id>` informa solo de esa slide y del manifiesto;
  `--json` da la salida para agentes. Escribe además los tipos de cada `text.yaml` (§8.3).
- **Informe** (el mismo que `check`): por defecto, texto con colores; cada problema con su gravedad,
  `archivo:línea:columna`, la regla, el mensaje, la clave del YAML si la hay y una pista, y al final
  el recuento. Con `--json`, un único objeto `{ ok, errors, warnings, issues }`, con cada problema
  como `{ severity, rule, file, line?, column?, key?, slide?, step?, message, hint? }` (`step` solo
  en `check`; línea y columna desde 1). Los errores terminan con código de salida 1; los avisos,
  con 0.
- **Reglas** (`rule`, gravedad):
  - `manifest` (error): esquema de `presentation.json`, IDs únicos y carpetas de las slides (§7.2),
    con los mismos mensajes que `dev` y `build`. Con el manifiesto roto, las slides que se pueden
    leer se revisan igual.
  - `syntax` (error): un archivo de código de la carpeta de una slide que no se puede analizar.
  - `yaml-syntax` (error): un `text.yaml` que no se puede leer.
  - `missing-key` (error): un texto que el diseño usa y el YAML no tiene (§8.3).
  - `unused-key` (aviso): una clave del YAML que el diseño no usa, salvo `notes`.
  - `literal-text` (aviso): texto escrito en el código en vez de en `text.yaml` (§16).
  - `missing-file` (error): una ruta de imagen del YAML que no existe (§8.3).
  - `count-number` (error): un valor de `count` que no se lee como número con el `lang` (§11.2).
  - `visual-image`, `hotspot-coordinate` (error): formatos de imagen y coordenadas de los
    componentes visuales nuevos, para valores demostrables estáticamente (§8.4).
  - `img-alt` (error): un `<img>` sin atributo `alt`; `alt=""` identifica una imagen decorativa.
  - `tabindex` (aviso): un `tabindex` literal mayor que 0, que desordena el recorrido del teclado.
  - `graphic-alt` (aviso): un SVG/canvas o elemento explícitamente `role="img"` sin alternativa
    textual demostrable estáticamente, o con nombre obviamente vacío. Respeta decoración/ocultación,
    título/descripción SVG, contenido alternativo canvas y figuras nombradas; ante atributos
    dinámicos o spreads desconocidos no adivina. No certifica el significado del texto ni IDs
    externos y no considera gráfico a cualquier componente personalizado.
  - `css-scope`, `css-theme`, `css-syntax` (error): `html`, `body`, `:root`, `@theme` o CSS mal
    escrito en `style.css` o `styles/global.css` (§12), con los mensajes de `dev`.
  - `vw-vh` (error): unidades de la ventana (`vw`, `vh`, `dvh`, `svw`…) o clases que las usan
    (`h-screen`) en clases, `style`, `style.css` o `global.css` (§9).
  - `device-variant` (aviso): variantes de pantalla y de valor escrito a mano (`min-[800px]:`),
    que siguen a la ventana (§12), y `dark:` solo cuando no hay `theme.dark` (con él sí genera
    CSS).
  - `media-query` (aviso): `@media` que depende de la ventana o del equipo en CSS (§9).
  - `repeated-color` (aviso): un color hexadecimal escrito a mano en varias slides (§12).
  - `external-link` (aviso): un enlace a otro sitio; se permite (§13).
  - `remote-resource` (aviso): una imagen o `url()` de internet, que el build descarga e incrusta.
  - `remote-import` (error): un `@import` remoto en CSS, que no se puede incrustar (§13).

### 14.2 `check`

- `slidebreeze check [carpeta]` arranca dentro de su propio proceso el mismo servidor que `dev` (sin
  escribir nada en `output/`), lo abre en Chromium sin interfaz a 1920×1080 y recorre cada slide en
  cada paso, de 0 (nada revelado) al último, con la dirección de §10.2. Mide cada posición en su
  estado final, con las animaciones terminadas.
- **Nada sale a internet:** bloquea toda petición que no vaya al servidor local (§19).
- Guarda una captura por slide y paso en `.slidebreeze/check/<slide>@<paso>.png` (`intro@0.png`). Cada
  ejecución borra antes las capturas de las slides que comprueba, así que nunca quedan capturas viejas.
- `--slide <id>` comprueba una sola slide (y deja las capturas de las demás); `--json` da salida para
  agentes (por defecto, texto legible con colores).
- **Informe:** el mismo formato que `validate` (§14.1). Cada problema lleva su gravedad, una regla
  (`rule`), el archivo, la clave del YAML y su línea si aplica, la slide, el paso en que aparece por
  primera vez y una pista de solución. `--json` da un único objeto
  `{ ok, errors, warnings, issues, screenshots }`, con las rutas de las capturas relativas al
  proyecto.
- **Saber de dónde viene cada texto:** en `dev`, el runtime marca cada elemento que pinta un valor del
  YAML con su archivo y su clave (`data-slidebreeze-file`, `data-slidebreeze-key`). El HTML final no
  lleva esas marcas.
- **Reglas:**

  | Regla                | Gravedad      | Cuándo                                                                                                                                         |
  | -------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
  | `text-off-canvas`    | error         | Texto visible que se sale del lienzo de 1920×1080.                                                                                             |
  | `text-overflow`      | error         | Texto visible que se sale de una caja que lo recorta (`overflow` distinto de `visible`) o de una caja de tamaño fijo que lo tiene en su flujo. |
  | `contrast`           | error o aviso | Por debajo de WCAG AA (§18). Error sobre un fondo liso; aviso sobre un fondo que cambia (imagen, degradado), donde la medida es menos fiable.  |
  | `image-not-loaded`   | error         | Una imagen que no carga, también un `url()` de CSS.                                                                                            |
  | `slide-error`        | error         | Una slide muestra su caja de error de `dev` (§14.3).                                                                                           |
  | `presentation-error` | error         | Toda la presentación muestra un error; no se comprueba nada más.                                                                               |
  | `console-error`      | error         | `console.error` en la página.                                                                                                                  |
  | `uncaught-error`     | error         | Una excepción sin capturar.                                                                                                                    |
  | `slide-title`        | aviso         | En el último paso no hay un encabezado `h1`–`h6` visible o accesible para lectores de pantalla. No se repite sobre una caja de error.          |
  | `console-warning`    | aviso         | `console.warn` en la página.                                                                                                                   |
  | `remote-resource`    | aviso         | Un recurso de internet, bloqueado; el build lo descargará (§13).                                                                               |
  - Solo se mide el texto que ya se ve: un paso aún oculto o un texto sin opacidad se ignoran, y
    también el texto solo para lectores de pantalla. Tolerancia de 1 px (más la mitad del exceso de
    los glifos sobre un interlineado muy apretado).
  - Un texto posicionado (`absolute`, `fixed`) o movido (`transform`) puede salir de las cajas de
    alrededor; de la suya propia y de las que lo recortan, no.
  - El contraste se mide en la propia captura: el fondo son los píxeles bajo cada línea de texto en
    una segunda captura sin los glifos. Un fondo es liso si cada canal varía como mucho 8 de 255
    (percentil 5 a 95); si cambia, cuenta la razón que alcanza el 90 % de esos píxeles.
- Los errores terminan con código de salida 1; los avisos, con 0.
- **Bucle de autocorrección:** el agente escribe → `validate` → `check` → lee el informe y mira las capturas → corrige → repite.
- La primera ejecución de `check` o `pdf` descarga Chromium (~150 MB) en la caché de Playwright del
  equipo, que comparten todos los proyectos, con un aviso y el progreso. Sin conexión, el error
  explica cómo reintentar. `dev` y `build` no lo cargan nunca.

### 14.3 `dev`

- Arranca la vista previa (Vite con el plugin de SlideBreeze) e imprime su dirección. Opciones:
  `--port` (por defecto, 5173 o el siguiente libre) y `--open`.
- Genera los tipos de cada `text.yaml` al arrancar y al guardar (§8.3).
- **Un único sitio donde mirar: la propia presentación.** Nunca sale el overlay de Vite.
  - Una slide que no compila (TSX mal escrito, YAML que no se puede leer, imagen que no existe,
    `style.css` con errores) muestra su error en lugar de esa slide: `archivo:línea:columna`, el
    mensaje, el trozo de código y la pista. Las demás slides siguen funcionando y se puede navegar
    entre ellas.
  - Los errores al pintar (un texto que no está en el YAML, un `step` o un `animate` mal puestos)
    también salen en lugar de la slide.
  - Los errores de toda la presentación (`presentation.json`, el tema, `styles/global.css`) se
    pintan sobre el lienzo con el mismo aspecto.
  - Al guardar el arreglo, el error desaparece: la slide vuelve sin recargar la página; un arreglo
    de toda la presentación la recarga.
  - La terminal de `dev` imprime el mismo mensaje, para la IA que lo ha lanzado.
  - Nada de esto viaja en el HTML final: con errores, `build` no genera el archivo.

### 14.4 `add slide`

- `slidebreeze add slide <nombre>` trabaja en la carpeta actual. `<nombre>` es el `id` de la slide
  (reglas de §7.2); uno no válido o repetido da error y no cambia nada.
- Crea `slides/NN-<nombre>/`, con `NN` el siguiente número de dos cifras según las carpetas que ya
  hay, con un `slide.tsx` y un `text.yaml` base: un título que sale del YAML con
  `defineSlide<Text>`, ningún texto escrito en el `.tsx` (§16) y `notes`. Los archivos base viajan
  dentro del paquete.
- La añade al final de `slides` en `presentation.json`; con `--after <id>` la coloca detrás de otra
  slide, sin tocar las demás (§7.3). Reescribe el manifiesto con sangría de 2 espacios, el mismo
  orden de claves y una línea por slide cuando cabe.
- Genera sus tipos en `.slidebreeze/types/`. Con `dev` abierto, la slide nueva aparece sin reiniciar.

### 14.5 `create`

- `pnpm create slidebreeze <nombre>` ejecuta el paquete `create-slidebreeze`, que copia la plantilla
  en la carpeta `<nombre>` (§7.1). `<nombre>` es también el `id` de la presentación (reglas de
  §7.2), y el título de partida sale de él: `my-talk` → «My Talk».
- `--lang <etiqueta>` fija `lang` en `presentation.json` (por defecto `en`); una etiqueta no válida
  es un error.
- Sin nombre lo pregunta una vez en la terminal; si no hay terminal (lo lanza un agente de IA), da
  un error que pide el nombre.
- Una carpeta que existe y no está vacía, un nombre no válido o un segundo nombre son errores, y no
  se escribe nada. Una carpeta vacía se acepta.
- No instala dependencias: al terminar imprime los pasos siguientes (`cd`, `pnpm install`,
  `pnpm dev`).
- Hasta la publicación (fase 4) se ejecuta desde el repositorio
  (`node <repositorio>/packages/create-slidebreeze/src/bin.ts <nombre>`), y el proyecto depende del
  `slidebreeze` local con `link:`; publicado, depende del `slidebreeze` de la misma versión.

### 14.6 `outline`

`slidebreeze outline [directorio] [--json] [--deck]` revisa el plan opcional de §7.4, sin generar
texto, red ni escrituras. Rechaza esquema/IDs inválidos y fuentes citadas inexistentes; avisa sobre
fuentes obligatorias no usadas, recuento fuera del objetivo explícito y tres o más composiciones
idénticas seguidas. No certifica hechos, cobertura semántica ni calidad visual. Sin `--deck` acepta
slides por construir; con él compara IDs con `presentation.json`. Usa el informe de `validate`
con resumen `plan`, errores exit1 y avisos exit0. La ausencia del archivo se explica como opcional.
Formato y ejemplos: `docs/en/outline.md` y `docs/es/outline.md`.

### 14.7 `add image` e `inspect`

- `slidebreeze add image <slide> <ruta> [--key <clave>]` trabaja en el proyecto actual. Copia la
  imagen a la carpeta de la slide y añade `<clave>: { file: <nombre> }` a su `text.yaml`; clave
  predeterminada `image`. Slide inexistente, clave ocupada o nombre de destino existente dan
  error sin sobrescribir. Conserva comentarios y otras claves; no modifica el manifiesto.
- `slidebreeze inspect <slide-o-ruta-de-imagen> [--key <clave>]` abre el navegador y un servidor
  loopback en puerto libre; solo sirve la imagen elegida. En modo slide usa el objeto indicado
  (`image` por defecto); también acepta una imagen suelta sin proyecto. Ctrl+C detiene el servidor.
- Imagen a tamaño original, fondo neutro y capa SVG: dibujar recorte, objetivo de zoom menor y
  dentro del recorte, puntos etiquetados y hasta ocho rectángulos de grupo etiquetados. Coordenadas
  en píxeles originales, no del lienzo. Cambiar recorte borra el objetivo; Reset restaura la imagen
  completa. C imprime YAML en terminal sin escribir; S guarda en modo slide (no en imagen suelta).
- Guarda dentro del mismo objeto, sin nivel `inspect`: `crop: [x, y, ancho, alto]`,
  `zoom_target: [x, y, ancho, alto]` opcional, `hotspots: [{x, y, label}]` y
  `groups: [{box: [x, y, ancho, alto], label}]`. Conserva `file`, comentarios y otros campos;
  relee el YAML en cada guardado. Si cambió `file`, hay que reabrir el inspector.
- No viaja servidor, interfaz ni anotaciones SVG al runtime. Las rutas anidadas `file` se validan
  e incrustan como las demás imágenes. Uso y ejemplos: `docs/en/images.md`, `docs/es/images.md`.

### 14.8 `thumbnail`

- `slidebreeze thumbnail [carpeta]` exige cero errores de `validate` y `check` en todo el deck,
  incluso con `--slide`; los avisos no bloquean. Reutiliza capturas de Chromium del paso 0 con
  fuentes cargadas y animaciones terminadas. No construye el HTML.
- Escribe `output/thumbnails/<id-slide>.png`, por defecto 1280×720. `--width <px>` acepta un entero
  positivo y mantiene 16:9 con altura redondeada al píxel más cercano (mínimo 1).
  `--slide <id>` exporta solo esa slide, sin limitar la comprobación previa.
- `--og` añade `output/og.png` de la primera slide, independientemente de `--slide`, a 1200×630,
  conservando proporciones con bandas grises, sin estirar ni recortar.
- Si falla la comprobación previa, no toca previews existentes; `check` sí escribe sus capturas
  habituales en `.slidebreeze/check/`. Usa la misma instalación de Chromium que `check`.

## 15. Exportación PDF

- `slidebreeze pdf [carpeta]` construye el mismo HTML que `build`, escribe `output/<id>.html`,
  lo abre por `file://` en Chromium sin interfaz y genera `output/pdf/<id>.pdf`, con el `id` de
  `presentation.json`. Bloquea y comunica toda petición salvo el propio HTML y recursos `data:` o
  `blob:`; una excepción, `console.error`, imagen fallida o caja de error impide escribir el PDF.
  Termina indicando ruta, páginas, peso y tiempo; código 0 al tener éxito, 1 si falla.
- **PDF vectorial por defecto:** texto seleccionable y buscable, nítido con zoom, ligero, enlaces que funcionan y fuentes incrustadas.
- Cada slide en su **estado final**, en página de 1920 × 1080 px de CSS (1440 × 810 puntos),
  16:9 sin bandas, sin márgenes y sin escalar el lienzo. Los fondos y colores se imprimen tal como
  se ven (`print-color-adjust: exact`).
- Opciones:
  - `--steps`: una página por paso, desde el 0 al último de cada slide → `<id>-steps.pdf`.
  - `--notes`: A4 vertical con la slide arriba y sus notas debajo → `<id>-notes.pdf`. La fuente
    `body` del tema, negro sobre blanco, negrita, cursiva y saltos del YAML; sin notas, el espacio
    queda vacío. Las notas largas continúan en la página siguiente sin repetir la slide.
  - `--slides`: un número (`3`), rango (`2-4`) o lista (`1,3,5-7`), contados desde 1, en orden
    de presentación y sin repetir slides. Funciona con pasos y notas, sin cambiar el nombre del
    PDF. Un rango inverso o fuera de la presentación falla antes de escribir, indicando su tamaño.
  - `--raster`: capturas de las slides a 3840 × 2160, impresas por el mismo Chromium, como plan B
    para efectos que no se imprimen bien. Mantiene el nombre y tamaño del PDF; el texto de la slide
    deja de ser seleccionable.
  - `--vector`: el modo por defecto; se acepta por compatibilidad. Con `--raster`, gana `--vector`.
- Una ejecución escribe un PDF. `--steps` y `--notes` juntos son un error que pide elegir uno.
- Vídeo → imagen de portada o primer fotograma. `draw`, `count` y `grow` → estado final.
- El HTML final incluye estilos de impresión: **Ctrl+P / Cmd+P** produce un PDF razonable sin herramientas (óptimo en Chrome y Edge).
  Imprime todas las slides, también las nunca visitadas, sin barra de progreso, vista general ni
  anillos de foco. Si el sistema sustituye el tamaño solicitado por papel más estrecho (p. ej.
  A4 horizontal), el lienzo fijo se reduce uniformemente al ancho imprimible de su contenedor,
  no al de la ventana, sin recortar el borde derecho y manteniendo una slide completa por página.
  El PDF predeterminado del comando conserva 1440 × 810 puntos y escala 1:1.
  Al cerrar el diálogo, se conservan la slide, el paso, la dirección y el estado
  de la vista general, sin repetir animaciones.
- El modo de impresión tiene una entrada interna para elegir slides y páginas por paso, compartida
  por el comando `pdf`; no forma parte de la API de las slides. La comprobación manual de Firefox
  y Safari sigue pendiente; no se presume equivalencia con Chromium.

## 16. Guía para agentes de IA

Cada proyecto creado con `pnpm create slidebreeze` incluye un `AGENTS.md` orientado a la IA que hace presentaciones: breve, concreto y con la referencia de la API.

- En inglés y de 250 líneas como mucho, para que se lea de una vez. Es la única documentación que
  necesita la IA: la estructura del proyecto, las reglas, la referencia de la API y de
  `presentation.json`, los comandos, el bucle de autocorrección (§14.2) y el comportamiento de abajo.
- Un `CLAUDE.md` lo importa, para los agentes que leen ese archivo.
- Se prueba en cada cambio: cada preset, transición y comando aparece en él y ninguno que no exista,
  y sus ejemplos de código compilan con los tipos de SlideBreeze.

### Comportamiento recomendado

1. Leer `presentation.json`, el `AGENTS.md` y la referencia de API.
2. Inspeccionar el contenido fuente relevante.
3. Planear capítulos e intención/composición de cada slide en `outline.yaml`, según fuentes,
   público y duración; revisar con `outline`. Elegir después la dirección visual. Un objetivo de
   30–50 slides solo corresponde cuando lo justifican el material o el encargo, nunca como relleno.
4. Crear una composición distinta por diapositiva, evitando repetición mecánica.
5. Poner todo el texto en `text.yaml`; nunca texto suelto en `slide.tsx`.
6. Usar Tailwind y el tema; `style.css` solo si hace falta.
7. Pasar `validate` y `check`, revisar las capturas y corregir.
8. Ante una edición puntual, tocar solo la slide afectada y comprobarla con `check --slide`.
9. No añadir dependencias por capricho ni recursos de licencia dudosa.
10. No presentar como disponibles capacidades que no existen.

### Ejemplo de prompt

```text
Crea una presentación con SlideBreeze sobre [TEMA], basada en [FUENTES].

Objetivo: [informar / convencer / enseñar].
Audiencia: [TIPO DE PÚBLICO].
Duración: [MINUTOS].
Tono y estética: [REFERENCIAS VISUALES].

Requisitos:
- Diseña una narrativa clara, no una sucesión de párrafos.
- Usa composiciones visuales distintas y consistentes entre sí.
- Introduce animaciones donde mejoren la comprensión.
- Emplea imágenes y gráficos pertinentes, con recursos locales.
- Pasa validate y check hasta que todo salga en verde.
- Genera el HTML final y el PDF.
```

### Edición quirúrgica

```text
En SlideBreeze, cambia únicamente la diapositiva con ID "datos":
quiero una comparación visual en dos columnas y una animación de entrada.
No modifiques la narrativa, el tema global ni las demás diapositivas.
Comprueba el resultado con check --slide datos.
```

## 17. Diseño visual y consistencia

El framework debe facilitar:

- Tipografía jerárquica, márgenes deliberados y contraste suficiente.
- Paletas configurables, incluidos tonos no puros.
- Composiciones editoriales, visualización de datos, imágenes inmersivas y diagramas.
- Secciones con identidad reconocible.
- Cuadrículas y herramientas de alineación, sin imponer un layout fijo.
- Animaciones sobrias por defecto y más expresivas cuando el propósito lo justifique.

### Recursos gráficos

- **Iconos de Lucide** (licencia ISC), importados por nombre:
  `import { ArrowRight } from "slidebreeze/icons"` y `<ArrowRight class="size-12 text-accent" />`.
  - Cada icono es un `<svg>` en línea con el trazo en `currentColor`, así que toma el color del texto.
    Mide lo que el texto (`1em`) salvo que una clase le dé tamaño.
  - Son decorativos por defecto (`aria-hidden="true"`); con `aria-label` pasan a ser informativos
    (`role="img"`, §18).
  - Aceptan `step`, `animate` y cualquier atributo, como cualquier elemento.
  - Solo los iconos importados llegan al HTML final. El editor autocompleta los nombres, alias de
    Lucide incluidos.
- SVG nativos y elementos HTML/CSS.
- Fotografías e ilustraciones propias o con licencia compatible, con atribución cuando proceda.
- Gráficos con SVG o Canvas, sin dependencia obligatoria de una librería concreta.

**No objetivo:** ofrecer cientos de plantillas prediseñadas. Se prioriza un motor flexible y algunos ejemplos excelentes.

## 18. Accesibilidad

Mínimos para la v0.1:

- Navegación por teclado.
- Foco visible en controles interactivos: anillo por defecto de 6 px del color `text` del tema con
  `:focus-visible`. Los estilos de la slide pueden sustituirlo.
- Tab recorre solo la slide actual. Si el foco está en la slide que sale, pasa al lienzo; el lienzo
  acepta foco programático, pero no añade un paso al recorrido de Tab.
- Cada slide es un grupo con nombre «3 / 5». Una región de estado cortés fuera del lienzo anuncia
  número y primer encabezado al cambiar de slide, nunca al revelar pasos.
- Semántica HTML adecuada y un título por diapositiva (`h1`–`h6`, visible o para lectores de pantalla).
- Texto alternativo en imágenes informativas; `alt=""` solo en imágenes decorativas. Las reglas
  `img-alt`, `tabindex` y `slide-title` vigilan estos mínimos (§14.1, §14.2).
- Respeto de `prefers-reduced-motion`.
- Contraste suficiente, vigilado por `check` (§14.2): WCAG AA, 4,5:1 para texto normal y 3:1 para
  texto grande. Por la escala ×2 del lienzo (§12), «grande» es a partir de 48 px, o de 37 px en
  negrita (el doble de los 24 px y 18,66 px de WCAG).
- Sin trampas de foco ni animaciones que bloqueen el contenido.

**Mejora posterior:** modo ponente accesible y formatos alternativos de exportación.

## 19. Seguridad, licencias y privacidad

- El archivo final no hace ninguna petición a internet.
- Ninguna subida automática del contenido de una presentación.
- Recursos descargados durante el build tratados como no confiables: se mira su contenido, no su
  extensión (solo imágenes y fuentes de verdad), con un tamaño máximo (25 MB por archivo, 10 MB por
  fuente de Google Fonts), y nunca se ejecutan.
- Rutas del manifiesto y del YAML validadas para impedir acceso fuera del proyecto.
- Contenido de terceros usado conforme a su licencia; solo fuentes con licencia libre.
- No ejecutar código procedente de un PDF o URL sin revisión.
- Dependencias fijadas y analizadas en CI.
- **Sin telemetría.**
- La compra del dominio `slidebreeze.com` **no garantiza disponibilidad de marca**: revisar OEPM, EUIPO y otras jurisdicciones antes de un lanzamiento comercial relevante. La licencia MIT cubre el código, no el nombre ni el logo.

## 20. Testing y calidad

### Pruebas automatizadas (Vitest)

- Esquema de `presentation.json`, IDs duplicados y rutas inexistentes.
- Lectura del YAML, texto enriquecido y formato de `count`.
- Cálculo del escalado y del color de las bandas.
- Navegación en ambos sentidos, pasos, vista general y secciones.
- Limpieza de animaciones al cambiar de slide.

### Pruebas visuales (Playwright)

- Capturas de referencia de la demo, comparadas en cada cambio.
- Distintos tamaños de ventana sobre el lienzo 16:9.
- Desbordamientos y texto ilegible (el propio `check` sobre la demo).
- Reproducción sin red del HTML final.
- Movimiento reducido.
- PDF con el número correcto de páginas.
- Pruebas de los ejemplos de producto (`pnpm test:reference`): Radar recorre 24 posiciones y compara
  PDFs; Adapter Lab recorre 25 posiciones, comprueba aritmética, WebGL real, pausa y liberación,
  ausencia de WebGL y copias estáticas no vacías para vista general e impresión.
- Las escenas 3D son componentes locales opcionales del deck, no una API nueva del framework.
  Sus dependencias compatibles se incrustan sin CDN; ninguna entra en el runtime predeterminado.
  Las alternativas semánticas y estáticas conservan el contenido y el paso actual sin abrir nuevos
  contextos GPU. Los avisos de SwiftShader se comunican como avisos, no se ocultan.
- Teclado, foco, nombres accesibles de las slides y anuncios sin repetición por paso.
- Rendimiento del HTML por `file://`: primera slide y fuentes en menos de 1 s en la demo y un deck
  de 50 slides; ningún fotograma de animación de más de 50 ms (Long Animation Frames de Chromium).
- Presupuesto del código runtime: 42 773 bytes (40 737 bytes medidos en v1 +5 %, redondeado hacia abajo),
  medido con el fixture mínimo `performance/runtime`; no se relajan estos límites para CI sin
  decisión del usuario.

### Integración continua

GitHub Actions: formato y errores (Biome), tipos, pruebas y build de la demo en Windows, macOS y Linux.

## 21. Repositorio del framework

```text
slidebreeze/
├── packages/
│   ├── slidebreeze/             ← el paquete que se instala
│   │   └── src/
│   │       ├── runtime/         ← lo que viaja en el HTML: JSX→DOM, escalado, navegación, animaciones
│   │       ├── build/           ← YAML, Tailwind, imágenes, fuentes, empaquetado
│   │       ├── check/           ← capturas y mediciones con Chromium
│   │       ├── pdf/
│   │       ├── schema/          ← esquema de presentation.json (Zod)
│   │       └── cli/
│   └── create-slidebreeze/      ← pnpm create slidebreeze
├── templates/default/           ← lo que copia create (incluye su AGENTS.md)
├── examples/showcase/           ← la demo de 5 slides
├── docs/
│   ├── en/
│   ├── es/
│   └── spec/                    ← este documento
├── odd/tasks/                   ← documentos de feature (ver §22)
├── AGENTS.md                    ← contexto para la IA que programa SlideBreeze
└── CLAUDE.md                    ← importa AGENTS.md y añade lo propio de Claude
```

- **Un paquete principal** (`slidebreeze`) más el de creación (`create-slidebreeze`), publicados siempre con el mismo número de versión.
- Plantilla y demo viven en el repo: cada cambio se prueba contra ellas. `templates/default/` es un
  paquete del espacio de trabajo, así que `pnpm typecheck` la cubre, y `pnpm template:check` le pasa
  `check`; publicada, la plantilla viajará dentro de `create-slidebreeze`.
- Los comandos de la documentación se escriben con **pnpm**. Quien use SlideBreeze puede instalarlo con cualquier gestor.
- `src/cli/` es solo la CLI: un archivo por comando en `src/cli/commands/`, apuntado en
  `src/cli/commands/index.ts`. Los scripts que generan archivos del propio repositorio (JSON Schema,
  iconos, tipos del showcase) viven en `packages/slidebreeze/scripts/`; los archivos base de
  `add slide`, en `packages/slidebreeze/templates/slide/`.
- En el monorepo y en proyectos enlazados con `link:`, el comando corre desde TypeScript con el
  borrado de tipos de Node 22.18+. Los paquetes publicados usan código compilado con tsdown;
  ambos declaran Node >=22.18, el repositorio y su directorio, y la página del proyecto.
- Los README de los paquetes usan enlaces absolutos al repositorio para funcionar en el registro.
  Los tarballs reales se comprueban antes de publicar: incluyen README y LICENSE; la plantilla
  conserva `.gitignore`, AGENTS.md, CLAUDE.md, fuentes y slides, pero nunca `node_modules/`,
  `.slidebreeze/` ni `output/`. La selección de la dependencia del framework sigue usando la misma
  versión que el creador.

### Herramientas

| Herramienta                          | Uso                                                                 |
| ------------------------------------ | ------------------------------------------------------------------- |
| pnpm                                 | Gestor del monorepo y de publicación                                |
| TypeScript · Node 22.18+             | Lenguaje y versión mínima                                           |
| Vite                                 | Modo `dev` y empaquetado de slides                                  |
| Tailwind v4                          | Estilos                                                             |
| PostCSS · postcss-selector-parser    | Aislar `style.css` y `global.css`                                   |
| Lucide                               | Iconos (`slidebreeze/icons`)                                        |
| Zod                                  | Esquema de `presentation.json`, errores de `validate` y JSON Schema |
| cac                                  | Lectura de argumentos de la CLI                                     |
| yaml · sharp · recortador de fuentes | Contenido, imágenes y fuentes                                       |
| Playwright                           | `check`, `pdf` y pruebas visuales                                   |
| tsdown                               | Preparar el código del framework para publicarlo                    |
| Vitest                               | Pruebas automáticas                                                 |
| Biome                                | Formato y errores típicos                                           |
| Changesets                           | Versiones y lista de cambios                                        |
| GitHub Actions                       | Integración continua                                                |

### Archivos de proyecto open source

`README.md` y `README.es.md`, `LICENSE` (MIT), `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, configuración (`package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `biome.json`, `.changeset/`, `.node-version`, `.gitignore`, `.gitattributes`, `.editorconfig`) y `.github/` (flujos de CI y publicación, plantillas de issues y pull requests, `CODEOWNERS`, `dependabot.yml`). Cada paquete incluye su propio `README.md` y `LICENSE`. Los archivos de comunidad, en inglés; README y documentación, en inglés y español.

## 22. Método de trabajo: ODD

El desarrollo con agentes sigue **ODD (Organic Driven Development)**: el proceso crece con el riesgo del cambio, no por costumbre. Las reglas operativas viven en `AGENTS.md`; aquí se fija lo esencial.

- **Pequeño:** se entiende y podría retomarse solo con la petición y el diff → se hace directamente, sin documentos.
- **Grande:** varias sesiones, riesgo o requisitos que no sobrevivirían a un resumen del contexto → antes de programar se crea **un único documento** `odd/tasks/<feature>.md` con:
  - **Specs:** S1, S2… con las palabras literales del usuario y criterios de aceptación.
  - **Tasks:** una línea por tarea, con los S# que cubre y su commit.
  - **Log:** L1 es la petición original; los cambios se añaden como entradas nuevas.
- **Siempre grande en SlideBreeze**, aunque sea una línea:
  - el formato de `presentation.json` y `text.yaml`;
  - la API de diapositivas (`defineSlide`, `step`, `animate`, `stagger`…);
  - la garantía de que el HTML final no usa internet;
  - la publicación de versiones.

  Estos cambios actualizan también esta especificación en el mismo cambio.
- **Prueba primero** cuando hay prueba ejecutable (Vitest); lo visual se verifica con capturas de la demo.
- Commits en trozos revisables (~400 líneas) y un changeset por cada cambio visible.
- Al cerrar: qué se comprobó, qué falló y cuál es el siguiente paso.
- Los documentos de feature remiten a secciones de esta especificación en lugar de copiarlas.

## 23. Hoja de ruta

### Preparación A — Contexto y método

- Esta especificación (v0.2) en `docs/spec/`.
- `AGENTS.md` y `CLAUDE.md` del repositorio.
- Adaptación de ODD y documentos de feature de la fase 0.

### Preparación B — Repositorio open source

- Archivos de comunidad, licencia y configuración (§21).
- Ajustes de GitHub: aviso privado de vulnerabilidades, Discussions, protección de la rama principal, temas e imagen social.

### Fase 0 — Prueba de concepto

**Hito: una slide real que se abre con doble clic.** Terminada.

- Runtime JSX → DOM, `defineSlide` y `text` desde YAML.
- Lienzo 1920×1080, escalado y bandas.
- Una carpeta de slide funcionando en `dev`.
- Build mínimo a un solo HTML.

### Fase 1 — Motor completo

**Hito: la demo de 5 slides.** Terminada: la demo vive en `examples/showcase/` y es también la
prueba visual del framework (§20). La siguiente es la fase 2.

- `presentation.json` con Zod, varias slides y secciones.
- Pasos, controles, dirección con posición y vista general.
- Animaciones: catálogo, `stagger`, a medida, `draw`/`count`/`grow`, transiciones.
- Tema, Tailwind ajustado, `style.css` aislado y fuentes.

Demo sugerida: portada editorial con entrada animada · problema con composición asimétrica · datos con métricas y gráfico animados · demostración con escena visual o diagrama · cierre con transición cuidada.

### Fase 2 — Herramientas para la IA

**Hito: una IA crea una presentación sola, solo con la documentación.** Terminada: una sesión nueva
de Claude Code, con solo el proyecto creado y su `AGENTS.md`, hizo una presentación de seis slides que
pasa `validate` y `check` (`odd/tasks/create-slidebreeze.md`, L8). La siguiente es la fase 3.

- `pnpm create slidebreeze`, plantilla y su `AGENTS.md` (hecho; §14.5, §16).
- `dev` con errores sobre la slide y `add slide` (hecho).
- `validate` y `check` con capturas y `--json` (hecho).
- Build completo: imágenes, fuentes, sin internet, aviso de 25 MB (hecho).

### Fase 3 — PDF y pulido

**Hito: PDF de la demo sin errores.** Comprobado en Chromium local: 5 páginas normales,
13 por pasos y 5 A4 con notas. Impresión, accesibilidad y rendimiento tienen implementación y
pruebas locales. La fase no está cerrada: impresión manual en Firefox/Safari, pruebas reales
entre sistemas y revisiones pendientes siguen registradas en `odd/tasks/`.

- `pdf` vectorial con `--steps`, `--notes`, `--raster` y `--slides`.
- Impresión con Ctrl+P desde el HTML.
- Pruebas visuales en los tres sistemas operativos.
- Accesibilidad básica y rendimiento.

### Fase 4 — Primera versión pública (v0.1)

**Hito: cualquiera puede ejecutar `pnpm create slidebreeze`.**

- README y guía de contribución pulidos.
- Changesets y publicación de los dos paquetes.
- Documentación en inglés y español en slidebreeze.com.
- Galería con la demo y algún ejemplo más.

### Después de la v0.1

- Modo ponente: notas, temporizador y siguiente slide en otra ventana.
- «Morph»: un elemento viaja entre dos slides consecutivas.
- Otros formatos de lienzo (4:3, vertical).
- Color de bandas por slide, con fundido.
- Edición de textos desde el navegador.
- **Conectores para plataformas de IA** — integración nativa con ChatGPT (Complemento / GPT Action), Claude, Gemini y otros asistentes web. El usuario pide una presentación en el chat y el conector llama a la API de SlideBreeze por debajo: crea el proyecto, diseña las slides, ejecuta el loop de calidad y devuelve el HTML final sin salir de la interfaz. Requiere un servidor HTTP que envuelva la CLI y un schema OpenAPI; cada plataforma tiene su propio proceso de verificación y publicación en su store.

## 24. Qué significa «terminado» para la v0.1

Una persona o un agente puede:

1. Crear una presentación siguiendo la documentación.
2. Generar o modificar una sola diapositiva sin tocar las demás.
3. Editar textos a mano en `text.yaml` y regenerar.
4. Previsualizarla con `slidebreeze dev`.
5. Pasar `validate` y `check` en verde.
6. Reproducir correctamente pasos, animaciones, navegación y vista general.
7. Generar un único HTML que funciona sin conexión con doble clic.
8. Exportar un PDF sin errores de contenido.
9. Crear presentaciones con la calidad visual de las referencias aceptadas: narrativa editorial
   con diagramas y zoom (`examples/radar/`) y explicación técnica con escenas 3D, matrices, código
   y gráficos (`examples/adapter-lab/`). Son pruebas de producto completas, no solo una demo de
   presets; el alcance aprobado está en `odd/tasks/reference-quality-mvp.md`.

## 25. Identidad y comunicación

**Nombre:** SlideBreeze
**Dominio principal:** [slidebreeze.com](https://slidebreeze.com) — adquirido.
**Categoría:** framework open source de presentaciones HTML animadas.
**Lema provisional:** _Presentations made effortless._

### Descripción corta (borrador)

> SlideBreeze is an open-source framework for creating expressive, animated web presentations with AI coding agents. Design freely, edit slide by slide, and ship a single HTML file that works anywhere — or export it to PDF.

### Mensaje clave

**No se trata de sustituir PowerPoint por otro editor.** Se trata de dar a las IA y a los desarrolladores un lenguaje, un motor y una forma reproducible de crear presentaciones web excelentes, sin sacrificar la facilidad de uso de quien las recibe.

## 26. Registro de decisiones

### Decidido

- Marca **SlideBreeze**; dominio **slidebreeze.com** adquirido.
- Proyecto **framework** open source con licencia **MIT**.
- Los agentes producen archivos; el framework los reproduce, comprueba y exporta.
- Salida: **un único HTML autocontenido** + PDF; web estática opcional.
- Lienzo fijo **1920×1080**, escalado con bandas de color derivado del tema.
- TypeScript, runtime JSX propio sin React, Vite, WAAPI, Tailwind v4, Playwright/Chromium.
- Una carpeta por slide: `slide.tsx` (diseño) + `text.yaml` (contenido) + `style.css` opcional aislado.
- API: `defineSlide`, `text`, `step`, `animate`, `stagger`.
- Controles: →/←, clic por mitades, deslizar, F, H, Esc; AvPág/RePág sin anunciar.
- Catálogo de animaciones y transiciones de §11, con `grow-x`, `stagger` aplicado a los hijos y
  `draw` como única excepción a «solo `transform`, `opacity` y `filter`».
- CLI en Node: `create`, `dev`, `add slide`, `validate`, `check`, `build`, `pdf`.
- Todo lo generado en `output/`; PDF en `output/pdf/`.
- Monorepo pnpm con dos paquetes publicados con la misma versión.
- Código en inglés; documentación en inglés y español; comandos documentados con pnpm.
- Método de trabajo **ODD**.
- Fuente por defecto **Inter** (OFL), incluida en el paquete (§12.1).
- Escala de Tailwind **×2** para el lienzo de 1920 px: 1 rem = 32 px (§12).
- Iconos de **Lucide**, importados desde `slidebreeze/icons` (§17).
- Los enlaces externos (`<a href>`) se permiten en el HTML final: no son peticiones automáticas
  (§13); `validate` avisa de cada uno.
- Build completo con `sharp` para las imágenes y `subset-font` (HarfBuzz) para recortar fuentes;
  fuentes del tema descargadas de Google Fonts a `assets/fonts/`; caché en `.slidebreeze/cache/`.

### Pendiente

- Nombre del titular del copyright en `LICENSE`.
- Detalles finos de la API que confirme la prueba de concepto (fase 0).
- Revisión de marca antes de un lanzamiento comercial relevante.

---

_Este documento fija la visión y sirve como punto de partida para la implementación. Los fragmentos de código son la API prevista; la prueba de concepto de la fase 0 puede ajustar detalles, que se reflejarán aquí._
