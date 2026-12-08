# Texto alternativo en gráficos (`graphic-alt`)

`slidebreeze validate` avisa cuando un `<svg>`, un `<canvas>` o un elemento con `role="img"` no
tiene, claramente, texto alternativo, así que un lector de pantalla no puede decir qué muestra. Es
un **aviso**: el comando termina igual con 0. `<img>` tiene su propia regla, `img-alt` (un error).

## Camino rápido

1. Ejecuta `slidebreeze validate` (o `--json` para agentes).
2. Para cada aviso `graphic-alt`, elige un arreglo:

   | El gráfico es…               | Escribe                                                                                                 |
   | ---------------------------- | ------------------------------------------------------------------------------------------------------- |
   | Un SVG informativo           | `<svg role="img" aria-label={text.chartAlt}>` o un hijo `<title>{text.chartAlt}</title>`                |
   | Un canvas informativo        | `aria-label={text.chartAlt}`, o contenido alternativo dentro: `<canvas><p>{text.chartAlt}</p></canvas>` |
   | Un elemento con `role="img"` | `aria-label={text.chartAlt}` o `aria-labelledby="<id del texto visible>"`                               |
   | Explicado por su figura      | ponlo en un `<figure>` con `<figcaption>{text.caption}</figcaption>`                                    |
   | Solo decorativo              | `aria-hidden="true"` (o `role="presentation"`)                                                          |

3. Pon las palabras en `text.yaml` (`chartAlt: Las ventas crecieron un 20 % en el T3`), nunca en
   `slide.tsx`.
4. Ejecuta `validate` otra vez: el aviso desaparece.

## Ejemplo

```text
warning slides/03-data/slide.tsx:12:7 [graphic-alt] <svg> has no text alternative: screen readers cannot tell what it shows.
```

```tsx
<svg viewBox="0 0 800 400" role="img" aria-label={text.chartAlt}>
  {/* … */}
</svg>;
```

## Qué cuenta como texto alternativo

| Fuente                                                | Cuenta cuando                                                                 |
| ----------------------------------------------------- | ----------------------------------------------------------------------------- |
| `aria-label`, `aria-labelledby`, `title`              | no está vacío; un valor de `{text.…}` siempre cuenta                          |
| Hijo `<title>` o `<desc>` de `<svg>`                  | tiene texto o un valor                                                        |
| Contenido dentro de `<canvas>`                        | tiene texto o un valor (no con `role="img"`, cuyo contenido no se lee)        |
| `<figure>` que lo contiene                            | tiene un `<figcaption>` con texto, o su propio `aria-label`/`aria-labelledby` |
| `aria-hidden="true"` o `role="presentation"`/`"none"` | siempre: el gráfico es decorativo                                             |
| Un antepasado oculto, o con `role="img"`              | siempre: lo que se lee es el antepasado                                       |

Los valores vacíos (`aria-label=""`, un `aria-label` sin valor, `<title></title>`) avisan en el
atributo o el elemento, porque no nombran nada.

## Límites

La regla es estática y conservadora. No certifica la accesibilidad.

- No dice nada cuando no puede saberlo: atributos con spread (`{...props}`) en el gráfico o en un
  antepasado, o un `role` o `aria-hidden` calculados.
- No comprueba que una etiqueta tenga sentido ni que exista el id de `aria-labelledby`.
- Los componentes (`<Chart />`) y las etiquetas propias (`<my-chart>`) sin `role="img"` no se toman
  por gráficos. Los gráficos que pinta un componente se revisan en su archivo si está en la carpeta
  de la slide; los archivos compartidos fuera de las slides no se revisan.
- Los gráficos creados desde código (`document.createElement("canvas")`) no se ven.
- Solo un lector de pantalla real prueba lo que se anuncia.
