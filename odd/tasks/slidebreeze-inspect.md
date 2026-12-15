# slidebreeze-inspect

Herramienta de coordenadas para imágenes: el usuario abre una captura de pantalla en el browser con una capa interactiva, marca regiones clicando, y el CLI devuelve las coordenadas en YAML listas para que el agente las use en text.yaml.
Branch: `feat/slidebreeze-inspect`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — `slidebreeze add image <slide-id> <ruta-imagen>` copia la imagen al folder de la slide y la registra en `text.yaml` bajo la clave `image: <nombre-fichero>`. Si la slide no existe, falla con un mensaje claro.
- S2 — `slidebreeze inspect <slide-id>` (o `slidebreeze inspect <ruta-imagen>`) abre el browser con la imagen a tamaño real sobre un fondo neutro y una capa SVG interactiva superpuesta.
- S3 — La capa interactiva permite:
  - **Punto de crop**: el usuario arrastra para definir un rectángulo. El CLI muestra en terminal las coordenadas `x, y, w, h` en px de la imagen original.
  - **Punto de zoom**: el usuario marca un rectángulo secundario más pequeño dentro del crop (el destino del zoom-pan).
  - **Hotspots**: el usuario hace clic en puntos concretos de la imagen. Cada clic añade un hotspot con su `x, y`.
  - **Grupos/regiones**: el usuario dibuja hasta 8 rectángulos con etiqueta. Cada uno genera una entrada `groups` con `box: [x, y, w, h]` y `label`.
- S4 — Al pulsar `C` (copy) o `S` (save) en la interfaz, el CLI escribe el YAML de coordenadas directamente en `text.yaml` bajo la clave `inspect` de la imagen, listo para que el agente lo consuma en `slide.tsx`.
- S5 — El formato de salida en `text.yaml`:

  ```yaml
  workflow_screenshot:
    file: screenshot.png
    crop: [120, 80, 1600, 820]
    zoom_target: [340, 200, 480, 320]
    hotspots:
      - { x: 450, y: 310, label: "Nodo Schedule" }
      - { x: 820, y: 310, label: "GET GitHub" }
    groups:
      - { box: [340, 200, 480, 320], label: "Lectura" }
      - { box: [860, 180, 520, 360], label: "IA local" }
  ```
- S6 — El agente lee esas coordenadas desde `text.yaml` y las usa en `slide.tsx` con los componentes `<ZoomPan>`, `<Hotspot>` y `<PathFlow>` sin necesitar ver la imagen.
- S7 — `slidebreeze validate` comprueba que todos los ficheros de imagen referenciados en `text.yaml` existen en el folder de la slide.
- S8 — Documentación en `docs/en/images.md` y `docs/es/images.md` con guía del workflow completo: add image → inspect → usar coordenadas en slide.tsx.

## Tasks

- T1 | S1 | parent | pending | Comando `add image` con copia al folder y registro en text.yaml | commit: pending
- T2 | S2 S3 | writer | pending | Server local con la imagen y capa SVG interactiva (crop, zoom, hotspots, grupos) | commit: pending
- T3 | S4 S5 | writer | pending | Escritura de coordenadas en text.yaml al pulsar C/S | commit: pending
- T4 | S6 | parent | pending | Componentes <ZoomPan> y actualizar <Hotspot> para leer coordenadas desde text.yaml | commit: pending
- T5 | S7 | writer | pending | Regla de validación de imágenes referenciadas | commit: pending
- T6 | S8 | writer | pending | Documentación EN + ES con workflow completo | commit: pending

## Log

- L1: "slidebreeze inspect — el usuario marca regiones en la imagen en el browser, el CLI devuelve coordenadas YAML para el agente. Resuelve el problema de que el agente no puede ver capturas de pantalla del usuario. Inspirado en el sistema data-crop/data-groups/data-zoom del deck radar n8n."
