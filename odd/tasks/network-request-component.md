# network-request-component

Componente visual con dos nodos conectados por un cable y paquetes animados que viajan de ida (request) y vuelta (response). Perfecto para slides de API, cliente-servidor y webhooks.
Branch: `feat/network-request-component`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Nuevo componente `<NetworkRequest>` exportado desde `slidebreeze/visuals`. Props: `from` y `to` (etiquetas de los nodos), `requestLabel` y `responseLabel` (texto sobre cada paquete), `color`, `duration`, `delay`, `cycles` (número de ciclos, por defecto 1).
- S2 — El paquete de request viaja de izquierda a derecha: un punto circular con un gradiente de estela. El paquete de response viaja en sentido inverso tras completarse el request. Basado en `@keyframes req` y `@keyframes res` del deck radar n8n.
- S3 — El cable entre nodos se renderiza como línea sólida o punteada (prop `wireStyle: solid | dashed`) con puntos de endpoint en cada extremo.
- S4 — Integración con el sistema de pasos: la animación arranca en el paso indicado por la prop `step` y se reinicia cada vez que el slide se activa.
- S5 — `prefers-reduced-motion`: diagrama estático con los dos nodos y el cable, sin paquetes animados.
- S6 — Documentación en `docs/en/visuals.md` y `docs/es/visuals.md` con ejemplos de API REST, webhook y arquitectura cliente-servidor.

## Tasks

- T1 | S1 S2 | writer | pending | Componente con paquetes request/response animados | commit: pending
- T2 | S3 | writer | pending | Cable con estilos solid/dashed y endpoints | commit: pending
- T3 | S4 | writer | pending | Integración con sistema de pasos y reinicio por slide | commit: pending
- T4 | S5 | writer | pending | prefers-reduced-motion | commit: pending
- T5 | S6 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "NetworkRequest — dos nodos con paquetes request/response animados. Basado en el sistema .packet / @keyframes req/res del deck radar n8n. Perfecto para slides de API, arquitectura cliente-servidor y webhooks."
