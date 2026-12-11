/**
 * The procedural 3D scene of the Adapter Lab, built with Three.js: three frozen weight layers (W)
 * and a cobalt low-rank adapter beside them (B along the rows, A along the columns, and their
 * product ΔW as a translucent sheet above the stack).
 *
 * This file only knows Three.js. It never touches the slide, the DOM around the canvas or the
 * animation clock: `lab-scene.ts` owns the lifecycle and calls `pose()` with plain numbers, so the
 * same pose always gives the same picture (screenshots, `check` and tests depend on it).
 */
import {
  BoxGeometry,
  Color,
  DataTexture,
  DirectionalLight,
  EdgesGeometry,
  Group,
  HemisphereLight,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  type Texture,
  WebGLRenderer,
} from "three";

/** Everything that decides the picture. Each value is from 0 to 1, except `orbit` (radians). */
export interface ScenePose {
  /** Entrance of the frozen layers: 0 = not arrived yet, 1 = resting. */
  readonly entrance: number;
  /** The adapter (B, A and ΔW): 0 = absent, 1 = in place. */
  readonly adapter: number;
  /** Extra turn of the camera around the stack, for the Rotate control. */
  readonly orbit: number;
}

export interface AdapterScene {
  /** Draws one frame of the pose. */
  pose(pose: ScenePose): void;
  /** How many lit meshes the scene holds (for tests and the README's honesty check). */
  readonly meshes: number;
  /** Frees every geometry, material, texture and the WebGL context. */
  dispose(): void;
}

const SLAB = 3.2;
const SLAB_HEIGHT = 0.14;
const LAYER_GAP = 0.62;
const CELLS = 6;
const COBALT = "#234ED1";
const COBALT_LIGHT = "#5C80F2";

/** A small deterministic random sequence, so every run tints the weights the same way. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

const clamp = (value: number): number => Math.min(1, Math.max(0, value));
const easeOut = (value: number): number => 1 - (1 - clamp(value)) ** 3;

/**
 * A soft round shadow computed pixel by pixel: no image file, nothing to download, and the same
 * bytes on every machine.
 */
function shadowTexture(): DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2);
      const offset = (y * size + x) * 4;
      data.set([32, 50, 97, Math.round(76 * (1 - clamp(distance)) ** 2)], offset);
    }
  }
  const texture = new DataTexture(data, size, size);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds the scene on a WebGL2 context the caller already created (so the caller decides what
 * happens when there is none), sized `width`×`height` CSS px at `pixelRatio`.
 */
export function createAdapterScene(options: {
  readonly canvas: HTMLCanvasElement;
  readonly context: WebGL2RenderingContext;
  readonly width: number;
  readonly height: number;
  readonly pixelRatio: number;
}): AdapterScene {
  const { canvas, context, width, height, pixelRatio } = options;
  const renderer = new WebGLRenderer({ canvas, context, antialias: true, alpha: true });
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(26, width / height, 0.1, 100);
  scene.add(new HemisphereLight("#ffffff", "#b9c5df", 1.6));
  const key = new DirectionalLight("#ffffff", 2.4);
  key.position.set(5, 9, 6);
  scene.add(key);
  const fill = new DirectionalLight("#9db4ff", 0.7);
  fill.position.set(-6, 3, -4);
  scene.add(fill);

  const textures: Texture[] = [];
  const shadow = shadowTexture();
  textures.push(shadow);
  const floor = new Mesh(
    new PlaneGeometry(7.5, 7.5),
    new MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.2;
  scene.add(floor);

  // The frozen layers: a pale slab each, with a 6×6 grid of weights on top.
  const random = seeded(7);
  const slabGeometry = new BoxGeometry(SLAB, SLAB_HEIGHT, SLAB);
  const edgeGeometry = new EdgesGeometry(slabGeometry);
  const cellGeometry = new BoxGeometry(0.4, 0.06, 0.4);
  const slabMaterial = new MeshStandardMaterial({ color: "#E3E9F5", roughness: 0.55 });
  const edgeMaterial = new LineBasicMaterial({ color: "#8E9CBB" });
  const cellMaterial = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.6 });
  const layers: Group[] = [];
  const placer = new Object3D();
  for (let layer = 0; layer < 3; layer++) {
    const group = new Group();
    group.add(new Mesh(slabGeometry, slabMaterial));
    group.add(new LineSegments(edgeGeometry, edgeMaterial));
    const cells = new InstancedMesh(cellGeometry, cellMaterial, CELLS * CELLS);
    for (let index = 0; index < CELLS * CELLS; index++) {
      const row = Math.floor(index / CELLS);
      const column = index % CELLS;
      placer.position.set((column - 2.5) * 0.5, SLAB_HEIGHT / 2 + 0.03, (row - 2.5) * 0.5);
      placer.updateMatrix();
      cells.setMatrixAt(index, placer.matrix);
      const shade = 0.55 + random() * 0.3;
      cells.setColorAt(index, new Color().setRGB(shade * 0.78, shade * 0.83, shade * 0.95));
    }
    group.add(cells);
    layers.push(group);
    scene.add(group);
  }

  // The adapter: B (d × r) runs along the rows, A (r × k) along the columns, ΔW = B·A above.
  const adapter = new Group();
  const bMaterial = new MeshStandardMaterial({ color: COBALT, roughness: 0.35, transparent: true });
  const aMaterial = new MeshStandardMaterial({
    color: COBALT_LIGHT,
    roughness: 0.35,
    transparent: true,
  });
  const deltaMaterial = new MeshStandardMaterial({
    color: COBALT,
    roughness: 0.4,
    transparent: true,
    depthWrite: false,
  });
  const b = new Mesh(new BoxGeometry(0.42, 0.42, SLAB), bMaterial);
  const a = new Mesh(new BoxGeometry(SLAB, 0.42, 0.42), aMaterial);
  const delta = new Mesh(new BoxGeometry(SLAB, 0.03, SLAB), deltaMaterial);
  adapter.add(b, a, delta);
  scene.add(adapter);

  const top = 2 * LAYER_GAP;
  const pose = ({ entrance, adapter: shown, orbit }: ScenePose): void => {
    layers.forEach((group, index) => {
      const local = easeOut((entrance - index * 0.14) / 0.6);
      group.position.y = index * LAYER_GAP + (1 - local) * 2.4;
      group.visible = local > 0;
    });
    const s = easeOut(shown);
    adapter.visible = s > 0;
    b.position.set(-SLAB / 2 - 0.55 - (1 - s) * 1.6, top + 0.9, 0);
    a.position.set(0, top + 0.9, -SLAB / 2 - 0.55 - (1 - s) * 1.6);
    delta.position.set(0, top + 0.9, 0);
    delta.scale.setScalar(0.55 + 0.45 * s);
    bMaterial.opacity = s;
    aMaterial.opacity = s;
    deltaMaterial.opacity = 0.42 * s;
    // The camera settles from a wider turn into a three-quarter view; Rotate adds `orbit`.
    const azimuth = 0.72 - (1 - easeOut(entrance)) * 0.55 + orbit;
    const elevation = 0.56;
    const radius = 15.5;
    camera.position.set(
      Math.sin(azimuth) * Math.cos(elevation) * radius,
      Math.sin(elevation) * radius + 0.8,
      Math.cos(azimuth) * Math.cos(elevation) * radius,
    );
    camera.lookAt(0, 1.05, 0);
    renderer.render(scene, camera);
  };

  let meshes = 0;
  scene.traverse((object) => {
    if (object instanceof Mesh && object.material instanceof MeshStandardMaterial) meshes++;
  });

  return {
    pose,
    meshes,
    dispose() {
      const materials = new Set<Material>();
      scene.traverse((object) => {
        if (object instanceof Mesh || object instanceof LineSegments) {
          object.geometry.dispose();
          const material = object.material as Material | Material[];
          for (const item of Array.isArray(material) ? material : [material]) materials.add(item);
        }
        if (object instanceof InstancedMesh) object.dispose();
      });
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
