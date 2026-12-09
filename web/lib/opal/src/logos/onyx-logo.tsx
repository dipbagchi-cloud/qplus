import type { IconProps } from "@opal/types";
import { cn } from "@opal/utils";

export interface OnyxLogoProps extends IconProps {
  variant?: "auto" | "light" | "dark";
}

function GeometricStackPaths({
  primaryFill,
  accentFill,
  baseFill,
}: {
  primaryFill: string;
  accentFill: string;
  baseFill: string;
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full block"
      aria-hidden="true"
    >
      {/* Ether-inspired precision 3-tier sheared architectural monogram */}
      <path
        d="M15.4 3.5C16.05 3.05 16.82 2.8 17.62 2.8H31.8C32.78 2.8 33.18 4.04 32.38 4.6L19.45 13.72H31.8C32.78 13.72 33.18 14.96 32.38 15.52L19.45 24.64H31.8C32.78 24.64 33.18 25.88 32.38 26.44L20.1 34.72C19.45 35.16 18.68 35.4 17.88 35.4H4.2C3.22 35.4 2.82 34.16 3.62 33.6L16.55 24.48H4.2C3.22 24.48 2.82 23.24 3.62 22.68L16.55 13.56H4.2C3.22 13.56 2.82 12.32 3.62 11.76L15.4 3.5Z"
        fill="none"
      />
      {/* Top stratum */}
      <path
        d="M15.95 3.35C16.55 2.94 17.26 2.72 17.99 2.72H31.25C32.16 2.72 32.53 3.88 31.78 4.4L19.82 12.75H5.48C4.57 12.75 4.2 11.59 4.95 11.07L15.95 3.35Z"
        fill={primaryFill}
      />
      {/* Middle electric conduit stratum */}
      <path
        d="M18.42 14.22H31.25C32.16 14.22 32.53 15.38 31.78 15.9L19.82 24.25H5.48C4.57 24.25 4.2 23.09 4.95 22.57L16.82 14.28C17.29 14.24 17.85 14.22 18.42 14.22Z"
        fill={accentFill}
      />
      {/* Bottom foundation stratum */}
      <path
        d="M18.42 25.72H27.15C28.04 25.72 28.4 26.86 27.67 27.38L18.18 34.04C17.6 34.45 16.9 34.67 16.18 34.67H5.48C4.57 34.67 4.2 33.51 4.95 32.99L16.75 24.75C17.23 25.38 17.79 25.72 18.42 25.72Z"
        fill={baseFill}
      />
      {/* Precision "+" node accent */}
      <path
        d="M30.5 27.2V33.2M27.5 30.2H33.5"
        stroke={accentFill}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

const SvgOnyxLogo = ({
  size,
  className,
  style,
  title,
  variant = "auto",
  ...rest
}: OnyxLogoProps) => {
  const hasExplicitUtilitySize = Boolean(
    className && /\b(w|h|size)-/.test(className)
  );
  const resolvedPx = size ?? (hasExplicitUtilitySize ? undefined : 16);

  const wrapperStyle =
    resolvedPx != null
      ? { ...style, width: resolvedPx, height: resolvedPx }
      : style;

  return (
    <span
      role="img"
      aria-label={title ?? "q.core"}
      className={cn(
        "inline-flex items-center justify-center shrink-0 select-none align-middle",
        className
      )}
      style={wrapperStyle as React.CSSProperties}
      {...(rest as React.HTMLAttributes<HTMLSpanElement>)}
    >
      {variant === "dark" ? (
        <GeometricStackPaths
          primaryFill="#FAF9F5"
          accentFill="#8B94FF"
          baseFill="#D6D3C9"
        />
      ) : variant === "light" ? (
        <GeometricStackPaths
          primaryFill="#141414"
          accentFill="#343CED"
          baseFill="#141414"
        />
      ) : (
        <>
          <span className="w-full h-full block dark:hidden">
            <GeometricStackPaths
              primaryFill="#141414"
              accentFill="#343CED"
              baseFill="#141414"
            />
          </span>
          <span className="w-full h-full hidden dark:block">
            <GeometricStackPaths
              primaryFill="#FAF9F5"
              accentFill="#8B94FF"
              baseFill="#D6D3C9"
            />
          </span>
        </>
      )}
    </span>
  );
};

export default SvgOnyxLogo;
