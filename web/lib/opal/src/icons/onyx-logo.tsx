import type { IconProps } from "@opal/types";

const SvgOnyxLogo = ({ size = 16, ...props }: IconProps) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <path
      d="M10.8 3.2C11.15 2.95 11.58 2.82 12.02 2.82H20.3C20.9 2.82 21.14 3.58 20.65 3.93L12.8 9.4H4.2C3.6 9.4 3.36 8.64 3.85 8.29L10.8 3.2Z"
      fill="currentColor"
    />
    <path
      d="M12.2 10.6H20.3C20.9 10.6 21.14 11.36 20.65 11.71L12.8 17.18H4.2C3.6 17.18 3.36 16.42 3.85 16.07L11.7 10.6H12.2Z"
      fill="currentColor"
      fillOpacity={0.72}
    />
    <path
      d="M12.2 18.38H17.1C17.68 18.38 17.92 19.13 17.44 19.47L12.5 22.8H4.2C3.6 22.8 3.36 22.04 3.85 21.69L11.7 18.38H12.2Z"
      fill="currentColor"
    />
  </svg>
);

export default SvgOnyxLogo;
