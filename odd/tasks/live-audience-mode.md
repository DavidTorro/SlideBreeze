# live-audience-mode

Modo audiencia en tiempo real: el ponente genera un código QR, la audiencia escanea y sigue los slides sincronizados en su móvil.
Branch: `feat/live-audience-mode`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — `slidebreeze present` arranca un servidor local que sirve la presentación y genera un código QR en terminal con la URL de la sala (ej. `http://192.168.x.x:4321/live`).
- S2 — La audiencia abre la URL en su móvil (sin app, solo browser) y ve los slides en tiempo real. Cuando el ponente avanza, todos avanzan simultáneamente vía WebSocket.
- S3 — La vista de audiencia es de solo lectura y responsive: se adapta a cualquier tamaño de pantalla móvil. El ponente mantiene el control total.
- S4 — `slidebreeze present` acepta `--port` y `--host`. Si la IP local no es alcanzable, avisa claramente.
- S5 — Documentación en `docs/en/present.md` y `docs/es/present.md` con instrucciones de uso y requisitos de red local.

## Tasks

- T1 | S1 | parent | pending | Comando `present`, servidor local y generación de QR en terminal | commit: pending
- T2 | S2 S3 | writer | pending | WebSocket server (ponente → audiencia) y vista responsive de solo lectura | commit: pending
- T3 | S4 | parent | pending | Flags `--port` y `--host`, detección de IP local y aviso de red | commit: pending
- T4 | S5 | writer | pending | Documentación EN + ES del comando `present` | commit: pending

## Log

- L1: "Live audience mode — el ponente abre la presentación y genera un código QR; la audiencia lo escanea y ve los slides en su móvil sincronizados en tiempo real. Sin app, solo browser."
