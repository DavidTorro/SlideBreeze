# Llevar un elemento hasta la siguiente slide

`slidebreeze/visuals` conecta dos apariciones de una misma entidad: un nodo se convierte en un
detalle ampliado o una imagen pasa de una vista general a su explicación. Es opcional: los decks
que no lo importan conservan el navegador y el peso del runtime predeterminado.

## Camino rápido

Registra un elemento en un archivo compartido:

```ts
import { continuityElement } from "slidebreeze/visuals";
if (!customElements.get("shared-flight")) {
  customElements.define(
    "shared-flight",
    continuityElement({ duration: 600, onError: console.error }),
  );
}
```

Importa ese archivo en las slides, añade `<shared-flight />` y marca la misma entidad con la misma
clave. Empieza por una letra y usa letras, números, guiones o guiones bajos; no repitas una clave
dentro de una slide.

```tsx
// Primera slide; las palabras vienen de su text.yaml.
<section>
  <shared-flight />
  <div data-continuity="asset" class="asset-small">{text.asset}</div>
</section>
// Siguiente slide: misma entidad, nueva posición/tamaño. Usa transition: none para el vuelo.
<section>
  <shared-flight />
  <div data-continuity="asset" class="asset-large">{text.asset}</div>
</section>
```

Usa estilos autosuficientes: clases globales, cajas explícitas y tipografía heredada. La copia
sale del árbol original; los selectores que dependen de sus ancestros y las referencias SVG a IDs
eliminados no forman parte del contrato de copia. Prefiere un diagrama o imagen autosuficiente,
no un input vivo, vídeo o canvas sin alternativa. Las escenas necesitan su alternativa estática.
No combines el vuelo con un `animate` que transforme el mismo elemento: se omite si ya lo anima
el runtime.

## Comportamiento

| Cambio                                                       | Resultado                                                                          |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Avanzar/retroceder una slide                                 | Las copias viajan entre sus cajas reales, animando solo transform/opacity.         |
| Salto lejano, movimiento reducido o sin Web Animations       | Vista final inmediata, sin vuelo.                                                  |
| Entidad oculta por un paso, ausente o animada por el runtime | No se crea un vuelo que entre en conflicto.                                        |
| Navegación rápida                                            | Se cancela el vuelo anterior antes del siguiente.                                  |
| Cambio de contenido/geometría en reposo                      | Se actualiza la geometría guardada antes de salir.                                 |
| Vista general, impresión, pestaña oculta o desconexión       | Se elimina el vuelo; el original no conserva transformaciones inline transitorias. |
| Copias para miniatura/PDF/continuidad                        | No inicializan controladores ni renderers.                                         |

Las copias son inertes y no se exponen a tecnologías de asistencia; el runtime conserva el foco.
El PDF recibe DOM normal en su estado final. No es morph de mallas ni de cualquier trazado SVG.
Tampoco exige View Transitions: no puede envolver una navegación que el runtime ya completó,
así que usa geometría y Web Animations.

## API del controlador

`createContinuity(canvas, { duration?, easing?, onError? })` recibe el canvas padre directo de los
contenedores `[data-slide-index]`. Devuelve `active`, `running`, `finish()` y `dispose()`.
Solo hay un controlador por canvas; `continuityOf(canvas)` lo devuelve.
`canvasBox(element, slide)` obtiene geometría lógica y `continuityKeys(slide)` valida las claves.
`continuityElement(options)` comparte el controlador y lo libera cuando se desconecta su último
propietario. Importar el módulo público en Node no registra elementos.

Opciones/claves inválidas producen `VisualError`; `onError` recibe fallos dinámicos (por defecto,
la consola). Si el navegador rechaza una animación, cancela las ya creadas y quita la capa.
Los nombres de opciones desconocidos se rechazan, no se ignoran.

## Comprobación

Prueba avance, retroceso, saltos e interrupciones con varias escalas de ventana. Revisa el vuelo
intermedio, no solo el resultado final; también teclado/foco, movimiento reducido, miniaturas y
PDF. Una prueba unitaria de cajas no demuestra calidad visual en el navegador.
