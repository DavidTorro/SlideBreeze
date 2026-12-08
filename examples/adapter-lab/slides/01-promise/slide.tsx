import { defineSlide } from "slidebreeze";
import { sceneCommand } from "slidebreeze/visuals";
import "../../components/lab-scene.ts";
import { SceneStill } from "../../components/scene-still.tsx";
import type { Text } from "./text.yaml";

// Cover: the promise on the left, the live 3D assembly (frozen layers plus adapter) on the right.
export default defineSlide<Text>(({ text }) => (
  <section class="lab-slide bg-bg text-text">
    <p animate="fade-down" class="kicker">
      {text.kicker}
    </p>
    <div class="mt-[40px] grid min-h-0 flex-1 grid-cols-[780px_860px] gap-[56px]">
      <div class="flex flex-col justify-center pb-[40px]">
        <p animate="fade-up" class="chip">
          {text.chip}
        </p>
        <h1 animate="fade-up" class="display mt-[36px] text-[104px]">
          {text.title}
        </h1>
        <p animate="fade-up" class="lede mt-[36px] max-w-[700px] text-muted">
          {text.lede}
        </p>
        <p animate="fade-up" class="formula mt-[44px] text-[54px]">
          {text.formula}
        </p>
      </div>
      <figure class="relative flex flex-col">
        <lab-scene
          variant="cover"
          width="860"
          height="700"
          class="h-[700px] w-[860px]"
          animate={{ from: { scale: 0.97 }, duration: 2400 }}
        >
          <SceneStill />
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
