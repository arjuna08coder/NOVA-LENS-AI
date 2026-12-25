export interface MotionVariants {
  initial: { opacity: number; y: number };
  animate: { opacity: number; y: number };
  exit?: { opacity: number; y: number };
  transition: { duration: number; ease: 'easeOut' | 'easeInOut'; delay?: number };
}

/**
 * Calm settle transition - no bounce, respects prefers-reduced-motion
 * Returns variants for gentle fade + slide up (8px → 0)
 */
export function createSettleVariants(
  shouldReduceMotion: boolean,
  delay: number = 0
): MotionVariants {
  if (shouldReduceMotion) {
    return {
      initial: { opacity: 1, y: 0 },
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0, ease: 'easeOut' },
    };
  }

  return {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.25, ease: 'easeOut', delay },
  };
}

/**
 * Drawer slide variants - left-to-right on wide, bottom-up on narrow
 */
export function createDrawerVariants(
  shouldReduceMotion: boolean,
  isOpen: boolean,
  isWide: boolean
) {
  if (shouldReduceMotion) {
    return {
      initial: { opacity: 0, x: isWide ? -300 : 0, y: isWide ? 0 : 300 },
      animate: { opacity: isOpen ? 1 : 0, x: 0, y: 0 },
      exit: { opacity: 0, x: isWide ? -300 : 0, y: isWide ? 0 : 300 },
      transition: { duration: 0, ease: 'easeOut' },
    };
  }

  return {
    initial: { opacity: 0, x: isWide ? -300 : 0, y: isWide ? 0 : 300 },
    animate: { opacity: isOpen ? 1 : 0, x: 0, y: 0 },
    exit: { opacity: 0, x: isWide ? -300 : 0, y: isWide ? 0 : 300 },
    transition: { duration: 0.25, ease: 'easeOut' },
  };
}

/**
 * Scrim fade variants
 */
export function createScrimVariants(
  shouldReduceMotion: boolean,
  isOpen: boolean
) {
  if (shouldReduceMotion) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: isOpen ? 0.5 : 0 },
      exit: { opacity: 0 },
      transition: { duration: 0, ease: 'easeOut' },
    };
  }

  return {
    initial: { opacity: 0 },
    animate: { opacity: isOpen ? 0.5 : 0 },
    exit: { opacity: 0 },
    transition: { duration: 0.2, ease: 'easeOut' },
  };
}

/**
 * Button press scale - subtle tactile feedback only
 */
export const buttonPressVariants = {
  tap: { scale: 0.98 },
  hover: { scale: 1 },
};

/**
 * Calm card entrance - used for verdict/organic cards
 */
export function createCardVariants(
  shouldReduceMotion: boolean,
  index: number = 0
) {
  if (shouldReduceMotion) {
    return {
      initial: { opacity: 1, y: 0 },
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0, ease: 'easeOut' },
    };
  }

  return {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.25, ease: 'easeOut', delay: index * 0.05 },
  };
}