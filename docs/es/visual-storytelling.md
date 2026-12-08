# Construir una explicación, no una plantilla

SlideBreeze permite crear una presentación con lenguaje visual propio. El framework aporta el
lienzo, la navegación, los pasos, las animaciones y la exportación; el agente aporta la historia
y la composición. Pasar `check` es necesario, pero no demuestra que la presentación explique algo.

## Empezar por un ejemplo que funciona

Desde un clon del repositorio, después de `pnpm install`:

| Ejemplo                                             | Cómo abrirlo                    | Qué reutilizar                                                           |
| --------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------ |
| [Radar](../../examples/radar/README.md)             | `pnpm --filter radar dev`       | Diagrama original, recorridos progresivos, resaltado y zoom contextual   |
| [Adapter Lab](../../examples/adapter-lab/README.md) | `pnpm --filter adapter-lab dev` | 3D real, alternativa semántica, matrices, código y explicación de datos  |
| [Showcase](../../examples/showcase/)                | `pnpm --filter showcase dev`    | Referencia pequeña y estable de las animaciones integradas del framework |

Radar y Adapter Lab siguen siendo ejemplos completos de contenido. Sus mecanismos reutilizables
ahora vienen de [`slidebreeze/visuals`](visuals.md): geometría, Diagram/BarChart/Matrix, secuencias,
zoom y un [ciclo de escenas genérico](scenes.md). La API opcional no cuesta nada en decks que no
la importan; Three.js y los dibujos del modelo permanecen dentro de Adapter Lab.

## Dar al agente un encargo de producto

Indica el público, la idea que debe entender, las fuentes, el tiempo disponible y las referencias
visuales. Pide el resultado, no una cantidad de tarjetas animadas. Por ejemplo:

> Explica este workflow a un público técnico en diez minutos. Muestra primero el sistema completo,
> resalta el recorrido relevante y acerca después la entrada del modelo. Mantén visibles los
> límites. Usa diagramas originales, no capturas privadas. Cada slide debe avanzar la explicación.

Pide un esquema antes de componer. Todas las palabras, etiquetas, descripciones y notas van en
`text.yaml`; la geometría reutilizable puede vivir en `components/` dentro del proyecto.
Identifica las muestras inventadas y los valores hipotéticos como ilustrativos. No conviertas una
ilustración didáctica en una afirmación sobre la velocidad o precisión de un modelo real.

## Elegir la técnica según la explicación

- **Diagrama:** sitúa el sistema completo antes de revelar un recorrido. Etiquetas como HTML o
  texto SVG medible, con descripción accesible. `draw` y `step` ayudan a explicar la causalidad.
- **Zoom:** conserva el contexto. Radar enlaza una vista enmarcada con una slide sin transición,
  cuyo diagrama ampliado se distribuye ya a su tamaño final. Una animación de transformación
  conecta ambas. Sus pruebas PDF fijan una limitación de Chromium con contenido transformado y
  recortado de tamaño excesivo: no se presupone que cualquier zoom CSS se imprima bien.
- **Números:** calcula la aritmética desde los mismos datos YAML visibles en la slide. Adapter Lab
  comprueba productos, productos exteriores, parámetros y valores de gráficos en el navegador.
- **Código:** usa `pre`/`code` semánticos, un ancho legible y resaltados concretos. No enseñes una
  implementación entera si la explicación trata de una operación.
- **3D:** usa la profundidad para distinguir partes relevantes, no para ocultar etiquetas. Los
  pesos congelados y la actualización aprendida tienen equivalentes semánticos fuera del canvas.

## 3D opcional sin modificar todas las presentaciones

Adapter Lab mantiene Three.js (MIT) en su propio paquete, nunca en el runtime predeterminado.
La dependencia se incrusta en el HTML: sin CDN, modelos remotos ni peticiones en reproducción.
El archivo de salida conserva el aviso completo de licencia de terceros.

El módulo de escena contiene geometría, iluminación, `pose()` y `dispose()`. Un elemento
personalizado gestiona el ciclo de vida: dibuja el primer fotograma de forma síncrona, deja de
dibujar al ocultarse la slide o la pestaña, respeta movimiento reducido, ofrece controles de
teclado y libera la GPU al desconectarse. La rotación persistente se activa expresamente y tiene
un botón visible para pausarla.

Los píxeles de canvas no sobreviven a `cloneNode`. Mantén un SVG estático significativo en el DOM
para cuando falte WebGL, las miniaturas y las páginas de impresión/PDF; debe reflejar el paso
actual. Las copias no deben abrir contextos WebGL nuevos. Usa el helper público de escenas en vez de duplicar marcas de copia u observadores de animación.
Encapsula esa integración con el runtime; conserva las pruebas de navegador y PDF al adaptarlo.

Ofrece una descripción HTML y, cuando corresponda, una tabla de datos semántica. Ninguna
información debe depender solo del color, hover, movimiento o WebGL.

## Comprobar el entregable real

1. Ejecuta `validate`/tipos y `check`. Lee el informe y **abre las capturas de todos los pasos**.
2. Construye el HTML único, ábrelo desde `file://` con la red bloqueada y recorre ambos sentidos.
   Prueba la vista general, los controles de teclado y el movimiento reducido.
3. Exporta el PDF. Comprueba páginas, texto y figuras no vacías; compara las páginas renderizadas
   con la misma slide/paso, no solo con otra captura del DOM de impresión.
4. Para una escena viva, prueba ausencia de WebGL, pausa, slides/pestañas ocultas, liberación y
   copias estáticas. Adapter Lab informa avisos de GPU por software con SwiftShader de Chromium:
   permanecen visibles en `check`, no se suprimen.

Atajos del repositorio: `pnpm radar:check`, `pnpm radar:pdf`, `pnpm adapter-lab:check`,
`pnpm adapter-lab:pdf` y `pnpm test:reference`. Comparar las imágenes PDF requiere además
`pdftoppm` de Poppler; generar el PDF no. Consulta [Contribuir](../../CONTRIBUTING.md).

La prueba automatizada actual es Chromium local. La impresión manual en Firefox/Safari y las
pruebas visuales reales en Windows/Linux siguen siendo comprobaciones separadas y pendientes;
un resultado correcto aquí no las da por realizadas.
