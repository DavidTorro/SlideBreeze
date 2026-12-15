# password-protection

Protección con contraseña del HTML exportado: una pantalla de acceso antes de ver la presentación, sin necesitar servidor.
Branch: `feat/password-protection`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — `slidebreeze build --password` solicita la contraseña en terminal (o la lee de `--password <valor>`) y genera un HTML con pantalla de acceso.
- S2 — La contraseña se hashea con SHA-256 en build time y el hash se incrusta en el HTML. La verificación ocurre en el browser sin peticiones de red.
- S3 — La pantalla de acceso usa los tokens de tema de la presentación (colores, tipografía) para ser coherente visualmente.
- S4 — Una vez desbloqueado, el estado persiste en `sessionStorage` para que recargar la página no pida la contraseña de nuevo.
- S5 — Documentación en `docs/en/security.md` y `docs/es/security.md` con advertencia explícita: la protección es disuasoria, no criptográfica de alto nivel.

## Tasks

- T1 | S1 S2 | writer | pending | Flag `--password`, hashing SHA-256 e inyección en el HTML | commit: pending
- T2 | S3 S4 | writer | pending | UI de la pantalla de acceso y persistencia en sessionStorage | commit: pending
- T3 | S5 | writer | pending | Documentación EN + ES con advertencia de seguridad | commit: pending

## Log

- L1: "Password protection — `slidebreeze build --password` genera el HTML con pantalla de acceso. Presentaciones confidenciales sin necesitar servidor ni login."
