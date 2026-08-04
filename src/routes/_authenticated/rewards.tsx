import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  Coins,
  Zap,
  Gift,
  Sparkles,
  Trophy,
  Loader2,
  Check,
  Lock,
  RotateCw,
  Target,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { StreakFire } from "@/components/StreakFire";
import {
  getGameState,
  claimChallenge,
  buyItem,
  equipItem,
  spinWheel,
  openMysteryBox,
} from "@/lib/gamify.functions";

export const Route = createFileRoute("/_authenticated/rewards")({
  head: () => ({
    meta: [
      { title: "Rewards & Coin Shop — EduNova AI" },
      {
        name: "description",
        content:
          "Track XP, levels, streaks and daily challenges, then spend coins on themes, avatars, frames, pets and profile effects.",
      },
      { property: "og:title", content: "Rewards & Coin Shop — EduNova AI" },
      {
        property: "og:description",
        content: "XP, levels, daily challenges, mystery box, spin wheel and the EduNova coin shop.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Rewards,
});

const KINDS = [
  { key: "theme", label: "Themes" },
  { key: "avatar", label: "Avatars" },
  { key: "frame", label: "Frames" },
  { key: "pet", label: "Pets" },
  { key: "effect", label: "Effects" },
] as const;

const UNLOCKS = [
  { level: 2, text: "Dark Blue theme + Astronaut avatar" },
  { level: 3, text: "Purple & Forest themes, Silver frame" },
  { level: 5, text: "Code Ninja + Math Wizard avatars, Neon Glow" },
  { level: 6, text: "AMOLED theme + Gold frame" },
  { level: 7, text: "Baby Dragon pet + Streak Flames" },
  { level: 8, text: "Aurora animated frame" },
];

function Rewards() {
  const qc = useQueryClient();
  const fetchState = useServerFn(getGameState);
  const claim = useServerFn(claimChallenge);
  const buy = useServerFn(buyItem);
  const equip = useServerFn(equipItem);
  const spin = useServerFn(spinWheel);
  const box = useServerFn(openMysteryBox);
  const [busy, setBusy] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["game-state"],
    queryFn: () => fetchState({ data: undefined as never }),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["game-state"] });
    qc.invalidateQueries({ queryKey: ["profile-sidebar"] });
  };

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await fn();
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  };

  if (isLoading || !data) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
      </div>
    );
  }

  const p = data.profile;
  const loadout = data.loadout as Record<string, string | null>;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-6">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-nova p-6 text-white shadow-glow">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-widest opacity-80">
              EduNova economy
            </div>
            <h1 className="font-display text-2xl font-bold md:text-3xl">
              Level {p.level} · {p.displayName}
            </h1>
            <div className="mt-3 w-64 max-w-full">
              <div className="flex justify-between text-[11px] opacity-90">
                <span>{p.xpInLevel}/100 XP</span>
                <span>Level {p.level + 1}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/25">
                <motion.div
                  className="h-full rounded-full bg-white"
                  initial={{ width: 0 }}
                  animate={{ width: `${p.xpInLevel}%` }}
                  transition={{ duration: 0.7 }}
                />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-white/15 px-4 py-3 text-center">
              <Zap className="mx-auto h-4 w-4" />
              <div className="mt-1 text-lg font-bold">{p.xp}</div>
              <div className="text-[10px] uppercase opacity-80">XP</div>
            </div>
            <div className="rounded-2xl bg-white/15 px-4 py-3 text-center">
              <Coins className="mx-auto h-4 w-4" />
              <div className="mt-1 text-lg font-bold">{p.coins}</div>
              <div className="text-[10px] uppercase opacity-80">Coins</div>
            </div>
            <div className="rounded-2xl bg-white/15 px-4 py-3 text-center">
              <StreakFire streak={p.streak} size="sm" />
              <div className="text-[10px] uppercase opacity-80">Streak</div>
            </div>
          </div>
        </div>
      </div>

      <Tabs defaultValue="challenges" className="mt-6">
        <TabsList className="rounded-xl">
          <TabsTrigger value="challenges">Daily challenges</TabsTrigger>
          <TabsTrigger value="shop">Coin shop</TabsTrigger>
          <TabsTrigger value="luck">Box & wheel</TabsTrigger>
          <TabsTrigger value="badges">Badges</TabsTrigger>
        </TabsList>

        {/* -------------------------------------------------- challenges */}
        <TabsContent value="challenges" className="mt-4 space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            {data.challenges.map((c) => {
              const done = c.progress >= c.target;
              return (
                <Card key={c.id} className="rounded-2xl p-4 shadow-card">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-semibold">
                        <Target className="h-4 w-4 text-accent" />
                        {c.title}
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        +{c.xp_reward} XP · +{c.coin_reward} coins
                      </div>
                    </div>
                    {c.claimed_at ? (
                      <Badge className="shrink-0 bg-success/15 text-success">Claimed</Badge>
                    ) : (
                      <Button
                        size="sm"
                        disabled={!done || busy === c.id}
                        onClick={() => run(c.id, () => claim({ data: { id: c.id } }))}
                      >
                        {busy === c.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : done ? (
                          "Claim"
                        ) : (
                          "In progress"
                        )}
                      </Button>
                    )}
                  </div>
                  <div className="mt-3">
                    <Progress value={(c.progress / c.target) * 100} className="h-2" />
                    <div className="mt-1 text-right text-xs text-muted-foreground">
                      {c.progress}/{c.target}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <Card className="rounded-2xl p-4 shadow-card">
            <div className="mb-2 text-sm font-semibold">How you earn XP</div>
            <div className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
              <div>Lesson finished · +30 XP</div>
              <div>Quiz finished · +50 XP</div>
              <div>Daily login · +20 XP</div>
              <div>Homework solved · +100 XP</div>
              <div>Note written · +15 XP</div>
              <div>Mind map created · +25 XP</div>
              <div>Flashcard deck · +20 XP</div>
              <div>Revision notes · +25 XP</div>
            </div>
          </Card>

          <Card className="rounded-2xl p-4 shadow-card">
            <div className="mb-2 text-sm font-semibold">Recent rewards</div>
            {data.events.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nothing yet — finish a lesson to get started.
              </p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {data.events.map((e, i) => (
                  <li key={i} className="flex items-center justify-between gap-3">
                    <span className="truncate text-muted-foreground">
                      {(e.meta as { label?: string })?.label ?? e.action}
                    </span>
                    <span className="shrink-0 font-medium">
                      +{e.xp} XP · +{e.coins} 🪙
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </TabsContent>

        {/* -------------------------------------------------------- shop */}
        <TabsContent value="shop" className="mt-4 space-y-5">
          {KINDS.map((k) => {
            const items = data.items.filter((i) => i.kind === k.key);
            if (items.length === 0) return null;
            return (
              <div key={k.key}>
                <h2 className="mb-2 font-display text-lg font-bold">{k.label}</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((i) => {
                    const locked = p.level < i.min_level;
                    const equipped = loadout[k.key] === i.code;
                    return (
                      <Card key={i.id} className="rounded-2xl p-4 shadow-card">
                        <div className="flex items-start gap-3">
                          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-hover text-xl">
                            {i.emoji}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 font-semibold">
                              {i.name}
                              {equipped && (
                                <Badge className="bg-success/15 text-success">Equipped</Badge>
                              )}
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                              {i.description}
                            </p>
                          </div>
                        </div>
                        <div className="mt-3 flex items-center justify-between">
                          <span className="flex items-center gap-1 text-sm font-semibold">
                            {i.owned ? (
                              <span className="text-success">Owned</span>
                            ) : (
                              <>
                                <Coins className="h-4 w-4 text-warning" />
                                {i.price_coins}
                              </>
                            )}
                          </span>
                          {i.owned ? (
                            <Button
                              size="sm"
                              variant={equipped ? "secondary" : "default"}
                              disabled={equipped || busy === i.code}
                              onClick={() =>
                                run(i.code, () =>
                                  equip({ data: { code: i.code, kind: k.key } }),
                                )
                              }
                            >
                              {busy === i.code ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : equipped ? (
                                <Check className="h-4 w-4" />
                              ) : (
                                "Equip"
                              )}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              disabled={locked || busy === i.code || p.coins < i.price_coins}
                              onClick={() =>
                                run(i.code, async () => {
                                  await buy({ data: { code: i.code } });
                                  toast.success(`${i.name} unlocked!`);
                                })
                              }
                            >
                              {busy === i.code ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : locked ? (
                                <>
                                  <Lock className="mr-1 h-3.5 w-3.5" /> Lv {i.min_level}
                                </>
                              ) : (
                                "Buy"
                              )}
                            </Button>
                          )}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <Card className="rounded-2xl p-4 shadow-card">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-accent" /> Level unlocks
            </div>
            <ul className="space-y-1 text-sm">
              {UNLOCKS.map((u) => (
                <li
                  key={u.level}
                  className={p.level >= u.level ? "text-foreground" : "text-muted-foreground"}
                >
                  <span className="font-semibold">Level {u.level}</span> — {u.text}
                  {p.level >= u.level && " ✓"}
                </li>
              ))}
            </ul>
          </Card>
        </TabsContent>

        {/* ------------------------------------------------- box + wheel */}
        <TabsContent value="luck" className="mt-4 grid gap-4 md:grid-cols-2">
          <Card className="rounded-2xl p-6 text-center shadow-card">
            <motion.div
              className="mx-auto text-6xl"
              animate={spinning ? { rotate: 1440 } : { rotate: 0 }}
              transition={{ duration: 1.6, ease: "easeOut" }}
            >
              🎡
            </motion.div>
            <h2 className="mt-3 font-display text-xl font-bold">Daily spin wheel</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              One free spin every day — XP, coins, themes or avatars.
            </p>
            <Button
              className="mt-4"
              disabled={data.spinDone || busy === "spin"}
              onClick={() =>
                run("spin", async () => {
                  setSpinning(true);
                  const r = await spin({ data: undefined as never });
                  setTimeout(() => setSpinning(false), 1600);
                  if (r.ok) toast.success(`You won ${r.result.label}!`);
                  else toast.info("You already spun today — come back tomorrow.");
                })
              }
            >
              {busy === "spin" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : data.spinDone ? (
                "Spun today"
              ) : (
                <>
                  <RotateCw className="mr-1 h-4 w-4" /> Spin
                </>
              )}
            </Button>
          </Card>

          <Card className="rounded-2xl p-6 text-center shadow-card">
            <motion.div
              className="mx-auto text-6xl"
              animate={{ y: [0, -6, 0], rotate: [-3, 3, -3] }}
              transition={{ duration: 2.4, repeat: Infinity }}
            >
              🎁
            </motion.div>
            <h2 className="mt-3 font-display text-xl font-bold">Mystery box</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Finish 2 daily challenges to unlock today's box ({data.challengesDone}/2 done).
            </p>
            <Button
              className="mt-4"
              disabled={data.boxDone || data.challengesDone < 2 || busy === "box"}
              onClick={() =>
                run("box", async () => {
                  const r = await box({ data: undefined as never });
                  if (r.ok) toast.success(`The box contained ${r.result.label}!`);
                  else if (r.reason === "locked") toast.info("Finish 2 challenges first.");
                  else toast.info("Already opened today.");
                })
              }
            >
              {busy === "box" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : data.boxDone ? (
                "Opened today"
              ) : data.challengesDone < 2 ? (
                <>
                  <Lock className="mr-1 h-4 w-4" /> Locked
                </>
              ) : (
                <>
                  <Gift className="mr-1 h-4 w-4" /> Open box
                </>
              )}
            </Button>
          </Card>
        </TabsContent>

        {/* ------------------------------------------------------ badges */}
        <TabsContent value="badges" className="mt-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.badges.map((b) => {
              const earned = data.earnedBadges.includes(b.code);
              return (
                <Card
                  key={b.id}
                  className={`flex items-center gap-3 rounded-2xl p-4 shadow-card ${
                    earned ? "" : "opacity-55"
                  }`}
                >
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-hover text-xl">
                    {earned ? b.emoji : "🔒"}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-semibold">
                      {b.name}
                      {earned && <Trophy className="h-3.5 w-3.5 text-warning" />}
                    </div>
                    <p className="text-xs text-muted-foreground">{b.description}</p>
                  </div>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
