# Landing page — doc de planificación

> **Este es un documento de planificación para una sesión de implementación futura.**
> Describe la estructura HTML y el copy que debería tener la landing page, no el HTML real.
> Implementación: usar `assets/brand/slidebreeze-banner-light-animated.gif` / variante dark para el
> hero; el HTML del icono animado de Breeze (`assets/brand/`) como componente reutilizable con
> limpieza del timer al desmontar; Inter Display para titulares; JetBrains Mono para código.

---

## Estructura de la página

### 1. Hero

**Visual:** banner de wordmark animado a ancho completo (variantes light/dark vía
`prefers-color-scheme` en CSS o toggle JS). Los ojos de Breeze parpadean de forma autónoma; el
movimiento se suspende cuando la pestaña está oculta y cuando `prefers-reduced-motion` está activo
(usar un fallback estático PNG).

**Titular (h1):** Ideas en movimiento.

**Subtítulo:** El framework de presentaciones open source hecho para agentes de IA.

**Botones CTA:**

- Principal: "Empezar" → `docs/es/getting-started.md`
- Secundario: "Ver ejemplos" → ancla `#ejemplos` en esta página

**Indicador de scroll:** indicador sutil debajo del fold.

---

### 2. Par código / YAML

**Titular:** Diseño y contenido, uno al lado del otro.

**Concepto:** dos columnas (o apiladas en móvil). Izquierda: `slide.tsx` con JSX y `defineSlide`.
Derecha: `text.yaml` con los campos de contenido correspondientes. Resaltado de sintaxis con
JetBrains Mono. Mostrar cómo editar solo `text.yaml` actualiza la presentación sin tocar el
código de diseño.

```
slide.tsx                       text.yaml
─────────────────────────       ─────────────────────────
import { defineSlide }          title: Presentamos **SlideBreeze**
  from "slidebreeze";           subtitle: Slides que respiran
                                cta: Empezar
export default defineSlide(
  ({ text }) => (
    <h1>{text.title}</h1>
    <p>{text.subtitle}</p>
  )
);
```

---

### 3. Link a demo offline

**Titular:** Funciona sin conexión. Sin servidor.

**Cuerpo:** Cada presentación de SlideBreeze se construye en un único archivo HTML autocontenido.
Abrilo con doble clic. Compartilo como adjunto de correo. Presentá sin acceso a internet.

**CTA:** "Descargar ejemplo (HTML)" → link a un artefacto `showcase.html` preconstruido del último
release (o la ruta `examples/showcase/output/` en el repositorio).

---

### 4. Loop de calidad del agente

**Titular:** Los agentes comprueban su propio trabajo.

**Visual:** un loop de cuatro pasos con íconos y etiquetas breves:

```
validate → check → fix → build
```

| Paso                   | Qué hace                                                         |
| ---------------------- | ---------------------------------------------------------------- |
| `slidebreeze validate` | Revisión estática: esquema, texto faltante, reglas de contraste  |
| `slidebreeze check`    | Capturas headless — overflow, imágenes rotas, problemas visuales |
| fix                    | El agente lee el reporte y corrige los problemas                 |
| `slidebreeze build`    | Un único HTML offline, limpio y verificado                       |

**Copy del cuerpo:** Breeze no es solo decorativo — `check` renderiza cada slide en un browser
headless, toma capturas y escribe un reporte legible por máquina que el agente puede procesar sin
intervención humana.

---

### 5. Galería de ejemplos

**Titular:** Hecho con SlideBreeze.

Tres cards (o scroll horizontal en móvil), una por ejemplo de producto:

| Card | Ejemplo      | Descripción                                                                             | Link                              |
| ---- | ------------ | --------------------------------------------------------------------------------------- | --------------------------------- |
| 1    | Feature tour | 36 slides basadas en fuentes, plan editorial, entidades compartidas y escenas por pasos | `examples/feature-tour/README.md` |
| 2    | Radar        | Narrativa editorial de nueve slides con diagramas originales y zoom contextual          | `examples/radar/README.md`        |
| 3    | Adapter Lab  | Ocho slides con Three.js opcional, matrices y gráficos en vivo                          | `examples/adapter-lab/README.md`  |

Cada card muestra una captura estática del output de `check` del ejemplo, el nombre del ejemplo y
un link "Ver código" a la carpeta en el repositorio.

---

### 6. Lista de características

**Titular:** Todo lo que necesitás. Nada que no.

Lista escaneable rápidamente (dos columnas en escritorio):

- Un único archivo HTML autocontenido — funciona offline
- Lienzo fijo de 1920×1080, se escala a cualquier pantalla
- Contenido en YAML — lo puede editar cualquiera
- Diseño en JSX — lo escribe el agente
- Pasos, animaciones de catálogo, escalonado, números animados
- Transiciones entre slides
- Comprobaciones visuales con Breeze — overflow, contraste, imágenes rotas
- Exportación a PDF (vectorial con texto seleccionable por defecto; `--raster` para efectos que no se imprimen bien)
- Escenas 3D e interactivas opcionales (`slidebreeze/visuals`)
- Licencia MIT, código abierto

---

### 7. Footer

- Logo (icono Breeze + wordmark, light/dark)
- Links: Docs · GitHub · npm · Contribuir · Licencia
- "Hecho con SlideBreeze" (nota de dogfooding, no un sello forzado en los decks de los usuarios)
- © SlideBreeze contributors · MIT

---

## Notas de implementación para la sesión de build

- Usar `<picture>` con `srcset` para variantes GIF light/dark (mismo patrón que el banner del README).
- Icono animado de Breeze: embeber el HTML como web component o clase JS vanilla; limpiar el timer
  de parpadeo/mirada en `disconnectedCallback` / desmontaje del componente; exponer un atributo
  `reduced-motion` que congele los ojos.
- Sin fuentes remotas — los glifos de Inter Display están convertidos a paths en los assets SVG;
  el texto de cuerpo usa la pila de sistema `ui-sans-serif` o un subset local de Inter.
- Sin dependencias JS externas para la landing.
- Accesible por teclado: todos los CTAs alcanzables con Tab; focus rings visibles.
- Verificar: modo light, modo dark, `prefers-reduced-motion`, viewport móvil (375 px) y todos los links.
