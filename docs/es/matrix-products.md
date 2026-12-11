# Productos de matrices y trazas de contribuciones

`matrixProduct` y `MatrixProduct` son visuales opcionales de `slidebreeze/visuals`.
Extraen el patrón de matrices y traza enlazadas probado en el capítulo explicativo;
no son una API de LoRA, un motor de distribución, un reloj de animación ni una biblioteca numérica.
La importación y construcción de VNodes funcionan en Node sin DOM. El renderizado usa el reproductor habitual.

## Modelo

```ts
const model = matrixProduct(left, right); // row = 0, column = 0
const selected = matrixProduct(left, right, 1, 1);
```

Pasa arrays rectangulares no vacíos de números finitos. El ancho izquierdo debe coincidir con
la altura derecha. Las coordenadas seleccionadas son **enteros desde cero** dentro del resultado.
Una forma, valores, dimensiones, coordenadas o aritmética no finita inválidos lanzan `VisualError`
antes de devolver un modelo; los arrays del autor nunca se mutan ni congelan.

El modelo devuelto y todos sus arrays y términos anidados son instantáneas congeladas e independientes:

- `left`, `right`: copias de las entradas; `values`: producto completo.
- `row`, `column`: selección; `inner`: dimensión compartida.
- `terms`: contribuciones ordenadas `{ index, left, right, product }` de la celda seleccionada.
- `sum`: valor final seleccionado, igual a `values[row][column]`.

Participan todos los términos interiores, incluidos ceros, contribuciones negativas y cancelación.
La aritmética usa números JavaScript normales, en orden de índice interior, sin redondeo ni
simplificación simbólica. Cada multiplicación y suma parcial debe mantenerse finita (también
en las celdas no seleccionadas). No promete precisión arbitraria.

## Significado aportado por el autor

```tsx
import { matrixProduct, MatrixProduct } from "slidebreeze/visuals";

// Pedidos por cafetería × ingredientes por producto → ingredientes por cafetería.
const model = matrixProduct(
  [
    [2, 1],
    [1, 3],
  ],
  [
    [3, 1],
    [1, 2],
  ],
);
// model.values: [[7, 4], [6, 7]]
<MatrixProduct
  model={model}
  labels={text.product.labels}
  rowHeaders={text.product.cafes}
  innerHeaders={text.product.products}
  columnHeaders={text.product.ingredients}
  activeTerm={0}
  visibleTerms={1}
  pending={text.product.labels.pending}
  class="cafe-product"
/>;
```

Por ejemplo, el `text.yaml` del autor puede contener:

```yaml
product:
  labels:
    left: Pedidos
    right: Cantidades de la receta
    result: Totales de ingredientes
    selected: Cafetería e ingrediente seleccionados
    contributions: Contribuciones por producto
    pending: Sin calcular todavía
    shape: Dimensiones
  cafes: [Cafetería A, Cafetería B]
  products: [Café, Tarta]
  ingredients: [Granos, Leche]
```

Los siete campos de `labels` son valores `Label` obligatorios no vacíos (`string` o `RichText`
de YAML). No hay palabras inglesas de presentación incorporadas. Los strings se mantienen como
texto literal escapado; `RichText` conserva la semántica segura existente de negrita y cursiva.

Los encabezados opcionales deben ser etiquetas no vacías con la longitud exacta del eje:

| Prop            | Significado                           | Uso                                  |
| --------------- | ------------------------------------- | ------------------------------------ |
| `rowHeaders`    | Filas del resultado (cafeterías)      | Filas izquierdas y del resultado     |
| `innerHeaders`  | Dimensión compartida (productos)      | Columnas izquierdas y filas derechas |
| `columnHeaders` | Columnas del resultado (ingredientes) | Columnas derechas y del resultado    |

Los ejes omitidos usan encabezados numéricos desde uno. Las tres tablas `Matrix` existentes
conservan sus títulos, encabezados de fila/columna con ámbito y celdas `data-row` / `data-column`
desde cero. Los títulos visibles de figura incluyen `labels.shape` y las dimensiones. La lectura
de coordenadas seleccionadas empieza en uno; los encabezados semánticos aportan su significado.
La aritmética y las contribuciones ordenadas dan una alternativa textual al color. No se añaden
controles ni contenido estático enfocable, y la suma pasiva usa `aria-live="off"`.

## Estados escritos por el autor, no un controlador

- `activeTerm`: índice interior desde cero o `null` (por defecto). Resalta solo ese par de factores
  y su elemento de traza si es visible. Una vista nueva reemplaza el foco, nunca lo acumula.
- `visibleTerms`: entero entre `0` y `model.inner` (por defecto: todos). Muestra ese prefijo de la
  traza y su suma parcial. Sin términos el resultado dice `labels.pending`, **no** un cero calculado
  engañoso. Una cancelación completada sí muestra el número `0`.
- `pending`: `Label` opcional no vacío que reemplaza **solo la celda seleccionada del resultado**.
  Es independiente del número de términos; omítelo para mostrar el valor final seleccionado.
  Las demás celdas siguen siendo finales incluso con traza parcial. No es una matriz calculada progresivamente.

Selecciones, etiquetas y longitudes de encabezados inválidas fallan antes de construir la vista.
Proporciona un modelo de `matrixProduct`; para cambiar fila/columna, crea otra instantánea desde
sus `left` y `right`. El autor coordina pasos, vistas y finalización con las herramientas existentes.
El componente no muta DOM ya renderizado, no programa fotogramas ni introduce navegación.

## Hooks de estilo y evidencia

No se inyecta hoja de estilos, distribución automática ni tema. Compón en el lienzo fijo de
1920×1080; reserva espacio para las longitudes reales de encabezados y etiquetas. Todas las clases
están acotadas por prefijo:

- Raíz: `sb-matrix-product`, más el `class` del autor.
- `sb-matrix-product__equation`, `__matrix`, `__left`, `__right`, `__result`, `__operator`,
  `__shape`, `__selection`, `__terms`, `__total` (cada sufijo abreviado usa el prefijo completo).
- Estados de celda: `sb-matrix-product__active-row`, `__active-column`, `__active-result`,
  `__active-factor`. Usa contornos/peso y la aritmética existente, no solo color.

Como punto de partida en la hoja de estilos del deck:

```css
.cafe-product .sb-matrix-product__equation {
  display: flex;
  align-items: center;
  gap: 24px;
}
.cafe-product .sb-matrix-product__matrix {
  margin: 0;
}
.cafe-product .sb-matrix-product__shape {
  margin-inline-start: 16px;
}
.cafe-product table {
  border-collapse: collapse;
}
.cafe-product th,
.cafe-product td {
  padding: 8px 12px;
}
.cafe-product .sb-matrix-product__active-factor,
.cafe-product .sb-matrix-product__active-result {
  outline: 2px solid currentColor;
}
.cafe-product [data-active-term] {
  font-weight: 700;
}
```

Se conservan los atributos genéricos de evidencia: `data-term-product` en cada valor de contribución,
`data-active-term` en el único elemento activo visible de la lista y `data-trace-sum` en el `output`
pasivo. Acota los selectores bajo tu componente. Estos atributos exponen aritmética escrita por el
autor, no ejecución de código proporcionado. Verifica la distribución y estados del deck con
`slidebreeze check`; las pruebas unitarias de aritmética por sí solas no demuestran calidad
explicativa ni reutilización entre dominios.
