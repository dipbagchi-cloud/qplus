import Svg, { Path, Rect } from "react-native-svg";

import type { IconProps } from "@/icons/types";

const SvgServer = ({ size = 16, ...props }: IconProps) => (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    {...props}
  >
    <Rect x={2} y={2.5} width={12} height={4.5} rx={1.2} strokeWidth={1.4} />
    <Rect x={2} y={9} width={12} height={4.5} rx={1.2} strokeWidth={1.4} />
    <Path d="M4.5 4.75H4.51M4.5 11.25H4.51" strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

export default SvgServer;
