# Visuales: diagramas, gráficos, matrices, zoom y secuencias

`slidebreeze/visuals` es un módulo opcional de ayudas pequeñas y tipadas para slides que explican.
Una presentación que no lo importa no incluye nada de él. Cada ayuda recibe sus palabras de quien la
usa (normalmente del `text.yaml`), colorea con `currentColor` y revisa su entrada antes de dibujar:
un error se ve como error de la slide, nunca como un visual a medias.

## Camino rápido

```tsx
import { defineSlide } from "slidebreeze";
import { Diagram } from "slidebreeze/visuals";
import type { Text } from "./text.yaml";

const NODES = [
  { id: "in", box: { x: 0, y: 100, w: 240, h: 140 } },
  { id: "model", box: { x: 400, y: 100, w: 240, h: 140 } },
] as const;

export default defineSlide<Text>(({ text }) => (
  <section class="p-[112px] text-text">
    <h1>{text.title}</h1>
    <Diagram
      width={640}
      height={340}
      label={text.diagram.label}
      description={text.diagram.description}
      nodes={NODES.map((node, i) => ({ ...node, content: text.diagram.nodes[i] }))}
      edges={[{ from: "in", to: "model" }]}
      drawEdges
      class="text-accent"
    />
  </section>
));
```

1. Las posiciones van en el código y todas las palabras en `text.yaml`.
2. Ejecuta `slidebreeze check`: mide el texto real de nodos y etiquetas.
3. Revisa las capturas, el movimiento reducido y el PDF.

## Geometría

Todos los valores son píxeles del lienzo (§9). Las cajas son `{ x, y, w, h }` con números finitos y
un tamaño de 0 o más.

| Ayuda                      | Devuelve                                                                      |
| -------------------------- | ----------------------------------------------------------------------------- |
| `regionOf(boxes, margin)`  | La caja que rodea a todas, ampliada en `margin` (0 o más)                     |
| `scaleBox(box, s, offset)` | La caja escalada por `s` (mayor que 0) desde 0,0 y movida por `offset`        |
| `centerOf(box)`            | El punto central                                                              |
| `place(box)`               | `{ left, top, width, height }` en px, para `style` en un elemento posicionado |
| `edgePath(from, to)`       | Un `d` de SVG del borde derecho de `from` al borde izquierdo de `to`          |
| `checkBox(box, name)`      | La misma caja, o un `VisualError` que nombra el valor incorrecto              |

`edgePath` dibuja conectores de izquierda a derecha. Para una copia ampliada, escala antes las
cajas con `scaleBox` y maquétala a su tamaño final en lugar de escalar el texto con un transform.

## Componentes

| Componente | Dibuja                                                       | Alternativa de texto                                                                                           |
| ---------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `Diagram`  | Nodos como cajas HTML posicionadas sobre conectores SVG      | `label` nombra la figura; los nodos son texto real en una lista ordenada; `description` explica las conexiones |
| `BarChart` | Barras SVG verticales u horizontales con etiquetas y valores | `label` nombra la figura; una tabla oculta con `headers` contiene los datos                                    |
| `Matrix`   | Una `<table>` real de números                                | `label` es su título oculto; cabeceras de fila y columna opcionales                                            |

- **Pasos y animación.** Cada componente acepta `class`, `step` y `animate` en su raíz. Los nodos
  de `Diagram` también; las aristas aceptan `class` y `step`, y `drawEdges` con `edgeStagger`
  dibuja los conectores. `BarChart` tiene `grow` y `stagger`. `Matrix` tiene `cell(row, column)`,
  que devuelve `class`, `step` o `animate` para una celda.
- **Estilos.** Los ganchos son `data-visual`, `data-node`, `data-edge`, `data-bar`, `data-label`,
  `data-value`, `data-row` y `data-column`. No se da por hecho ningún CSS global.
- **Errores.** Se rechazan ids de nodo repetidos, aristas hacia nodos que no existen, etiquetas
  vacías, filas de distinta longitud, cabeceras que no cuadran y valores que no son números finitos.

### Límites deliberados

- Los valores de `BarChart` son 0 o más: las barras crecen desde una base cero. Datos todos a cero
  dan barras vacías. `max` es por defecto el mayor valor y no puede ser menor. `gap` va de 0 hasta
  1 (sin incluirlo). El espacio para etiquetas y valores es explícito: `labelSize` (por defecto
  2 × `fontSize` bajo barras verticales y el 30 % del ancho junto a las horizontales) y `valueSize`
  (por defecto 1,5 × `fontSize` encima y 4 × `fontSize` detrás). Si no dejan sitio, el gráfico se
  rechaza.
- `Matrix` muestra números; `format(value, row, column)` decide cómo se escriben.
- Las barras usan `transform-box: fill-box`, así `grow` pivota en la base de cada barra.

## Progreso, líneas de tiempo e imágenes anotadas

```tsx
import { ProgressBar, Timeline, Hotspot, Compare, ZoomPan } from "slidebreeze/visuals";

// Progreso de proyecto o comparación de métricas:
<div stagger={100}>
  {text.metrics.map(metric => <ProgressBar {...metric} showValue />)}
</div>

// Roadmap de producto, historia de empresa o hitos de proyecto:
<Timeline events={text.events} revealSteps direction="horizontal" />

// Anotaciones de inspect (directamente en una sección posicionada del tamaño del lienzo):
{ text.workflow_screenshot.hotspots.map((point, i) =>
  <Hotspot {...point} step={i + 1} />
) }

// Diseño o datos antes/después:
<Compare before={text.before} after={text.after}
  beforeLabel={text.beforeLabel} afterLabel={text.afterLabel} />

<ZoomPan file={text.workflow_screenshot.file}
  crop={text.workflow_screenshot.crop}
  zoom_target={text.workflow_screenshot.zoom_target}
  label={text.workflowAlt} width={1200} height={680} />
```

Los cinco aceptan `class`, `step` y `animate` en la raíz. No hay un argumento de paso actual
en `defineSlide`: los pasos se derivan de los elementos JSX del DOM.

- **ProgressBar:** `value` va de 0 a 100; `label` es obligatorio; `sublabel` y `showValue` son
  opcionales. `color` vale por defecto `var(--color-brand)` y `duration`, 1200 ms. El relleno
  tiene ancho final fijo y solo anima `scaleX` desde la izquierda. `showValue` usa el porcentaje
  con `animate="count"` existente. Agrupa varias barras dentro de `stagger={ms}`.
- **Timeline:** `events` contiene `date`, `title` y los opcionales `description`, `icon`,
  `color`, `class`, `step` y `animate`. `direction` es `horizontal` por defecto o `vertical`.
  `revealSteps` muestra el primer evento en la entrada y asigna los pasos 1, 2… a los siguientes;
  los pasos explícitos prevalecen. Sin él, todos entran con `stagger` (100 ms).
  Los conectores entran con su evento; los anteriores visibles usan el token muted y el último
  usa `activeColor` (brand por defecto).
- **Hotspot:** `x` e `y` son píxeles del lienzo, de 0 a 1920 y de 0 a 1080 inclusive.
  `label` es obligatorio; `body`, `image` y un `icon` JSX propio son opcionales.
  Hover, foco o tap revela un tooltip limitado al lienzo; Escape lo cierra.
  El punto por defecto tiene un pulso de entrada gestionado, no una animación infinita de fondo.
- **Compare:** `before` y `after` son imágenes obligatorias; `initial` va de 0 a 1 (0,5 por defecto).
  `direction` es `horizontal` (por defecto) o `vertical`. `beforeLabel` y `afterLabel` opcionales
  nombran las imágenes y el control range nativo. Arrastra con ratón/touch o enfócalo y usa las
  flechas. El divisor no tiene transiciones animadas, tampoco con movimiento reducido.
- **ZoomPan:** recibe `file`, `crop: [x,y,w,h]` y `zoom_target: [x,y,w,h]` de inspect, más un
  `label` accesible. El destino debe estar dentro del crop; los tamaños deben ser positivos.
  `width` y `height` valen por defecto el tamaño del crop; `duration`, 1200 ms. Encaja el crop,
  después hace zoom/pan uniforme para encajar el destino sin deformar la imagen.

Las rutas de imagen van en `text.yaml`, relativas al folder de la slide. El build existente
incrusta PNG/JPG/WebP/SVG como data URIs; los componentes nunca descargan ni convierten imágenes.
`slidebreeze validate` comprueba rutas soportadas y límites de hotspots en props JSX/YAML que
puede leer estáticamente (incluidos spreads de YAML en map). Las expresiones calculadas siguen
siendo responsabilidad del autor. El resto de imágenes conserva sus formatos soportados actuales.

Las animaciones usan los efectos gestionados del runtime: navegación, retroceso, overview y PDF
mantienen su comportamiento habitual. El movimiento reducido usa fundidos de 200 ms conservando
stagger, con relleno, número y zoom finales ya maquetados. Las copias interactivas son estáticas.

## Ayudas narrativas

Devuelven animaciones a medida normales (§11.1). Las reproduce el navegador de diapositivas del
runtime; el estado final, el movimiento reducido, la vista general y el PDF funcionan como con
cualquier otra animación a medida.

### `zoomFrom(frame, target, options)`

Un zoom que conserva el contexto. `frame` es dónde estaba el contenido en la slide anterior;
`target`, dónde se maqueta ahora. Las dos cajas están en píxeles de la capa que se anima, desde su
esquina superior izquierda. La capa empieza dibujada de forma que `target` queda justo sobre
`frame` y después crece hasta su sitio.

```tsx
const zoom = zoomFrom(FRAME, scaleBox(FRAME, 2, OFFSET), { duration: 900 });
<div animate={zoom.animate} style={zoom.style} class="absolute inset-0">
  …
</div>;
```

- `zoom.style.transformOrigin` es el centro de `target`. Aplícalo en el mismo elemento.
- Solo se mueven `scale`, `x` e `y`. Las opciones son `duration`, `delay` y `easing`.
- Las dos cajas necesitan un tamaño mayor que 0 y las mismas proporciones (con un 1 % de margen),
  porque la escala es uniforme. Usa la transición `none` entre las dos slides para que los marcos
  coincidan.

### `sequence(animations, { every | after, start })`

Da retrasos coordinados a un grupo que aparece a la vez (la entrada de la slide o un paso).

- `every`: ms entre comienzos consecutivos, como `stagger`.
- `after`: ms entre el final de una y el comienzo de la siguiente. Un valor negativo las solapa.
- `start`: retraso de la primera. El `delay` propio de cada animación la desplaza dentro de su hueco.
- La duración por defecto es 500 ms. Un comienzo calculado antes del disparo se rechaza.
- Nunca cambia lo que recibe. No pongas además `stagger` en el padre: los retrasos se sumarían.

```tsx
const [layer, locator] = sequence([zoom.animate, { from: { opacity: 0 }, duration: 400 }], {
  after: -200, // el localizador aparece 200 ms antes de que acabe el zoom, a los 700 ms
});
```

Si faltan palabras obligatorias en YAML (etiquetas de barras o contenido de nodos), se conserva
`MissingTextError` con la ruta exacta: no se convierten en texto vacío. `orientation` solo acepta
`vertical` u `horizontal`, también desde YAML; `sequence` rechaza nombres de opciones distintos
de `start`, `every` y `after`, para que una errata no cambie la narrativa en silencio.

## Lista de comprobación

- [ ] Cada etiqueta, cabecera y descripción viene de `text.yaml`.
- [ ] Los diagramas llevan `description` cuando las conexiones significan algo.
- [ ] `check` está en verde y se revisaron las capturas, el movimiento reducido y el PDF.
