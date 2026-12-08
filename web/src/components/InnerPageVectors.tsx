"use client";

import React from "react";
import { motion } from "motion/react";

/**
 * Rich animated vector illustration for Notebook Workspace hero canvas.
 */
export function VectorNotebookHero({ className = "h-24 w-40" }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 130" className={className} fill="none">
      <defs>
        <linearGradient id="nb-card-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#343CED" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>

      {/* Soft Aura Rings */}
      <motion.circle
        cx="120"
        cy="65"
        r="52"
        stroke="#343CED"
        strokeOpacity="0.18"
        strokeWidth="1.5"
        strokeDasharray="6 6"
        animate={{ rotate: 360 }}
        transition={{ duration: 28, repeat: Infinity, ease: "linear" }}
        style={{ transformOrigin: "120px 65px" }}
      />

      {/* Floating Left Document Sheet */}
      <motion.g
        animate={{ y: [0, -5, 0] }}
        transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
      >
        <rect x="20" y="34" width="66" height="62" rx="14" fill="#FFFFFF" stroke="#343CED" strokeOpacity="0.28" strokeWidth="1.5" />
        <rect x="30" y="46" width="32" height="6" rx="3" fill="#343CED" fillOpacity="0.85" />
        <rect x="30" y="58" width="46" height="4" rx="2" fill="#9CA3AF" fillOpacity="0.45" />
        <rect x="30" y="68" width="40" height="4" rx="2" fill="#9CA3AF" fillOpacity="0.45" />
        <rect x="30" y="78" width="26" height="6" rx="3" fill="#D8FD49" />
      </motion.g>

      {/* Center Core AI Prism */}
      <motion.g
        animate={{ scale: [1, 1.05, 1] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "120px 65px" }}
      >
        <rect x="92" y="37" width="56" height="56" rx="18" fill="url(#nb-card-grad)" />
        <path
          d="M120 49 L124 61 L136 65 L124 69 L120 81 L116 69 L104 65 L116 61 Z"
          fill="#D8FD49"
        />
      </motion.g>

      {/* Floating Right Insight Wave Card */}
      <motion.g
        animate={{ y: [0, 5, 0] }}
        transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
      >
        <rect x="154" y="30" width="68" height="68" rx="14" fill="#0B0B14" stroke="#D8FD49" strokeOpacity="0.65" strokeWidth="1.5" />
        <path
          d="M164 72 C172 52, 182 82, 192 56 C199 42, 206 66, 212 52"
          stroke="#D8FD49"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="192" cy="56" r="3.5" fill="#343CED" stroke="#FFFFFF" strokeWidth="1.5" />
        <rect x="164" y="82" width="46" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.25" />
      </motion.g>

      {/* Orbiting Connector Dots */}
      <motion.circle
        cx="86"
        cy="65"
        r="3.5"
        fill="#D8FD49"
        stroke="#0A0A0A"
        strokeWidth="1"
        initial={{ cx: 86, cy: 65 }}
        animate={{ cx: [86, 120, 154], cy: [65, 65, 65] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
      />
    </svg>
  );
}

/**
 * Dynamic rich vector artwork for Admin Control Plane sections.
 */
export function VectorAdminControlPlane({
  domain,
  className = "h-28 w-52",
}: {
  domain: "models" | "connectors" | "users" | "agents" | "telemetry";
  className?: string;
}) {
  const accentMap = {
    models: { primary: "#343CED", secondary: "#D8FD49", label: "LLM Router" },
    connectors: { primary: "#0B875B", secondary: "#D8FD49", label: "Sync Pipeline" },
    users: { primary: "#6366F1", secondary: "#D8FD49", label: "ACL Mesh" },
    agents: { primary: "#343CED", secondary: "#38BDF8", label: "Agent Matrix" },
    telemetry: { primary: "#343CED", secondary: "#F59E0B", label: "FinOps Yield" },
  };
  const cfg = accentMap[domain];

  return (
    <svg viewBox="0 0 260 130" className={className} fill="none">
      {/* Isometric Floating Grid Base */}
      <path
        d="M25 88 L130 120 L235 88 L130 56 Z"
        fill={cfg.primary}
        fillOpacity="0.14"
        stroke={cfg.primary}
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />
      <path
        d="M55 88 L130 110 L205 88 L130 66 Z"
        stroke="#FFFFFF"
        strokeOpacity="0.18"
        strokeWidth="1"
        strokeDasharray="4 4"
      />

      {/* Vertical Energy Beams */}
      <line x1="78" y1="36" x2="78" y2="86" stroke={cfg.primary} strokeOpacity="0.45" strokeWidth="1.5" />
      <line x1="130" y1="22" x2="130" y2="94" stroke={cfg.secondary} strokeOpacity="0.65" strokeWidth="2" />
      <line x1="182" y1="38" x2="182" y2="86" stroke={cfg.primary} strokeOpacity="0.45" strokeWidth="1.5" />

      {/* Left Floating Tile */}
      <motion.g
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
      >
        <rect x="44" y="22" width="66" height="34" rx="10" fill="#0B0B14" stroke={cfg.primary} strokeWidth="1.5" />
        <circle cx="58" cy="39" r="5" fill={cfg.secondary} />
        <rect x="68" y="34" width="32" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.85" />
        <rect x="68" y="42" width="22" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.4" />
      </motion.g>

      {/* Center Core Control Node */}
      <motion.g
        animate={{ y: [0, 5, 0] }}
        transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
      >
        <rect x="102" y="10" width="56" height="36" rx="12" fill={cfg.primary} />
        <text
          x="130"
          y="31"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="10"
          fontWeight="800"
        >
          {cfg.label}
        </text>
      </motion.g>

      {/* Right Telemetry Node */}
      <motion.g
        animate={{ y: [0, -4, 0] }}
        transition={{ duration: 3.2, delay: 0.4, repeat: Infinity, ease: "easeInOut" }}
      >
        <rect x="158" y="26" width="66" height="34" rx="10" fill="#FFFFFF" stroke={cfg.primary} strokeOpacity="0.3" strokeWidth="1.5" />
        <path
          d="M168 48 L178 39 L188 44 L199 34 L212 39"
          stroke={cfg.primary}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="199" cy="34" r="3" fill={cfg.secondary} stroke="#0A0A0A" strokeWidth="1" />
      </motion.g>

      {/* Moving Data Packet */}
      <motion.circle
        cx="78"
        cy="39"
        r="3.5"
        fill={cfg.secondary}
        initial={{ cx: 78, cy: 39 }}
        animate={{ cx: [78, 130, 182], cy: [39, 28, 43] }}
        transition={{ duration: 2.1, repeat: Infinity, ease: "easeInOut" }}
      />
    </svg>
  );
}

/**
 * Floating modular dials & layers vector artwork for Settings pages.
 */
export function VectorSettingsCraft({ className = "h-20 w-36" }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 100" className={className} fill="none">
      <motion.rect
        x="14"
        y="22"
        width="68"
        height="56"
        rx="14"
        fill="#0B0B14"
        stroke="#343CED"
        strokeWidth="1.5"
        animate={{ y: [22, 18, 22] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />
      <rect x="26" y="36" width="44" height="5" rx="2.5" fill="#FFFFFF" fillOpacity="0.2" />
      <motion.circle
        cx="46"
        cy="38.5"
        r="6"
        fill="#D8FD49"
        initial={{ cx: 46 }}
        animate={{ cx: [34, 58, 34] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
      />
      <rect x="26" y="56" width="44" height="5" rx="2.5" fill="#FFFFFF" fillOpacity="0.2" />
      <circle cx="56" cy="58.5" r="6" fill="#343CED" stroke="#FFFFFF" strokeWidth="1.5" />

      <motion.g
        animate={{ rotate: [0, 360] }}
        transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
        style={{ transformOrigin: "130px 50px" }}
      >
        <circle cx="130" cy="50" r="28" stroke="#343CED" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="5 5" />
        <circle cx="130" cy="22" r="4" fill="#D8FD49" stroke="#0A0A0A" strokeWidth="1" />
      </motion.g>
      <circle cx="130" cy="50" r="14" fill="#343CED" />
      <circle cx="130" cy="50" r="5" fill="#D8FD49" />
    </svg>
  );
}
