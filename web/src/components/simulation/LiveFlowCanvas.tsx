"use client";

import React, { useEffect, useRef } from "react";
import { SimConfig, SimSnapshot, SimSourceNode } from "./simulationEngine";

interface LiveFlowCanvasProps {
  snapshot: SimSnapshot;
  sources: SimSourceNode[];
  config: SimConfig;
  activeModelLabel: string;
  queryPulseTrigger: number; // increment when user runs simulated live query
  activeQueryText?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  stage: "toGate" | "toCore" | "toWorkflow" | "feedback" | "userQuery";
  color: string;
  radius: number;
  dropped: boolean;
  targetY: number;
  alpha: number;
}

export default function LiveFlowCanvas({
  snapshot,
  sources,
  config,
  activeModelLabel,
  queryPulseTrigger,
  activeQueryText,
}: LiveFlowCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    snapshot,
    sources,
    config,
    activeModelLabel,
    activeQueryText,
  });
  useEffect(() => {
    stateRef.current = {
      snapshot,
      sources,
      config,
      activeModelLabel,
      activeQueryText,
    };
  }, [snapshot, sources, config, activeModelLabel, activeQueryText]);

  const particlesRef = useRef<Particle[]>([]);
  const lastQueryTriggerRef = useRef<number>(queryPulseTrigger);

  // Fire highlighted user query trace burst when user tests a query
  useEffect(() => {
    if (queryPulseTrigger === lastQueryTriggerRef.current) return;
    lastQueryTriggerRef.current = queryPulseTrigger;
    for (let i = 0; i < 12; i++) {
      particlesRef.current.push({
        x: 680 - i * 8,
        y: 255 + (Math.random() - 0.5) * 14,
        vx: -5.4,
        vy: (Math.random() - 0.5) * 0.8,
        stage: "userQuery",
        color: "#38BDF8",
        radius: 3.4,
        dropped: false,
        targetY: 165,
        alpha: 1,
      });
    }
  }, [queryPulseTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastDraw = 0;
    let phase = 0;

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      // Throttle canvas render to ~30fps so main UI stays ultra responsive
      if (now - lastDraw < 32) return;
      lastDraw = now;
      phase += 0.045;

      const W = 880;
      const H = 330;
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }

      const {
        snapshot: snap,
        sources: srcs,
        config: cfg,
        activeModelLabel: modelLbl,
        activeQueryText: qText,
      } = stateRef.current;

      const enabledSrcs = srcs.filter((s) => s.enabled).slice(0, 7);
      const gateX = 248;
      const coreX = 468;
      const coreY = 166;
      const outX = 690;

      // Spawn particles when running
      if (snap.running && particlesRef.current.length < 85) {
        const spawnCount = Math.max(
          1,
          Math.round((cfg.levers.gain / 10) * Math.max(1, enabledSrcs.length) * 0.45)
        );
        for (let i = 0; i < spawnCount; i++) {
          if (enabledSrcs.length === 0) break;
          const idx = Math.floor(Math.random() * enabledSrcs.length);
          const src = enabledSrcs[idx]!;
          const srcY = 58 + (idx * 220) / Math.max(1, enabledSrcs.length - 1 || 1);
          const blocked = Math.random() * 100 > snap.noisePassPct;
          particlesRef.current.push({
            x: 132,
            y: enabledSrcs.length === 1 ? 166 : srcY,
            vx: 2.8 + (cfg.levers.gain / 10) * 1.9,
            vy: ((coreY - (enabledSrcs.length === 1 ? 166 : srcY)) / 95) + (Math.random() - 0.5) * 0.4,
            stage: "toGate",
            color: src.isReal ? "#60A5FA" : "#F472B6",
            radius: src.boost > 1 ? 3.2 : 2.3,
            dropped: blocked,
            targetY: 70 + Math.random() * 190,
            alpha: 0.95,
          });
        }
        if (cfg.feedbackLoop && Math.random() < 0.25 + cfg.levers.humanReview / 30) {
          particlesRef.current.push({
            x: 660,
            y: 262,
            vx: -2.4,
            vy: -1.1,
            stage: "feedback",
            color: "#34D399",
            radius: 2.5,
            dropped: false,
            targetY: coreY,
            alpha: 0.9,
          });
        }
      }

      // Clear background
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#070B18");
      bg.addColorStop(0.5, "#0B1126");
      bg.addColorStop(1, "#070A16");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle neural grid dots
      ctx.fillStyle = "rgba(148, 163, 184, 0.08)";
      for (let gx = 28; gx < W; gx += 36) {
        for (let gy = 22; gy < H; gy += 36) {
          ctx.fillRect(gx, gy, 1.5, 1.5);
        }
      }

      // Draw column headers
      ctx.font = "600 10px Inter, system-ui, sans-serif";
      ctx.fillStyle = "rgba(148, 163, 184, 0.85)";
      ctx.fillText("LIVE SOURCES & MCP", 20, 24);
      ctx.fillText("NOISE + ACL GATE", gateX - 42, 24);
      ctx.fillText("Q.CORE HYBRID + EKG", coreX - 58, 24);
      ctx.fillText("AGENTS & END USERS", outX - 10, 24);

      // Draw connector rails + source nodes on left
      enabledSrcs.forEach((src, i) => {
        const y =
          enabledSrcs.length === 1
            ? coreY
            : 58 + (i * 212) / (enabledSrcs.length - 1);

        ctx.strokeStyle = src.isReal
          ? "rgba(96, 165, 250, 0.22)"
          : "rgba(244, 114, 182, 0.18)";
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(132, y);
        ctx.bezierCurveTo(185, y, 200, coreY + (y - coreY) * 0.4, gateX, coreY + (y - coreY) * 0.55);
        ctx.stroke();

        // Source pill
        ctx.fillStyle = src.isReal ? "rgba(30, 58, 138, 0.55)" : "rgba(80, 24, 66, 0.45)";
        ctx.strokeStyle = src.isReal ? "#60A5FA" : "#F472B6";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(18, y - 12, 114, 24, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = src.isReal ? "#93C5FD" : "#FBCFE8";
        ctx.font = "600 10.5px Inter, system-ui, sans-serif";
        const shortName =
          src.label.length > 13 ? src.label.slice(0, 12) + "…" : src.label;
        ctx.fillText(shortName, 28, y + 3.5);
      });

      // Draw Gate -> Core guide lines
      ctx.strokeStyle = "rgba(167, 139, 250, 0.22)";
      ctx.beginPath();
      ctx.moveTo(gateX, 65);
      ctx.lineTo(coreX - 66, coreY);
      ctx.moveTo(gateX, 265);
      ctx.lineTo(coreX - 66, coreY);
      ctx.stroke();

      // Draw Noise Gate pillar
      const gateHeight = 216;
      const gateTop = 58;
      ctx.fillStyle = "rgba(236, 72, 153, 0.10)";
      ctx.strokeStyle = "#EC4899";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(gateX - 8, gateTop, 16, gateHeight, 8);
      ctx.fill();
      ctx.stroke();

      const activeGateFill = Math.max(18, (cfg.levers.noiseGate / 10) * (gateHeight - 8));
      const gateGrad = ctx.createLinearGradient(0, gateTop + gateHeight, 0, gateTop);
      gateGrad.addColorStop(0, "#EC4899");
      gateGrad.addColorStop(1, "#8B5CF6");
      ctx.fillStyle = gateGrad;
      ctx.beginPath();
      ctx.roundRect(
        gateX - 4,
        gateTop + gateHeight - activeGateFill - 4,
        8,
        activeGateFill,
        4
      );
      ctx.fill();

      ctx.fillStyle = "#F9A8D4";
      ctx.font = "700 10px Inter, system-ui, sans-serif";
      ctx.fillText(`${snap.noisePassPct}% pass`, gateX - 22, gateTop + gateHeight + 16);

      // Draw Feedback Loop arc (Bottom/Top dashed arc)
      if (cfg.feedbackLoop) {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.lineDashOffset = -phase * 14;
        ctx.strokeStyle = "rgba(52, 211, 153, 0.6)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(outX - 10, 276);
        ctx.quadraticCurveTo(coreX + 45, 324, coreX, coreY + 72);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = "#6EE7B7";
        ctx.font = "600 10px Inter, system-ui, sans-serif";
        ctx.fillText(
          `HITL FEEDBACK ×${snap.feedbackMultiplier.toFixed(2)}`,
          coreX + 36,
          308
        );
      }

      // Draw Q.Core Center Halo + Constellation Nodes
      const haloGrad = ctx.createRadialGradient(coreX, coreY, 12, coreX, coreY, 92);
      haloGrad.addColorStop(0, "rgba(66, 133, 244, 0.34)");
      haloGrad.addColorStop(0.55, "rgba(155, 114, 203, 0.2)");
      haloGrad.addColorStop(1, "rgba(7, 11, 24, 0)");
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(coreX, coreY, 92, 0, Math.PI * 2);
      ctx.fill();

      // Orbit ring
      ctx.strokeStyle = "rgba(139, 92, 246, 0.45)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(coreX, coreY, 66 + Math.sin(phase) * 2, 0, Math.PI * 2);
      ctx.stroke();

      // EKG Constellation nodes inside ring
      const nodeCount = 7;
      const nodes: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < nodeCount; i++) {
        const ang = phase * 0.25 + (i * Math.PI * 2) / nodeCount;
        const dist = 34 + (i % 2) * 18;
        nodes.push({
          x: coreX + Math.cos(ang) * dist,
          y: coreY + Math.sin(ang) * dist,
        });
      }
      ctx.strokeStyle = "rgba(96, 165, 250, 0.35)";
      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]!;
        const b = nodes[(i + 2) % nodes.length]!;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      nodes.forEach((n, idx) => {
        ctx.fillStyle = idx % 2 === 0 ? "#60A5FA" : "#F472B6";
        ctx.beginPath();
        ctx.arc(n.x, n.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Center Core label pill
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.strokeStyle = "rgba(167, 139, 250, 0.6)";
      ctx.beginPath();
      ctx.roundRect(coreX - 54, coreY - 22, 108, 44, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 13px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${snap.entities.toLocaleString()} EKG`, coreX, coreY - 2);
      ctx.fillStyle = "#93C5FD";
      ctx.font = "500 9.5px Inter, system-ui, sans-serif";
      ctx.fillText(
        modelLbl.length > 18 ? modelLbl.slice(0, 17) + "…" : modelLbl,
        coreX,
        coreY + 13
      );
      ctx.textAlign = "left";

      // Draw Right Department / Agent Workflow Bars
      snap.departments.forEach((dept, idx) => {
        const dy = 56 + idx * 44;
        ctx.strokeStyle = "rgba(52, 211, 153, 0.22)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(coreX + 68, coreY);
        ctx.bezierCurveTo(
          coreX + 125,
          coreY + (dy - coreY) * 0.4,
          outX - 40,
          dy,
          outX,
          dy
        );
        ctx.stroke();

        // Workflow bar container
        ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
        ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
        ctx.beginPath();
        ctx.roundRect(outX, dy - 13, 168, 28, 9);
        ctx.fill();
        ctx.stroke();

        // Progress fill
        const fillW = Math.max(8, (dept.progress / 100) * 160);
        const barGrad = ctx.createLinearGradient(outX, 0, outX + 160, 0);
        barGrad.addColorStop(0, "rgba(66, 133, 244, 0.45)");
        barGrad.addColorStop(1, "rgba(52, 168, 83, 0.55)");
        ctx.fillStyle = barGrad;
        ctx.beginPath();
        ctx.roundRect(outX + 4, dy - 9, fillW, 20, 6);
        ctx.fill();

        ctx.fillStyle = "#F8FAFC";
        ctx.font = "600 10.5px Inter, system-ui, sans-serif";
        ctx.fillText(dept.label, outX + 10, dy + 4);
        ctx.fillStyle = "#A7F3D0";
        ctx.font = "700 10px Inter, system-ui, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(`${dept.progress}%`, outX + 160, dy + 4);
        ctx.textAlign = "left";
      });

      // Active Query Banner inside canvas when user tests a query
      if (qText) {
        ctx.fillStyle = "rgba(14, 165, 233, 0.16)";
        ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
        ctx.beginPath();
        ctx.roundRect(outX, 274, 168, 34, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#BAE6FD";
        ctx.font = "600 9.5px Inter, system-ui, sans-serif";
        ctx.fillText("LIVE USER TRACE", outX + 10, 287);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "500 9.5px Inter, system-ui, sans-serif";
        ctx.fillText(
          qText.length > 24 ? qText.slice(0, 23) + "…" : qText,
          outX + 10,
          300
        );
      }

      // Advance & draw particles
      const alive: Particle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;

        if (p.stage === "toGate" && p.x >= gateX) {
          if (p.dropped) {
            p.vy = 2.6;
            p.vx = 0.2;
            p.color = "#64748B";
            p.alpha -= 0.12;
          } else {
            p.stage = "toCore";
            p.vy = (coreY - p.y) / 48;
            p.color = "#A78BFA";
          }
        } else if (p.stage === "toCore" && p.x >= coreX) {
          p.stage = "toWorkflow";
          const deptIdx = Math.floor(Math.random() * snap.departments.length);
          const dy = 56 + deptIdx * 44;
          p.targetY = dy;
          p.vy = (dy - p.y) / 55;
          p.color = "#34D399";
        } else if (p.stage === "toWorkflow" && p.x >= outX) {
          p.alpha = 0;
        } else if (p.stage === "feedback") {
          p.y = coreY + 72 + Math.sin(((p.x - coreX) / 210) * Math.PI) * 52;
          if (p.x <= coreX) p.alpha = 0;
        } else if (p.stage === "userQuery") {
          p.y += (coreY - p.y) * 0.08;
          if (p.x <= gateX) p.alpha = 0;
        }

        if (p.alpha > 0.05 && p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H) {
          ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          alive.push(p);
        }
      }
      particlesRef.current = alive;
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#1E293B] bg-[#070B18] shadow-[0_18px_40px_-16px_rgba(15,23,42,0.55)]">
      <canvas
        ref={canvasRef}
        className="w-full h-auto block aspect-[880/330]"
      />
    </div>
  );
}
