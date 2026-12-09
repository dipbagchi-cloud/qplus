import { useColorScheme } from "react-native";
import Svg, { Path } from "react-native-svg";

import type { IconProps } from "@/icons/types";

/** Q.core 3-tier sheared geometric monogram (light/dark theme adaptive). */
const SvgQCoreLogo = ({ size = 28, ...props }: IconProps) => {
  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  const primaryFill = isDark ? "#FAF9F5" : "#141414";
  const accentFill = isDark ? "#8B94FF" : "#343CED";
  const baseFill = isDark ? "#D6D3C9" : "#141414";

  return (
    <Svg width={size} height={size} viewBox="0 0 36 36" fill="none" {...props}>
      <Path
        d="M15.95 3.35C16.55 2.94 17.26 2.72 17.99 2.72H31.25C32.16 2.72 32.53 3.88 31.78 4.4L19.82 12.75H5.48C4.57 12.75 4.2 11.59 4.95 11.07L15.95 3.35Z"
        fill={primaryFill}
      />
      <Path
        d="M18.42 14.22H31.25C32.16 14.22 32.53 15.38 31.78 15.9L19.82 24.25H5.48C4.57 24.25 4.2 23.09 4.95 22.57L16.82 14.28C17.29 14.24 17.85 14.22 18.42 14.22Z"
        fill={accentFill}
      />
      <Path
        d="M18.42 25.72H27.15C28.04 25.72 28.4 26.86 27.67 27.38L18.18 34.04C17.6 34.45 16.9 34.67 16.18 34.67H5.48C4.57 34.67 4.2 33.51 4.95 32.99L16.75 24.75C17.23 25.38 17.79 25.72 18.42 25.72Z"
        fill={baseFill}
      />
      <Path
        d="M30.5 27.2V33.2M27.5 30.2H33.5"
        stroke={accentFill}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
    </Svg>
  );
};

export default SvgQCoreLogo;
