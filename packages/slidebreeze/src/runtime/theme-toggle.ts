/** Optional player control. Storage may be unavailable for file:// or privacy settings. */
export function createThemeToggle(canvas: HTMLElement, key = "slidebreeze-theme") {
  const doc = canvas.ownerDocument;
  const root = doc.documentElement;
  const button = doc.createElement("button");
  button.type = "button";
  button.setAttribute("data-slidebreeze-theme-toggle", "");
  button.setAttribute("aria-label", "Toggle dark theme");
  button.style.cssText =
    "position:absolute;top:24px;right:24px;z-index:9;padding:12px 20px;border-radius:12px;background:var(--color-bg,#fff);color:var(--color-text,#000);font-size:32px;cursor:pointer";
  const set = (dark: boolean): void => {
    root.classList.toggle("dark", dark);
    button.setAttribute("aria-pressed", String(dark));
    button.textContent = dark ? "☀" : "🌙";
  };
  let saved: string | null = null;
  try {
    saved = doc.defaultView?.localStorage.getItem(key) ?? null;
  } catch {}
  set(saved === "dark");
  const toggle = (): void => {
    set(!root.classList.contains("dark"));
    try {
      doc.defaultView?.localStorage.setItem(
        key,
        root.classList.contains("dark") ? "dark" : "light",
      );
    } catch {}
  };
  button.addEventListener("click", toggle);
  canvas.append(button);
  return {
    toggle,
    destroy: () => {
      button.remove();
      root.classList.remove("dark");
    },
  };
}
