# Señales explicativas y código literal

Estas utilidades opcionales, exclusivas del runtime, coordinan explicaciones escritas por el autor; no ejecutan código ni deducen el siguiente paso didáctico. Importa `cueStage` y `CodePanel` desde `slidebreeze/visuals`. Importarlas es seguro en Node; invocar `cueStage` necesita navegador, como `sceneElement`. Ninguna registra una etiqueta automáticamente.

## Una fase cada vez

```tsx
import { cueStage } from "slidebreeze/visuals";

const ExplanationStage = cueStage({
  cues: "[data-recipe-cue]",
  views: "[data-recipe-view]",
  onError: (error) => console.error(error),
});
customElements.define("recipe-stage", ExplanationStage);

// Inside defineSlide; all deck words come from text.yaml.
<recipe-stage>
  <span data-recipe-cue step={1} aria-hidden="true" />
  <span data-recipe-cue step={2} aria-hidden="true" />
  <section data-recipe-view>{text.base}</section>
  <section data-recipe-view hidden>
    {text.first}
  </section>
  <section data-recipe-view hidden>
    {text.second}
  </section>
</recipe-stage>;
```

- `cues` y `views` son selectores CSS no vacíos, limitados al host. Usa atributos estables con prefijo propio del deck, no selectores que dependan de `hidden`, estilos, clases activas o la fase reflejada. Añade los hijos antes de conectar el elemento y conserva los nodos seleccionados y su orden durante la visita.
- El orden del DOM determina las fases: una vista base más una por señal, incluido un escenario sin señales con una única vista base. Las vistas deben ser elementos HTML y no anidarse; las señales deben ser elementos HTML fuera de todas las vistas (tampoco pueden coincidir con una vista). Una señal puede estar dentro de un contenedor de paso normal fuera de las vistas.
- Gana la señal de índice más alto con `frame.reveal(cue) > 0`, aunque una señal anterior esté oculta. Sin señales reveladas se selecciona la fase 0. Avanzar, retroceder y saltar directamente deriva el estado de los pasos existentes, nunca de un contador incremental.
- El host refleja `data-explanation-phase="0"`, `"1"`, etc. Exactamente una vista seleccionada tiene `hidden=false`; las demás usan `hidden` nativo, retirando su contenido del diseño, la accesibilidad y la navegación por teclado. No anules `[hidden]` con reglas de display ni ocultes la vista seleccionada mediante otro CSS. Mantén los controles de navegación fuera de las vistas cambiantes; la utilidad no mueve el foco ni añade anuncios en vivo.
- La sintaxis de los selectores, las coincidencias HTML, el número de vistas y la contención se validan antes de cambiar el atributo de fase o la visibilidad de las vistas. Los errores en vivo siguen el comportamiento fallback/onError de `sceneElement`; los errores estáticos se comunican mediante `onError` conservando el estado still. Los atributos del ciclo de vida de la escena sí pueden cambiar ante un error.
- El ciclo de vida existente de las escenas gestiona toda la observación, planificación, movimiento reducido y liberación. Los dibujos asentados no escriben nada si fase y visibilidad ya coinciden ni mantienen un bucle de fotogramas. Las slides ocultas no crean renderer; las revisitas resuelven nodos nuevos y las señales actuales. Las copias de vista general, impresión/PDF y continuidad resuelven **sus propias** señales asentadas mediante `revealProgress(cue, true)`, sin renderer ni fotograma solicitado. No uses el escenario para reproducción persistente.

## Foco de código escrito por el autor

```tsx
import { CodePanel } from "slidebreeze/visuals";

<CodePanel
  label={String(text.codeLabel)}
  lines={text.codeLines.map(String)}
  activeLines={[2, 3]}
  class="recipe-code"
/>;
```

`label` es una cadena literal no vacía; `lines` es un array de solo lectura de cadenas literales (se permiten líneas vacías y un array vacío). El contenido parecido a HTML, `<`, `&`, espacios y comillas sigue siendo texto, nunca HTML ni marcado de texto enriquecido. Convierte los valores de texto YAML con `String`, como en el ejemplo. El autor controla el título y el código; no hay palabras de deck incorporadas, resaltado de sintaxis ni afirmaciones de intérprete o depurador.

`activeLines` es obligatorio: enteros distintos **basados en uno**, dentro de las líneas escritas. Un array vacío no selecciona nada. Cero, negativos, fracciones, valores no finitos, duplicados o fuera de rango lanzan `RangeError`; tipos de título/línea/selección inválidos lanzan `TypeError`, antes de construir la salida. Los arrays del autor nunca cambian. Cada invocación devuelve una figura y selección nuevas, sin acumular foco ni usar desplazamientos fijos en píxeles. Para coordinar distintas selecciones, escribe un CodePanel en cada vista del escenario; es JSX estático, no una API de actualización reactiva.

### Ganchos de estilo y evidencia

CodePanel emite `figure > figcaption` y `ol > li > code` semánticos; la lista ordenada proporciona la numeración y el código conserva los espacios con ajuste de línea. No se añade contenido estático al orden de tabulación. Aplica estilos mediante la `class` del autor y estos ganchos con prefijo:

| Gancho                                         | Significado                            |
| ---------------------------------------------- | -------------------------------------- |
| `[data-visual="code-panel"]`, `.sb-code-panel` | Raíz del panel                         |
| `.sb-code-panel__caption`                      | Título semántico visible               |
| `.sb-code-panel__lines`                        | Líneas de código ordenadas             |
| `.sb-code-panel__line`                         | Una línea de código                    |
| `[data-slidebreeze-code-line="2"]`             | Número de línea escrito, basado en uno |
| `.sb-code-panel__active`, `[data-code-active]` | Solo la selección escrita actual       |

`data-code-active` conserva la evidencia genérica de inspección; limita los estilos al panel. El deck controla el estilo de selección: usa algo más que color (por ejemplo un borde y peso de fuente), conserva los indicadores de foco nativos de los controles escritos y mantén el código legible en el lienzo fijo. No se introducen movimiento adicional, variantes adaptativas de slides ni dependencias.

Los selectores deben sobrevivir a las copias estáticas, que eliminan los IDs. Usa atributos `data-*` o clases estables, no selectores dependientes de IDs; esta utilidad no reescribe selectores ni garantiza equivalencia de cualquier CSS en una copia.
