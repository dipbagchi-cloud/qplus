import Svg, { Path } from "react-native-svg";

import type { IconProps } from "@/icons/types";

const SvgSend = ({ size = 16, ...props }: IconProps) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    {...props}
  >
    <Path
      d="M8 13V3M8 3L3.5 7.5M8 3L12.5 7.5"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default SvgSend;
