import type { RichText } from "slidebreeze";

type Words = RichText | string;

/** Quiet editorial folio: a running head on the left and the page number on the right. */
export function Folio({ left, right }: { left: Words; right: Words }) {
  return (
    <footer class="folio" aria-hidden="true">
      <span>{left}</span>
      <span>{right}</span>
    </footer>
  );
}
