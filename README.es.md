# SlideBreeze

**Presentaciones web animadas, hechas con agentes de IA.**

[Read in English](README.md)

> **Estado: versión inicial.** `slidebreeze` y `create-slidebreeze` están publicados en el registro
> público (0.4.0). Necesitás Node.js 22.18+ y pnpm; empezá por la [guía de inicio](docs/es/getting-started.md).
> Las pruebas pendientes entre sistemas siguen en la [hoja de ruta](docs/spec/SlideBreeze.md#23-hoja-de-ruta).

SlideBreeze es un framework open source que permite a agentes de programación como Claude Code y
Codex crear presentaciones expresivas y animadas. El agente diseña cada diapositiva; SlideBreeze
aporta el motor, las convenciones y las herramientas para previsualizar, comprobar, construir y
exportar.

## Para agentes de IA

Si sos Claude Code, Codex u otro agente haciendo una **presentación nueva**:

1. Leé [`templates/default/AGENTS.md`](templates/default/AGENTS.md) — tiene todo lo que necesitás.
2. Ejecutá `pnpm create slidebreeze <nombre>` para crear un proyecto nuevo.
3. Usá `slidebreeze dev` para previsualizar y `slidebreeze check` para autoverificar.

Si estás trabajando **en el framework**, leé [`AGENTS.md`](AGENTS.md).

---

## Cómo funciona

Cada diapositiva es una carpeta: el diseño en `slide.tsx` y el contenido en `text.yaml`.

```yaml
# slides/01-intro/text.yaml — lo puede editar cualquiera
title: Presentamos **SlideBreeze**
subtitle: Slides que *respiran*
```

```tsx
// slides/01-intro/slide.tsx — lo escribe la IA
import { defineSlide } from "slidebreeze";

export default defineSlide(({ text }) => (
  <section class="grid place-content-center gap-8 bg-bg text-text">
    <h1 animate="fade-up" class="font-heading text-8xl">
      {text.title}
    </h1>
    <p animate="fade-up" class="text-muted">
      {text.subtitle}
    </p>
  </section>
));
```

```bash
# Creá una presentación con los paquetes publicados:
pnpm create slidebreeze mi-charla
cd mi-charla
pnpm install
pnpm dev

# Explorá los ejemplos desde un clon del repositorio:
pnpm install
pnpm --filter feature-tour dev   # 36 slides sobre el framework, basadas en fuentes
pnpm --filter radar dev          # workflow editorial, resaltados y zoom
pnpm --filter adapter-lab dev    # 3D real, matrices, código y gráficos

# Dentro de un proyecto de presentación:
pnpm slidebreeze dev            # vista previa en vivo
pnpm slidebreeze check          # capturas y comprobaciones visuales para la IA
pnpm slidebreeze build          # un único archivo HTML autocontenido
pnpm slidebreeze pdf            # exportación a PDF
```

## Lo más destacado

- **Un solo archivo HTML.** Funciona sin conexión con doble clic. Sin servidor y sin instalar nada.
- **Mismo resultado en todas partes.** Un lienzo fijo de 1920×1080 que se escala a cualquier pantalla.
- **Contenido separado del diseño.** Las personas no técnicas editan textos sin tocar código.
- **Animación integrada.** Pasos, animaciones de catálogo, escalonado, transiciones, gráficos y
  números animados.
- **La IA comprueba su propio trabajo.** `check` pinta cada slide, hace capturas y avisa de textos
  que se salen, poco contraste e imágenes rotas.
- **Exportación a PDF.** PDF vectorial, con opción de una página por paso o con notas del ponente.
- **Visuales reutilizables y opcionales.** `slidebreeze/visuals` aporta diagramas, gráficos y matrices
  accesibles, secuencias coordinadas, zoom contextual y un ciclo de escenas independiente del
  renderer. Los decks que no lo importan conservan el peso del runtime. Consulta la [API](docs/es/visuals.md).
- **Explicar antes que decorar.** [Planes editoriales](docs/es/outline.md),
  [entidades compartidas](docs/es/continuity.md), [controles nativos](docs/es/interactive.md) y
  [cámara/capas dirigidas](docs/es/direction.md) hacen observable la relación.

## Ver el producto

- **[Feature tour](examples/feature-tour/README.md):** 36 slides basadas en fuentes, con plan
  editorial, continuidad real de entidades, explicaciones con parámetros y escenas por pasos.

- **[Radar](examples/radar/README.md):** nueve slides con narrativa editorial, diagramas originales,
  resaltados progresivos y un zoom contextual.
- **[Adapter Lab](examples/adapter-lab/README.md):** ocho slides con escenas opcionales de Three.js,
  aritmética de matrices, código y gráficos. La vista general y el PDF tienen alternativas estáticas.
- **[Showcase](examples/showcase/):** el fixture pequeño de regresión del framework, separado de los
  ejemplos de producto más ricos.

Cada ejemplo genera un HTML offline y un PDF. La [guía de narrativa visual](docs/es/visual-storytelling.md)
explica cómo un agente puede reutilizar las técnicas sin dar el mismo aspecto a todas las presentaciones.

## Documentación

- [Especificación](docs/spec/SlideBreeze.md)
- [Documentación](docs/es/README.md)
- [Cómo contribuir](CONTRIBUTING.md) (en inglés)

## Licencia

[MIT](LICENSE) © SlideBreeze contributors
