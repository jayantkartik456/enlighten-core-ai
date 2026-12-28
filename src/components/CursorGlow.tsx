import { useEffect, useRef } from "react";

/**
 * Soft cursor glow that follows the pointer. Purely decorative; hidden on
 * touch devices. Runs regardless of prefers-reduced-motion (site owner
 * preference) — the typeof window check prevents SSR hydration mismatch.
 */
export function CursorGlow() {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Only run on client — server has no window
    if (typeof window === "undefined") return;

    const finePointer = window.matchMedia("(pointer: fine)");
    if (!finePointer.matches) return;

    const el = ref.current;
    if (!el) return;
    el.style.opacity = "1";

    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let tx = x;
    let ty = y;
    let raf = 0;

    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
    };

    const tick = () => {
      x += (tx - x) * 0.12;
      y += (ty - y) * 0.12;
      el.style.transform = `translate(${x - 180}px, ${y - 180}px)`;
      raf = window.requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    raf = window.requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[100] hidden md:block"
      style={{
        width: 360,
        height: 360,
        borderRadius: "50%",
        background:
          "radial-gradient(circle, color-mix(in oklab, var(--primary) 42%, transparent) 0%, color-mix(in oklab, var(--accent) 22%, transparent) 38%, transparent 70%)",
        filter: "blur(18px)",
        mixBlendMode: "screen",
        opacity: 0,
        transition: "opacity 300ms ease",
        willChange: "transform",
      }}
    />
  );
}