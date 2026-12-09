import Svg, { Rect } from "react-native-svg";

import type { IconProps } from "@/icons/types";

const SvgStop = ({ size = 16, ...props }: IconProps) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="currentColor"
    {...props}
  >
    <Rect x={3.5} y={3.5} width={9} height={9} rx={2} />
  </Svg>
);

export default SvgStop;
