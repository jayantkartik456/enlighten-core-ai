import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { buildTwinSignals, type TwinSignals } from "@/lib/twin-signals.server";

export type { TwinSignals };

export const PERSONAS = [
  { id: "technical-mentor", label: "Technical mentor", blurb: "Precise, code-first, no fluff." },
  { id: "calm-professor", label: "Calm professor", blurb: "Slow, rigorous, first principles." },
  { id: "energetic-coach", label: "Energetic coach", blurb: "High energy, push you forward." },
  { id: "storyteller", label: "Storytelling guide", blurb: "Everything as a narrative." },
  { id: "friendly-peer", label: "Friendly peer", blurb: "Casual, encouraging, plain words." },
] as const;

/* --------------------------------------------------------------- the twin */

export const getTwin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: existing } = await supabase
      .from("ai_twins")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    let twin = existing;
    if (!twin) {
      const { data: created, error } = await supabase
        .from("ai_twins")
        .insert({ user_id: userId })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      twin = created;
    }

    const signals = await buildTwinSignals(supabase, userId);
    const stage = stageFor(signals.xp);
    if (twin && twin.stage !== stage) {
      await supabase.from("ai_twins").update({ stage }).eq("id", twin.id);
      twin = { ...twin, stage };
    }

    const { data: insight } = await supabase
      .from("twin_insights")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data: memories } = await supabase
      .from("twin_memories")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30);

    return { twin: twin!, signals, insight: insight ?? null, memories: memories ?? [] };
  });

function stageFor(xp: number) {
  if (xp >= 6000) return 5;
  if (xp >= 3000) return 4;
  if (xp >= 1200) return 3;
  if (xp >= 300) return 2;
  return 1;
}

export const updateTwin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { name?: string; persona?: string }) => data ?? {})
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const patch: { name?: string; persona?: string } = {};
    if (data.name?.trim()) patch.name = data.name.trim().slice(0, 60);
    if (data.persona && PERSONAS.some((p) => p.id === data.persona)) patch.persona = data.persona;
    if (Object.keys(patch).length === 0) return { ok: true };
    const { error } = await supabase.from("ai_twins").update(patch).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* --------------------------------------------------------------- memories */

export const addTwinMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { content: string; kind?: string; topic?: string | null }) => {
    if (!data?.content?.trim()) throw new Error("Say something for your twin to remember");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase.from("twin_memories").insert({
      user_id: userId,
      kind: data.kind ?? "observation",
      topic: data.topic?.slice(0, 120) ?? null,
      content: data.content.trim().slice(0, 1000),
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteTwinMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string }) => {
    if (!data?.id) throw new Error("Missing memory");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await supabase.from("twin_memories").delete().eq("id", data.id).eq("user_id", userId);
    return { ok: true };
  });

/* --------------------------------------------------------------- insights */

export interface TwinInsightPayload {
  headline: string;
  summary: string;
  focus: number;
  memory: number;
  speed: number;
  confidence: number;
  strengths: Array<{ topic: string; why: string }>;
  weaknesses: Array<{ topic: string; why: string; fix: string }>;
  forgetting_risks: Array<{ topic: string; days_until_forgotten: number; action: string }>;
  next_actions: Array<{ action: string; minutes: number; why: string }>;
  project_ideas: Array<{ title: string; pitch: string }>;
}

const clamp = (n: unknown) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));

export const saveTwinInsight = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { insight: TwinInsightPayload; signals: TwinSignals }) => {
    if (!data?.insight?.summary) throw new Error("Empty insight");
    return data;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const i = data.insight;
    const { data: row, error } = await supabase
      .from("twin_insights")
      .insert({
        user_id: userId,
        headline: (i.headline || "Twin scan").slice(0, 200),
        summary: i.summary.slice(0, 4000),
        focus: clamp(i.focus),
        memory: clamp(i.memory),
        speed: clamp(i.speed),
        confidence: clamp(i.confidence),
        strengths: i.strengths ?? [],
        weaknesses: i.weaknesses ?? [],
        forgetting_risks: i.forgetting_risks ?? [],
        next_actions: i.next_actions ?? [],
        project_ideas: i.project_ideas ?? [],
        signals: JSON.parse(JSON.stringify(data.signals)),
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    // The twin remembers each scan, and its energy tracks your recent focus.
    await supabase.from("twin_memories").insert({
      user_id: userId,
      kind: "scan",
      topic: null,
      content: `Scan: ${i.headline}. ${i.weaknesses?.[0]?.topic ? `Weakest area: ${i.weaknesses[0].topic}.` : ""}`,
      weight: 2,
    });
    await supabase
      .from("ai_twins")
      .update({ energy: clamp(i.focus), bio: i.headline.slice(0, 200) })
      .eq("user_id", userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prof } = await supabaseAdmin
      .from("profiles")
      .select("xp")
      .eq("id", userId)
      .maybeSingle();
    await supabaseAdmin
      .from("profiles")
      .update({ xp: (prof?.xp ?? 0) + 15, updated_at: new Date().toISOString() })
      .eq("id", userId);

    return row;
  });

export const listTwinInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data } = await supabase
      .from("twin_insights")
      .select("id, headline, focus, memory, speed, confidence, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);
    return data ?? [];
  });
