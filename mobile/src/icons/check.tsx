import Svg, { Path } from "react-native-svg";

import type { IconProps } from "@/icons/types";

const SvgCheck = ({ size = 16, ...props }: IconProps) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    {...props}
  >
    <Path
      d="M3.5 8.5L6.5 11.5L12.5 4.5"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default SvgCheck;
