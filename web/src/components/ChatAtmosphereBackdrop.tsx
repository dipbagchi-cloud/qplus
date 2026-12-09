"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useTheme } from "next-themes";
import { useWorkspaceTheme } from "@/providers/WorkspaceThemeProvider";
import { cn } from "@opal/utils";

interface ParticleSpec {
  id: number;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  swayPx: number;
  opacity: number;
  blurPx: number;
  tint: "primary" | "accent" | "white";
}

interface RippleBurst {
  id: number;
  x: number;
  y: number;
}

// Deterministic pseudo-random particle set using golden-ratio dispersion
// so SSR and client hydration always match with zero flicker.
const PARTICLES: ParticleSpec[] = Array.from({ length: 44 }, (_, idx) => {
  const phi = 0.61803398875;
  const x = ((idx * phi * 100) % 96) + 2;
  const layer = idx % 3;
  const sizePx =
    layer === 0
      ? 5.5 + (idx % 3) * 1.4
      : layer === 1
        ? 3.5 + (idx % 2) * 1.2
        : 2.4;
  const durationSec =
    layer === 0
      ? 11 + (idx % 5) * 1.8
      : layer === 1
        ? 15 + (idx % 6) * 2.1
        : 21 + (idx % 5) * 2.5;
  const delaySec = -((idx * 1.73) % durationSec);
  const swayDir = idx % 2 === 0 ? 1 : -1;
  const swayPx = swayDir * (14 + (idx % 5) * 8);
  const opacity = layer === 0 ? 0.8 : layer === 1 ? 0.58 : 0.38;
  const blurPx = layer === 2 ? 1.2 : layer === 1 ? 0.3 : 0;
  const tint: ParticleSpec["tint"] =
    idx % 5 === 0 ? "accent" : idx % 3 === 0 ? "primary" : "white";

  return {
    id: idx,
    leftPct: Number(x.toFixed(2)),
    sizePx,
    durationSec,
    delaySec: Number(delaySec.toFixed(2)),
    swayPx,
    opacity,
    blurPx,
    tint,
  };
});

/**
 * High-FPS interactive Canvas renderer for physics-driven backgrounds
 * (`gravity-well`, `interactive-constellation`).
 * Listens passively to window pointermove/click inside the container bounds.
 */
function InteractivePhysicsCanvas({
  mode,
  vivid,
}: {
  mode: "gravity-well" | "interactive-constellation";
  vivid: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const count =
      mode === "interactive-constellation"
        ? vivid
          ? 56
          : 36
        : vivid
          ? 76
          : 44;

    const nodes = Array.from({ length: count }, (_, i) => ({
      x: ((i * 0.61803398875) % 1) * (width || 1200),
      y: ((i * 0.38196601125) % 1) * (height || 800),
      vx:
        mode === "interactive-constellation"
          ? (((i % 7) - 3) * 0.14) || 0.12
          : ((i % 5) - 2) * 0.12,
      vy:
        mode === "interactive-constellation"
          ? (((i % 5) - 2) * 0.14) || -0.1
          : -(0.35 + (i % 4) * 0.22), // antigravity rise
      r: mode === "interactive-constellation" ? 1.8 + (i % 3) * 0.7 : 1.8 + (i % 4) * 0.9,
      alpha: vivid ? 0.55 + (i % 4) * 0.1 : 0.35 + (i % 3) * 0.1,
      hueIdx: i % 3,
    }));

    const ptr = { x: -9999, y: -9999, active: false };
    const bursts: { x: number; y: number; r: number; alpha: number }[] = [];

    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        ptr.x = e.clientX - rect.left;
        ptr.y = e.clientY - rect.top;
        ptr.active = true;
      } else {
        ptr.active = false;
      }
    };

    const onClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        bursts.push({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          r: 8,
          alpha: 0.75,
        });
        // Radial impulse on nearby particles
        for (const n of nodes) {
          const dx = n.x - (e.clientX - rect.left);
          const dy = n.y - (e.clientY - rect.top);
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < 170) {
            const push = ((170 - dist) / 170) * 3.2;
            n.vx += (dx / dist) * push;
            n.vy += (dy / dist) * push;
          }
        }
      }
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("click", onClick, { passive: true });

    let rafId = 0;

    const palette = isDark
      ? [
          [147, 197, 253], // sky-300
          [165, 180, 252], // indigo-300
          [255, 255, 255], // pure snow white
        ]
      : [
          [52, 60, 237], // glean/qcore electric indigo
          [14, 165, 233], // sky-500
          [100, 116, 139], // slate-500
        ];

    const renderFrame = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i]!;
        b.r += 4.5;
        b.alpha *= 0.94;
        if (b.alpha < 0.03) {
          bursts.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.strokeStyle = isDark
          ? `rgba(147, 197, 253, ${b.alpha.toFixed(2)})`
          : `rgba(52, 60, 237, ${b.alpha.toFixed(2)})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      if (!prefersReduced) {
        for (const n of nodes) {
          if (ptr.active) {
            const dx = n.x - ptr.x;
            const dy = n.y - ptr.y;
            const dist = Math.hypot(dx, dy);
            const forceRadius = mode === "gravity-well" ? 135 : 150;
            if (dist > 1 && dist < forceRadius) {
              const force = ((forceRadius - dist) / forceRadius) * 0.55;
              if (mode === "gravity-well") {
                n.vx += (dx / dist) * force;
                n.vy += (dy / dist) * force;
              } else {
                // Soft cursor pull / swirl for constellation nodes
                n.vx += (-dx / dist) * force * 0.14;
                n.vy += (-dy / dist) * force * 0.14;
              }
            }
          }

          n.x += n.vx;
          n.y += n.vy;

          if (mode === "gravity-well") {
            n.vx *= 0.96;
            // Restore gentle upward antigravity terminal velocity
            n.vy = n.vy * 0.96 + -0.52 * 0.04;
            if (n.y < -12) {
              n.y = height + 12;
              n.x = Math.random() * width;
            }
            if (n.x < -12) n.x = width + 12;
            if (n.x > width + 12) n.x = -12;
          } else {
            n.vx = Math.max(-1.2, Math.min(1.2, n.vx * 0.995));
            n.vy = Math.max(-1.2, Math.min(1.2, n.vy * 0.995));
            if (n.x < 0 || n.x > width) n.vx *= -1;
            if (n.y < 0 || n.y > height) n.vy *= -1;
          }
        }
      }

      if (mode === "interactive-constellation") {
        const linkDist = 128;
        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i]!;
          for (let j = i + 1; j < nodes.length; j++) {
            const b = nodes[j]!;
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < linkDist) {
              const op = (1 - d / linkDist) * (vivid ? 0.24 : 0.14);
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.strokeStyle = isDark
                ? `rgba(147, 197, 253, ${op.toFixed(3)})`
                : `rgba(52, 60, 237, ${op.toFixed(3)})`;
              ctx.lineWidth = 0.9;
              ctx.stroke();
            }
          }
          if (ptr.active) {
            const pd = Math.hypot(a.x - ptr.x, a.y - ptr.y);
            if (pd < 165) {
              const op = (1 - pd / 165) * 0.42;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(ptr.x, ptr.y);
              ctx.strokeStyle = isDark
                ? `rgba(216, 253, 73, ${op.toFixed(3)})`
                : `rgba(52, 60, 237, ${op.toFixed(3)})`;
              ctx.lineWidth = 1.1;
              ctx.stroke();
            }
          }
        }
      }

      for (const n of nodes) {
        const rgb = palette[n.hueIdx]!;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${n.alpha})`;
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("click", onClick);
    };
  }, [mode, vivid, isDark]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[-1] overflow-hidden"
    >
      <canvas ref={canvasRef} className="h-full w-full block" />
    </div>
  );
}

/**
 * Interactive pointer-following Cursor Aurora Spotlight & Prism Parallax Backdrop
 */
function PointerReactiveCssBackdrop({
  mode,
  vivid,
}: {
  mode: "cursor-aurora" | "prism-bokeh" | "ripple-rings";
  vivid: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ripples, setRipples] = useState<RippleBurst[]>([]);
  const nextId = useRef(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const rx = ((e.clientX - rect.left) / rect.width) * 100;
      const ry = ((e.clientY - rect.top) / rect.height) * 100;
      const normX = (rx - 50) / 50;
      const normY = (ry - 50) / 50;
      el.style.setProperty("--ptr-x", `${rx.toFixed(2)}%`);
      el.style.setProperty("--ptr-y", `${ry.toFixed(2)}%`);
      el.style.setProperty("--tilt-x", `${(normX * 28).toFixed(1)}px`);
      el.style.setProperty("--tilt-y", `${(normY * 22).toFixed(1)}px`);
    };

    const onClick = (e: MouseEvent) => {
      if (mode !== "ripple-rings") return;
      const rect = el.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        const id = nextId.current++;
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        setRipples((prev) => [...prev.slice(-5), { id, x, y }]);
        window.setTimeout(() => {
          setRipples((prev) => prev.filter((item) => item.id !== id));
        }, 1400);
      }
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("click", onClick);
    };
  }, [mode]);

  if (mode === "cursor-aurora") {
    return (
      <div
        ref={containerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[-1] overflow-hidden"
        style={
          {
            "--ptr-x": "52%",
            "--ptr-y": "38%",
          } as React.CSSProperties
        }
      >
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: vivid ? 0.9 : 0.55,
            background:
              "radial-gradient(520px circle at var(--ptr-x) var(--ptr-y), rgba(52, 60, 237, 0.22), rgba(56, 189, 248, 0.14) 36%, rgba(216, 253, 73, 0.08) 62%, transparent 80%)",
          }}
        />
        <div
          className="qcore-atm-aurora absolute -bottom-1/3 left-[10%] h-[70%] w-[85%] rounded-full blur-3xl opacity-55"
          style={{
            background:
              "linear-gradient(120deg, rgba(109,40,217,0.14), rgba(56,189,248,0.14))",
          }}
        />
      </div>
    );
  }

  if (mode === "prism-bokeh") {
    return (
      <div
        ref={containerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[-1] overflow-hidden"
        style={
          {
            "--tilt-x": "0px",
            "--tilt-y": "0px",
          } as React.CSSProperties
        }
      >
        <div
          className="absolute top-[8%] left-[12%] h-80 w-80 rounded-full blur-2xl transition-transform duration-300 ease-out"
          style={{
            opacity: vivid ? 0.65 : 0.38,
            transform:
              "translate3d(var(--tilt-x), var(--tilt-y), 0)",
            background:
              "linear-gradient(135deg, rgba(52,60,237,0.28), rgba(236,72,153,0.2))",
          }}
        />
        <div
          className="absolute bottom-[10%] right-[10%] h-96 w-96 rounded-full blur-3xl transition-transform duration-500 ease-out"
          style={{
            opacity: vivid ? 0.6 : 0.35,
            transform:
              "translate3d(calc(var(--tilt-x) * -1.2), calc(var(--tilt-y) * -1.2), 0)",
            background:
              "linear-gradient(135deg, rgba(56,189,248,0.25), rgba(216,253,73,0.24))",
          }}
        />
        <div
          className="absolute top-[42%] left-[44%] h-64 w-64 rounded-full blur-2xl transition-transform duration-700 ease-out"
          style={{
            opacity: vivid ? 0.45 : 0.25,
            transform:
              "translate3d(calc(var(--tilt-x) * 0.6), calc(var(--tilt-y) * -0.7), 0)",
            background:
              "radial-gradient(circle, rgba(167,139,250,0.32), transparent 70%)",
          }}
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[-1] overflow-hidden"
    >
      {/* Ambient sonar focal ring */}
      <div
        className="qcore-atm-ripple"
        style={{
          left: "50%",
          top: "42%",
          width: 420,
          height: 420,
          animationIterationCount: "infinite",
          animationDuration: "5.5s",
          opacity: vivid ? 0.5 : 0.28,
        }}
      />
      {ripples.map((r) => (
        <span
          key={r.id}
          className="qcore-atm-ripple"
          style={{
            left: r.x,
            top: r.y,
            width: 260,
            height: 260,
          }}
        />
      ))}
    </div>
  );
}

export default function ChatAtmosphereBackdrop() {
  const { atmosphereEffect, effectIntensity } = useWorkspaceTheme();
  const vivid = effectIntensity === "vivid";

  if (atmosphereEffect === "none") {
    return null;
  }

  if (
    atmosphereEffect === "gravity-well" ||
    atmosphereEffect === "interactive-constellation"
  ) {
    return <InteractivePhysicsCanvas mode={atmosphereEffect} vivid={vivid} />;
  }

  if (
    atmosphereEffect === "cursor-aurora" ||
    atmosphereEffect === "prism-bokeh" ||
    atmosphereEffect === "ripple-rings"
  ) {
    return (
      <PointerReactiveCssBackdrop mode={atmosphereEffect} vivid={vivid} />
    );
  }

  if (atmosphereEffect === "matrix-rain") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[-1] overflow-hidden"
      >
        {PARTICLES.slice(0, vivid ? 36 : 22).map((p) => (
          <span
            key={p.id}
            className="qcore-atm-filament bg-gradient-to-b from-transparent via-[#343CED]/65 to-[#38BDF8]/80 dark:via-[#38BDF8]/75 dark:to-[#D8FD49]/85"
            style={
              {
                left: `${p.leftPct}%`,
                height: `${36 + (p.id % 5) * 18}px`,
                animationDuration: `${4.5 + (p.id % 6) * 0.9}s`,
                animationDelay: `${p.delaySec}s`,
                "--atm-opacity": vivid ? "0.7" : "0.42",
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    );
  }

  if (atmosphereEffect === "living-orbs") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[-1] overflow-hidden"
      >
        <motion.div
          animate={{ x: [0, 36, -18, 0], y: [0, 24, -14, 0], scale: [1, 1.1, 0.96, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-28 left-[10%] h-96 w-96 rounded-full bg-[#343CED]/14 dark:bg-[#4850F2]/20 blur-3xl"
        />
        <motion.div
          animate={{ x: [0, -32, 20, 0], y: [0, -24, 14, 0], scale: [1, 1.12, 0.95, 1] }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
          className="absolute bottom-[-12%] right-[12%] h-88 w-88 rounded-full bg-[#D8FD49]/26 dark:bg-[#D8FD49]/8 blur-3xl"
        />
      </div>
    );
  }

  if (atmosphereEffect === "aurora-ribbons") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[-1] overflow-hidden"
      >
        <div
          className="qcore-atm-aurora absolute -top-1/4 -left-[12%] h-[70%] w-[124%] rounded-full blur-3xl"
          style={{
            opacity: vivid ? 0.9 : 0.55,
            background:
              "linear-gradient(110deg, rgba(52,60,237,0.16) 0%, rgba(16,185,129,0.14) 38%, rgba(139,92,246,0.16) 72%, rgba(216,253,73,0.12) 100%)",
          }}
        />
        <div
          className="qcore-atm-aurora absolute -bottom-1/4 -right-[10%] h-[62%] w-[110%] rounded-full blur-3xl"
          style={{
            animationDelay: "-8s",
            opacity: vivid ? 0.85 : 0.5,
            background:
              "linear-gradient(250deg, rgba(56,189,248,0.16) 0%, rgba(52,60,237,0.14) 50%, rgba(236,72,153,0.12) 100%)",
          }}
        />
      </div>
    );
  }

  if (atmosphereEffect === "kinetic-grid") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[-1] overflow-hidden"
      >
        <div
          className="absolute inset-0 opacity-45 dark:opacity-35"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(52,60,237,0.065) 1px, transparent 1px), linear-gradient(to bottom, rgba(52,60,237,0.065) 1px, transparent 1px)",
            backgroundSize: "36px 36px",
            maskImage:
              "radial-gradient(circle at 50% 45%, black 35%, transparent 90%)",
            WebkitMaskImage:
              "radial-gradient(circle at 50% 45%, black 35%, transparent 90%)",
          }}
        />
        <div
          className="qcore-atm-grid-beam absolute inset-x-0 h-32"
          style={{
            background:
              "linear-gradient(180deg, transparent 0%, rgba(52,60,237,0.12) 50%, transparent 100%)",
          }}
        />
      </div>
    );
  }

  const isAntigravity =
    atmosphereEffect === "antigravity-snow" ||
    atmosphereEffect === "starfield-drift";
  const isFireflies = atmosphereEffect === "fireflies";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[-1] overflow-hidden"
    >
      <div
        className="absolute -top-24 left-[14%] h-80 w-80 rounded-full blur-3xl opacity-70"
        style={{
          background: isFireflies
            ? "rgba(216, 253, 73, 0.14)"
            : "rgba(56, 189, 248, 0.14)",
        }}
      />
      <div
        className="absolute bottom-[-10%] right-[12%] h-80 w-80 rounded-full blur-3xl opacity-65"
        style={{
          background: isFireflies
            ? "rgba(16, 185, 129, 0.12)"
            : "rgba(52, 60, 237, 0.12)",
        }}
      />

      {PARTICLES.slice(0, vivid ? 44 : 26).map((p) => {
        const animClass = isFireflies
          ? "qcore-atm-firefly"
          : isAntigravity
            ? "qcore-atm-antigravity"
            : "qcore-atm-fall";

        const colorClass = isFireflies
          ? p.tint === "accent"
            ? "bg-[#D8FD49] shadow-[0_0_12px_rgba(216,253,73,0.85)]"
            : "bg-[#34D399] shadow-[0_0_10px_rgba(52,211,153,0.75)]"
          : atmosphereEffect === "starfield-drift"
            ? p.tint === "accent"
              ? "bg-[#93C5FD] shadow-[0_0_8px_rgba(147,197,253,0.85)]"
              : "bg-[#343CED]/70 dark:bg-white shadow-[0_0_6px_rgba(255,255,255,0.8)]"
            : p.tint === "accent"
              ? "bg-[#38BDF8]/75 dark:bg-[#BAE6FD]/90 shadow-[0_0_10px_rgba(56,189,248,0.55)]"
              : p.tint === "primary"
                ? "bg-[#6366F1]/65 dark:bg-[#C7D2FE]/90 shadow-[0_0_8px_rgba(99,102,241,0.45)]"
                : "bg-[#94A3B8]/65 dark:bg-white/90 shadow-[0_0_8px_rgba(255,255,255,0.65)]";

        const sizeScale =
          atmosphereEffect === "starfield-drift" ? p.sizePx * 0.65 : p.sizePx;

        return (
          <span
            key={p.id}
            className={cn("qcore-atm-particle", animClass, colorClass)}
            style={
              {
                left: `${p.leftPct}%`,
                width: `${sizeScale}px`,
                height: `${sizeScale}px`,
                filter: p.blurPx > 0 ? `blur(${p.blurPx}px)` : undefined,
                animationDuration: `${p.durationSec}s`,
                animationDelay: `${p.delaySec}s`,
                "--atm-sway": `${p.swayPx}px`,
                "--atm-opacity": String(vivid ? p.opacity : p.opacity * 0.62),
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
