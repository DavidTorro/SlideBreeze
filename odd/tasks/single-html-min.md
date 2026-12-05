# single-html-min

Fase 0 · Prueba de concepto · Orden: 3 de 3 (necesita `jsx-runtime` y `canvas-scaling`).
**Cierra el hito de la fase 0: una slide real que se abre con doble clic.**

Build mínimo que convierte el fixture `examples/showcase/` (una slide) en un único archivo HTML
autocontenido. La versión completa (optimización de imágenes, recorte de fuentes, Tailwind, aviso
de tamaño) es de la fase 2.

**Trampa ODD:** toca la garantía de que el HTML final no usa internet. Cualquier excepción o cambio
se refleja en `docs/spec/SlideBreeze.md` en el mismo cambio.

## Specs

- **S1 — Un único archivo** (§13). Aprobado por el usuario el 2026-12-05 («Sí, así»). El build genera
  `output/<id>.html` y nada más es necesario para verlo.
  - Acepta: la carpeta `output/` contiene un solo `.html` para la presentación.
- **S2 — Todo incrustado** (§13, paso 6). Runtime JS, CSS, la imagen del fixture (como data URI) y al
  menos una fuente (como data URI en `@font-face`) van dentro del HTML.
  - Acepta: el HTML no contiene ninguna URL `http://`, `https://` ni rutas relativas a archivos externos.
- **S3 — Cero peticiones de red** (§13, §19). El archivo final funciona sin conexión.
  - Acepta (Playwright): abierto por `file://` con la red bloqueada, se renderiza correctamente y no
    se registra ninguna petición aparte del propio documento.
- **S4 — Igual que en `dev`** (§4, principio 5). Lo que se ve en el build es lo que se ve en `dev`.
  - Acepta (Playwright): la captura del HTML por `file://` coincide con la captura en `dev` al mismo
    tamaño de ventana, dentro de un umbral pequeño de diferencia.
- **S5 — En el HTML solo viaja el runtime** (§13). Ninguna dependencia de build acaba en el archivo.
  - Acepta: el HTML no contiene código de Vite, del lector de YAML ni de otras herramientas de build;
    el YAML llega ya convertido en datos.

Fuera de alcance: `slidebreeze build` como comando de la CLI (fase 2; aquí basta un script del
repo), optimización de imágenes, recorte de fuentes, Tailwind y aviso de 25 MB.

## Tasks

- T1 — Script mínimo de build para el fixture que escribe `output/<id>.html`. (S1) — pendiente
- T2 — Incrustar JS y CSS en el HTML. Decidir si se usa un plugin propio o uno existente con licencia MIT; anotar la decisión en el Log. (S2, S5) — pendiente
- T3 — Incrustar la imagen del fixture como data URI. (S2) — pendiente
- T4 — Incrustar una fuente como data URI en `@font-face`. (S2) — pendiente
- T5 — Prueba en Playwright por `file://` con la red bloqueada y conteo de peticiones. (S3) — pendiente
- T6 — Comparación de capturas entre `dev` y el HTML final. (S4) — pendiente

## Log

- L1 — 2026-12-05 · «Sí, prepáralos» (preparar los documentos de feature de la fase 0 a partir de
  lo decidido en la sesión de planificación; ver especificación v0.2, §13 y §23).
