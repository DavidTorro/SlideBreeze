# threejs-integration

Integración oficial de Three.js como visual interactivo: modelos 3D en slides con rotación, zoom y órbita con el ratón/touch, sin salir del HTML autocontenido.
Branch: `feat/threejs-integration`. Delivery: ask-on-risk; no npm publish sin autorización explícita.

## Specs

- S1 — Nuevo componente `<Model3D>` exportado desde `slidebreeze/visuals` que acepta un fichero GLTF/GLB como prop. El fichero se incrusta como base64 en build time.
- S2 — El componente monta una escena Three.js con `OrbitControls`: el usuario puede rotar, hacer zoom y panear el modelo con ratón o touch. El canvas es responsive dentro del lienzo 1920×1080.
- S3 — Props del componente: `src` (ruta al .glb), `autoRotate` (booleano), `background` (color o `transparent`), `env` (mapa de entorno para iluminación PBR), `controls` (activar/desactivar interacción).
- S4 — Three.js se importa dinámicamente y solo se incluye en el bundle final si el deck usa `<Model3D>`. No penaliza presentaciones que no lo usan.
- S5 — `slidebreeze validate` comprueba que los ficheros .glb referenciados existen y no superan el límite de tamaño configurable (por defecto 10 MB de aviso, 50 MB de error).
- S6 — Documentación en `docs/en/visuals.md` y `docs/es/visuals.md` con guía de uso, fuentes de modelos 3D gratuitos y advertencias de tamaño de fichero.

## Tasks

- T1 | S1 S2 | writer | pending | Componente `<Model3D>` con Three.js + OrbitControls e incrustación base64 del GLB | commit: pending
- T2 | S3 | writer | pending | Props completas y variantes de iluminación/entorno | commit: pending
- T3 | S4 | writer | pending | Import dinámico de Three.js y verificación de que no afecta al bundle base | commit: pending
- T4 | S5 | writer | pending | Regla de validación de tamaño de fichero GLB | commit: pending
- T5 | S6 | writer | pending | Documentación EN + ES | commit: pending

## Log

- L1: "Three.js — integración para tener una vista 3D en slides con rotación, zoom y órbita del modelo. Se quiere poder rotar, acercar y explorar el modelo 3D directamente en la presentación. Inspirado en el ejemplo existente de examples/adapter-lab/."
