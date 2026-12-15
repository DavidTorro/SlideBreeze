# Estructura del proyecto

Una presentación tiene `presentation.json`, una carpeta por slide de autoría con `slide.tsx` y `text.yaml`, un `style.css` local opcional, `styles/global.css` compartido y `assets/fonts/`. El HTML y los PDF generados van a `output/`; los tipos generados y las capturas de check, a `.slidebreeze/`.

Las entradas de `slides` del manifiesto dan a cada slide un `id` estable y un `dir` relativo al proyecto. Los nombres de las carpetas no deciden el orden.

## Capítulos opcionales

Usa `sections` de nivel superior para ordenar las slides en capítulos y generar una portada basada en tokens del tema antes de cada uno:

```json
{
  "id": "my-talk",
  "title": "My talk",
  "slides": [
    { "id": "intro", "dir": "slides/01-intro" },
    { "id": "data", "dir": "slides/02-data" },
    { "id": "closing", "dir": "slides/03-closing" }
  ],
  "sections": [
    { "title": "Context", "slides": ["data", "intro"] },
    { "title": "Next steps", "slides": ["closing"] }
  ],
  "showSectionProgress": true,
  "sectionBreak": "pause"
}
```

Cada slide de autoría debe aparecer exactamente una vez entre las secciones y todo ID listado debe existir. Las secciones y sus listas de slides no pueden estar vacías. `pnpm slidebreeze validate` informa de IDs desconocidos, duplicados o huérfanos.

La reproducción sigue el orden de las secciones y luego el de sus listas de IDs: en este ejemplo, **portada Context → data → intro → portada Next steps → closing**. Las portadas no necesitan carpetas ni YAML. Usan los tokens de fondo, texto y fuente de títulos del tema.

- `showSectionProgress: true` muestra opcionalmente un indicador segmentado de progreso por capítulo. Es independiente de la barra por slide existente, `progress: true`.
- `sectionBreak: "pause"` exige opcionalmente una segunda pulsación en la misma dirección antes de cruzar un límite de capítulo, hacia delante o atrás. Revelar pasos dentro de una slide sigue necesitando una pulsación. Los saltos directos desde el overview o un hash no pausan.
- Las portadas generadas cuentan como slides en el overview, los hashes y los números de selección del PDF. Aquí `#/4` y `--slides 4` del PDF se refieren a la segunda portada. Las portadas no tienen pasos ni notas del ponente.
- Los IDs de portada empiezan por `section-1`, `section-2`, etc.; se añade `-cover` si una slide de autoría ya usa ese nombre.

Sin `sections` de nivel superior, el orden existente y el campo opcional `section` por slide funcionan sin cambios. El `section` por slide agrupa slides consecutivas en el overview sin generar portadas. No lo mezcles con `sections` de nivel superior en la misma presentación.

Pulsa **H** para el overview: los rótulos muestran la posición con dos cifras y el primer título (o el ID). Selecciona con las flechas y salta con **Enter** o **Espacio**. **H** o **Escape** lo cierra sin cambiar la posición. Construye con `pnpm slidebreeze build --no-index` para desactivarlo.
