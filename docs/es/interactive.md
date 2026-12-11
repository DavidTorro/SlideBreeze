# Hacer que una explicación responda a un parámetro

`Interactive` de `slidebreeze/visuals` crea un fieldset nativo con nombre: rangos, valores
formateados, una explicación calculada y un botón opcional de reinicio. Devuelve DOM normal que
acepta el JSX de SlideBreeze, no React ni otro navegador de slides.

## Camino rápido

```tsx
import { Interactive } from "slidebreeze/visuals";

<Interactive
  id="work-experiment"
  label={text.experiment}
  resetLabel={text.reset}
  parameters={[{ name: "items", label: text.items, min: 1, max: 24, value: 8 }]}
  compute={({ items }) => ({ linear: items, pairwise: items * items })}
  view={(counts) => (
    <table>
      <caption>{text.counts}</caption>
      <tbody>
        <tr>
          <th scope="row">{text.linear}</th>
          <td>{counts.linear}</td>
        </tr>
        <tr>
          <th scope="row">{text.pairwise}</th>
          <td>{counts.pairwise}</td>
        </tr>
      </tbody>
    </table>
  )}
/>;
```

Son recuentos de operaciones ilustrativos, no velocidades medidas. Palabras, unidades y
explicaciones vienen de YAML; algoritmos y geometría van en código. Los IDs deben ser únicos en
el documento. Los nombres literales conservan el tipo numérico en `compute`/`view`.

## Contrato

| Parte        | Regla                                                                                                                                                        |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Parámetro    | `name`, `label` visible, `min < max` finitos y `value` inicial; `step` positivo opcional (por defecto1), `format(number)` que devuelva texto no vacío.       |
| Valores      | Dentro del rango y ajustados al paso; se entregan en un registro congelado.                                                                                  |
| `compute`    | Cálculo puro, sin red, almacenamiento ni mutación.                                                                                                           |
| `view`       | JSX nuevo o DOM desconectado; nunca reutilices nodos conectados de la explicación actual.                                                                    |
| Confirmación | Valida, formatea, calcula y renderiza antes de reemplazar explicación y estado.                                                                              |
| Fallo        | La actualización programática lanza error y conserva inputs, valores, salida y revisión. Un input nativo fallido se restaura y anuncia su error en contexto. |
| Sin cambio   | Los mismos valores no recalculan ni incrementan la revisión.                                                                                                 |
| Reubicar     | Mover el DOM original conserva estado y listeners.                                                                                                           |

Aplica estilos al fieldset y a `[data-interactive-controls]`, `[data-interactive-control]`,
`[data-interactive-view]`. Los inputs conservan aspecto, teclado y foco nativos, con un área lógica
mínima de64px de alto. No quites el contorno de foco. `format` proporciona también `aria-valuetext`.
Las salidas pasivas no anuncian todo el diagrama en cada movimiento. Espacio/Enter de un botón
nativo no navega por slides; las flechas mantienen su comportamiento normal.

## Actualización y copias

- `root.value` e `interactiveState(root)` devuelven los valores actuales.
- `updateInteractive(root, { items: 12 })` aplica un cambio atómico y validado.
- `resetInteractive(root)` restaura los valores iniciales.
- `disposeInteractive(root)` quita los listeners y deja el DOM como instantánea.

No hay reloj, observer ni registro global que liberar al desconectar. Una copia conserva atributos
y explicación actuales, pero no listeners/controlador. Las copias inertes del framework no
recalculan ni reinician el estado. `interactiveState(copy)` lee la instantánea; actualizarla o
reiniciarla falla. En copias propias usa las marcas del framework e `inert`, no el original vivo.

El PDF por CLI abre un deck nuevo y exporta sus valores iniciales deterministas. La impresión del
navegador copia los valores actuales de esa página. No se recupera una sesión anterior: no hay
almacenamiento ni peticiones ocultas. Los pasos y su exportación siguen perteneciendo al runtime.

El `step` de un parámetro es el intervalo nativo del range; no añade un paso de la presentación.

Mantén `step`/`animate` del runtime en un contenedor estable, no en una topología de navegación
que cambia dentro de `view`. Se rechazan actualizaciones reentrantes: un callback no puede
confirmar un estado anidado dentro de una actualización exterior que después falla.

## Verificación

Prueba teclado/rangos reales, cálculo, etiquetas/foco y que el control enfocado no avance el deck.
Revisa reinicio, rollback, dos instancias, movimiento reducido, miniaturas y PDF actual/inicial.
La validación estática no certifica que las matemáticas o la explicación sean correctas.
