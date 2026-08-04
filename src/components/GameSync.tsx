import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { dailyCheckIn, getGameState } from "@/lib/gamify.functions";

/**
 * Runs once per app load: keeps the streak alive, pays daily-login XP, and
 * applies the learner's equipped theme.
 */
export function GameSync() {
  const checkIn = useServerFn(dailyCheckIn);
  const fetchState = useServerFn(getGameState);

  const { data } = useQuery({
    queryKey: ["game-state"],
    queryFn: () => fetchState({ data: undefined as never }),
    staleTime: 60_000,
  });

  useEffect(() => {
    let done = false;
    checkIn({ data: undefined as never })
      .then((r) => {
        if (done || !r?.awarded) return;
        toast.success(`Daily login +${r.xp} XP, +${r.coins} coins`, {
          description: `🔥 ${r.streak}-day streak`,
        });
      })
      .catch(() => {});
    return () => {
      done = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const theme = data?.loadout?.theme ?? "navy";
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return null;
}
