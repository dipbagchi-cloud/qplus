import Svg, { Path } from "react-native-svg";

import type { IconProps } from "@/icons/types";

const SvgThumbsUp = ({ size = 16, ...props }: IconProps) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    {...props}
  >
    <Path
      d="M5 7V13.5H2.5V7H5ZM5 7L7.5 2.5C8.3 2.5 9 3.1 9 4V6H12.5C13.3 6 13.9 6.7 13.8 7.5L13 12.2C12.9 12.9 12.3 13.5 11.5 13.5H5"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default SvgThumbsUp;
