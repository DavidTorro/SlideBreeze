# Temas

Configura los tokens del tema en `presentation.json`. Cada color crea `--color-<nombre>` y utilidades Tailwind como `bg-bg` y `text-accent`; cada rol de fuente crea `--font-<rol>` y `font-<rol>`. El lienzo usa `bg`, `text` y la fuente `body`. Sin fuente de cuerpo, SlideBreeze incrusta Inter.

## Toggle claro/oscuro opcional

Conserva `colors`, `fonts` y `letterbox` como tema base y añade overrides de tokens en `dark`:

```json
{
  "theme": {
    "colors": { "bg": "#FFFFFF", "text": "#111111", "accent": "#2563EB" },
    "fonts": { "body": "Inter", "heading": "Inter" },
    "letterbox": "#DDDDDD",
    "dark": {
      "colors": { "bg": "#14141F", "text": "#F1EFE8", "accent": "#5DCAA5" },
      "letterbox": "#0B0B12"
    }
  }
}
```

Solo las presentaciones con `theme.dark` muestran el botón accesible ☀/🌙 arriba a la derecha. Púlsalo o usa **T** para alternar la clase `dark` de la raíz. La elección se guarda en localStorage por ID de presentación y se recupera al abrirla de nuevo; si el navegador impide guardar, el toggle funciona durante esa sesión. El modo inicial es el tema base, no la preferencia del sistema operativo.

Los valores oscuros sustituyen solo los tokens indicados; los demás colores y roles de fuente heredan el tema base. `dark.fonts` usa el mismo objeto de roles y familias que `fonts`; las fuentes de ambos modos se incrustan en el HTML offline. Guarda las fuentes propias y sus licencias libres en `assets/fonts/`, o deja que el build resuelva las familias indicadas como siempre.

Un `dark.letterbox` explícito sustituye las bandas. Si falta, se hereda el `letterbox` base; sin ninguno, las bandas se derivan del fondo efectivo, que debe ser hexadecimal. Los diseños basados en tokens y las portadas automáticas de capítulo siguen el tema elegido. Los colores escritos a mano no cambian solos.

Las variantes Tailwind `dark:` usan solo la clase explícita de la raíz cuando existe `theme.dark`. Sin él, siguen desactivadas y las presentaciones existentes mantienen su aspecto.

Construye con `pnpm slidebreeze build --no-toggle` para quitar tanto el botón como el atajo T. La presentación queda en el tema base e ignora las preferencias guardadas. El botón no aparece en las páginas impresas ni en el PDF.
