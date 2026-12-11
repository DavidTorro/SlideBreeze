# Planificar la presentación con `outline.yaml`

Un `outline.yaml` opcional en la raíz del proyecto guarda el plan editorial de la presentación: para
quién es, qué debe conseguir, cuánto dura, qué fuentes la respaldan y para qué sirve cada slide.
`slidebreeze outline` revisa ese plan antes o mientras se hacen las slides. Solo lee archivos: no
escribe nada, no usa la red y no genera texto.

## Camino rápido

1. Lee las fuentes y pregunta por público, propósito y duración si no te los dan.
2. Escribe `outline.yaml`: capítulos, una intención y una composición por slide, y las fuentes que
   usa cada una. Añade un `target` de número de slides solo si la persona lo pidió o el material lo
   justifica.
3. Ejecuta `pnpm slidebreeze outline` y corrige todos los errores; lee todos los avisos.
4. Crea las slides (`pnpm slidebreeze add slide <id>`, con los ids del plan).
5. Con la presentación hecha, `pnpm slidebreeze outline --deck` compara el plan con
   `presentation.json`.

El plan nunca llega al HTML final, y `presentation.json` y `text.yaml` conservan su formato: las
palabras de cada slide siguen en su `text.yaml`.

## Ejemplo

```yaml
audience: Responsables de ingeniería que no conocen SlideBreeze
purpose: Decidir si lo prueban en la próxima revisión
duration: 45 # minutos
target: # opcional
  min: 30
  max: 40
  reason: La persona pidió una presentación detallada; seis documentos y dos demos
sources:
  - id: spec
    title: Especificación de SlideBreeze
    ref: docs/spec/SlideBreeze.md
    required: true
  - id: cli
    title: Referencia de la CLI
    ref: docs/es/cli.md
chapters:
  - id: why
    title: Por qué importa
    slides:
      - id: intro
        intent: Un archivo que funciona sin conexión
        composition: cover
      - id: problem
        intent: Las presentaciones escuetas pierden al público
        composition: big-number
        sources: [spec]
```

## Formato

| Clave                 | Obligatoria | Valor                                                                          |
| --------------------- | ----------- | ------------------------------------------------------------------------------ |
| `audience`            | sí          | Para quién es la presentación                                                  |
| `purpose`             | sí          | Qué debe saber o decidir el público al terminar                                |
| `duration`            | sí          | Duración de la charla en minutos (más de 0)                                    |
| `target`              | no          | `min`, `max` (enteros, `min` ≤ `max`) y la razón (`reason`) de ese número      |
| `sources`             | no          | Lista de `id`, `title`, `ref` opcional (ruta o dirección) y `required: true`   |
| `chapters`            | sí          | Lista de `id`, `title` y `slides` (al menos una)                               |
| `chapters[].slides[]` | sí          | `id` (un id futuro de `presentation.json`), `intent`, `composition`, `sources` |

Los ids usan letras, dígitos, `-` y `_`, y no se repiten entre fuentes, capítulos ni slides. Una
clave desconocida es un error, con sugerencia si parece una errata. `ref` es una nota para
personas: nunca se abre ni se descarga.

Composiciones: `cover`, `section`, `statement`, `big-number`, `list`, `split`, `comparison`,
`matrix`, `chart`, `diagram`, `timeline`, `process`, `table`, `code`, `quote`, `image`, `scene`,
`interactive`, `demo`, `summary`, `closing`.

## Cuántas slides

No hay un número fijo ni una regla de una slide por minuto. El tamaño sale de las fuentes, el
público y el tiempo: un tema técnico denso puede pedir 30–50 slides, una actualización breve, ocho.
Cada slide tiene un propósito claro; nunca añadas slides para llegar a una cifra. Un `target` deja
constancia de una cifra que la persona pidió o que el material justifica, con su `reason`, y
`outline` avisa cuando el plan se sale de ella.

## Reglas

| Regla                  | Gravedad | Qué encuentra                                                            |
| ---------------------- | -------- | ------------------------------------------------------------------------ |
| `yaml-syntax`          | error    | `outline.yaml` no se puede leer                                          |
| `outline`              | error    | Esquema: claves que faltan o sobran, erratas, valores mal, ids repetidos |
| `unknown-source`       | error    | Una slide cita una fuente que `sources` no declara                       |
| `unused-source`        | aviso    | Una fuente `required: true` que ninguna slide cita                       |
| `slide-count`          | aviso    | Las slides del plan quedan fuera del `target` que eligió el plan         |
| `repeated-composition` | aviso    | Tres o más slides seguidas con la misma composición (una vez por racha)  |
| `slide-not-built`      | error    | Con `--deck`: un id del plan aún no está en `presentation.json`          |
| `slide-not-planned`    | aviso    | Con `--deck`: una slide de `presentation.json` que no está en el plan    |

Sin `--deck`, las slides del plan no necesitan existir todavía: un borrador es válido por sí solo.

## Límites

`outline` solo revisa la estructura del plan. No sabe si un dato es cierto, si una fuente dice lo
que afirma una slide ni si una slide se ve bien: comprueba las fuentes tú, y usa `validate`, `check`
y las capturas para las slides. Repetir una composición puede ser deliberado; el aviso te pide que
lo decidas, no que lo cambies.

## Informe

El informe tiene el formato de `validate` (ver [la referencia de la CLI](cli.md)) y termina con una
línea sobre el plan (en inglés, como todos los mensajes de la CLI):

```text
No problems found.
Plan: 5 slides in 2 chapters for 45 minutes, without a slide-count target.
```

Con `--json`: `{ ok, errors, warnings, issues, plan }`, donde `plan` es
`{ chapters, slides, duration, target? }`, o `null` si el archivo no se puede leer como plan. Los
errores salen con código 1; los avisos solos, con 0. Un proyecto sin `outline.yaml` recibe un error
que dice que el archivo es opcional.
