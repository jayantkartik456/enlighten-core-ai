import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyAvatar } from "@/lib/gamify.functions";
import type { PlayerCosmetics } from "@/lib/player-cosmetics";

type MyAvatar = {
  displayName: string | null;
  photoUrl: string | null;
  avatar: PlayerCosmetics["avatar"];
  frame: PlayerCosmetics["frame"];
  pet: PlayerCosmetics["pet"];
  effect: PlayerCosmetics["effect"];
};

/** Equipped shop look (avatar, frame, pet, effect) + profile photo for the navbar, sidebar, dashboard and settings. */
export function useAvatar() {
  const fetchAvatar = useServerFn(getMyAvatar);
  return useQuery<MyAvatar>({
    queryKey: ["my-avatar"],
    // The server function's generated type is intentionally loose; narrow it here.
    queryFn: async () => (await fetchAvatar({ data: undefined as never })) as unknown as MyAvatar,
    staleTime: 30_000,
  });
}
