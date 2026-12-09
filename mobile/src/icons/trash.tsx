import Svg, { Path } from "react-native-svg";

import type { IconProps } from "@/icons/types";

const SvgTrash = ({ size = 16, ...props }: IconProps) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    {...props}
  >
    <Path
      d="M2.5 4H13.5M5.5 4V2.5H10.5V4M6.5 7V11.5M9.5 7V11.5M4 4L4.7 13C4.75 13.55 5.2 14 5.75 14H10.25C10.8 14 11.25 13.55 11.3 13L12 4"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default SvgTrash;
