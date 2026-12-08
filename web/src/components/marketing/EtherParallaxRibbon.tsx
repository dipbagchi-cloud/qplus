"use client";

import React, { useRef, useState } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { useMarketingScrollContainer } from "@/components/marketing/GleanSiteShell";

/**
 * Ether.dev-inspired continuous living silk waves, micro-dot texture,
 * and scroll-linked parallax backdrop.
 */
export default function EtherParallaxRibbon({
  variant = "cobalt",
}: {
  variant?: "cobalt" | "dark";
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useMarketingScrollContainer();
  const [pointer, setPointer] = useState({ x: 50, y: 35 });

  const { scrollYProgress } = useScroll({
    ...(containerRef ? { container: containerRef } : {}),
    target: wrapperRef,
    offset: ["start start", "end start"],
  });

  const waveBackY = useTransform(scrollYProgress, [0, 1], [0, 110]);
  const waveMidY = useTransform(scrollYProgress, [0, 1], [0, -70]);
  const dotGridY = useTransform(scrollYProgress, [0, 1], [0, 48]);
  const glowScale = useTransform(scrollYProgress, [0, 1], [1, 1.14]);

  const isCobalt = variant === "cobalt";

  return (
    <div
      ref={wrapperRef}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        setPointer({
          x: Math.round(((e.clientX - rect.left) / rect.width) * 100),
          y: Math.round(((e.clientY - rect.top) / rect.height) * 100),
        });
      }}
      aria-hidden="true"
      className="pointer-events-auto absolute inset-0 overflow-hidden"
    >
      {/* Base Silk Wash */}
      <div
        className="absolute inset-0"
        style={{
          background: isCobalt
            ? "linear-gradient(155deg, #0D1638 0%, #1D3476 42%, #343CED 76%, #131B45 100%)"
            : "linear-gradient(155deg, #0A0B10 0%, #121526 55%, #0D0F18 100%)",
        }}
      />

      {/* Interactive Pointer-Tracking Luminous Spotlight */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          background: `radial-gradient(520px circle at ${pointer.x}% ${pointer.y}%, rgba(216, 253, 73, 0.14), rgba(143, 162, 255, 0.12) 38%, transparent 70%)`,
        }}
      />

      {/* Continuous Living Silk Ribbons + Scroll Parallax */}
      <motion.div
        style={{ y: waveBackY, scale: glowScale }}
        className="pointer-events-none absolute -inset-x-16 -top-12 w-[122%] h-[122%] opacity-85 will-change-transform"
      >
        <motion.svg
          viewBox="0 0 1440 720"
          preserveAspectRatio="none"
          className="w-full h-full"
          animate={{ x: [0, 32, -22, 0], y: [0, -14, 10, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        >
          <defs>
            <linearGradient id="ether-silk-1" x1="0%" y1="0%" x2="100%" y2="35%">
              <stop offset="0%" stopColor="#8AA8FF" stopOpacity="0.34" />
              <stop offset="48%" stopColor="#E4ECFF" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#343CED" stopOpacity="0.18" />
            </linearGradient>
            <linearGradient id="ether-silk-2" x1="15%" y1="0%" x2="90%" y2="75%">
              <stop offset="0%" stopColor="#343CED" stopOpacity="0.18" />
              <stop offset="52%" stopColor="#9DB7FF" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#D8FD49" stopOpacity="0.22" />
            </linearGradient>
            <filter id="ether-silk-blur">
              <feGaussianBlur stdDeviation="22" />
            </filter>
          </defs>

          <path
            d="M-80 175 C 310 65, 620 265, 1520 105 L 1520 295 C 780 415, 380 205, -80 325 Z"
            fill="url(#ether-silk-1)"
            filter="url(#ether-silk-blur)"
          />
          <path
            d="M-80 405 C 360 305, 900 545, 1520 345 L 1520 535 C 920 655, 420 435, -80 575 Z"
            fill="url(#ether-silk-2)"
            filter="url(#ether-silk-blur)"
          />
        </motion.svg>
      </motion.div>

      {/* Secondary Breathing Glow Horizon Orbs */}
      <motion.div
        style={{ y: waveMidY }}
        animate={{ scale: [1, 1.12, 1], x: [0, -24, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute top-[14%] -right-24 h-[440px] w-[440px] rounded-full bg-[#D8FD49]/22 blur-3xl will-change-transform"
      />
      <motion.div
        style={{ y: waveBackY }}
        animate={{ scale: [1.05, 0.95, 1.05], x: [0, 20, 0] }}
        transition={{ duration: 13, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute bottom-[-12%] -left-20 h-[400px] w-[400px] rounded-full bg-[#7591FF]/32 blur-3xl will-change-transform"
      />

      {/* Architectural Micro-Dot Matrix Overlay */}
      <motion.div
        style={{
          y: dotGridY,
          backgroundImage:
            "radial-gradient(circle, rgba(255, 255, 255, 0.25) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
        className="pointer-events-none absolute -inset-12 opacity-40 will-change-transform"
      />
    </div>
  );
}
