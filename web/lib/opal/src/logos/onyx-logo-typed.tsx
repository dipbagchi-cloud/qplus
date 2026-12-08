import SvgOnyxLogo from "@opal/logos/onyx-logo";
import { cn } from "@opal/utils";

interface OnyxLogoTypedProps {
  size?: number;
  className?: string;
  variant?: "auto" | "light" | "dark";
  showPoweredBy?: boolean;
}

const SvgOnyxLogoTyped = ({
  size = 28,
  className,
  variant = "auto",
  showPoweredBy = true,
}: OnyxLogoTypedProps) => {
  const fontSize = Math.max(15, Math.round(size * 0.72));
  const gap = Math.max(8, Math.round(size * 0.3));

  const mainTextClass =
    variant === "dark"
      ? "text-[#FAF9F5]"
      : variant === "light"
        ? "text-[#141414]"
        : "text-[#141414] dark:text-[#FAF9F5]";

  const dotTextClass =
    variant === "dark"
      ? "text-[#8B94FF]"
      : variant === "light"
        ? "text-[#343CED]"
        : "text-[#343CED] dark:text-[#8B94FF]";

  const subTextClass =
    variant === "dark"
      ? "text-white/65"
      : variant === "light"
        ? "text-[#5C5A54]"
        : "text-text-03";

  return (
    <span
      className={cn(
        "inline-flex items-center shrink-0 select-none",
        mainTextClass,
        className
      )}
      style={{ gap }}
    >
      <SvgOnyxLogo size={size} variant={variant} />
      <span className="inline-flex flex-col leading-none">
        <span
          className="font-semibold tracking-[-0.04em] leading-none inline-flex items-baseline"
          style={{ fontSize }}
        >
          <span>q</span>
          <span className={cn("font-bold mx-[0.5px]", dotTextClass)}>.</span>
          <span>core</span>
        </span>
        {showPoweredBy && (
          <span
            className={cn(
              "mt-1 inline-flex items-center gap-1 text-[9.5px] font-medium tracking-normal leading-none whitespace-nowrap",
              subTextClass
            )}
          >
            <span>Powered by</span>
            <span className="inline-flex items-center rounded-[5px] bg-[#252a39] px-1.5 py-[2px] ring-1 ring-black/10 dark:ring-white/15">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/arquon-powered.png"
                alt="arQuon"
                className="h-3.5 w-auto object-contain block"
                draggable={false}
              />
            </span>
          </span>
        )}
      </span>
    </span>
  );
};

export default SvgOnyxLogoTyped;
