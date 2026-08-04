import { motion } from "motion/react";

/** Animated streak fire — grows with the streak length. */
export function StreakFire({ streak, size = "md" }: { streak: number; size?: "sm" | "md" | "lg" }) {
  const flames = streak >= 100 ? 3 : streak >= 10 ? 2 : 1;
  const px = size === "lg" ? "text-4xl" : size === "sm" ? "text-base" : "text-2xl";
  return (
    <div className="flex items-center gap-1">
      <div className={`flex ${px} leading-none`}>
        {Array.from({ length: flames }).map((_, i) => (
          <motion.span
            key={i}
            initial={{ scale: 0.9 }}
            animate={{ scale: [0.92, 1.08, 0.96], rotate: [-4, 4, -2], y: [0, -2, 0] }}
            transition={{ duration: 1.1 + i * 0.25, repeat: Infinity, ease: "easeInOut" }}
            style={{ marginLeft: i ? -6 : 0, filter: "drop-shadow(0 0 8px rgba(249,115,22,.55))" }}
          >
            🔥
          </motion.span>
        ))}
      </div>
      <span className="text-sm font-bold">{streak}d</span>
    </div>
  );
}
