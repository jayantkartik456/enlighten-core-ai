/**
 * EduNova AI — Premium Animation System
 * Shared motion variants and keyframe presets for consistent interactions.
 */

import type { Variants } from "framer-motion";

/** Gentle vertical float with a hint of rotation. */
export const float = {
  y: [0, -20, 0],
  rotate: [0, 6, -6, 0],
  transition: { duration: 6, repeat: Infinity, ease: "easeInOut" },
};

/** Soft pulsing glow. */
export const pulseGlow = {
  opacity: [1, 0.5, 1],
  transition: { duration: 3, repeat: Infinity, ease: "easeInOut" },
};

/** Entrance slide-up. */
export const slideUp = {
  initial: { opacity: 0, y: 30 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
};

/** Animated border highlight. */
export const borderShine = {
  boxShadow: [
    "0 0 0 1px var(--border)",
    "0 0 0 2px var(--primary)",
    "0 0 0 1px var(--border)",
  ],
  transition: { duration: 2.4, repeat: Infinity, ease: "easeInOut" },
};

/** Magnetic pull (uses CSS custom properties for the target offset). */
export const magneticPull = {
  x: [0, "var(--tx-target, 0px)"],
  y: [0, "var(--ty-target, 0px)"],
  transition: { type: "spring", stiffness: 300, damping: 30 },
};

/** Gradient sweep reveal. */
export const gradientReveal = {
  backgroundPosition: ["0% 50%", "100% 50%"],
  transition: { duration: 3, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" },
};

/** Ripple ring used on click/tap. */
export const ripple = {
  scale: [0, 2],
  opacity: [0.4, 0],
  transition: { duration: 0.6, ease: "easeOut" },
};

/** Subtle lift/tilt for cards. */
export const cardLift = {
  y: [0, -4, 0],
  rotateX: [0, 2, 0],
  transition: { duration: 4, repeat: Infinity, ease: "easeInOut" },
};

/** Slow background position shift. */
export const bgShift = {
  backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"],
  transition: { duration: 12, repeat: Infinity, ease: "easeInOut" },
};

/** Orbit path around a centre point. */
export const orbit = {
  rotate: [0, 360],
  transition: { duration: 14, repeat: Infinity, ease: "linear" },
};

/** Continuous spin. */
export const spin = {
  rotate: [0, 360],
  transition: { duration: 8, repeat: Infinity, ease: "linear" },
};

/** Magnetic button variants. */
export const magneticButtonVariants: Variants = {
  hover: {
    scale: 1.03,
    transition: { type: "spring", stiffness: 300, damping: 30 },
  },
  press: { scale: 0.98 },
};

/** Card tilt variants (use with cursor-driven motion values for full 3D tilt). */
export const cardTiltVariants: Variants = {
  rest: { rotateX: 0, rotateY: 0 },
  hover: {
    rotateX: 4,
    rotateY: -4,
    transition: { type: "spring", stiffness: 300, damping: 30 },
  },
};

/** Page entrance variants. */
export const pageEnterVariants: Variants = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 },
};

/** Stagger children for lists. */
export const staggerChildrenVariants: Variants = {
  animate: {
    transition: { staggerChildren: 0.1, delayChildren: 0 },
  },
};

/** Shimmer effect for loading. */
export const shimmer = {
  backgroundPosition: ["-200% center", "200% center"],
  transition: { duration: 2, repeat: Infinity, ease: "linear" },
};

export const shimmerVariant: Variants = {
  animate: {
    backgroundPosition: "200% center",
    transition: { duration: 2, repeat: Infinity, ease: "linear" },
  },
};

/** Success checkmark animation. */
export const checkmark = {
  pathLength: [0, 1],
  opacity: [0, 1],
  transition: { duration: 0.5, ease: "easeOut" },
};

export const checkmarkVariant: Variants = {
  animate: {
    transition: { type: "spring", stiffness: 200, damping: 30 },
  },
};

/** Progress bar fill. */
export const progressBar = {
  width: ["0%", "100%"],
  transition: { duration: 0.8, ease: "easeOut" },
};

export const progressVariant: Variants = {
  animate: {
    transition: { type: "spring", stiffness: 300, damping: 30 },
  },
};

/** Counter animation (animate numeric values with a tween). */
export const counter = {
  transition: { duration: 0.7, ease: "easeOut" },
};

/** Notification slide. */
export const notificationSlide = {
  x: ["100%", "0%"],
  opacity: [0, 1],
  transition: { duration: 0.3, ease: "easeOut" },
};

export const notificationVariant: Variants = {
  enter: { x: 0, opacity: 1, transition: { duration: 0.3 } },
  exit: { x: "100%", opacity: 0, transition: { duration: 0.3, delay: 0.8 } },
};

/** Page transitions. */
export const pageEnter = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 },
};
