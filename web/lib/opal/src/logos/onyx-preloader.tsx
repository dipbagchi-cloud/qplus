import type { IconProps } from "@opal/types";
import { cn } from "@opal/utils";

export interface OnyxPreloaderProps extends IconProps {
  variant?: "auto" | "light" | "dark";
}

/**
 * Animated 3-block preloader icon derived from the 3-stratum Qplus+ / q.core
 * logo mark. Each block cascades smoothly in sequence via CSS keyframes.
 */
const SvgOnyxPreloader = ({
  size = 44,
  className,
  style,
  title = "Loading Qplus+",
  variant = "auto",
  ...rest
}: OnyxPreloaderProps) => {
  const baseFill =
    variant === "dark"
      ? "#272B3B"
      : variant === "light"
        ? "#DCDCD8"
        : undefined;

  const blockOneFill =
    variant === "dark"
      ? "#FAF9F5"
      : variant === "light"
        ? "#141414"
        : undefined;

  const blockTwoFill =
    variant === "dark"
      ? "#8B94FF"
      : variant === "light"
        ? "#343CED"
        : undefined;

  const blockThreeFill =
    variant === "dark"
      ? "#FAF9F5"
      : variant === "light"
        ? "#141414"
        : undefined;

  return (
    <span
      role="status"
      aria-label={title}
      className={cn(
        "inline-flex items-center justify-center shrink-0 select-none",
        className
      )}
      style={{ ...style, width: size, height: size }}
      {...(rest as React.HTMLAttributes<HTMLSpanElement>)}
    >
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full block"
        aria-hidden="true"
      >
        {/* Static muted 3-block logo silhouette */}
        <g
          className={cn(
            !baseFill && "fill-[#DCDCD8] dark:fill-[#272B3B]"
          )}
          fill={baseFill}
        >
          <path d="M15.95 3.35C16.55 2.94 17.26 2.72 17.99 2.72H31.25C32.16 2.72 32.53 3.88 31.78 4.4L19.82 12.75H5.48C4.57 12.75 4.2 11.59 4.95 11.07L15.95 3.35Z" />
          <path d="M18.42 14.22H31.25C32.16 14.22 32.53 15.38 31.78 15.9L19.82 24.25H5.48C4.57 24.25 4.2 23.09 4.95 22.57L16.82 14.28C17.29 14.24 17.85 14.22 18.42 14.22Z" />
          <path d="M18.42 25.72H27.15C28.04 25.72 28.4 26.86 27.67 27.38L18.18 34.04C17.6 34.45 16.9 34.67 16.18 34.67H5.48C4.57 34.67 4.2 33.51 4.95 32.99L16.75 24.75C17.23 25.38 17.79 25.72 18.42 25.72Z" />
        </g>

        {/* Block 1 — Top architectural stratum */}
        <path
          d="M15.95 3.35C16.55 2.94 17.26 2.72 17.99 2.72H31.25C32.16 2.72 32.53 3.88 31.78 4.4L19.82 12.75H5.48C4.57 12.75 4.2 11.59 4.95 11.07L15.95 3.35Z"
          fill={blockOneFill}
          className={cn(
            "qplus-preloader-block qplus-preloader-block-1",
            !blockOneFill && "fill-[#141414] dark:fill-[#FAF9F5]"
          )}
        />

        {/* Block 2 — Middle cobalt conduit stratum */}
        <path
          d="M18.42 14.22H31.25C32.16 14.22 32.53 15.38 31.78 15.9L19.82 24.25H5.48C4.57 24.25 4.2 23.09 4.95 22.57L16.82 14.28C17.29 14.24 17.85 14.22 18.42 14.22Z"
          fill={blockTwoFill}
          className={cn(
            "qplus-preloader-block qplus-preloader-block-2",
            !blockTwoFill && "fill-[#343CED] dark:fill-[#8B94FF]"
          )}
        />

        {/* Block 3 — Foundation stratum + "+" node */}
        <g className="qplus-preloader-block qplus-preloader-block-3">
          <path
            d="M18.42 25.72H27.15C28.04 25.72 28.4 26.86 27.67 27.38L18.18 34.04C17.6 34.45 16.9 34.67 16.18 34.67H5.48C4.57 34.67 4.2 33.51 4.95 32.99L16.75 24.75C17.23 25.38 17.79 25.72 18.42 25.72Z"
            fill={blockThreeFill}
            className={cn(
              !blockThreeFill && "fill-[#141414] dark:fill-[#FAF9F5]"
            )}
          />
          <path
            d="M30.5 27.2V33.2M27.5 30.2H33.5"
            stroke={blockTwoFill}
            className={cn(
              !blockTwoFill && "stroke-[#343CED] dark:stroke-[#8B94FF]"
            )}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </span>
  );
};

export default SvgOnyxPreloader;
