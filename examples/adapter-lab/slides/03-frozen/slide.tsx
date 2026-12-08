import { defineSlide } from "slidebreeze";
import { sceneCommand } from "slidebreeze/visuals";
import "../../components/lab-scene.ts";
import { SceneStill } from "../../components/scene-still.tsx";
import type { Text } from "./text.yaml";

// Frozen weights against the compact update. The legend and the 3D scene share step 1: the
// adapter's still (inside <lab-scene>) carries the step, and the live scene follows it.
export default defineSlide<Text>(({ text }) => (
  <section class="lab-slide bg-bg text-text">
    <p class="kicker text-muted">{text.kicker}</p>
    <div class="mt-[32px] grid min-h-0 flex-1 grid-cols-[760px_880px] gap-[56px]">
      <div class="flex flex-col">
        <p class="chip">{text.chip}</p>
        <h1 class="display mt-[32px] text-[80px]">{text.title}</h1>
        <dl class="mt-[48px] flex flex-col gap-[28px]">
          <div>
            <dt class="flex items-center gap-[24px] text-[34px] font-bold">
              <span
                aria-hidden="true"
                class="size-[40px] shrink-0 rounded-[8px] border-2 border-[#8E9CBB] bg-[#E3E9F5]"
              />
              {text.frozen.name}
            </dt>
            <dd class="mt-[6px] pl-[64px] text-[28px] leading-[1.4] text-muted">
              {text.frozen.detail}
            </dd>
          </div>
          <div step={1} animate="fade-up">
            <dt class="flex items-center gap-[24px] text-[34px] font-bold text-accent">
              <span aria-hidden="true" class="size-[40px] shrink-0 rounded-[8px] bg-accent" />
              {text.adapter.name}
            </dt>
            <dd class="mt-[6px] pl-[64px] text-[28px] leading-[1.4] text-muted">
              {text.adapter.detail}
            </dd>
          </div>
        </dl>
        <div step={2} animate="fade-up" class="mt-auto">
          <p class="formula text-[56px]">{text.formula}</p>
          <p class="mt-[8px] text-[24px] text-muted">{text.formulaNote}</p>
        </div>
      </div>
      <figure class="relative flex flex-col">
        <lab-scene
          variant="update"
          width="860"
          height="700"
          class="h-[700px] w-[860px]"
          animate={{ from: { scale: 0.97 }, duration: 2000 }}
        >
          <SceneStill adapterStep={1} />
          <div data-scene-controls="" class="absolute right-[8px] bottom-[8px] flex gap-[12px]">
            <button type="button" {...sceneCommand("replay")} class="scene-button">
              {text.scene.replay}
            </button>
            <button type="button" {...sceneCommand("toggle")} class="scene-button">
              <span data-when="paused">{text.scene.rotate}</span>
              <span data-when="rotating">{text.scene.pause}</span>
            </button>
          </div>
        </lab-scene>
        <figcaption class="mt-[8px] text-[22px] tracking-[1px] text-muted">
          {text.scene.caption}
        </figcaption>
        <p class="sr-only">{text.scene.description}</p>
      </figure>
    </div>
    <footer class="folio text-muted">
      <span>{text.folio.deck}</span>
      <span>{text.folio.page}</span>
    </footer>
  </section>
));
