// Server-only gamification engine. All XP, coin, badge and prize writes happen
// here with the service-role client so nothing can be faked from the browser.
import type { SupabaseClient } from "@supabase/supabase-js";

export type Action =
  | "lesson"
  | "quiz"
  | "daily_login"
  | "homework"
  | "note"
  | "mindmap"
  | "flashcards"
  | "revision"
  | "explain"
  | "study_plan"
  | "twin_scan";

export const ACTION_REWARDS: Record<Action, { xp: number; coins: number; label: string }> = {
  lesson: { xp: 30, coins: 10, label: "Lesson completed" },
  quiz: { xp: 50, coins: 20, label: "Quiz finished" },
  daily_login: { xp: 20, coins: 5, label: "Daily login" },
  homework: { xp: 100, coins: 30, label: "Homework solved" },
  note: { xp: 15, coins: 5, label: "Note written" },
  mindmap: { xp: 25, coins: 10, label: "Mind map created" },
  flashcards: { xp: 20, coins: 8, label: "Flashcard deck built" },
  revision: { xp: 25, coins: 10, label: "Revision notes made" },
  explain: { xp: 10, coins: 3, label: "AI explanation" },
  study_plan: { xp: 20, coins: 8, label: "Study plan created" },
  twin_scan: { xp: 15, coins: 5, label: "Twin scan" },
};

const ACTION_METRIC: Partial<Record<Action, string>> = {
  lesson: "lessons",
  note: "notes",
  mindmap: "mindmaps",
  homework: "homework",
  quiz: "quiz_questions",
  flashcards: "cards_reviewed",
};

export const levelFor = (xp: number) => Math.floor(xp / 100) + 1;

export type Admin = SupabaseClient<any, "public", any>;

export const today = () => new Date().toISOString().slice(0, 10);

/* ------------------------------------------------------------- challenges */

const CHALLENGE_POOL = [
  { code: "lessons-2", title: "Complete 2 lessons", metric: "lessons", target: 2, xp: 40, coins: 20 },
  { code: "quiz-15", title: "Answer 15 quiz questions", metric: "quiz_questions", target: 15, xp: 50, coins: 25 },
  { code: "study-30", title: "Study for 30 minutes", metric: "study_minutes", target: 30, xp: 45, coins: 20 },
  { code: "note-1", title: "Write a note", metric: "notes", target: 1, xp: 20, coins: 10 },
  { code: "map-1", title: "Create a mind map", metric: "mindmaps", target: 1, xp: 25, coins: 12 },
  { code: "cards-10", title: "Review 10 flashcards", metric: "cards_reviewed", target: 10, xp: 35, coins: 15 },
  { code: "homework-1", title: "Solve one homework question", metric: "homework", target: 1, xp: 50, coins: 25 },
] as const;

export async function ensureChallenges(admin: Admin, userId: string) {
  const day = today();
  const { data: existing } = await admin
    .from("user_challenges")
    .select("*")
    .eq("user_id", userId)
    .eq("day", day)
    .order("created_at");
  if (existing && existing.length > 0) return existing;

  // Deterministic daily rotation: same 4 challenges for everyone each day.
  const seed = Math.floor(new Date(day + "T00:00:00Z").getTime() / 86400000);
  const picks: typeof CHALLENGE_POOL[number][] = [];
  for (let i = 0; i < 4; i++) {
    picks.push(CHALLENGE_POOL[(seed * 3 + i * 2) % CHALLENGE_POOL.length]);
  }
  const unique = picks.filter((p, i) => picks.findIndex((q) => q.code === p.code) === i);

  await admin.from("user_challenges").upsert(
    unique.map((c) => ({
      user_id: userId,
      day,
      code: c.code,
      title: c.title,
      metric: c.metric,
      target: c.target,
      xp_reward: c.xp,
      coin_reward: c.coins,
    })),
    { onConflict: "user_id,day,code" },
  );

  const { data } = await admin
    .from("user_challenges")
    .select("*")
    .eq("user_id", userId)
    .eq("day", day)
    .order("created_at");
  return data ?? [];
}

export async function bumpMetric(admin: Admin, userId: string, metric: string, amount = 1) {
  if (amount <= 0) return;
  const rows = await ensureChallenges(admin, userId);
  for (const row of rows) {
    if (row.metric !== metric || row.claimed_at) continue;
    const next = Math.min(row.target, row.progress + amount);
    if (next === row.progress) continue;
    await admin.from("user_challenges").update({ progress: next }).eq("id", row.id);
  }
}

/* ------------------------------------------------------------------ core */

export async function grantBadge(admin: Admin, userId: string, code: string) {
  await admin.from("user_badges").upsert({ user_id: userId, badge_code: code }, { onConflict: "user_id,badge_code" });
}

export async function addCurrency(admin: Admin, userId: string, xp: number, coins: number) {
  const { data: prof } = await admin.from("profiles").select("xp, coins").eq("id", userId).maybeSingle();
  const nextXp = Math.max(0, (prof?.xp ?? 0) + xp);
  const nextCoins = Math.max(0, (prof?.coins ?? 0) + coins);
  await admin
    .from("profiles")
    .update({ xp: nextXp, coins: nextCoins, updated_at: new Date().toISOString() })
    .eq("id", userId);
  if (levelFor(nextXp) >= 5) await grantBadge(admin, userId, "level-5");
  if (levelFor(nextXp) >= 10) await grantBadge(admin, userId, "level-10");
  return { xp: nextXp, coins: nextCoins, level: levelFor(nextXp) };
}

const FIRST_BADGE: Partial<Record<Action, string>> = {
  lesson: "first-lesson",
  quiz: "quiz-rookie",
  homework: "homework-hero",
  note: "note-taker",
  mindmap: "mapper",
};

/**
 * Award XP + coins for an action. When `ref` is given the award is idempotent
 * (a unique index on user+action+ref makes a repeat insert fail silently).
 */
export async function awardAction(
  admin: Admin,
  userId: string,
  action: Action,
  opts: { ref?: string | null; multiplier?: number; metricAmount?: number } = {},
) {
  const base = ACTION_REWARDS[action];
  if (!base) return { awarded: false as const, xp: 0, coins: 0 };
  const mult = Math.max(0, Math.min(5, opts.multiplier ?? 1));
  const xp = Math.round(base.xp * mult);
  const coins = Math.round(base.coins * mult);

  const { error } = await admin.from("reward_events").insert({
    user_id: userId,
    action,
    xp,
    coins,
    ref: opts.ref ?? null,
    meta: { label: base.label },
  });
  // Duplicate ref => already rewarded for this exact thing.
  if (error) return { awarded: false as const, xp: 0, coins: 0, duplicate: true };

  const totals = await addCurrency(admin, userId, xp, coins);
  const metric = ACTION_METRIC[action];
  if (metric) await bumpMetric(admin, userId, metric, opts.metricAmount ?? 1);
  const badge = FIRST_BADGE[action];
  if (badge) await grantBadge(admin, userId, badge);

  return { awarded: true as const, xp, coins, totals };
}

/* ---------------------------------------------------------------- streaks */

export async function touchStreak(admin: Admin, userId: string) {
  const { data: prof } = await admin
    .from("profiles")
    .select("streak, last_active_date")
    .eq("id", userId)
    .maybeSingle();
  const day = today();
  const last = prof?.last_active_date ?? null;
  if (last === day) return { streak: prof?.streak ?? 0, isNewDay: false };

  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const streak = last === yesterday ? (prof?.streak ?? 0) + 1 : 1;
  await admin
    .from("profiles")
    .update({ streak, last_active_date: day, updated_at: new Date().toISOString() })
    .eq("id", userId);
  if (streak >= 7) await grantBadge(admin, userId, "streak-7");
  if (streak >= 30) await grantBadge(admin, userId, "streak-30");
  if (streak >= 100) await grantBadge(admin, userId, "streak-100");
  return { streak, isNewDay: true };
}

/* ------------------------------------------------------------- prize rolls */

export type Prize =
  | { type: "xp"; amount: number; label: string }
  | { type: "coins"; amount: number; label: string }
  | { type: "badge"; code: string; label: string }
  | { type: "item"; code: string; label: string };

const SPIN_PRIZES: Array<{ weight: number; prize: Prize }> = [
  { weight: 24, prize: { type: "coins", amount: 25, label: "25 coins" } },
  { weight: 18, prize: { type: "coins", amount: 60, label: "60 coins" } },
  { weight: 8, prize: { type: "coins", amount: 150, label: "150 coins" } },
  { weight: 22, prize: { type: "xp", amount: 30, label: "30 XP" } },
  { weight: 14, prize: { type: "xp", amount: 80, label: "80 XP" } },
  { weight: 8, prize: { type: "item", code: "theme-purple", label: "Purple Haze theme" } },
  { weight: 6, prize: { type: "item", code: "avatar-owl", label: "Study Owl avatar" } },
];

const BOX_PRIZES: Array<{ weight: number; prize: Prize }> = [
  { weight: 26, prize: { type: "coins", amount: 80, label: "80 coins" } },
  { weight: 18, prize: { type: "coins", amount: 200, label: "200 coins" } },
  { weight: 22, prize: { type: "xp", amount: 100, label: "100 XP" } },
  { weight: 12, prize: { type: "item", code: "pet-cat", label: "Study Cat pet" } },
  { weight: 10, prize: { type: "item", code: "frame-silver", label: "Silver frame" } },
  { weight: 6, prize: { type: "item", code: "effect-sparkle", label: "Sparkle trail" } },
  { weight: 6, prize: { type: "item", code: "pet-dragon", label: "Baby Dragon pet" } },
];

function roll(table: Array<{ weight: number; prize: Prize }>): Prize {
  const total = table.reduce((s, t) => s + t.weight, 0);
  let n = Math.random() * total;
  for (const t of table) {
    n -= t.weight;
    if (n <= 0) return t.prize;
  }
  return table[0].prize;
}

async function applyPrize(admin: Admin, userId: string, prize: Prize) {
  if (prize.type === "xp") await addCurrency(admin, userId, prize.amount, 0);
  if (prize.type === "coins") await addCurrency(admin, userId, 0, prize.amount);
  if (prize.type === "badge") await grantBadge(admin, userId, prize.code);
  if (prize.type === "item") {
    const { data: item } = await admin.from("shop_items").select("id").eq("code", prize.code).maybeSingle();
    if (item) {
      const { data: owned } = await admin
        .from("user_items")
        .select("id")
        .eq("user_id", userId)
        .eq("item_id", item.id)
        .maybeSingle();
      if (owned) {
        // Already owned — pay out coins instead so the roll is never wasted.
        await addCurrency(admin, userId, 0, 100);
        return { type: "coins", amount: 100, label: "100 coins (item already owned)" } as Prize;
      }
      await admin.from("user_items").insert({ user_id: userId, item_id: item.id, source: "prize" });
    }
  }
  return prize;
}

/** kind: 'spin' (daily wheel) or 'mystery' (mystery box, needs a goal met). */
export async function rollReward(admin: Admin, userId: string, kind: "spin" | "mystery") {
  const day = today();
  const { data: claimed } = await admin
    .from("reward_claims")
    .select("id, result")
    .eq("user_id", userId)
    .eq("kind", kind)
    .eq("day", day)
    .maybeSingle();
  if (claimed) return { ok: false as const, reason: "already", result: claimed.result as Prize };

  if (kind === "mystery") {
    const rows = await ensureChallenges(admin, userId);
    const done = rows.filter((r) => r.progress >= r.target).length;
    if (done < 2) return { ok: false as const, reason: "locked", needed: 2, done };
  }

  const prize = await applyPrize(admin, userId, roll(kind === "spin" ? SPIN_PRIZES : BOX_PRIZES));
  await admin.from("reward_claims").insert({ user_id: userId, kind, day, result: prize as never });
  return { ok: true as const, result: prize };
}
