import React from "react";
import { Composition, registerRoot } from "remotion";
import { OpenMotionVideo } from "./OpenMotionVideo.js";
import { motionDurationInFrames, motionSpec } from "./spec.js";

const FALLBACK = motionSpec({
  title: "Open",
  format: "16:9",
  scenes: [{ layout: "logo", title: "Open/", durationSec: 2 }],
});

export const RemotionRoot: React.FC = () => (
  <Composition
    id="OpenMotionVideo"
    component={OpenMotionVideo}
    durationInFrames={motionDurationInFrames(FALLBACK)}
    fps={FALLBACK.fps}
    width={FALLBACK.width}
    height={FALLBACK.height}
    defaultProps={{ spec: FALLBACK }}
    calculateMetadata={({ props }) => {
      const spec = props.spec ?? FALLBACK;
      return {
        durationInFrames: motionDurationInFrames(spec),
        fps: spec.fps,
        width: spec.width,
        height: spec.height,
      };
    }}
  />
);

registerRoot(RemotionRoot);
