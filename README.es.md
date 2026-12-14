<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/slidebreeze-readme-dark-animated.gif">
  <source media="(prefers-color-scheme: light)" srcset="assets/brand/slidebreeze-readme-light-animated.gif">
  <img alt="SlideBreeze — Ideas en movimiento. El framework de presentaciones open source hecho para agentes de IA." src="assets/brand/slidebreeze-readme-light-animated.gif" width="1280">
</picture>

<br>

<img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
<img src="https://img.shields.io/badge/Tailwind%20CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
<img src="https://img.shields.io/badge/Node.js%20%E2%89%A522-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js ≥22">
<img src="https://img.shields.io/badge/pnpm-F69220?style=for-the-badge&logo=pnpm&logoColor=white" alt="pnpm">
<img src="https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest">
<img src="https://img.shields.io/badge/Playwright-2EAD33?style=for-the-badge&logo=playwright&logoColor=white" alt="Playwright">
<img src="https://img.shields.io/badge/Biome-60A5FA?style=for-the-badge&logo=biome&logoColor=white" alt="Biome">

<br>

<a href="https://www.npmjs.com/package/slidebreeze"><img src="https://img.shields.io/npm/v/slidebreeze?style=for-the-badge&color=3458F5&label=slidebreeze&logo=npm&logoColor=white" alt="npm: slidebreeze"></a>
<a href="https://www.npmjs.com/package/create-slidebreeze"><img src="https://img.shields.io/npm/v/create-slidebreeze?style=for-the-badge&color=3458F5&label=create-slidebreeze&logo=npm&logoColor=white" alt="npm: create-slidebreeze"></a>
<img src="https://img.shields.io/badge/offline%20%E2%80%93%20sin%20red-3458F5?style=for-the-badge" alt="Offline — sin peticiones de red">
<img src="https://img.shields.io/badge/lienzo%201920%C3%971080-3458F5?style=for-the-badge" alt="Lienzo 1920×1080">
<img src="https://img.shields.io/badge/licencia-MIT-3458F5?style=for-the-badge" alt="Licencia MIT">

<p>
  <a href="README.md"><img src="assets/brand/language-en-inactive.svg" alt="Read in English" width="56" height="30"></a><img src="assets/brand/language-es-active.svg" alt="Español (idioma actual)" width="56" height="30">
</p>

</div>

---

> **Estado: versión inicial.** `slidebreeze` y `create-slidebreeze` están publicados en el registro
> público (0.6.0). Necesitás Node.js 22.18+ y pnpm; empezá por la
> [guía de inicio](docs/es/getting-started.md).
> Las pruebas pendientes entre sistemas siguen en la [hoja de ruta](docs/spec/SlideBreeze.md#23-hoja-de-ruta).

SlideBreeze es un framework open source que permite a agentes de programación como Claude Code y
Codex crear presentaciones expresivas y animadas. El agente diseña cada diapositiva; SlideBreeze
aporta el motor, las convenciones y las herramientas para previsualizar, comprobar, construir y
exportar.

---

## Inicio rápido

```bash
pnpm create slidebreeze mi-charla
cd mi-charla
pnpm install
pnpm dev
```

---

## Loop de trabajo del agente

Los agentes iteran hasta que `validate` y `check` reporten cero errores y entregan el artefacto final.

```
slidebreeze validate   # revisión estática: esquema, reglas de layout, texto faltante
slidebreeze check      # capturas headless, reportes de overflow e imágenes rotas
# corregir → repetir hasta que esté limpio, luego:
slidebreeze build      # un único HTML autocontenido y offline
slidebreeze pdf        # exportación a PDF (raster por defecto; --vector para texto seleccionable)
```

---

## Lo que obtenés

| Salida                                            | Detalles                                                                              |
| ------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **HTML offline**                                  | Un único archivo autocontenido. Funciona con doble clic. Sin peticiones de red.       |
| **Slides animadas**                               | Pasos, animaciones de catálogo, escalonado, números y gráficos animados.              |
| **Comprobaciones visuales**                       | `check` renderiza cada slide y reporta overflow, bajo contraste e imágenes rotas.     |
| **Exportación a PDF**                             | Raster por defecto; `--vector` para texto seleccionable; páginas de notas opcionales. |
| **[Radar](examples/radar/README.md)**             | Narrativa editorial de nueve slides: resaltados, zoom y diagramas originales.         |
| **[Adapter Lab](examples/adapter-lab/README.md)** | Ocho slides con Three.js opcional, matrices, código y gráficos.                       |

---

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

---

## Referencia de la CLI

| Comando                          | Descripción                                                                 |
| -------------------------------- | --------------------------------------------------------------------------- |
| `slidebreeze dev`                | Vista previa en vivo con hot reload                                         |
| `slidebreeze validate`           | Revisión estática: esquema, texto faltante, reglas de contraste             |
| `slidebreeze check`              | Capturas headless + reporte de problemas visuales                           |
| `slidebreeze build`              | Un único archivo HTML offline                                               |
| `slidebreeze pdf`                | Exportación a PDF (raster por defecto; `--vector` para texto seleccionable) |
| `slidebreeze add slide <nombre>` | Agrega una nueva slide al proyecto                                          |

Referencia completa: [`docs/es/cli.md`](docs/es/cli.md)

---

## Ejemplos

- **[Feature tour](examples/feature-tour/README.md):** 36 slides basadas en fuentes — plan editorial, continuidad real de entidades, explicaciones con parámetros y escenas por pasos.
- **[Radar](examples/radar/README.md):** nueve slides con narrativa editorial, diagramas originales, resaltados progresivos y zoom contextual.
- **[Adapter Lab](examples/adapter-lab/README.md):** ocho slides con escenas opcionales de Three.js, aritmética de matrices, código y gráficos. La vista general y el PDF tienen alternativas estáticas.
- **[Showcase](examples/showcase/):** el fixture pequeño de regresión del framework, separado de los ejemplos de producto más ricos.

La [guía de narrativa visual](docs/es/visual-storytelling.md) explica cómo reutilizar estas técnicas sin que todas las presentaciones se vean igual.

---

## Documentación

- [Guía de inicio](docs/es/getting-started.md)
- [Referencia de la CLI](docs/es/cli.md)
- [API de visuales](docs/es/visuals.md)
- [Guía de narrativa visual](docs/es/visual-storytelling.md)
- [Planes editoriales](docs/es/outline.md)
- [Índice de documentación](docs/es/README.md)
- [Especificación](docs/spec/SlideBreeze.md)
- [Cómo contribuir](CONTRIBUTING.md) (en inglés)

---

## Licencia

[MIT](LICENSE) © SlideBreeze contributors
