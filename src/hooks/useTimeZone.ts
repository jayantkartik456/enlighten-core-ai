import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useTimeZone() {
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const { data } = useQuery({
    queryKey: ["profile-time-zone", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("time_zone")
        .eq("id", userId ?? "")
        .maybeSingle();
      if (error) throw error;
      return profile?.time_zone ?? "UTC";
    },
    staleTime: 60_000,
  });

  return data ?? "UTC";
}