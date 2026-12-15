# slidebreeze-review

Sistema de revisión colaborativa: genera un link compartible donde colaboradores dejan comentarios sobre slides específicas, almacenados en YAML para que el agente los lea y aplique.
Branch: `feat/slidebreeze-review`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — `slidebreeze review --serve` arranca un servidor local que sirve la presentación con una capa de anotaciones superpuesta. Genera una URL y un QR para compartir en la red local.
- S2 — Los revisores pueden hacer clic en cualquier elemento de un slide para abrir un popover y escribir un comentario. El comentario queda anclado a la posición y al ID del slide.
- S3 — Los comentarios se guardan en `review/comments.yaml` en el proyecto. El fichero es legible por el agente: contiene `slide`, `step`, `position` (x, y relativo al lienzo), `author` y `text`.
- S4 — `slidebreeze review --list` imprime los comentarios pendientes en terminal para que el agente los procese.
- S5 — Una vez aplicado un comentario, el agente lo marca como `resolved: true` en el YAML. `--list` solo muestra los no resueltos.
- S6 — Documentación en `docs/en/review.md` y `docs/es/review.md`.

## Tasks

- T1 | S1 | parent | pending | Servidor de revisión local con QR y capa de anotaciones | commit: pending
- T2 | S2 S3 | writer | pending | UI de comentarios (popover, ancla a posición) y escritura en `review/comments.yaml` | commit: pending
- T3 | S4 S5 | parent | pending | Comando `--list` y campo `resolved` | commit: pending
- T4 | S6 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "slidebreeze review — link compartible para que colaboradores dejen comentarios sobre slides. Se guardan en YAML para que el agente los lea y aplique los cambios."
