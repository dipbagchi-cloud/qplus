import { SvgUser } from "@opal/icons";
import { DEFAULT_AVATAR_SIZE_PX } from "@/lib/constants";
import { getUserEmail, getUserInitials } from "@/lib/user";
import type { User } from "@/lib/types";

export interface UserAvatarProps {
  user: User | null;
  size?: number;
}

export default function UserAvatar({
  user,
  size = DEFAULT_AVATAR_SIZE_PX,
}: UserAvatarProps) {
  const userEmail = getUserEmail(user);
  const userInitials = getUserInitials(
    user?.personalization?.name ?? null,
    userEmail
  );

  if (!userInitials) {
    return (
      <div
        role="img"
        aria-label={`${userEmail} avatar`}
        className="flex items-center justify-center rounded-full bg-background-tint-01"
        style={{ width: size, height: size }}
      >
        <SvgUser size={size * 0.55} className="stroke-text-03" aria-hidden />
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={`${userEmail} avatar`}
      className="flex items-center justify-center rounded-full bg-gradient-to-br from-[#1A73E8] via-[#4F46E5] to-[#7C3AED] text-white font-semibold ring-2 ring-white/85 dark:ring-[#1E2433] shadow-[0_2px_8px_rgba(26,115,232,0.28)]"
      style={{ width: size, height: size }}
    >
      <span
        className="select-none leading-none tracking-tight text-white"
        style={{ fontSize: size * 0.38 }}
      >
        {userInitials}
      </span>
    </div>
  );
}
