import type { IconProps } from "@opal/types";
import { cn } from "@opal/utils";

/** The "q.core" wordmark alone, sized by height like the mark beside it. */
const SvgOnyxWordmark = ({ size = 28, className }: IconProps) => (
  <span
    className={cn(
      "inline-flex items-baseline font-semibold tracking-[-0.04em] leading-none text-[#141414] dark:text-[#FAF9F5]",
      className
    )}
    style={{ fontSize: Math.max(15, Math.round(Number(size) * 0.72)) }}
  >
    <span>q</span>
    <span className="font-bold mx-[0.5px] text-[#343CED] dark:text-[#8B94FF]">
      .
    </span>
    <span>core</span>
  </span>
);
export default SvgOnyxWordmark;
