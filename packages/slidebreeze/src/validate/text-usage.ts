import { type AstNode, isNode } from "./code.ts";

/**
 * Which texts a slide reads, found by reading `slide.tsx` without running it (spec §8.3): the
 * chains that start at the `text` of `defineSlide` (`text.title`, `text.a.b`, `text["c"]`), and
 * those that start at the items of a list it iterates (`text.points.map((point) => point.label)`).
 * Accesses that need the code to run (`text[key]`) stop where they become dynamic.
 */

/** Stands for "each item of the list" in a path. */
export const ITEM = Symbol("item");
export type Segment = string | number | typeof ITEM;

export interface TextAccess {
  /** The keys read, from `text`: `["timing", "bars", ITEM, "ms"]`. */
  readonly path: readonly Segment[];
  /** The expression that reads them, for its place in the file and its value. */
  readonly node: AstNode;
  /**
   * The value is used as a whole (placed in the slide, passed to a function), so everything under
   * it counts as used. False when the code only looks inside it (destructuring, `.map(…)` with an
   * inline function), whose parts are followed on their own.
   */
  readonly whole: boolean;
}

export interface TextUsage {
  readonly accesses: readonly TextAccess[];
  /** The path an expression reads, when it reads texts (for `count`, `href`…). */
  readonly pathOf: (node: AstNode) => readonly Segment[] | undefined;
}

/** Array methods whose first argument is called with each item. */
const ITERATORS = new Set(["map", "flatMap", "forEach", "filter", "some", "every", "find"]);
const FUNCTIONS = new Set(["ArrowFunctionExpression", "FunctionExpression", "FunctionDeclaration"]);

/** What a name in scope stands for: a path of the texts, or the props of the slide. */
type Binding = { readonly path: readonly Segment[] } | { readonly props: true };
type Scope = ReadonlyMap<string, Binding>;

const child = (node: AstNode, key: string): AstNode | undefined => {
  const value = node[key];
  return isNode(value) ? value : undefined;
};
const children = (node: AstNode, key: string): AstNode[] =>
  ((node[key] as unknown[] | undefined) ?? []).filter(isNode);

/** The function `defineSlide` receives, inline or by name. */
function slideFunction(program: AstNode): AstNode | undefined {
  let found: AstNode | undefined;
  const named = new Map<string, AstNode>();
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    if (!isNode(node)) return;
    if (node.type === "FunctionDeclaration" && isNode(node.id))
      named.set(String(node.id.name), node);
    if (node.type === "VariableDeclarator" && isNode(node.id) && isNode(node.init)) {
      if (FUNCTIONS.has(node.init.type)) named.set(String(node.id.name), node.init);
    }
    if (node.type === "CallExpression" && found === undefined) {
      const callee = child(node, "callee");
      const name =
        callee?.type === "Identifier"
          ? callee.name
          : callee?.type === "MemberExpression"
            ? child(callee, "property")?.name
            : undefined;
      if (name === "defineSlide") [found] = children(node, "arguments");
    }
    for (const [key, value] of Object.entries(node)) {
      if (key !== "type" && typeof value === "object") visit(value);
    }
  };
  visit(program);
  if (found?.type === "Identifier") return named.get(String(found.name));
  return found !== undefined && FUNCTIONS.has(found.type) ? found : undefined;
}

/** Names a binding pattern declares (`a`, `{ a, b: [c] }`, `...rest`). */
function declaredNames(pattern: AstNode | undefined): string[] {
  if (pattern === undefined) return [];
  switch (pattern.type) {
    case "Identifier":
      return [String(pattern.name)];
    case "ObjectPattern":
      return children(pattern, "properties").flatMap((property) =>
        declaredNames(
          property.type === "RestElement" ? child(property, "argument") : child(property, "value"),
        ),
      );
    case "ArrayPattern":
      return children(pattern, "elements").flatMap(declaredNames);
    case "AssignmentPattern":
      return declaredNames(child(pattern, "left"));
    case "RestElement":
      return declaredNames(child(pattern, "argument"));
    default:
      return [];
  }
}

/** The static key of a member access, or undefined when it depends on running the code. */
function memberKey(member: AstNode): string | number | undefined {
  const property = child(member, "property");
  if (property === undefined) return undefined;
  if (!member.computed) return property.type === "Identifier" ? String(property.name) : undefined;
  if (
    property.type === "Literal" &&
    (typeof property.value === "string" || typeof property.value === "number")
  ) {
    return property.value;
  }
  return undefined;
}

/** Reads the texts a slide uses, or returns undefined when `defineSlide` cannot be found. */
export function textUsage(program: AstNode): TextUsage | undefined {
  const slide = slideFunction(program);
  if (slide === undefined) return undefined;

  const accesses: TextAccess[] = [];
  const paths = new Map<AstNode, readonly Segment[]>();

  /** Binds the names of `pattern` to `path`; what cannot be followed uses all of `path`. */
  const bind = (
    pattern: AstNode | undefined,
    path: readonly Segment[],
    scope: Map<string, Binding>,
    node: AstNode,
  ): void => {
    if (pattern === undefined) return;
    if (pattern.type === "Identifier") {
      scope.set(String(pattern.name), { path });
      return;
    }
    if (pattern.type === "AssignmentPattern") {
      bind(child(pattern, "left"), path, scope, node);
      return;
    }
    if (pattern.type !== "ObjectPattern") {
      accesses.push({ path, node, whole: true });
      for (const name of declaredNames(pattern)) scope.delete(name);
      return;
    }
    accesses.push({ path, node, whole: false });
    for (const property of children(pattern, "properties")) {
      const key =
        property.type === "Property"
          ? memberKey({ ...property, property: property.key } as AstNode)
          : undefined;
      if (key === undefined) {
        accesses.push({ path, node: property, whole: true });
        for (const name of declaredNames(property)) scope.delete(name);
        continue;
      }
      accesses.push({ path: [...path, key], node: property, whole: false });
      bind(child(property, "value"), [...path, key], scope, property);
    }
  };

  /** A chain of member accesses from a bound name: the path it reads and its root binding. */
  const resolve = (node: AstNode, scope: Scope): readonly Segment[] | undefined => {
    if (node.type === "ChainExpression" || node.type === "TSNonNullExpression") {
      const inner = child(node, "expression");
      return inner === undefined ? undefined : resolve(inner, scope);
    }
    if (node.type === "Identifier") {
      const binding = scope.get(String(node.name));
      return binding && "path" in binding ? binding.path : undefined;
    }
    if (node.type !== "MemberExpression") return undefined;
    const object = child(node, "object");
    if (object === undefined) return undefined;
    const key = memberKey(node);
    if (object.type === "Identifier") {
      const binding = scope.get(String(object.name));
      if (binding && "props" in binding) return key === "text" ? [] : undefined;
    }
    const base = resolve(object, scope);
    if (base === undefined || key === undefined) return undefined;
    return [...base, key];
  };

  /** The base of a dynamic access (`text.a[key]`), which then counts as wholly used. */
  const dynamicBase = (node: AstNode, scope: Scope): AstNode | undefined => {
    if (node.type !== "MemberExpression" || memberKey(node) !== undefined) return undefined;
    const object = child(node, "object");
    return object !== undefined && resolve(object, scope) !== undefined ? object : undefined;
  };

  const enterFunction = (
    fn: AstNode,
    scope: Scope,
    params?: (inner: Map<string, Binding>) => void,
  ): void => {
    const inner = new Map(scope);
    for (const param of children(fn, "params"))
      for (const name of declaredNames(param)) inner.delete(name);
    params?.(inner);
    visit(child(fn, "body"), inner);
  };

  const visit = (node: unknown, scope: Map<string, Binding>): void => {
    if (Array.isArray(node)) {
      for (const item of node) visit(item, scope);
      return;
    }
    if (!isNode(node)) return;

    if (FUNCTIONS.has(node.type)) {
      enterFunction(node, scope);
      return;
    }

    if (node.type === "VariableDeclarator") {
      const init = child(node, "init");
      const path = init === undefined ? undefined : resolve(init, scope);
      if (path !== undefined && init !== undefined) {
        paths.set(init, path);
        bind(child(node, "id"), path, scope, init);
        return;
      }
      for (const name of declaredNames(child(node, "id"))) scope.delete(name);
      visit(init, scope);
      return;
    }

    if (node.type === "CallExpression") {
      const callee = child(node, "callee");
      const [callback, ...rest] = children(node, "arguments");
      const object = callee?.type === "MemberExpression" ? child(callee, "object") : undefined;
      const path = object === undefined ? undefined : resolve(object, scope);
      const method = callee === undefined ? undefined : memberKey(callee);
      if (
        path !== undefined &&
        object !== undefined &&
        typeof method === "string" &&
        ITERATORS.has(method) &&
        callback !== undefined &&
        FUNCTIONS.has(callback.type)
      ) {
        accesses.push({ path, node: object, whole: false });
        paths.set(object, path);
        enterFunction(callback, scope, (inner) => {
          bind(children(callback, "params")[0], [...path, ITEM], inner, object);
        });
        visit(rest, scope);
        return;
      }
    }

    if (
      node.type === "MemberExpression" ||
      node.type === "ChainExpression" ||
      node.type === "Identifier"
    ) {
      const path = resolve(node, scope);
      if (path !== undefined) {
        accesses.push({ path, node, whole: true });
        paths.set(node, path);
        return;
      }
      const base = node.type === "MemberExpression" ? dynamicBase(node, scope) : undefined;
      if (base !== undefined) {
        const basePath = resolve(base, scope) ?? [];
        accesses.push({ path: basePath, node: base, whole: true });
        visit(child(node, "property"), scope);
        return;
      }
    }

    for (const [key, value] of Object.entries(node)) {
      // Property names (`a.b`, `{ b: 1 }`) and JSX names are not uses of a binding.
      if (
        key === "type" ||
        (key === "property" && !node.computed) ||
        (key === "key" && !node.computed)
      )
        continue;
      if (node.type === "JSXAttribute" && key === "name") continue;
      if (typeof value === "object" && value !== null) visit(value, scope);
    }
  };

  const scope = new Map<string, Binding>();
  const [props] = children(slide, "params");
  enterFunction(slide, scope, (inner) => {
    if (props?.type === "Identifier") inner.set(String(props.name), { props: true });
    if (props?.type === "ObjectPattern") {
      for (const property of children(props, "properties")) {
        if (
          property.type === "Property" &&
          memberKey({ ...property, property: property.key } as AstNode) === "text"
        ) {
          bind(child(property, "value"), [], inner, property);
        }
      }
    }
  });

  return { accesses, pathOf: (node) => paths.get(node) };
}
