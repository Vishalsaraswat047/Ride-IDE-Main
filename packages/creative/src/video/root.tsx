import React from "react";
import { Composition, registerRoot } from "remotion";
import { SpecVideo } from "./SpecVideo.js";
import { videoDurationInFrames, type VideoSpec } from "../spec.js";

const FALLBACK: VideoSpec = {
  title: "Slash",
  fps: 30,
  width: 1920,
  height: 1080,
  scenes: [{ durationSec: 2, title: "Slash", transition: "fade" }],
};

export const RemotionRoot: React.FC = () => (
  <Composition
    id="SlashSpecVideo"
    component={SpecVideo}
    durationInFrames={videoDurationInFrames(FALLBACK)}
    fps={FALLBACK.fps ?? 30}
    width={FALLBACK.width ?? 1920}
    height={FALLBACK.height ?? 1080}
    defaultProps={{ spec: FALLBACK }}
    calculateMetadata={({ props }) => {
      const spec = props.spec ?? FALLBACK;
      return {
        durationInFrames: videoDurationInFrames(spec),
        fps: spec.fps ?? 30,
        width: spec.width ?? 1920,
        height: spec.height ?? 1080,
      };
    }}
  />
);

registerRoot(RemotionRoot);
