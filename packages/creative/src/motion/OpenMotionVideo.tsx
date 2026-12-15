import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { MotionLayout, MotionScene, MotionSpec } from "./spec.js";

const SANS = '"Inter", "Segoe UI", "Helvetica Neue", Arial, sans-serif';
const DISPLAY = '"Archivo Black", "Arial Black", "Inter", sans-serif';

type Reveal = { opacity: number; transform: string; filter: string };

function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

function useReveal(delay: number, distance = 46, scaleFrom = 1): Reveal {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = Math.max(0, frame - delay);
  const enter = spring({ frame: local, fps, config: { damping: 17, stiffness: 120, mass: 0.7 } });
  const progress = clamp(enter);
  return {
    opacity: progress,
    transform: `translateY(${(1 - progress) * distance}px) scale(${scaleFrom + (1 - scaleFrom) * progress})`,
    filter: `blur(${(1 - progress) * 6}px)`,
  };
}

const Reveal: React.FC<{
  delay?: number;
  distance?: number;
  scaleFrom?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ delay = 0, distance = 46, scaleFrom = 1, style, children }) => {
  const reveal = useReveal(delay, distance, scaleFrom);
  return <div style={{ ...reveal, ...style }}>{children}</div>;
};

/** The Open/ mark, drawn in code so every render is pixel-identical. */
const Mark: React.FC<{ color?: string; size?: number; style?: React.CSSProperties }> = ({
  color = "#FFFFFF",
  size = 220,
  style,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 1024 1024"
    style={{ display: "block", ...style }}
    aria-hidden
  >
    <circle cx="346" cy="512" r="210" stroke={color} strokeWidth="88" fill="none" />
    <polygon points="782,250 892,250 632,774 522,774" fill={color} />
  </svg>
);

const Wordmark: React.FC<{ color?: string; height?: number; style?: React.CSSProperties }> = ({
  color = "#FFFFFF",
  height = 120,
  style,
}) => (
  <div
    style={{
      display: "flex",
      alignItems: "baseline",
      fontFamily: DISPLAY,
      fontWeight: 900,
      fontSize: height,
      lineHeight: 0.82,
      letterSpacing: "-0.045em",
      color,
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    <span>Open</span>
    <span style={{ transform: "translateY(-0.02em) skewX(-8deg)", marginLeft: "0.04em" }}>/</span>
  </div>
);

const Backdrop: React.FC<{
  scene: MotionScene;
  spec: MotionSpec;
  children: React.ReactNode;
}> = ({ scene, spec, children }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const bg = scene.background ?? spec.background;
  const accent = scene.accent ?? spec.accent;
  const u = Math.min(width, height) / 1080;
  const drift = Math.sin(frame / 150) * 40 * u;

  return (
    <AbsoluteFill style={{ backgroundColor: bg, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background: [
            `radial-gradient(ellipse 75% 65% at ${22 + drift / 20}% ${18 + drift / 30}%, ${accent}55 0%, transparent 62%)`,
            `radial-gradient(ellipse 60% 55% at ${78 - drift / 24}% ${82 - drift / 40}%, ${spec.accent2}3d 0%, transparent 64%)`,
            `linear-gradient(165deg, ${bg} 12%, ${bg} 52%, #000 100%)`,
          ].join(", "),
        }}
      />
      <AbsoluteFill
        style={{
          opacity: 0.16,
          backgroundImage: `linear-gradient(${spec.ink}22 1px, transparent 1px), linear-gradient(90deg, ${spec.ink}22 1px, transparent 1px)`,
          backgroundSize: `${64 * u}px ${64 * u}px`,
          maskImage: "radial-gradient(ellipse at center, #000 20%, transparent 78%)",
          WebkitMaskImage: "radial-gradient(ellipse at center, #000 20%, transparent 78%)",
        }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at center, transparent 48%, rgba(0,0,0,0.66) 100%)`,
          pointerEvents: "none",
        }}
      />
      {children}
    </AbsoluteFill>
  );
};

const Eyebrow: React.FC<{ text?: string; color: string; u: number; delay?: number }> = ({
  text,
  color,
  u,
  delay = 0,
}) => {
  const reveal = useReveal(delay, 18);
  if (!text) return null;
  return (
    <div
      style={{
        ...reveal,
        display: "inline-flex",
        alignItems: "center",
        gap: 14 * u,
        fontFamily: SANS,
        fontSize: 22 * u,
        fontWeight: 700,
        letterSpacing: "0.26em",
        textTransform: "uppercase",
        color,
      }}
    >
      <span style={{ width: 34 * u, height: 3 * u, background: color, borderRadius: 2 }} />
      {text}
    </div>
  );
};

const Words: React.FC<{
  text: string;
  size: number;
  color: string;
  delay?: number;
  stagger?: number;
  align?: "left" | "center";
  maxWidth?: number;
}> = ({ text, size, color, delay = 0, stagger = 3, align = "left", maxWidth }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: align === "center" ? "center" : "flex-start",
        columnGap: "0.26em",
        rowGap: 0,
        maxWidth,
        fontFamily: DISPLAY,
        fontSize: size,
        lineHeight: 1.02,
        letterSpacing: "-0.035em",
        color,
        textAlign: align,
      }}
    >
      {text.split(/\s+/).filter(Boolean).map((word, index) => {
        const local = Math.max(0, frame - delay - index * stagger);
        const step = spring({ frame: local, fps, config: { damping: 18, stiffness: 140 } });
        return (
          <span
            key={`${word}-${index}`}
            style={{
              display: "inline-block",
              opacity: clamp(step),
              transform: `translateY(${(1 - clamp(step)) * size * 0.42}px)`,
              filter: `blur(${(1 - clamp(step)) * 8}px)`,
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
};

const Rule: React.FC<{ color: string; u: number; delay: number }> = ({ color, u, delay }) => {
  const frame = useCurrentFrame();
  const width = interpolate(frame, [delay, delay + 26], [0, 220 * u], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  return <div style={{ marginTop: 30 * u, width, height: 5 * u, borderRadius: 3, background: color }} />;
};

const LogoLayout: React.FC<{ scene: MotionScene; spec: MotionSpec; u: number }> = ({ scene, spec, u }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const accent = scene.accent ?? spec.accent;
  const ink = spec.ink;
  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 90, mass: 0.9 } });
  const halo = interpolate(frame, [0, 75], [0.15, 0.42], {
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.quad),
  });
  const glow = 0.55 + 0.45 * Math.sin(frame / 34);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 36 * u }}>
      <div style={{ position: "relative", transform: `scale(${0.86 + 0.14 * pop})`, opacity: clamp(pop) }}>
        <div
          style={{
            position: "absolute",
            inset: -60 * u,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${accent}${Math.round(28 + halo * 40).toString(16).padStart(2, "0")} 0%, transparent 70%)`,
            filter: "blur(20px)",
            opacity: glow,
          }}
        />
        <div
          style={{
            width: 300 * u,
            height: 300 * u,
            borderRadius: 68 * u,
            background: "#0B0B0D",
            border: `1px solid ${ink}22`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: `0 30px ${120 * u}px ${accent}33`,
          }}
        >
          <Mark color={ink} size={220 * u} />
        </div>
      </div>
      <div style={{ textAlign: "center", padding: `0 ${90 * u}px` }}>
        <Words text={scene.title} size={scene.title.length > 18 ? 62 * u : 82 * u} color={ink} delay={10} align="center" />
        {scene.subtitle ? (
          <Reveal
            delay={18}
            distance={24}
            style={{ marginTop: 22 * u, fontFamily: SANS, fontSize: 30 * u, color: `${ink}B8` }}
          >
            {scene.subtitle}
          </Reveal>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

const HeroLayout: React.FC<{ scene: MotionScene; spec: MotionSpec; u: number }> = ({ scene, spec, u }) => {
  const ink = spec.ink;
  const accent = scene.accent ?? spec.accent;
  const size = scene.title.length > 42 ? 84 * u : scene.title.length > 24 ? 108 * u : 132 * u;
  return (
    <AbsoluteFill style={{ justifyContent: "center", padding: `0 ${110 * u}px` }}>
      <div style={{ position: "absolute", right: -90 * u, top: 90 * u, opacity: 0.05 }}>
        <Mark color={ink} size={620 * u} />
      </div>
      <Eyebrow text={scene.eyebrow} color={accent} u={u} />
      <div style={{ marginTop: scene.eyebrow ? 30 * u : 0 }}>
        <Words text={scene.title} size={size} color={ink} delay={3} maxWidth={1500 * u} />
      </div>
      <Rule color={accent} u={u} delay={18} />
      {scene.subtitle ? (
        <Reveal
          delay={22}
          distance={30}
          style={{
            marginTop: 30 * u,
            maxWidth: 1180 * u,
            fontFamily: SANS,
            fontSize: 36 * u,
            lineHeight: 1.4,
            color: `${ink}CC`,
          }}
        >
          {scene.subtitle}
        </Reveal>
      ) : null}
      {scene.bullets?.length ? (
        <div style={{ marginTop: 34 * u, display: "flex", flexWrap: "wrap", gap: 14 * u }}>
          {scene.bullets.slice(0, 4).map((bullet, index) => (
            <Reveal
              key={`${bullet}-${index}`}
              delay={28 + index * 4}
              distance={18}
              style={{
                padding: `${12 * u}px ${20 * u}px`,
                borderRadius: 999,
                border: `1px solid ${ink}24`,
                background: `${ink}0A`,
                fontFamily: SANS,
                fontSize: 22 * u,
                color: `${ink}D0`,
              }}
            >
              {bullet}
            </Reveal>
          ))}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

const StatementLayout: React.FC<{ scene: MotionScene; spec: MotionSpec; u: number }> = ({ scene, spec, u }) => {
  const ink = spec.ink;
  const accent = scene.accent ?? spec.accent;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: `0 ${150 * u}px`, textAlign: "center" }}>
      <Eyebrow text={scene.eyebrow} color={accent} u={u} />
      <div style={{ marginTop: 34 * u }}>
        <Words
          text={scene.title}
          size={scene.title.length > 60 ? 72 * u : scene.title.length > 30 ? 96 * u : 120 * u}
          color={ink}
          delay={3}
          align="center"
          maxWidth={1400 * u}
        />
      </div>
      {scene.subtitle ? (
        <Reveal
          delay={24}
          distance={24}
          style={{
            marginTop: 28 * u,
            fontFamily: SANS,
            fontSize: 30 * u,
            lineHeight: 1.45,
            color: `${ink}A8`,
            maxWidth: 1100 * u,
          }}
        >
          {scene.subtitle}
        </Reveal>
      ) : null}
    </AbsoluteFill>
  );
};

const FeaturesLayout: React.FC<{ scene: MotionScene; spec: MotionSpec; u: number }> = ({ scene, spec, u }) => {
  const ink = spec.ink;
  const accent = scene.accent ?? spec.accent;
  const { width, height } = useVideoConfig();
  const portrait = height > width;
  const cards = (scene.items?.length ? scene.items.map((item) => ({ title: item.title, body: item.body, value: item.value })) : (scene.bullets ?? []).map((title) => ({ title, body: undefined, value: undefined }))).slice(0, 3);
  return (
    <AbsoluteFill style={{ justifyContent: "center", padding: `0 ${100 * u}px` }}>
      <Eyebrow text={scene.eyebrow} color={accent} u={u} />
      <div style={{ marginTop: 26 * u }}>
        <Words text={scene.title} size={scene.title.length > 40 ? 66 * u : 84 * u} color={ink} maxWidth={1400 * u} />
      </div>
      {scene.subtitle ? (
        <Reveal
          delay={18}
          distance={20}
          style={{ marginTop: 22 * u, fontFamily: SANS, fontSize: 28 * u, color: `${ink}B0`, maxWidth: 1200 * u }}
        >
          {scene.subtitle}
        </Reveal>
      ) : null}
      <div
        style={{
          marginTop: 48 * u,
          display: "flex",
          flexDirection: portrait ? "column" : "row",
          gap: 24 * u,
        }}
      >
        {cards.map((card, index) => {
          return (
            <Reveal
              key={`${card.title}-${index}`}
              delay={24 + index * 8}
              distance={40}
              style={{
                flex: 1,
                padding: `${30 * u}px ${28 * u}px`,
                borderRadius: 26 * u,
                border: `1px solid ${ink}1C`,
                background: `linear-gradient(160deg, ${ink}0F 0%, ${ink}05 100%)`,
                minHeight: portrait ? 0 : 240 * u,
                display: "flex",
                flexDirection: "column",
                gap: 14 * u,
              }}
            >
              <div
                style={{
                  width: 46 * u,
                  height: 46 * u,
                  borderRadius: 14 * u,
                  background: `${accent}26`,
                  border: `1px solid ${accent}55`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: SANS,
                  fontWeight: 800,
                  fontSize: 20 * u,
                  color: accent,
                }}
              >
                {card.value ?? String(index + 1).padStart(2, "0")}
              </div>
              <div style={{ fontFamily: SANS, fontSize: 32 * u, fontWeight: 750, color: ink, letterSpacing: "-0.02em" }}>
                {card.title}
              </div>
              {card.body ? (
                <div style={{ fontFamily: SANS, fontSize: 24 * u, lineHeight: 1.4, color: `${ink}9C` }}>{card.body}</div>
              ) : null}
            </Reveal>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const StatLayout: React.FC<{ scene: MotionScene; spec: MotionSpec; u: number }> = ({ scene, spec, u }) => {
  const ink = spec.ink;
  const accent = scene.accent ?? spec.accent;
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const pop = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 14, stiffness: 100 } });
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: `0 ${120 * u}px`, textAlign: "center" }}>
      <Eyebrow text={scene.eyebrow} color={accent} u={u} />
      <div
        style={{
          marginTop: 18 * u,
          fontFamily: DISPLAY,
          fontSize: 240 * u,
          lineHeight: 0.9,
          letterSpacing: "-0.05em",
          color: ink,
          transform: `scale(${0.8 + 0.2 * clamp(pop)})`,
          opacity: clamp(pop),
          textShadow: `0 0 90px ${accent}44`,
        }}
      >
        {scene.stat?.value ?? scene.title}
      </div>
      <div style={{ marginTop: 22 * u, fontFamily: SANS, fontSize: 38 * u, fontWeight: 700, color: accent }}>
        {scene.stat?.label ?? scene.subtitle}
      </div>
      {scene.stat && scene.title !== scene.stat.value ? (
        <Reveal
          delay={20}
          distance={24}
          style={{ marginTop: 26 * u, maxWidth: 1000 * u, fontFamily: SANS, fontSize: 30 * u, lineHeight: 1.4, color: `${ink}AA` }}
        >
          {scene.title}
        </Reveal>
      ) : null}
    </AbsoluteFill>
  );
};

const QuoteLayout: React.FC<{ scene: MotionScene; spec: MotionSpec; u: number }> = ({ scene, spec, u }) => {
  const ink = spec.ink;
  const accent = scene.accent ?? spec.accent;
  return (
    <AbsoluteFill style={{ justifyContent: "center", padding: `0 ${140 * u}px` }}>
      <div style={{ fontFamily: DISPLAY, fontSize: 220 * u, lineHeight: 0.6, color: accent, opacity: 0.8 }}>"</div>
      <div style={{ marginTop: 20 * u }}>
        <Words text={scene.title} size={scene.title.length > 80 ? 58 * u : 76 * u} color={ink} delay={4} maxWidth={1500 * u} />
      </div>
      {scene.subtitle ? (
        <Reveal delay={24} distance={22} style={{ marginTop: 30 * u, display: "flex", alignItems: "center", gap: 16 * u }}>
          <span style={{ width: 52 * u, height: 2, background: accent }} />
          <span style={{ fontFamily: SANS, fontSize: 28 * u, fontWeight: 700, color: `${ink}C4` }}>{scene.subtitle}</span>
        </Reveal>
      ) : null}
    </AbsoluteFill>
  );
};

const CtasLayout: React.FC<{ scene: MotionScene; spec: MotionSpec; u: number }> = ({ scene, spec, u }) => {
  const ink = spec.ink;
  const accent = scene.accent ?? spec.accent;
  const reveal = useReveal(4, 44, 0.97);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: `0 ${110 * u}px` }}>
      <div
        style={{
          ...reveal,
          padding: `${58 * u}px ${64 * u}px`,
          borderRadius: 34 * u,
          border: `1px solid ${ink}20`,
          background: `linear-gradient(150deg, ${ink}14, ${ink}06)`,
          boxShadow: `0 40px ${140 * u}px ${accent}26`,
          textAlign: "center",
          maxWidth: 1300 * u,
        }}
      >
        <Words text={scene.title} size={scene.title.length > 30 ? 74 * u : 96 * u} color={ink} delay={10} align="center" />
        {scene.subtitle ? (
          <div style={{ marginTop: 22 * u, fontFamily: SANS, fontSize: 30 * u, lineHeight: 1.4, color: `${ink}A8` }}>{scene.subtitle}</div>
        ) : null}
        <Reveal
          delay={26}
          distance={20}
          style={{
            marginTop: 36 * u,
            display: "inline-flex",
            alignItems: "center",
            gap: 14 * u,
            padding: `${18 * u}px ${38 * u}px`,
            borderRadius: 999,
            background: accent,
            color: "#08090C",
            fontFamily: SANS,
            fontSize: 26 * u,
            fontWeight: 800,
          }}
        >
          {scene.bullets?.[0] ?? "Get started"}
          <span style={{ fontSize: 28 * u }}>→</span>
        </Reveal>
      </div>
    </AbsoluteFill>
  );
};

const OutroLayout: React.FC<{ scene: MotionScene; spec: MotionSpec; u: number }> = ({ scene, spec, u }) => {
  const ink = spec.ink;
  const accent = scene.accent ?? spec.accent;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 30 * u }}>
      <Reveal delay={2} distance={30} style={{ display: "flex", alignItems: "center", gap: 26 * u }}>
        <Mark color={ink} size={128 * u} />
        <Wordmark color={ink} height={96 * u} />
      </Reveal>
      {scene.title ? (
        <Words text={scene.title} size={40 * u} color={`${ink}C8`} delay={14} align="center" />
      ) : null}
      {scene.subtitle ? (
        <Reveal
          delay={20}
          distance={20}
          style={{ fontFamily: SANS, fontSize: 26 * u, letterSpacing: "0.12em", textTransform: "uppercase", color: accent }}
        >
          {scene.subtitle}
        </Reveal>
      ) : null}
    </AbsoluteFill>
  );
};

const GalleryLayout: React.FC<{ scene: MotionScene; spec: MotionSpec; u: number }> = ({ scene, spec, u }) => {
  const ink = spec.ink;
  const accent = scene.accent ?? spec.accent;
  return (
    <AbsoluteFill style={{ padding: `0 ${100 * u}px`, justifyContent: "center" }}>
      <Eyebrow text={scene.eyebrow} color={accent} u={u} />
      {scene.title ? (
        <div style={{ marginTop: 20 * u }}>
          <Words text={scene.title} size={scene.title.length > 40 ? 64 * u : 82 * u} color={ink} maxWidth={1400 * u} />
        </div>
      ) : null}
      <div style={{ marginTop: 34 * u, display: "flex", gap: 20 * u }}>
        {(scene.items?.length ? scene.items.map((item) => item.title) : scene.bullets ?? []).slice(0, 3).map((title, index) => (
          <Reveal
            key={`${title}-${index}`}
            delay={22 + index * 8}
            distance={34}
            style={{
              flex: 1,
              borderRadius: 24 * u,
              overflow: "hidden",
              border: `1px solid ${ink}20`,
              background: `${ink}08`,
              minHeight: 360 * u,
              display: "flex",
              alignItems: "flex-end",
              padding: 26 * u,
              fontFamily: SANS,
              fontSize: 26 * u,
              fontWeight: 700,
              color: ink,
            }}
          >
            {title}
          </Reveal>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const LAYOUTS: Record<
  MotionLayout,
  React.FC<{ scene: MotionScene; spec: MotionSpec; u: number }>
> = {
  logo: LogoLayout,
  hero: HeroLayout,
  statement: StatementLayout,
  features: FeaturesLayout,
  stat: StatLayout,
  quote: QuoteLayout,
  cta: CtasLayout,
  outro: OutroLayout,
  gallery: GalleryLayout,
};

const SceneFrame: React.FC<{ scene: MotionScene; spec: MotionSpec; index: number; total: number }> = ({
  scene,
  spec,
  index,
  total,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  const u = Math.min(width, height) / 1080;
  const Layout = LAYOUTS[scene.layout] ?? HeroLayout;
  const inFrames = Math.round(0.55 * fps);
  const outFrames = Math.round(0.42 * fps);

  const enter = clamp(frame / Math.max(1, inFrames));
  const exit = clamp((durationInFrames - frame) / Math.max(1, outFrames));
  const easedIn = Easing.out(Easing.cubic)(enter);
  const easedOut = Easing.in(Easing.cubic)(1 - exit);

  let opacity = Math.min(easedIn, exit > 0 ? 1 : 0);
  let transform = "";
  let clip = "";

  switch (scene.transition) {
    case "slide":
      transform = `translateX(${(1 - easedIn) * 8}%) translateX(${easedOut * -6}%)`;
      break;
    case "zoom":
      transform = `scale(${1.12 - 0.12 * easedIn + easedOut * 0.06})`;
      break;
    case "wipe":
      clip = `inset(0 ${Math.round((1 - Math.min(easedIn, exit)) * 100)}% 0 0)`;
      break;
    case "cut":
      opacity = 1;
      break;
    default:
      opacity = Math.min(easedIn, Math.max(0.001, exit));
  }

  return (
    <AbsoluteFill style={{ opacity, transform, clipPath: clip || undefined }}>
      <Backdrop scene={scene} spec={spec}>
        <Layout scene={scene} spec={spec} u={u} />
        {spec.brand ? (
          <div
            style={{
              position: "absolute",
              left: 70 * u,
              bottom: 54 * u,
              display: "flex",
              alignItems: "center",
              gap: 12 * u,
              opacity: 0.45,
            }}
          >
            <Mark color={spec.ink} size={30 * u} />
            <Wordmark color={spec.ink} height={20 * u} />
          </div>
        ) : null}
        <div
          style={{
            position: "absolute",
            right: 70 * u,
            bottom: 54 * u,
            fontFamily: SANS,
            fontSize: 18 * u,
            letterSpacing: "0.2em",
            color: `${spec.ink}66`,
          }}
        >
          {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </div>
      </Backdrop>
    </AbsoluteFill>
  );
};

export const OpenMotionVideo: React.FC<{ spec: MotionSpec }> = ({ spec }) => {
  const { fps } = useVideoConfig();
  const music = useMemo(() => {
    if (!spec.music) return null;
    if (/^(https?:|data:|file:)/i.test(spec.music) || /^[A-Za-z]:[\\/]/.test(spec.music)) return spec.music;
    return null;
  }, [spec.music]);

  let offset = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: spec.background }}>
      {spec.scenes.map((scene, index) => {
        const frames = Math.max(1, Math.round(scene.durationSec * fps));
        const from = offset;
        offset += frames;
        return (
          <Sequence key={index} from={from} durationInFrames={frames} name={`${scene.layout} ${index + 1}`}>
            <SceneFrame scene={scene} spec={spec} index={index} total={spec.scenes.length} />
          </Sequence>
        );
      })}
      {music ? <Audio src={music} volume={0.85} /> : null}
    </AbsoluteFill>
  );
};
