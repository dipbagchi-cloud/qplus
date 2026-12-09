"use client";

import React, { useState, useEffect } from "react";
import "./loading.css";
import { SvgOnyxPreloader } from "@opal/logos";
import { cn } from "@opal/utils";

interface LoadingAnimationProps {
  text?: string;
  size?: "text-sm" | "text-md";
}

export const LoadingAnimation: React.FC<LoadingAnimationProps> = ({
  text,
  size,
}) => {
  const [dots, setDots] = useState("...");

  useEffect(() => {
    const interval = setInterval(() => {
      setDots((prevDots) => {
        switch (prevDots) {
          case ".":
            return "..";
          case "..":
            return "...";
          case "...":
            return ".";
          default:
            return "...";
        }
      });
    }, 500);

    return () => clearInterval(interval);
  }, []);

  return (
    <span className="loading-animation inline-flex">
      <span className={cn("mx-auto inline-flex", size)}>
        {text === undefined ? "Thinking" : text}
        <span className="dots">{dots}</span>
      </span>
    </span>
  );
};

export const QCoreBlockLoader = ({ size = 36 }: { size?: number }) => {
  return (
    <div className="flex my-auto items-center justify-center">
      <SvgOnyxPreloader size={size} aria-label="grid-loading" />
    </div>
  );
};

export const ThreeDotsLoader = () => {
  return <QCoreBlockLoader size={36} />;
};
