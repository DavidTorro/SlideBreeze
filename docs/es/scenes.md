# Escenas vivas

Una escena viva es un dibujo hecho por script dentro de una slide: WebGL (por ejemplo Three.js),
canvas 2D o SVG que cambia en cada fotograma. `slidebreeze/visuals` le da un ciclo de vida
completo, así que la presentación solo escribe el dibujo. La escena se ocupa del primer fotograma,
la alternativa, las copias de la vista general y de impresión, las pausas, el movimiento reducido,
reproducir/pausar/repetir y la limpieza.

El módulo es opcional: una presentación que no lo importa no lo lleva, e importarlo no registra
nada. Las palabras de la escena (descripción, textos de los botones) siguen en `text.yaml`.

## Camino rápido

1. Escribe el dibujo y conviértelo en un elemento a medida con `sceneElement`.
2. En la slide, pon dentro del elemento una alternativa con sentido, una descripción y los
   controles.
3. Añade tres reglas CSS: oculta la alternativa mientras la escena está `ready` y muestra los
   controles solo entonces.

```ts
// components/orbit-scene.ts
import { sceneElement } from "slidebreeze/visuals";
import { createOrbit } from "./orbit.ts"; // tu dibujo: pose() y dispose()

export class OrbitScene extends sceneElement({
  replayDuration: 2400,
  create({ host, document }) {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2");
    if (!context) return undefined; // sin GPU: se queda la alternativa
    const orbit = createOrbit(canvas, context);
    let angle = 0;
    return {
      view: canvas,
      draw(frame) {
        if (frame.playing) angle += frame.delta * 0.00035;
        const part = frame.reveal(host.querySelector("[data-part]"));
        orbit.pose({ entrance: frame.entrance, part, angle });
      },
      reset() {
        angle = 0;
      },
      dispose() {
        orbit.dispose();
      },
    };
  },
}) {}

if (!customElements.get("orbit-scene")) customElements.define("orbit-scene", OrbitScene);
```

```tsx
// slides/02-model/slide.tsx (fragmento)
import { sceneCommand } from "slidebreeze/visuals";
import "../../components/orbit-scene.ts";

<figure>
  <orbit-scene
    class="block h-[700px] w-[860px]"
    animate={{ from: { scale: 0.97 }, duration: 2000 }}
  >
    <div data-fallback="">
      <svg viewBox="0 0 860 700" aria-hidden="true">
        {/* el mismo dibujo, estático; el paso vive aquí */}
        <g data-part="" step={1}>
          …
        </g>
      </svg>
    </div>
    <button type="button" {...sceneCommand("replay")}>
      {text.scene.replay}
    </button>
    <button type="button" {...sceneCommand("toggle")}>
      <span data-when="paused">{text.scene.play}</span>
      <span data-when="playing">{text.scene.pause}</span>
    </button>
  </orbit-scene>
  <figcaption>{text.scene.caption}</figcaption>
  <p class="sr-only">{text.scene.description}</p>
</figure>;
```

```css
orbit-scene {
  display: block;
  position: relative;
}
orbit-scene[data-scene-state="ready"] > [data-fallback] {
  position: absolute;
  inset: 0;
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
}
orbit-scene:not([data-scene-state="ready"]) [data-scene-command] {
  display: none;
}
orbit-scene[data-scene-playing="true"] [data-when="paused"],
orbit-scene:not([data-scene-playing="true"]) [data-when="playing"] {
  display: none;
}
```

Mantén la alternativa distribuida: `display: none` impide sus animaciones de pasos. La opacidad
también tapa descendientes cuyo paso tiene visibilidad inline; la visibilidad de la raíz la quita
del foco. Las copias pasan a `still`, así que estas reglas exclusivas de `ready` no las ocultan.

## Lo que la escena hace por ti

| Situación                                                          | Comportamiento                                                                                                                                                                    |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conectada en una slide en vivo                                     | `create` se ejecuta una vez; su `view` entra la primera en el elemento, con `aria-hidden="true"`; el primer fotograma se dibuja en el acto y luego `data-scene-state="ready"`.    |
| `create` no devuelve nada, lanza un error o falla el primer dibujo | `data-scene-state="fallback"`: se queda la alternativa, no queda nada reservado y `onError` recibe el motivo. No lo reintenta al reconectar.                                      |
| Miniatura de la vista general o página de impresión/PDF            | La copia nunca llama a `create` (ningún segundo contexto de GPU), quita la vista copiada y pasa a `still`; los controles no hacen nada.                                           |
| Entrada del elemento (`animate` en él) o Repetir                   | `frame.entrance` la sigue de 0 a 1, con fotogramas solo mientras dura.                                                                                                            |
| Se revela un paso dentro del elemento                              | La escena vuelve a dibujar; `frame.reveal(elemento)` es 0 mientras está oculto, el progreso de su aparición y luego 1.                                                            |
| Slide oculta o pestaña en segundo plano                            | Sin fotogramas. Salir de la slide también para la reproducción y termina Repetir. Al volver sigue sin salto de tiempo (`delta` es 0).                                             |
| `prefers-reduced-motion: reduce`                                   | `entrance` y `reveal` valen 1 al instante y Repetir vuelve a dibujar sin movimiento. Reproducir sigue funcionando, solo al pulsarlo.                                              |
| Contexto perdido (`webglcontextlost`, `contextlost`)               | Pasa a la alternativa y libera el dibujo.                                                                                                                                         |
| Desconectada                                                       | Se cancelan el fotograma pendiente, el reloj de Repetir, los observadores y los oyentes; `dispose()` se llama una vez y se quita la vista. Al reconectar se crea un dibujo nuevo. |

Nada se mueve solo: el movimiento continuo (`frame.playing`) solo empieza con un control o con
`play()`, y la escena nunca cambia de slide ni de paso.

## API

| Exportación                         | Uso                                                                                                                                    |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `sceneElement(options)`             | Una clase de elemento a medida (sin registrar) que conecta y desconecta una escena. Se puede extender; su controlador es `this.scene`. |
| `createScene(host, options)`        | El mismo ciclo para un elemento que gestionas tú: llama tú a `connect()` y `disconnect()`.                                             |
| `sceneCommand(command)`             | El atributo de un control: `"play"`, `"pause"`, `"toggle"` o `"replay"`.                                                               |
| `isStillCopy(element)`              | Si un elemento está dentro de una miniatura de la vista general o de una página impresa.                                               |
| `revealProgress(element, reduced?)` | 0 si un paso lo oculta, el progreso de su aparición, o 1.                                                                              |
| `animationProgress(element)`        | Progreso de la animación en curso del elemento, o `undefined`.                                                                         |

**Opciones:** `create(context)` devuelve `{ view?, draw(frame), reset?(), dispose() }` o nada;
`replayDuration` en ms (2000 por defecto); `onError(error)`.

**Controlador:** `state`, `renderer`, `playing`, `frames`, `connect()`, `disconnect()`, `play()`,
`pause()`, `toggle()`, `replay()` (cada uno devuelve `false` y no cambia nada si la escena no está
`ready`) y `request()` para un dibujo más.

**En el elemento:** `data-scene-state` (`loading`, `ready`, `fallback`, `still`) y, mientras está
lista, `data-scene-playing` (`true`/`false`). Úsalos para dar estilo; no los escribas.

Las opciones no válidas fallan antes de tocar nada: un `host` que no es un elemento, falta
`create`, un `replayDuration` negativo o no finito, o un comando que no existe.

## Accesibilidad

- La vista queda oculta a las tecnologías de apoyo; explica lo que muestra la escena con texto
  visible o una descripción `sr-only` al lado. Nada debe existir solo en el dibujo en movimiento.
- La alternativa es la misma explicación, estática. Es lo que muestran el PDF, la vista general y
  los navegadores sin GPU, así que debe seguir los mismos pasos.
- Los controles son `<button>` nativos, así que teclado y foco funcionan. Si el texto de un botón
  cambia entre reproducir y pausar, no añadas además `aria-pressed`.

## Lista de comprobación

- [ ] Sin GPU (`create` no devuelve nada): la alternativa explica lo mismo.
- [ ] La vista general y el PDF muestran la alternativa en el paso final; ningún canvas en blanco.
- [ ] Con movimiento reducido se ve la explicación final, nunca una pose a medias.
- [ ] La reproducción para con su botón, al salir de la slide y con la pestaña en segundo plano.
- [ ] `dispose()` libera todo; pruébalo con tu dibujo en un navegador real.
