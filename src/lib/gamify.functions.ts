import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Action } from "@/lib/gamify.server";

export type { Action };

export const getGameState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { ensureChallenges, levelFor, today } = await import("@/lib/gamify.server");

    const [{ data: profile }, { data: items }, { data: owned }, { data: loadout }, { data: badges }, { data: myBadges }, { data: events }, { data: claims }] =
      await Promise.all([
        supabaseAdmin.from("profiles").select("xp, coins, streak, display_name, avatar_url, last_active_date").eq("id", userId).maybeSingle(),
        supabaseAdmin.from("shop_items").select("*").order("sort_order"),
        supabaseAdmin.from("user_items").select("item_id").eq("user_id", userId),
        supabaseAdmin.from("user_loadout").select("*").eq("user_id", userId).maybeSingle(),
        supabaseAdmin.from("badges").select("*").order("sort_order"),
        supabaseAdmin.from("user_badges").select("badge_code, created_at").eq("user_id", userId),
        supabaseAdmin.from("reward_events").select("action, xp, coins, meta, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(15),
        supabaseAdmin.from("reward_claims").select("kind, day, result").eq("user_id", userId).eq("day", today()),
      ]);

    const challenges = await ensureChallenges(supabaseAdmin as never, userId);
    const xp = profile?.xp ?? 0;
    const ownedIds = new Set((owned ?? []).map((o) => o.item_id));

    return {
      profile: {
        xp,
        coins: profile?.coins ?? 0,
        streak: profile?.streak ?? 0,
        level: levelFor(xp),
        xpInLevel: xp % 100,
        displayName: profile?.display_name ?? "Learner",
        avatarUrl: profile?.avatar_url ?? null,
      },
      items: (items ?? []).map((i) => ({ ...i, owned: ownedIds.has(i.id) })),
      loadout: loadout ?? { theme: "navy", avatar: null, frame: null, pet: null, effect: null },
      badges: badges ?? [],
      earnedBadges: (myBadges ?? []).map((b) => b.badge_code),
      challenges,
      events: events ?? [],
      spinDone: (claims ?? []).some((c) => c.kind === "spin"),
      boxDone: (claims ?? []).some((c) => c.kind === "mystery"),
      challengesDone: (challenges ?? []).filter((c) => c.progress >= c.target).length,
    };
  });

/** Called once when the app loads: keeps the streak alive and pays daily login XP. */
export const dailyCheckIn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { touchStreak, awardAction, today } = await import("@/lib/gamify.server");
    const streak = await touchStreak(supabaseAdmin as never, userId);
    const award = await awardAction(supabaseAdmin as never, userId, "daily_login", { ref: today() });
    return { streak: streak.streak, awarded: award.awarded, xp: award.xp, coins: award.coins };
  });

/** Server-side XP for any tracked action. `ref` makes the award idempotent. */
export const recordAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { action: Action; ref?: string | null; metricAmount?: number }) => {
    if (!data?.action) throw new Error("action required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { awardAction, ACTION_REWARDS } = await import("@/lib/gamify.server");
    if (!(data.action in ACTION_REWARDS)) throw new Error("Unknown action");
    return awardAction(supabaseAdmin as never, userId, data.action, {
      ref: data.ref ?? null,
      metricAmount: data.metricAmount,
    });
  });

/** Progress a challenge metric that isn't tied to a single XP action (minutes, cards, quiz questions). */
export const trackMetric = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { metric: string; amount?: number }) => {
    if (!data?.metric) throw new Error("metric required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { bumpMetric } = await import("@/lib/gamify.server");
    await bumpMetric(supabaseAdmin as never, context.userId, data.metric, Math.min(200, Math.max(1, data.amount ?? 1)));
    return { ok: true };
  });

export const claimChallenge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string }) => {
    if (!data?.id) throw new Error("id required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { addCurrency, grantBadge } = await import("@/lib/gamify.server");

    const { data: row } = await supabaseAdmin
      .from("user_challenges")
      .select("*")
      .eq("id", data.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (!row) throw new Error("Challenge not found");
    if (row.claimed_at) throw new Error("Already claimed");
    if (row.progress < row.target) throw new Error("Not finished yet");

    const { error } = await supabaseAdmin
      .from("user_challenges")
      .update({ claimed_at: new Date().toISOString() })
      .eq("id", row.id)
      .is("claimed_at", null);
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("reward_events").insert({
      user_id: userId,
      action: "challenge",
      xp: row.xp_reward,
      coins: row.coin_reward,
      ref: `${row.day}:${row.code}`,
      meta: { label: row.title },
    });
    const totals = await addCurrency(supabaseAdmin as never, userId, row.xp_reward, row.coin_reward);
    await grantBadge(supabaseAdmin as never, userId, "challenger");
    return { xp: row.xp_reward, coins: row.coin_reward, totals };
  });

export const buyItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { code: string }) => {
    if (!data?.code) throw new Error("code required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { levelFor, addCurrency, grantBadge } = await import("@/lib/gamify.server");

    const { data: item } = await supabaseAdmin.from("shop_items").select("*").eq("code", data.code).maybeSingle();
    if (!item) throw new Error("Item not found");

    const { data: owned } = await supabaseAdmin
      .from("user_items")
      .select("id")
      .eq("user_id", userId)
      .eq("item_id", item.id)
      .maybeSingle();
    if (owned) return { ok: true, alreadyOwned: true };

    const { data: prof } = await supabaseAdmin.from("profiles").select("xp, coins").eq("id", userId).maybeSingle();
    const level = levelFor(prof?.xp ?? 0);
    if (level < item.min_level) throw new Error(`Unlocks at level ${item.min_level}`);
    if ((prof?.coins ?? 0) < item.price_coins) throw new Error("Not enough coins");

    const { error } = await supabaseAdmin.from("user_items").insert({ user_id: userId, item_id: item.id });
    if (error) throw new Error(error.message);
    await addCurrency(supabaseAdmin as never, userId, 0, -item.price_coins);
    await grantBadge(supabaseAdmin as never, userId, "shopper");
    return { ok: true, alreadyOwned: false, spent: item.price_coins };
  });

export const equipItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { code: string | null; kind: "theme" | "avatar" | "frame" | "pet" | "effect" }) => {
    if (!data?.kind) throw new Error("kind required");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    if (data.code) {
      const { data: item } = await supabaseAdmin
        .from("shop_items")
        .select("id, kind")
        .eq("code", data.code)
        .maybeSingle();
      if (!item || item.kind !== data.kind) throw new Error("Item not found");
      const { data: owned } = await supabaseAdmin
        .from("user_items")
        .select("id")
        .eq("user_id", userId)
        .eq("item_id", item.id)
        .maybeSingle();
      if (!owned) throw new Error("You don't own that yet");
    }

    const patch: Record<string, string | null> = { [data.kind]: data.code };
    if (data.kind === "theme" && !data.code) patch.theme = "navy";
    const { error } = await supabaseAdmin
      .from("user_loadout")
      .upsert({ user_id: userId, ...patch, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const spinWheel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { rollReward } = await import("@/lib/gamify.server");
    return rollReward(supabaseAdmin as never, context.userId, "spin");
  });

export const openMysteryBox = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { rollReward } = await import("@/lib/gamify.server");
    return rollReward(supabaseAdmin as never, context.userId, "mystery");
  });

/** Lightweight avatar lookup used by the sidebar, dashboard and settings. */
export const getMyAvatar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: prof }, { data: loadout }] = await Promise.all([
      supabaseAdmin.from("profiles").select("display_name, avatar_url").eq("id", userId).maybeSingle(),
      supabaseAdmin.from("user_loadout").select("avatar").eq("user_id", userId).maybeSingle(),
    ]);
    let avatar: { code: string; name: string; emoji: string } | null = null;
    if (loadout?.avatar) {
      const { data: item } = await supabaseAdmin
        .from("shop_items")
        .select("code, name, emoji")
        .eq("code", loadout.avatar)
        .maybeSingle();
      if (item) avatar = { code: item.code, name: item.name, emoji: item.emoji ?? "🙂" };
    }
    return {
      displayName: prof?.display_name ?? null,
      photoUrl: prof?.avatar_url ?? null,
      avatar,
    };
  });
