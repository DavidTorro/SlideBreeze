# animate-typewriter

Preset de animación que revela el texto carácter a carácter con un cursor parpadeante, como si se estuviera escribiendo en tiempo real.
Branch: `feat/animate-typewriter`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Nuevo preset `animate="typewriter"` aplicable a cualquier elemento de texto. El runtime vacía el contenido y lo rellena carácter a carácter con `setTimeout`.
- S2 — Velocidad configurable con `animate-speed` (ms por carácter, por defecto 38). El cursor es `▍` añadido como pseudo-elemento con `::after`, animado con `steps(1)`.
- S3 — El cursor desaparece 1200 ms después de terminar la escritura.
- S4 — `animate-delay` controla cuándo empieza la escritura (por defecto 900 ms tras activar el slide).
- S5 — `prefers-reduced-motion`: el texto aparece completo instantáneamente sin cursor.
- S6 — Documentación en `docs/en/animations.md` y `docs/es/animations.md`.

## Tasks

- T1 | S1 S2 | writer | pending | Runtime typewriter con cursor parpadeante y velocidad configurable | commit: pending
- T2 | S3 S4 | writer | pending | Desaparición del cursor y respeto de animate-delay | commit: pending
- T3 | S5 | writer | pending | prefers-reduced-motion | commit: pending
- T4 | S6 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "typewriter — texto que se escribe carácter a carácter con cursor parpadeante. delay de 38ms entre caracteres. Visto en el slide de cita del deck de radar n8n."
