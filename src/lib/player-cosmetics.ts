/** Shared types and presentation helpers for equipped shop cosmetics. */

export type CosmeticKind = "avatar" | "frame" | "pet" | "effect" | "theme";

export type EquippedCosmetic = {
  code: string;
  name: string;
  emoji: string | null;
  payload: Record<string, string>;
};

export type PlayerCosmetics = {
  avatar: EquippedCosmetic | null;
  frame: EquippedCosmetic | null;
  pet: EquippedCosmetic | null;
  effect: EquippedCosmetic | null;
};

export const EMPTY_COSMETICS: PlayerCosmetics = {
  avatar: null,
  frame: null,
  pet: null,
  effect: null,
};

/** Narrows a server loadout payload (avatar/frame/pet/effect) to PlayerCosmetics. */
export function cosmeticsFrom(source: Partial<PlayerCosmetics> | null | undefined): PlayerCosmetics {
  return {
    avatar: source?.avatar ?? null,
    frame: source?.frame ?? null,
    pet: source?.pet ?? null,
    effect: source?.effect ?? null,
  };
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

export type FrameKey = "aurora" | "gold" | "silver" | "bronze" | "rose" | "emerald" | "none";
export type EffectKey = "sparkle" | "glow" | "flames" | "thunder" | "frost" | "none";

export function frameStyleKey(frame: EquippedCosmetic | null): FrameKey {
  if (!frame) return "none";
  const raw = `${text(frame.payload.ring) ?? ""} ${frame.code}`.toLowerCase();
  if (raw.includes("rose") || raw.includes("pink")) return "rose";
  if (raw.includes("aurora") || raw.includes("fuchsia") || raw.includes("cyan")) return "aurora";
  if (raw.includes("emerald") || raw.includes("green") || raw.includes("teal")) return "emerald";
  if (raw.includes("gold") || raw.includes("yellow")) return "gold";
  if (raw.includes("silver") || raw.includes("slate")) return "silver";
  if (raw.includes("bronze") || raw.includes("amber")) return "bronze";
  return "none";
}

export function effectStyleKey(effect: EquippedCosmetic | null): EffectKey {
  if (!effect) return "none";
  const raw = `${text(effect.payload.effect) ?? ""} ${effect.code}`.toLowerCase();
  if (raw.includes("thunder") || raw.includes("bolt") || raw.includes("lightning")) return "thunder";
  if (raw.includes("frost") || raw.includes("ice") || raw.includes("snow")) return "frost";
  if (raw.includes("flame")) return "flames";
  if (raw.includes("glow")) return "glow";
  if (raw.includes("sparkle")) return "sparkle";
  return "none";
}

const TITLES_BY_CODE: Record<string, string> = {
  "avatar-owl": "Study Owl",
  "avatar-astronaut": "Astronaut",
  "avatar-scientist": "Scientist",
  "avatar-ninja": "Code Ninja",
  "avatar-wizard": "Math Wizard",
  "avatar-developer": "Developer",
  "avatar-artist": "Artist",
  "avatar-professor": "Professor",
  "avatar-detective": "Detective",
  "avatar-hero": "Hero",
  "avatar-graduate": "Graduate",
  "frame-bronze": "Bronze Scholar",
  "frame-silver": "Silver Scholar",
  "frame-gold": "Gold Scholar",
  "frame-aurora": "Aurora Scholar",
  "frame-rose": "Rose Scholar",
  "frame-emerald": "Emerald Scholar",
  "effect-sparkle": "Sparkle Mind",
  "effect-glow": "Neon Star",
  "effect-flames": "Streak Keeper",
  "effect-thunder": "Storm Chaser",
  "effect-frost": "Frost Sage",
  "pet-cat": "Cat Companion",
  "pet-dragon": "Dragon Tamer",
  "pet-robot": "Tutor Bot",
  "pet-panda": "Focus Panda",
  "pet-penguin": "Penguin Pal",
  "pet-fox": "Fox Friend",
  "pet-octopus": "Octo Tutor",
  "pet-dino": "Dino Tamer",
  "pet-unicorn": "Unicorn Dreamer",
};

/**
 * Derives a display title/nameplate from the equipped cosmetics. The shop has
 * no dedicated "title" item kind, so the rarest equipped cosmetic names the
 * learner's title (frame first, then effect, pet and avatar).
 */
export function playerTitle(loadout: PlayerCosmetics | null | undefined): string | null {
  if (!loadout) return null;
  const candidates = [loadout.frame, loadout.effect, loadout.pet, loadout.avatar];
  for (const item of candidates) {
    if (!item) continue;
    const title = TITLES_BY_CODE[item.code] ?? item.name;
    if (title) return title;
  }
  return null;
}

export type NameplateTone =
  | "aurora"
  | "gold"
  | "silver"
  | "bronze"
  | "rose"
  | "emerald"
  | "sparkle"
  | "glow"
  | "flames"
  | "thunder"
  | "frost"
  | "default";

export function nameplateTone(loadout: PlayerCosmetics | null | undefined): NameplateTone {
  if (!loadout) return "default";
  const frame = frameStyleKey(loadout.frame);
  if (frame !== "none") return frame;
  const effect = effectStyleKey(loadout.effect);
  if (effect !== "none") return effect;
  return "default";
}
