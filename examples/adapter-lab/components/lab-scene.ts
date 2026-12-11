/** The example supplies Three.js geometry; slidebreeze/visuals owns the scene lifecycle. */
import { type SceneRenderer, sceneElement } from "slidebreeze/visuals";
import { createAdapterScene } from "./adapter-scene.ts";
import { THREE_LICENSE } from "./three-license.ts";

interface LabRenderer extends SceneRenderer {
  readonly meshes: number;
}

const ORBIT_SPEED = 0.35;

export class LabScene extends sceneElement<LabRenderer>({
  replayDuration: 2400,
  create({ host, document: doc }) {
    const width = Number(host.getAttribute("width")) || 860;
    const height = Number(host.getAttribute("height")) || 700;
    const canvas = doc.createElement("canvas");
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const context = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: "low-power",
    });
    if (!context) return undefined;
    const drawing = createAdapterScene({
      canvas,
      context,
      width,
      height,
      pixelRatio: Math.min(2, Math.max(1, globalThis.devicePixelRatio || 1)),
    });
    let orbit = 0;
    return {
      view: canvas,
      meshes: drawing.meshes,
      draw(frame) {
        if (frame.playing) orbit = (orbit + (frame.delta / 1000) * ORBIT_SPEED) % (2 * Math.PI);
        const adapter =
          host.getAttribute("variant") === "cover"
            ? Math.min(1, Math.max(0, (frame.entrance - 0.5) / 0.5))
            : frame.reveal(host.querySelector('[data-scene-part="adapter"]'));
        drawing.pose({ entrance: frame.entrance, adapter, orbit });
      },
      reset() {
        orbit = 0;
      },
      dispose() {
        drawing.dispose();
      },
    };
  },
}) {
  static readonly thirdPartyLicenses: readonly string[] = [THREE_LICENSE];
  get renderedFrames(): number {
    return this.scene.frames;
  }
  get meshCount(): number {
    return this.scene.renderer?.meshes ?? 0;
  }
  get rotating(): boolean {
    return this.scene.playing;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "lab-scene": LabScene;
  }
}
if (!customElements.get("lab-scene")) customElements.define("lab-scene", LabScene);
