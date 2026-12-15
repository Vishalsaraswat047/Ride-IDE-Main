import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { VideoSceneSpec, VideoSpec } from "../spec.js";

const DEFAULT_BACKGROUND = "#0B1020";
const DEFAULT_ACCENT = "#38BDF8";

function hexLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function inkOn(background: string): string {
  return hexLuminance(background) > 0.55 ? "#101828" : "#F8FAFC";
}

/** Deterministic pseudo-random so particles never flicker between renders. */
function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const Particles: React.FC<{ accent: string; count?: number }> = ({ accent, count = 26 }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const dots = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: hash01(i + 1) * width,
        y0: hash01(i + 37) * height,
        speed: 12 + hash01(i + 71) * 28,
        size: 1.5 + hash01(i + 11) * 3.5,
        phase: hash01(i + 91) * Math.PI * 2,
      })),
    [count, width, height],
  );
  return (
    <AbsoluteFill>
      {dots.map((dot, i) => {
        const y = (((dot.y0 - (frame / fps) * dot.speed) % height) + height) % height;
        const twinkle = 0.28 + 0.32 * Math.abs(Math.sin(dot.phase + frame / 24));
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: dot.x,
              top: y,
              width: dot.size,
              height: dot.size,
              borderRadius: "50%",
              backgroundColor: accent,
              opacity: twinkle,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const RevealWords: React.FC<{
  text: string;
  start: number;
  stagger: number;
  style?: React.CSSProperties;
}> = ({ text, start, stagger, style }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "0 0.28em", ...style }}>
      {text.split(/\s+/).filter(Boolean).map((word, i) => {
        const local = frame - start - i * stagger;
        const opacity = interpolate(local, [0, 12], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const y = interpolate(local, [0, 18], [38, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.cubic),
        });
        return (
          <span key={`${word}-${i}`} style={{ display: "inline-block", opacity, transform: `translateY(${y}px)` }}>
            {word}
          </span>
        );
      })}
    </div>
  );
};

const Scene: React.FC<{
  scene: VideoSceneSpec;
  index: number;
  total: number;
  background: string;
  accent: string;
}> = ({ scene, index, total, background, accent }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const bg = scene.background ?? background;
  const sceneAccent = scene.accent ?? accent;
  const ink = inkOn(bg);

  const push = interpolate(frame, [0, durationInFrames], [1.0, 1.045], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const entrance = spring({ frame, fps, config: { damping: 16, stiffness: 110 } });
  const exit =
    scene.transition === "zoom"
      ? interpolate(frame, [durationInFrames - 16, durationInFrames], [1, 1.12], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;
  const fadeOut = interpolate(frame, [durationInFrames - 14, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const bullets = (scene.bullets ?? []).slice(0, 5);
  const titleSize = scene.title.length > 46 ? 66 : scene.title.length > 26 ? 82 : 96;

  return (
    <AbsoluteFill style={{ backgroundColor: bg, overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${push * exit})` }}>
        <Particles accent={sceneAccent} />
        <div
          style={{
            position: "absolute",
            left: 120,
            top: 0,
            width: 10,
            height: "100%",
            background: `linear-gradient(180deg, ${sceneAccent}, transparent 92%)`,
            opacity: 0.85,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 200,
            right: 200,
            top: scene.eyebrow ? 260 : 300,
            color: ink,
            fontFamily: "Inter, Segoe UI, Helvetica, Arial, sans-serif",
          }}
        >
          {scene.eyebrow ? (
            <div
              style={{
                fontSize: 24,
                letterSpacing: "0.32em",
                textTransform: "uppercase",
                color: sceneAccent,
                marginBottom: 28,
                opacity: interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp" }),
              }}
            >
              {scene.eyebrow}
            </div>
          ) : null}
          <RevealWords
            text={scene.title}
            start={4}
            stagger={4}
            style={{ fontSize: titleSize, fontWeight: 750, lineHeight: 1.04, letterSpacing: "-0.02em" }}
          />
          <div
            style={{
              marginTop: 34,
              height: 6,
              width: interpolate(frame, [18, 58], [0, 220], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: Easing.out(Easing.cubic),
              }),
              background: sceneAccent,
              borderRadius: 3,
            }}
          />
          {scene.subtitle ? (
            <div
              style={{
                marginTop: 30,
                fontSize: 40,
                lineHeight: 1.35,
                color: ink,
                opacity: 0.82,
                maxWidth: 1280,
                transform: `translateY(${interpolate(frame, [12, 34], [26, 0], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                })}px)`,
              }}
            >
              {scene.subtitle}
            </div>
          ) : null}
          {bullets.length ? (
            <div style={{ marginTop: 40, display: "flex", flexDirection: "column", gap: 18 }}>
              {bullets.map((line, i) => {
                const local = frame - 26 - i * 8;
                const opacity = interpolate(local, [0, 14], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                });
                const x = interpolate(local, [0, 18], [-26, 0], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.out(Easing.cubic),
                });
                return (
                  <div
                    key={`${line}-${i}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 18,
                      fontSize: 32,
                      color: ink,
                      opacity: opacity * (entrance > 0 ? 1 : 0),
                      transform: `translateX(${x}px)`,
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        backgroundColor: sceneAccent,
                        flexShrink: 0,
                      }}
                    />
                    {line}
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
        <AbsoluteFill
          style={{
            background: "radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,0.55) 100%)",
            pointerEvents: "none",
          }}
        />
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: bg, opacity: fadeOut * 0.9 }} />
      <div
        style={{
          position: "absolute",
          right: 96,
          bottom: 64,
          fontFamily: "Inter, Segoe UI, Helvetica, Arial, sans-serif",
          fontSize: 20,
          letterSpacing: "0.18em",
          color: ink,
          opacity: 0.4,
        }}
      >
        {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
      </div>
    </AbsoluteFill>
  );
};

export const SpecVideo: React.FC<{ spec: VideoSpec }> = ({ spec }) => {
  const { fps } = useVideoConfig();
  const background = spec.background ?? DEFAULT_BACKGROUND;
  const accent = spec.accent ?? DEFAULT_ACCENT;
  let offset = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: background }}>
      {spec.scenes.map((scene, index) => {
        const frames = Math.max(1, Math.round(scene.durationSec * fps));
        const from = offset;
        offset += frames;
        return (
          <Sequence key={index} from={from} durationInFrames={frames} name={`Scene ${index + 1}`}>
            <Scene
              scene={scene}
              index={index}
              total={spec.scenes.length}
              background={background}
              accent={accent}
            />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
