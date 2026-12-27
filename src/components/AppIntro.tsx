import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import logo from "@/assets/logo.png";

/**
 * Cinematic app intro (~2.7s):
 * - Dark aurora gradient + ambient glow orbs + lightweight canvas particles
 * - Logo scales in with a glow ring and a soft light sweep
 * - App name letters stagger in; tagline and loader bar follow
 * - Exits with a gentle zoom/fade over the already-loaded app (never delays it)
 * - Skippable (click, Skip button, Esc / Enter / Space)
 * - Respects prefers-reduced-motion with a short static fade
 */
const TIMELINE = {
  normal: { exitAt: 2350, progress: 2.2 },
  reduced: { exitAt: 1200, progress: 0.8 },
};

const NAME_LEFT = "Edu".split("");
const NAME_RIGHT = "Nova".split("");

export function AppIntro({ onDone }: { onDone?: () => void }) {
  const [visible, setVisible] = useState(true);
  const [reduced, setReduced] = useState<boolean>(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  // React to live preference changes.
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const finish = useCallback(() => {
    setVisible(false);
  }, []);

  // Auto-complete after the timeline finishes.
  useEffect(() => {
    const timer = window.setTimeout(finish, reduced ? TIMELINE.reduced.exitAt : TIMELINE.normal.exitAt);
    return () => window.clearTimeout(timer);
  }, [finish, reduced]);

  // Keyboard skip + scroll lock while the overlay is visible.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [finish]);

  const timeline = reduced ? TIMELINE.reduced : TIMELINE.normal;
  const baseDelay = reduced ? 0 : 0.28;

  return (
    <AnimatePresence onExitComplete={() => onDone?.()}>
      {visible && (
        <motion.div
          key="app-intro"
          role="dialog"
          aria-modal="true"
          aria-label="EduNova AI is starting"
          onClick={finish}
          className="fixed inset-0 z-[200] flex cursor-pointer select-none items-center justify-center overflow-hidden bg-[#070b18] text-white"
          initial={{ opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.06, filter: "blur(8px)" }}
          transition={{ duration: reduced ? 0.25 : 0.4, ease: "easeInOut" }}
        >
          {/* Deep space gradient backdrop */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_10%,rgba(124,58,237,0.38),transparent_55%),radial-gradient(ellipse_at_85%_85%,rgba(37,99,235,0.32),transparent_55%),linear-gradient(160deg,#070b18_0%,#0d1326_55%,#05070f_100%)]" />

          {!reduced && (
            <>
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute -left-24 top-1/4 h-80 w-80 rounded-full bg-violet-600/30 blur-3xl"
                animate={{ x: [0, 40, 0], y: [0, -24, 0], opacity: [0.55, 0.85, 0.55] }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              />
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute -right-20 bottom-1/4 h-80 w-80 rounded-full bg-sky-500/25 blur-3xl"
                animate={{ x: [0, -36, 0], y: [0, 24, 0], opacity: [0.45, 0.8, 0.45] }}
                transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
              />
              <ParticleField />
            </>
          )}

          {/* Vignette to keep the center stage readable */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_35%,rgba(0,0,0,0.55)_100%)]" />

          <div className="relative flex flex-col items-center px-6 text-center">
            {/* Logo with glowing edges + soft light sweep */}
            <motion.div
              className="relative"
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.4 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
              transition={
                reduced
                  ? { duration: 0.3 }
                  : { type: "spring", stiffness: 170, damping: 15, mass: 0.9 }
              }
            >
              {!reduced && (
                <>
                  <motion.span
                    aria-hidden="true"
                    className="absolute -inset-6 rounded-[2.25rem] bg-[conic-gradient(from_0deg,rgba(167,139,250,0),rgba(167,139,250,0.9),rgba(56,189,248,0.9),rgba(167,139,250,0))] blur-xl"
                    animate={{ rotate: 360, opacity: [0.45, 0.9, 0.45] }}
                    transition={{
                      rotate: { duration: 4, repeat: Infinity, ease: "linear" },
                      opacity: { duration: 2.2, repeat: Infinity, ease: "easeInOut" },
                    }}
                  />
                  <motion.span
                    aria-hidden="true"
                    className="absolute -inset-3 rounded-[1.9rem] border border-violet-300/40"
                    initial={{ scale: 0.85, opacity: 0.8 }}
                    animate={{ scale: [0.92, 1.8], opacity: [0.7, 0] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut", delay: 0.45 }}
                  />
                </>
              )}

              <div className="relative grid h-28 w-28 place-items-center overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-white via-white to-violet-50 p-2 shadow-[0_0_60px_-6px_rgba(139,92,246,0.95),0_18px_40px_-15px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-white/30 sm:h-36 sm:w-36">
                <img
                  src={logo}
                  alt="EduNova AI logo"
                  draggable={false}
                  className="h-full w-full rounded-[1.25rem] object-contain"
                />
                {!reduced && (
                  <motion.span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/70 to-transparent mix-blend-overlay"
                    initial={{ x: "-120%" }}
                    animate={{ x: "340%" }}
                    transition={{ duration: 1.1, delay: 0.75, ease: "easeInOut" }}
                  />
                )}
              </div>
            </motion.div>

            {/* Staggered app name */}
            <h1
              className="mt-8 flex items-center font-display text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl"
              aria-label="EduNova AI"
            >
              <span className="flex" aria-hidden="true">
                {NAME_LEFT.map((ch, i) => (
                  <motion.span
                    key={`l-${i}`}
                    className="text-white"
                    initial={reduced ? { opacity: 0 } : { opacity: 0, y: 22, filter: "blur(10px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 0.5, delay: baseDelay + i * 0.045, ease: "easeOut" }}
                  >
                    {ch}
                  </motion.span>
                ))}
              </span>
              <span className="flex" aria-hidden="true">
                {NAME_RIGHT.map((ch, i) => (
                  <motion.span
                    key={`r-${i}`}
                    className="bg-gradient-to-r from-violet-300 via-fuchsia-200 to-sky-300 bg-clip-text text-transparent"
                    initial={reduced ? { opacity: 0 } : { opacity: 0, y: 22, filter: "blur(10px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{
                      duration: 0.5,
                      delay: baseDelay + (NAME_LEFT.length + i) * 0.045,
                      ease: "easeOut",
                    }}
                  >
                    {ch}
                  </motion.span>
                ))}
              </span>
              <motion.span
                aria-hidden="true"
                className="ml-2 rounded-lg border border-white/15 bg-white/10 px-2 py-0.5 text-[0.32em] font-bold uppercase tracking-[0.22em] text-sky-200 backdrop-blur sm:ml-3"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: reduced ? 0.2 : 0.85 }}
              >
                AI
              </motion.span>
            </h1>

            {/* Tagline */}
            <motion.p
              className="mt-4 max-w-md text-sm text-slate-300/90 sm:text-base"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: reduced ? 0.25 : 1.0, ease: "easeOut" }}
            >
              Learn anything with your personal AI tutor.
            </motion.p>

            {/* Soft loading bar */}
            <div className="mt-8 h-1 w-40 overflow-hidden rounded-full bg-white/10 sm:w-48">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-violet-400 via-fuchsia-400 to-sky-400"
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: timeline.progress, ease: "easeInOut", delay: reduced ? 0.1 : 0.2 }}
              />
            </div>
          </div>

          {/* Skip control */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              finish();
            }}
            aria-label="Skip intro"
            className="absolute right-4 top-4 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white/90 backdrop-blur transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 sm:right-6 sm:top-6"
          >
            Skip intro <span className="hidden text-white/50 sm:inline">Esc</span>
          </button>

          <div className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 text-[11px] font-medium tracking-wide text-white/40">
            EduNova AI
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Lightweight floating particle field drawn on a single canvas. */
function ParticleField() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let width = 0;
    let height = 0;

    const count = window.innerWidth < 640 ? 22 : 40;
    const colors = ["167,139,250", "56,189,248", "255,255,255"];
    const particles = Array.from({ length: count }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.8,
      vx: (Math.random() - 0.5) * 0.00035,
      vy: -(0.00018 + Math.random() * 0.0005),
      alpha: 0.25 + Math.random() * 0.55,
      color: colors[i % colors.length],
      phase: Math.random() * Math.PI * 2,
    }));

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let raf = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y < -0.05) {
          p.y = 1.05;
          p.x = Math.random();
        }
        if (p.x < -0.05) p.x = 1.05;
        else if (p.x > 1.05) p.x = -0.05;

        const twinkle = 0.6 + 0.4 * Math.sin(now / 700 + p.phase);
        ctx.beginPath();
        ctx.fillStyle = `rgba(${p.color},${(p.alpha * twinkle).toFixed(3)})`;
        ctx.arc(p.x * width, p.y * height, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(draw);
      }
    };

    raf = requestAnimationFrame(draw);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}
