import type { Variants } from 'framer-motion';

/** One easing curve for the whole app. */
export const CALM_EASE = [0.22, 1, 0.36, 1] as const;

const CALM_TRANSITION = { duration: 0.4, ease: CALM_EASE };

/**
 * Calm settle transition - no bounce, respects prefers-reduced-motion.
 * Fade + 8px rise for the main content.
 */
export function createSettleVariants(
  shouldReduceMotion: boolean,
  delay: number = 0
): Variants {
  if (shouldReduceMotion) {
    return {
      initial: { opacity: 1, y: 0 },
      animate: { opacity: 1, y: 0, transition: { duration: 0, ease: CALM_EASE } },
    };
  }

  return {
    initial: { opacity: 0, y: 8 },
    animate: {
      opacity: 1,
      y: 0,
      transition: { ...CALM_TRANSITION, delay },
    },
  };
}

/**
 * Drawer slide variants - bottom sheet rises a short distance and fades in.
 */
export function createDrawerVariants(
  shouldReduceMotion: boolean,
  isOpen: boolean
): Variants {
  if (shouldReduceMotion) {
    return {
      initial: { opacity: 0, y: 16 },
      animate: {
        opacity: isOpen ? 1 : 0,
        y: isOpen ? 0 : 16,
        transition: { duration: 0, ease: CALM_EASE },
      },
      exit: {
        opacity: 0,
        y: 16,
        transition: { duration: 0, ease: CALM_EASE },
      },
    };
  }

  return {
    initial: { opacity: 0, y: 16 },
    animate: {
      opacity: isOpen ? 1 : 0,
      y: isOpen ? 0 : 16,
      transition: { duration: 0.3, ease: CALM_EASE },
    },
    exit: {
      opacity: 0,
      y: 16,
      transition: { duration: 0.2, ease: CALM_EASE },
    },
  };
}

/**
 * Scrim fade variants
 */
export function createScrimVariants(
  shouldReduceMotion: boolean,
  isOpen: boolean
): Variants {
  if (shouldReduceMotion) {
    return {
      initial: { opacity: 0 },
      animate: {
        opacity: isOpen ? 0.4 : 0,
        transition: { duration: 0, ease: CALM_EASE },
      },
      exit: { opacity: 0, transition: { duration: 0, ease: CALM_EASE } },
    };
  }

  return {
    initial: { opacity: 0 },
    animate: {
      opacity: isOpen ? 0.4 : 0,
      transition: { duration: 0.2, ease: CALM_EASE },
    },
    exit: { opacity: 0, transition: { duration: 0.2, ease: CALM_EASE } },
  };
}

/**
 * Calm card entrance - optional small stagger for list items.
 */
export function createCardVariants(
  shouldReduceMotion: boolean,
  index: number = 0
): Variants {
  if (shouldReduceMotion) {
    return {
      initial: { opacity: 1, y: 0 },
      animate: { opacity: 1, y: 0, transition: { duration: 0, ease: CALM_EASE } },
    };
  }

  const capped = Math.min(index, 5);
  return {
    initial: { opacity: 0, y: 8 },
    animate: {
      opacity: 1,
      y: 0,
      transition: { ...CALM_TRANSITION, delay: capped * 0.05 },
    },
  };
}
