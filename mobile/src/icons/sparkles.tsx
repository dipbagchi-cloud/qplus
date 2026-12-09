import Svg, { Path } from "react-native-svg";

import type { IconProps } from "@/icons/types";

const SvgSparkles = ({ size = 16, ...props }: IconProps) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    {...props}
  >
    <Path
      d="M8 1.5L9.4 5.6L13.5 7L9.4 8.4L8 12.5L6.6 8.4L2.5 7L6.6 5.6L8 1.5Z"
      strokeWidth={1.4}
      strokeLinejoin="round"
    />
    <Path
      d="M12.5 11L13.1 12.6L14.7 13.2L13.1 13.8L12.5 15.4L11.9 13.8L10.3 13.2L11.9 12.6L12.5 11Z"
      strokeWidth={1.2}
      strokeLinejoin="round"
    />
  </Svg>
);

export default SvgSparkles;
