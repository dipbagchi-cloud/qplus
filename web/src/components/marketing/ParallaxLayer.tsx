"use client";

import React, { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { useMarketingScrollContainer } from "@/components/marketing/GleanSiteShell";

interface ParallaxLayerProps {
  children: React.ReactNode;
  yRange?: [number, number];
  scaleRange?: [number, number];
  opacityRange?: [number, number];
  className?: string;
}

/**
 * Smooth GPU-accelerated parallax wrapper bound to GleanSiteShell's scroll container.
 */
export default function ParallaxLayer({
  children,
  yRange = [24, -24],
  scaleRange,
  opacityRange,
  className,
}: ParallaxLayerProps) {
  const targetRef = useRef<HTMLDivElement>(null);
  const containerRef = useMarketingScrollContainer();

  const { scrollYProgress } = useScroll({
    ...(containerRef ? { container: containerRef } : {}),
    target: targetRef,
    offset: ["start end", "end start"],
  });

  const y = useTransform(scrollYProgress, [0, 1], yRange);
  const scale = useTransform(
    scrollYProgress,
    [0, 1],
    scaleRange ?? [1, 1]
  );
  const opacity = useTransform(
    scrollYProgress,
    [0, 0.2, 0.85, 1],
    opacityRange
      ? [opacityRange[0], 1, 1, opacityRange[1]]
      : [1, 1, 1, 1]
  );

  return (
    <div ref={targetRef} className={className}>
      <motion.div style={{ y, scale, opacity }} className="will-change-transform">
        {children}
      </motion.div>
    </div>
  );
}
