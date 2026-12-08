import { defineSlide } from "slidebreeze";
import { BarChart, Diagram, Matrix } from "slidebreeze/visuals";

export default defineSlide(({ text }) => (
  <section class="h-full bg-bg p-[80px] text-text">
    <h1 class="text-[68px] font-bold">{text.title}</h1>
    <div class="mt-[100px] grid grid-cols-3 gap-[40px] text-[34px]">
      <Diagram
        width={540}
        height={350}
        label={text.diagram.label}
        description={text.diagram.description}
        nodes={[
          {
            id: "a",
            box: { x: 0, y: 120, w: 200, h: 90 },
            content: text.diagram.nodes[0],
            class: "rounded border-2 bg-surface p-[20px]",
          },
          {
            id: "b",
            box: { x: 330, y: 120, w: 200, h: 90 },
            content: text.diagram.nodes[1],
            class: "rounded border-2 bg-surface p-[20px]",
          },
        ]}
        edges={[{ from: "a", to: "b" }]}
      />
      <BarChart
        step={1}
        width={540}
        height={350}
        label={text.chart.label}
        headers={text.chart.headers}
        data={text.chart.data}
        grow
        class="text-accent"
        fontSize={30}
      />
      <Matrix
        step={2}
        label={text.matrix.label}
        values={text.matrix.values}
        class="w-[500px] border-collapse text-center text-[48px] [&_td]:border-2 [&_td]:border-accent [&_td]:p-[24px]"
      />
    </div>
  </section>
));
