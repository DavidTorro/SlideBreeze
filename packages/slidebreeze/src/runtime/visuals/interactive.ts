/** Optional, synchronous explanations. Ordinary DOM clones are inert snapshots, not new apps. */
import { type Child, type IntrinsicProps, jsx } from "../jsx-runtime.ts";
import { render } from "../render.ts";
import type { RichText } from "../rich-text.ts";
import { VisualError } from "./geometry.ts";
import { isStillCopy } from "./scene.ts";

type Label = string | RichText;
export interface InteractiveParameter {
  readonly name: string;
  readonly label: Label;
  readonly min: number;
  readonly max: number;
  readonly value: number;
  readonly step?: number;
  readonly format?: (value: number) => string;
}
export type ParameterValues<P extends readonly InteractiveParameter[]> = Readonly<{
  [K in P[number]["name"]]: number;
}>;
export interface InteractiveProps<P extends readonly InteractiveParameter[], Model> {
  readonly id: string;
  readonly label: Label;
  readonly parameters: P;
  /** Pure: the values are frozen, and no DOM has been committed when this runs. */
  readonly compute: (values: ParameterValues<P>) => Model;
  /** Pure: return a fresh tree. Reusing nodes from the live DOM would move them before commit. */
  readonly view: (model: Model, values: ParameterValues<P>) => Child;
  readonly resetLabel?: Label;
  readonly class?: string | RichText;
  readonly style?: IntrinsicProps["style"];
  readonly step?: IntrinsicProps["step"];
  readonly animate?: IntrinsicProps["animate"];
}
export interface InteractiveElement<P extends readonly InteractiveParameter[]> extends HTMLElement {
  readonly value: ParameterValues<P>;
}

type Values = Readonly<Record<string, number>>;
interface Controller {
  update(changes: Readonly<Record<string, number>>): Values;
  reset(): Values;
  dispose(): void;
}
const LIVE = Symbol("slidebreeze.interactive");
type Managed = HTMLElement & { [LIVE]?: Controller };
const NAME = /^[A-Za-z][A-Za-z0-9_-]*$/;
const RESERVED = new Set(["__proto__", "constructor", "prototype"]);
const ROOT_KEYS = new Set([
  "id",
  "label",
  "parameters",
  "compute",
  "view",
  "resetLabel",
  "class",
  "style",
  "step",
  "animate",
]);
const PARAMETER_KEYS = new Set(["name", "label", "min", "max", "value", "step", "format"]);

function named(value: unknown, field: string): string {
  if (
    value === undefined ||
    value === null ||
    !NAME.test(String(value)) ||
    RESERVED.has(String(value))
  ) {
    throw new VisualError(`Interactive: ${field} must be a simple, non-reserved name.`);
  }
  return String(value);
}
function label(value: unknown, field: string): void {
  if (value === undefined || value === null || String(value).trim() === "") {
    throw new VisualError(`Interactive: ${field} needs a non-empty label.`);
  }
}
function keys(value: object, allowed: ReadonlySet<string>, field: string): void {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new VisualError(`Interactive: ${field} must be an object.`);
  }
  for (const key of Object.keys(value)) {
    if (!allowed.has(key))
      throw new VisualError(`Interactive: unknown ${field} option \`${key}\`.`);
  }
}
function validValue(parameter: InteractiveParameter, value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < parameter.min ||
    value > parameter.max
  ) {
    throw new VisualError(
      `Interactive: ${parameter.name} must be a finite number from ${parameter.min} to ${parameter.max}.`,
    );
  }
  const steps = (value - parameter.min) / (parameter.step ?? 1);
  if (!Number.isFinite(steps) || Math.abs(steps - Math.round(steps)) > 1e-8) {
    throw new VisualError(
      `Interactive: ${parameter.name} must follow step ${parameter.step ?? 1} from ${parameter.min}.`,
    );
  }
  return value;
}
function controller(root: HTMLElement): Controller {
  const live = (root as Managed)?.[LIVE];
  if (!live || isStillCopy(root))
    throw new VisualError("Interactive: this is not a live interactive instance.");
  return live;
}

/** A labelled native fieldset. No registry, observer, timer, network or on-import DOM work. */
export function Interactive<const P extends readonly InteractiveParameter[], Model>(
  input: InteractiveProps<P, Model>,
): InteractiveElement<P> {
  keys(input, ROOT_KEYS, "root");
  const props = { ...input };
  const id = named(input.id, "id");
  label(input.label, "label");
  if (!Array.isArray(props.parameters) || props.parameters.length === 0) {
    throw new VisualError("Interactive: parameters must contain at least one parameter.");
  }
  if (typeof props.compute !== "function" || typeof props.view !== "function") {
    throw new VisualError("Interactive needs pure compute and view functions.");
  }
  if (props.resetLabel !== undefined) label(props.resetLabel, "resetLabel");
  const names = new Set<string>();
  const parameters = props.parameters.map((raw, index) => {
    keys(raw, PARAMETER_KEYS, `parameters[${index}]`);
    // Required words retain the YAML proxy's exact MissingTextError path.
    const word = raw.label;
    label(word, `parameters[${index}].label`);
    const name = named(raw.name, `parameters[${index}].name`);
    const parameter: InteractiveParameter = { ...raw, name, label: word };
    if (names.has(name)) throw new VisualError(`Interactive: duplicate parameter \`${name}\`.`);
    names.add(name);
    if (
      !Number.isFinite(parameter.min) ||
      !Number.isFinite(parameter.max) ||
      !(parameter.max > parameter.min) ||
      !Number.isFinite(parameter.max - parameter.min)
    ) {
      throw new VisualError(`Interactive: ${name} needs a finite min below max.`);
    }
    if (parameter.step !== undefined && (!Number.isFinite(parameter.step) || parameter.step <= 0)) {
      throw new VisualError(`Interactive: ${name}.step must be a finite number above zero.`);
    }
    if (parameter.format !== undefined && typeof parameter.format !== "function") {
      throw new VisualError(`Interactive: ${name}.format must be a function.`);
    }
    validValue(parameter, parameter.value);
    return parameter;
  });
  if (document.getElementById(id))
    throw new VisualError(`Interactive: id \`${id}\` is already in use.`);
  const initial: Values = Object.freeze(
    Object.fromEntries(parameters.map((p) => [p.name, p.value])),
  );
  let state = initial;
  let revision = 0;
  let updating = false;
  const display = (values: Values): string[] =>
    parameters.map((p) => {
      const text = (p.format ?? String)(values[p.name] as number);
      if (typeof text !== "string" || text.trim() === "") {
        throw new VisualError(`Interactive: ${p.name}.format must return non-empty text.`);
      }
      return text;
    });
  const prepare = (values: Values) => {
    const words = display(values);
    const model = props.compute(values as ParameterValues<P>);
    const content = render(props.view(model, values as ParameterValues<P>));
    return { words, content };
  };
  const first = prepare(state);
  const root = render(
    jsx("fieldset", {
      id,
      class: props.class,
      step: props.step,
      animate: props.animate,
      style: {
        margin: "0",
        padding: "0",
        "min-width": "0",
        ...(typeof props.style === "object" ? props.style : {}),
      },
      "data-interactive": "",
      "data-interactive-values": JSON.stringify(state),
      "data-interactive-revision": "0",
      children: [
        jsx("legend", { children: input.label }),
        jsx("div", {
          "data-interactive-controls": "",
          children: parameters.map((p, index) => {
            const controlId = `${id}-${p.name}`;
            return jsx("div", {
              "data-interactive-control": p.name,
              children: [
                jsx("label", { for: controlId, children: p.label }),
                jsx("input", {
                  id: controlId,
                  name: p.name,
                  type: "range",
                  min: p.min,
                  max: p.max,
                  value: p.value,
                  "aria-valuetext": first.words[index],
                  "aria-describedby": `${id}-error`,
                  style: { width: "100%", "min-height": "64px", font: "inherit" },
                }),
                jsx("output", { for: controlId, "aria-live": "off", children: first.words[index] }),
              ],
            });
          }),
        }),
        jsx("div", { "data-interactive-view": "", children: first.content }),
        props.resetLabel !== undefined &&
          jsx("button", {
            type: "button",
            "data-interactive-reset": "",
            children: props.resetLabel,
          }),
        jsx("output", {
          id: `${id}-error`,
          "data-interactive-error": "",
          "aria-live": "polite",
          hidden: true,
        }),
      ],
    }),
  ).firstElementChild as Managed & InteractiveElement<P>;
  if (typeof props.style === "string") root.setAttribute("style", props.style);
  const inputs = parameters.map((p) => root.querySelector(`#${id}-${p.name}`) as HTMLInputElement);
  // JSX `step` is the slide-reveal directive; set the native interval on the rendered input.
  inputs.forEach((input, index) => {
    input.step = String(parameters[index]?.step ?? 1);
  });
  const outputs = [
    ...root.querySelectorAll<HTMLOutputElement>("[data-interactive-control] > output"),
  ];
  const view = root.querySelector("[data-interactive-view]") as HTMLElement;
  const errorOutput = root.querySelector("[data-interactive-error]") as HTMLOutputElement;
  const reset = root.querySelector("[data-interactive-reset]");
  Object.defineProperty(root, "value", { get: () => state });
  const clearError = () => {
    errorOutput.textContent = "";
    errorOutput.hidden = true;
    for (const control of inputs) {
      control.removeAttribute("aria-invalid");
      control.setCustomValidity("");
    }
  };
  const update = (changes: Readonly<Record<string, number>>): Values => {
    if (updating) throw new VisualError("Interactive: reentrant updates are not allowed.");
    if (isStillCopy(root)) throw new VisualError("Interactive copies are static snapshots.");
    if (!changes || typeof changes !== "object" || Array.isArray(changes))
      throw new VisualError("Interactive changes must be an object.");
    const next = { ...state };
    for (const [name, value] of Object.entries(changes)) {
      const p = parameters.find((p) => p.name === name);
      if (!p) throw new VisualError(`Interactive: unknown parameter \`${name}\`.`);
      next[name] = validValue(p, value);
    }
    if (parameters.every((p) => next[p.name] === state[p.name])) return state;
    const frozen = Object.freeze(next);
    updating = true;
    try {
      const staged = prepare(frozen);
      // All user callbacks and rendering succeed before any committed state/output changes.
      view.replaceChildren(staged.content);
      state = frozen;
      inputs.forEach((control, index) => {
        const p = parameters[index] as InteractiveParameter;
        control.value = String(state[p.name]);
        control.setAttribute("value", control.value);
        control.setAttribute("aria-valuetext", staged.words[index] as string);
        (outputs[index] as HTMLOutputElement).textContent = staged.words[index] as string;
      });
      root.setAttribute("data-interactive-values", JSON.stringify(state));
      root.setAttribute("data-interactive-revision", String(++revision));
      clearError();
      return state;
    } finally {
      updating = false;
    }
  };
  const onInput = (event: Event) => {
    const index = inputs.indexOf(event.target as HTMLInputElement);
    if (index < 0 || isStillCopy(root)) return;
    const control = inputs[index] as HTMLInputElement;
    const p = parameters[index] as InteractiveParameter;
    try {
      update({ [p.name]: control.valueAsNumber });
      clearError();
    } catch (error) {
      control.value = String(state[p.name]);
      const message = error instanceof Error ? error.message : String(error);
      control.setAttribute("aria-invalid", "true");
      control.setCustomValidity(message);
      if (errorOutput.textContent !== message) errorOutput.textContent = message;
      errorOutput.hidden = false;
    }
  };
  const onReset = () => update(initial);
  const onKey = (event: KeyboardEvent) => {
    if (
      (event.key === " " || event.key === "Enter") &&
      (event.target as Element)?.closest?.("button") &&
      !isStillCopy(root)
    ) {
      // Preserve native activation; only keep the deck's global Space shortcut out of it.
      event.stopPropagation();
    }
  };
  root.addEventListener("input", onInput);
  root.addEventListener("keydown", onKey);
  reset?.addEventListener("click", onReset);
  root[LIVE] = {
    update,
    reset: () => update(initial),
    dispose: () => {
      root.removeEventListener("input", onInput);
      root.removeEventListener("keydown", onKey);
      reset?.removeEventListener("click", onReset);
      delete root[LIVE];
    },
  };
  return root;
}

/** The current values, including from a static overview/print clone. */
export function interactiveState(root: HTMLElement): Values {
  try {
    const value: unknown = JSON.parse(root.getAttribute("data-interactive-values") ?? "null");
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      Object.entries(value).some(
        ([key, n]) =>
          !NAME.test(key) || RESERVED.has(key) || typeof n !== "number" || !Number.isFinite(n),
      )
    ) {
      throw new Error("Invalid snapshot");
    }
    return Object.freeze({ ...value }) as Values;
  } catch {
    throw new VisualError("Interactive: no valid parameter snapshot on this element.");
  }
}
export function updateInteractive(
  root: HTMLElement,
  changes: Readonly<Record<string, number>>,
): Values {
  return controller(root).update(changes);
}
export function resetInteractive(root: HTMLElement): Values {
  return controller(root).reset();
}
export function disposeInteractive(root: HTMLElement): void {
  (root as Managed)[LIVE]?.dispose();
}
