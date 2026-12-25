import { createContext, useContext } from 'react';

// True once the hero intro has finished (video ended, errored, or reduced
// motion). Consumers use this to reveal page content only after the intro.
const HeroSettledContext = createContext(false);

export const HeroSettledProvider = HeroSettledContext.Provider;

export function useHeroSettled() {
  return useContext(HeroSettledContext);
}
