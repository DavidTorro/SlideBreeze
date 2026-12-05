# SlideBreeze

**Presentaciones web animadas, hechas con agentes de IA.**

[Read in English](README.md)

> **Estado: pre-alfa.** SlideBreeze está en fase de especificación. Todavía no hay un paquete que
> instalar. Consulta la [hoja de ruta](docs/spec/SlideBreeze.md#23-hoja-de-ruta) para ver qué viene.

SlideBreeze es un framework open source que permite a agentes de programación como Claude Code y
Codex crear presentaciones expresivas y animadas. El agente diseña cada diapositiva; SlideBreeze
aporta el motor, las convenciones y las herramientas para previsualizar, comprobar, construir y
exportar.

## Cómo funcionará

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
pnpm create slidebreeze mi-charla   # proyecto nuevo
slidebreeze dev                     # vista previa en vivo
slidebreeze check                   # capturas y comprobaciones visuales que la IA puede leer
slidebreeze build                   # un único archivo HTML autocontenido
slidebreeze pdf                     # exportación a PDF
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

## Documentación

- [Especificación](docs/spec/SlideBreeze.md)
- [Documentación](docs/es/README.md)
- [Cómo contribuir](CONTRIBUTING.md) (en inglés)

## Licencia

[MIT](LICENSE) © SlideBreeze contributors
