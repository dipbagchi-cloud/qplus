import SvgOnyxLogoTyped from "@opal/logos/onyx-logo-typed";

interface OnyxLogoWordmarkProps {
  size?: number;
  className?: string;
}

/** The Q.core mark and "q.core" wordmark side by side. */
const SvgOnyxLogoWordmark = ({ size, className }: OnyxLogoWordmarkProps) => (
  <SvgOnyxLogoTyped size={size} className={className} showPoweredBy={false} />
);
export default SvgOnyxLogoWordmark;
