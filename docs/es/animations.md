# Animaciones

`animate` dice **cómo** aparece un elemento; `step` dice **cuándo**. Sin paso,
la entrada se reproduce al avanzar a la slide. Un paso sin `animate` usa un fundido.

Siguen disponibles los presets existentes: `fade`, `fade-up`, `fade-down`, `fade-left`,
`fade-right`, `zoom`, `blur`, `pop`, `draw`, `count`, `grow`, `grow-x`.
`fade-up` sube 48 píxeles del lienzo; `pop` ahora rebota desde escala .85 hasta el
diseño original con `cubic-bezier(.3, 1.6, .5, 1)` (600 ms de escala, 500 ms de opacidad).
Usa fade-up para entradas sobrias y pop para tarjetas, logos o una cifra clave.

## Tiempos

Todos los presets aceptan los atributos JSX opcionales `animate-delay={ms}` y
`animate-duration={ms}`: números finitos no negativos en milisegundos. El retraso
explícito sustituye al predeterminado del preset y se suma a `stagger`. La duración
sustituye a la predeterminada (en typewriter, el tiempo de escritura, sin la cola del cursor).
Sin ajustes se conservan los tiempos existentes, salvo el pop revisado.

`stagger={80}` retrasa 80 ms a los hijos directos animados. Un contenedor con
`animate` y `stagger` cede su animación y tiempos a sus hijos; prevalecen los
atributos propios del hijo. Split-words y code-reveal gestionan sus palabras y
líneas sin ceder el efecto a los elementos del texto enriquecido.

## Palabras y escritura

```tsx
// Inside defineSlide(({ text }) => ...); content stays in text.yaml.
<section>
  <h1 animate="split-words" stagger={55}>
    {text.title}
  </h1>
  <h2 step={1} animate="split-words" animate-duration={700}>
    {text.section}
  </h2>
  <p step={2} animate="typewriter" animate-speed={38} animate-delay={900}>
    {text.quote}
  </p>
</section>;
```

- **split-words**: los headings (`h1`–`h3`) suben palabra a palabra desde máscaras
  con overflow oculto, de `translateY(1.1em)` a cero. La separación predeterminada
  es 55 ms; `stagger` la configura. Solo se envuelve el DOM vivo del runtime,
  conservando negritas y cursivas del YAML; las máscaras se retiran al terminar.
- **typewriter**: revela el texto carácter Unicode a carácter (38 ms por carácter,
  retraso inicial de 900 ms). `animate-speed` cambia la velocidad;
  `animate-duration` sustituye el tiempo total de escritura. El cursor `▍`
  parpadea y desaparece 1200 ms después de escribir. Una copia oculta reserva
  el tamaño final del texto.

## Fotografía

```tsx
<img
  src={text.photo}
  alt={text.description}
  animate="ken-burns"
  animate-direction="zoom-in"
  animate-duration={2200}
/>;
```

**ken-burns** empieza a los 200 ms, dura 2200 ms con `ease-out` y admite:

| `animate-direction`        | Movimiento         |
| -------------------------- | ------------------ |
| `zoom-in` (predeterminado) | escala 1.06 → 1    |
| `zoom-out`                 | escala 1 → 1.06    |
| `pan-left`                 | translateX 3% → 0  |
| `pan-right`                | translateX −3% → 0 |

Si hace falta, usa un contenedor que recorte las fotografías a sangre.

## Código y prompts

```tsx
import { CodePanel } from "slidebreeze/visuals";

<CodePanel
  label={text.promptLabel}
  lines={text.promptLines}
  activeLines={[2]}
  animate="code-reveal"
  animate-delay={400}
/>;
```

**code-reveal** funciona en CodePanel o en su contenedor. Las líneas entran desde
−16 px con opacidad, empezando a los 400 ms y separadas 70 ms. Las líneas
resaltadas reciben un barrido de fondo de 700 ms mediante una capa temporal con
`scaleX`, nunca background-size. Al limpiar se conserva el código y su resaltado.

## Navegación y accesibilidad

Todos los efectos usan el ciclo gestionado de Web Animations: avanzar rápido los
termina al instante; al retroceder, mostrar miniaturas o limpiar se ve el contenido
original. Los textos y capas temporales se restauran al terminar, cancelar o refrescar.
El HTML exportado no se divide ni reescribe de antemano. No entran dependencias
de build en el runtime. Los efectos nuevos solo animan transform, opacity y filter.

Con movimiento reducido, todos pasan a un **fundido de 200 ms** solo de opacidad,
conservando stagger y retrasos explícitos, con texto completo y sin cursor,
máscaras ni capas de barrido. Sin Web Animations, se ve el contenido final al instante.
