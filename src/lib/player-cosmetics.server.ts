// Server-only helpers that resolve equipped shop cosmetics with the
// service-role client. Never import this module from client components.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { EquippedCosmetic, PlayerCosmetics } from "./player-cosmetics";
import { EMPTY_COSMETICS } from "./player-cosmetics";

type Admin = SupabaseClient<any, "public", any>;

type ShopItemRow = {
  code: string;
  name: string;
  emoji: string | null;
  payload: Record<string, unknown> | null;
};

type LoadoutRow = {
  avatar?: string | null;
  frame?: string | null;
  pet?: string | null;
  effect?: string | null;
  theme?: string | null;
};

function toCosmetic(item: ShopItemRow | undefined): EquippedCosmetic | null {
  if (!item) return null;
  const payload: Record<string, string> = {};
  if (item.payload && typeof item.payload === "object" && !Array.isArray(item.payload)) {
    for (const [key, value] of Object.entries(item.payload)) {
      if (typeof value === "string") payload[key] = value;
    }
  }
  const payloadEmoji = payload.emoji ?? null;
  return {
    code: item.code,
    name: item.name,
    emoji: item.emoji ?? payloadEmoji,
    payload,
  };
}

export async function getShopItemMap(admin: Admin): Promise<Map<string, ShopItemRow>> {
  const { data } = await admin.from("shop_items").select("code, name, emoji, payload");
  return new Map(((data ?? []) as ShopItemRow[]).map((item) => [item.code, item]));
}

export function resolveLoadout(
  loadout: LoadoutRow | null | undefined,
  items: Map<string, ShopItemRow>,
): PlayerCosmetics {
  if (!loadout) return { ...EMPTY_COSMETICS };
  return {
    avatar: toCosmetic(loadout.avatar ? items.get(loadout.avatar) : undefined),
    frame: toCosmetic(loadout.frame ? items.get(loadout.frame) : undefined),
    pet: toCosmetic(loadout.pet ? items.get(loadout.pet) : undefined),
    effect: toCosmetic(loadout.effect ? items.get(loadout.effect) : undefined),
  };
}

export type ResolvedPlayer = {
  userId: string;
  displayName: string | null;
  photoUrl: string | null;
  xp: number;
  cosmetics: PlayerCosmetics;
};

/** Resolves profiles + equipped cosmetics for the given users in two queries. */
export async function loadPlayerProfiles(
  admin: Admin,
  userIds: string[],
): Promise<Map<string, ResolvedPlayer>> {
  const unique = Array.from(new Set(userIds.filter(Boolean)));
  const result = new Map<string, ResolvedPlayer>();
  if (!unique.length) return result;

  const [items, profilesResult, loadoutsResult] = await Promise.all([
    getShopItemMap(admin),
    admin.from("profiles").select("id, display_name, avatar_url, xp").in("id", unique),
    admin.from("user_loadout").select("user_id, avatar, frame, pet, effect, theme").in("user_id", unique),
  ]);

  const profiles = (profilesResult.data ?? []) as Array<{
    id: string;
    display_name: string | null;
    avatar_url: string | null;
    xp: number | null;
  }>;
  const loadouts = (loadoutsResult.data ?? []) as Array<LoadoutRow & { user_id: string }>;
  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const loadoutMap = new Map(loadouts.map((l) => [l.user_id, l]));

  for (const id of unique) {
    const profile = profileMap.get(id);
    result.set(id, {
      userId: id,
      displayName: profile?.display_name ?? null,
      photoUrl: profile?.avatar_url ?? null,
      xp: profile?.xp ?? 0,
      cosmetics: resolveLoadout(loadoutMap.get(id), items),
    });
  }
  return result;
}
