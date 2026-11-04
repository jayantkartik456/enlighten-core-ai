import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyAvatar } from "@/lib/gamify.functions";

/** Equipped shop avatar + profile photo for the sidebar, dashboard and settings. */
export function useAvatar() {
  const fetchAvatar = useServerFn(getMyAvatar);
  return useQuery({
    queryKey: ["my-avatar"],
    queryFn: () => fetchAvatar({ data: undefined as never }),
    staleTime: 60_000,
  });
}
