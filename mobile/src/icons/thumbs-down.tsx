import Svg, { Path } from "react-native-svg";

import type { IconProps } from "@/icons/types";

const SvgThumbsDown = ({ size = 16, ...props }: IconProps) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    {...props}
  >
    <Path
      d="M5 9V2.5H2.5V9H5ZM5 9L7.5 13.5C8.3 13.5 9 12.9 9 12V10H12.5C13.3 10 13.9 9.3 13.8 8.5L13 3.8C12.9 3.1 12.3 2.5 11.5 2.5H5"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default SvgThumbsDown;
