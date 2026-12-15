/** Optional authoring primitives. Nothing imports this entry in the default player. */

export * from "./code-panel.ts";
export * from "./compare.ts";
export * from "./components.ts";
export * from "./continuity.ts";
export * from "./cue-stage.ts";
export {
  type Cues,
  cameraMatrix,
  cameraStyle,
  type DirectedStage,
  type Direction,
  type DirectionOptions,
  direct,
  directedStage,
  type Ease,
  type Matrix as CameraMatrix,
  type Move,
  mixPose,
  type Pose,
  type PoseInput,
  type PoseStyle,
  pose,
  poseStyle,
  project,
  type StageAnnotation,
  type StageFrame,
  type StageOptions,
  type StageTrack,
  type Viewport,
} from "./direction.ts";
export {
  type Box,
  centerOf,
  checkBox,
  edgePath,
  type Point,
  place,
  regionOf,
  scaleBox,
  VisualError,
} from "./geometry.ts";
export * from "./hotspot.ts";
export * from "./interactive.ts";
export * from "./matrix-product.ts";
export * from "./progress-bar.ts";
export * from "./scene.ts";
export * from "./story.ts";
export * from "./timeline.ts";
export * from "./zoom-pan.ts";
