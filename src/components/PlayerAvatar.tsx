import { cn } from "@/lib/utils";
import {
  effectStyleKey,
  frameStyleKey,
  nameplateTone,
  playerTitle,
  type PlayerCosmetics,
} from "@/lib/player-cosmetics";

const SIZE_CLASSES = {
  xs: { box: "h-8 w-8", face: "text-base", pet: "-bottom-1 -right-1 text-[11px]", frame: "rounded-xl" },
  sm: { box: "h-9 w-9", face: "text-lg", pet: "-bottom-1 -right-1 text-xs", frame: "rounded-xl" },
  md: { box: "h-12 w-12", face: "text-2xl", pet: "-bottom-1.5 -right-1.5 text-sm", frame: "rounded-2xl" },
  lg: { box: "h-16 w-16", face: "text-3xl", pet: "-bottom-2 -right-2 text-base", frame: "rounded-2xl" },
  xl: { box: "h-20 w-20", face: "text-4xl", pet: "-bottom-2 -right-2 text-xl", frame: "rounded-3xl" },
} as const;

export type PlayerAvatarSize = keyof typeof SIZE_CLASSES;

type PlayerAvatarProps = {
  cosmetics: PlayerCosmetics | null | undefined;
  name?: string | null;
  photoUrl?: string | null;
  size?: PlayerAvatarSize;
  className?: string;
  title?: string;
};

/**
 * Renders a learner's equipped avatar with its frame, effect and pet. Falls
 * back to the profile photo when no shop avatar is equipped, then to initials.
 */
export function PlayerAvatar({
  cosmetics,
  name,
  photoUrl,
  size = "md",
  className,
  title,
}: PlayerAvatarProps) {
  const sizes = SIZE_CLASSES[size];
  const effect = effectStyleKey(cosmetics?.effect ?? null);
  const frame = frameStyleKey(cosmetics?.frame ?? null);
  const emoji = cosmetics?.avatar?.emoji ?? null;
  const label = name?.trim() || "Learner";
  const initials = label
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase() || "L";

  return (
    <span
      className={cn("player-avatar relative inline-flex shrink-0", `player-effect-${effect}`, className)}
      title={title ?? (cosmetics?.avatar ? `${cosmetics.avatar.name}${cosmetics.frame ? ` · ${cosmetics.frame.name}` : ""}` : label)}
    >
      <span
        className={cn(
          "player-avatar-frame relative grid place-items-center overflow-hidden bg-gradient-nova font-bold text-white shadow-glow",
          sizes.box,
          sizes.frame,
          frame !== "none" && `player-frame-${frame}`,
        )}
      >
        {emoji ? (
          <span className={cn("select-none leading-none", sizes.face)} aria-label={cosmetics?.avatar?.name}>
            {emoji}
          </span>
        ) : photoUrl ? (
          <img src={photoUrl} alt={label} className="h-full w-full object-cover" />
        ) : (
          <span className={cn("select-none leading-none", size === "xl" || size === "lg" ? "text-xl" : size === "md" ? "text-base" : "text-xs")}>
            {initials}
          </span>
        )}
      </span>
      {cosmetics?.pet?.emoji && (
        <span
          className={cn(
            "player-avatar-pet pointer-events-none absolute z-10 grid h-[1.35em] min-w-[1.35em] place-items-center rounded-full bg-card/95 shadow-card ring-1 ring-border",
            sizes.pet,
          )}
          title={cosmetics.pet.name}
          aria-label={cosmetics.pet.name}
        >
          {cosmetics.pet.emoji}
        </span>
      )}
    </span>
  );
}

/** Small title/nameplate pill derived from the learner's equipped cosmetics. */
export function PlayerNameplate({
  cosmetics,
  className,
  fallbackTitle,
}: {
  cosmetics: PlayerCosmetics | null | undefined;
  className?: string;
  fallbackTitle?: string | null;
}) {
  const title = playerTitle(cosmetics) ?? fallbackTitle;
  if (!title) return null;
  const tone = nameplateTone(cosmetics);
  return (
    <span className={cn("player-nameplate", `player-nameplate-${tone}`, className)}>
      {title}
    </span>
  );
}
