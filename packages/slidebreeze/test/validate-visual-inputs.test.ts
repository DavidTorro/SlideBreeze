// @vitest-environment node
import { expect, it } from "vitest";
import { issuesOf } from "./validate-helpers.ts";

const source = `import { defineSlide } from "slidebreeze";
import { Hotspot, Compare } from "slidebreeze/visuals";
export default defineSlide(({text})=><section><h1>{text.title}</h1>{text.shot.hotspots.map(p=><Hotspot {...p}/>)}<Compare before={text.before} after={text.after}/></section>);`;
const check = (yaml: string) =>
  issuesOf({ "slides/02-data/slide.tsx": source, "slides/02-data/text.yaml": yaml }).filter((i) =>
    ["hotspot-coordinate", "visual-image", "missing-file"].includes(i.rule),
  );
it("reports YAML coordinate bounds and unsupported visual image types at their exact keys", () => {
  const issues = check(
    "title: Data\nshot:\n  hotspots:\n    - {x: 1921, y: -1, label: Node}\nbefore: before.gif\nafter: after.webp\n",
  );
  expect(issues.map((i) => [i.rule, i.key])).toEqual(
    expect.arrayContaining([
      ["hotspot-coordinate", "shot.hotspots[0].x"],
      ["hotspot-coordinate", "shot.hotspots[0].y"],
      ["visual-image", "before"],
      ["missing-file", "after"],
    ]),
  );
});
it("checks literal coordinates and image props, not unrelated YAML data", () => {
  const issues = issuesOf({
    "slides/02-data/slide.tsx": `export default ()=><section><Hotspot x={-1} y={1081} label="A"/><Compare before="old.bmp" after="missing.png"/></section>;`,
  });
  expect(issues.filter((i) => i.rule === "hotspot-coordinate")).toHaveLength(2);
  expect(issues.filter((i) => i.rule === "visual-image")).toHaveLength(1);
  expect(issues.filter((i) => i.rule === "missing-file")).toHaveLength(1);
  expect(
    check(
      "title: Data\nshot: {hotspots: [{x: 0, y: 1080, label: Edge}]}\nbefore: data:image/png;base64,AA==\nafter: data:image/webp;base64,AA==\n",
    ),
  ).toEqual([]);
});
