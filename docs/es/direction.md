# Escenas dirigidas

Una escena dirigida mueve una cámara, capas y anotaciones con los pasos de la propia slide: el paso
1 acerca la cámara a una región, el paso 2 trae una capa de detalle, el paso 3 la etiqueta.
`slidebreeze/visuals` convierte esos movimientos en poses. Los mueve el progreso de los pasos que el
ciclo de las escenas ya da (ver [scenes.md](scenes.md)): no hay reloj nuevo, ni reproducción
automática, ni un segundo navegador.

Sirve para un escenario DOM o SVG (`directedStage`) y para cualquier dibujo propio (canvas 2D,
WebGL, Three.js) con `direction.at(...)` y `cameraMatrix(...)`. Los textos siguen en `text.yaml`.
Los estilos solo cambian `transform`, `opacity` y `filter`.

## Camino rápido

1. Describe cada movimiento: una pose inicial `from` y luego `moves`, cada uno atado a un `cue` de
   un paso.
2. Crea un escenario con esas direcciones y úsalo como elemento de escena.
3. En la slide, marca los `cue` con `step` y pon las anotaciones fuera del objetivo de la cámara.

```ts
// components/tour-stage.ts
import { direct, directedStage, sceneElement } from "slidebreeze/visuals";

const stage = directedStage({
  viewport: { width: 1600, height: 900 },
  camera: {
    target: "[data-camera]",
    direction: direct({
      from: { x: 800, y: 450 }, // el punto del escenario en el centro de la vista
      moves: [
        { cue: '[data-cue="zoom"]', to: { x: 520, y: 300, scale: 1.8 } },
        { cue: '[data-cue="wide"]', to: { x: 800, y: 450, scale: 1 } },
      ],
    }),
  },
  layers: [
    {
      target: '[data-layer="detail"]',
      direction: direct({
        from: { opacity: 0, blur: 6 },
        moves: [{ cue: '[data-cue="zoom"]', to: { opacity: 1, blur: 0 } }],
      }),
    },
  ],
  annotations: [{ target: "[data-note]", at: { x: 520, y: 300 }, cue: '[data-cue="zoom"]' }],
});

export class TourStage extends sceneElement({ create: stage.create, still: stage.still }) {}
if (!customElements.get("tour-stage")) customElements.define("tour-stage", TourStage);
```

```tsx
// slides/12-zoom/slide.tsx (extracto)
import "../../components/tour-stage.ts";

<tour-stage class="relative block h-[900px] w-[1600px] overflow-hidden">
  <div data-camera="" class="absolute inset-0">
    <svg viewBox="0 0 1600 900" aria-hidden="true">
      …el mapa…
    </svg>
    <div data-layer="detail" class="absolute left-[400px] top-[220px]">
      …
    </div>
  </div>
  <p data-note="" class="absolute left-0 top-0">
    {text.zoom.note}
  </p>
  <span data-cue="zoom" step={1} />
  <span data-cue="wide" step={2} />
</tour-stage>;
```

Un `cue` puede ser cualquier elemento con paso, también contenido visible, como un pie de figura
que aparece a la vez.

## Cómo se calcula una pose

| Entrada                                            | Resultado                                                                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Ningún `cue` revelado                              | `direction.start`, la pose `from`.                                                                           |
| El paso de un `cue` aparece con animación          | El movimiento va de la pose anterior a su `to` siguiendo esa aparición (0 a 1), con su curva.                |
| Un movimiento sin `cue`                            | Sigue la entrada del elemento (`frame.entrance`); 1 si no hay ninguna.                                       |
| Atrás, o un salto que revela varios pasos a la vez | Los mismos pasos dan siempre la misma pose.                                                                  |
| Movimiento reducido                                | Cada `cue` revelado cuenta 1: la pose final del paso al instante.                                            |
| Vista general, impresión/PDF, copia de continuidad | `still` coloca la copia según sus propios pasos, nunca a medias. La vista general muestra `direction.final`. |
| Slide oculta                                       | El ciclo de vida libera el escenario, que queda quieto en sus pasos actuales.                                |

El `to` de un movimiento solo nombra lo que cambia. Los demás campos conservan el valor del
movimiento anterior. `ease` es `"in-out"` (por defecto), `"out"` o `"linear"`.

## Cámara, capas y anotaciones

| Parte     | Significado de la pose                                                                                                                          | Estilo                                                                                                          |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Cámara    | `x`, `y`: el punto del escenario en el centro de la vista; `scale`: zoom; `rotate`: giro de la cámara; `opacity`/`blur` para todo el escenario. | `cameraStyle(pose, viewport)`. El objetivo mide lo mismo que la vista y conserva su origen central por defecto. |
| Capa      | Desplazamiento `x`, `y`, `scale` y `rotate` sobre su propio centro, `opacity`, `blur`.                                                          | `poseStyle(pose)`.                                                                                              |
| Anotación | Un punto `at` del escenario proyectado por la cámara: la etiqueta sigue el zoom sin escalarse. Su opacidad sigue su `cue`.                      | `translate(...)` y `opacity`. Colócala arriba a la izquierda de la vista, fuera del objetivo de la cámara.      |

Con un dibujo propio, calcula las poses y dibújalas:

```ts
const direction = direct({ from: { x: 800, y: 450 }, moves: [{ cue: "[data-cue]", to: { scale: 2 } }] });

create({ host, document }) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  return {
    view: canvas,
    draw(frame) {
      const camera = direction.at(host, frame); // un SceneFrame sirve como cues
      context.setTransform(...cameraMatrix(camera, { width: 1600, height: 900 }));
      // …dibuja el escenario en píxeles del escenario…
    },
    dispose() {},
  };
}
```

## API

| Exportación                                                      | Uso                                                                                             |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `direct({ from?, moves })`                                       | Una dirección comprobada: `start`, `final`, `moves`, `at(root, cues)`, `still(root)`.           |
| `directedStage({ viewport, camera?, layers?, annotations? })`    | Un escenario DOM: `frame(root, cues)`, `apply(root, cues)`, y `create`/`still` para una escena. |
| `pose(input?)`                                                   | Una pose completa y congelada; la neutra es `x 0, y 0, scale 1, rotate 0, opacity 1, blur 0`.   |
| `mixPose(from, to, t)`                                           | La pose a `t` del camino (t se limita a 0..1).                                                  |
| `poseStyle(pose)`, `cameraStyle(pose, viewport)`                 | Textos `{ transform, opacity, filter }`.                                                        |
| `cameraMatrix(pose, viewport)`, `project(point, pose, viewport)` | La cámara como matriz 2D, y dónde aparece un punto del escenario.                               |

`cues` es cualquier objeto con `reveal(element)` y un `entrance` opcional; un `SceneFrame` lo es.

Todo se comprueba al crearse, con un error que nombra el campo: números no finitos, `scale` de 0 o
menos, `opacity` fuera de 0 a 1, `blur` negativo, campos de pose desconocidos, un `to` vacío, un
`ease` desconocido, un `cue` o un objetivo que no es un selector válido y una vista sin tamaño
positivo. Un `cue` u objetivo que no encuentra nada en el escenario falla al dibujar: la escena
muestra su alternativa y `onError` lo cuenta.

## Lista de comprobación

- [ ] Cada movimiento tiene un motivo en la historia; nada se mueve solo.
- [ ] La pose final se entiende: es lo que muestran el movimiento reducido, la vista general y el
      PDF.
- [ ] Los textos de las anotaciones viven en `text.yaml`, y el texto visible dice lo que enseña la
      cámara.
- [ ] El objetivo de la cámara mide lo mismo que la vista; las anotaciones quedan fuera.
- [ ] Atrás y los saltos llegan a la misma pose que avanzar paso a paso.
