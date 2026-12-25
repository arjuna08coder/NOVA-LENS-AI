import type { ReactNode } from 'react';
import { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { createScrimVariants, createDrawerVariants } from '../lib/animations';
import Header from './Header';
import FamilyContactModal from './FamilyContactModal';
import DemoPresetsDrawer from './DemoPresetsDrawer';
import Drawer from './Drawer';
import { cn } from '../lib/utils';
import heroVideoSrc from '../assets/nova-hero.mp4';
import heroPosterSrc from '../assets/nova-hero-poster.jpg';
import { HeroSettledProvider } from '../context/HeroStatusContext';

export default function Layout({ children }: { children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isWide, setIsWide] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [videoEnded, setVideoEnded] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const shouldReduceMotion = useReducedMotion() ?? false;

  const heroSettled = shouldReduceMotion || videoError || videoEnded;

  // Detect wide screen for drawer direction
  useEffect(() => {
    const checkWidth = () => {
      setIsWide(window.innerWidth >= 640);
    };
    checkWidth();
    window.addEventListener('resize', checkWidth);
    return () => window.removeEventListener('resize', checkWidth);
  }, []);

  const scrimVariants = createScrimVariants(shouldReduceMotion, drawerOpen);
  const drawerVariants = createDrawerVariants(shouldReduceMotion, drawerOpen, isWide);

  const closeDrawer = () => setDrawerOpen(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const handleEnded = () => {
      video.pause();
      setVideoEnded(true);
    };
    video.addEventListener('ended', handleEnded);
    return () => video.removeEventListener('ended', handleEnded);
  }, [shouldReduceMotion, videoError, videoEnded]);

  return (
    <HeroSettledProvider value={heroSettled}>
      <div className="min-h-screen w-full bg-background flex justify-center overflow-x-hidden relative">
        {/* Full-viewport hero video background */}
        <div className="fixed inset-0 z-0 overflow-hidden bg-background" aria-hidden="true">
          {heroSettled ? (
            <img src={heroPosterSrc} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <video
              ref={videoRef}
              src={heroVideoSrc}
              poster={heroPosterSrc}
              muted
              playsInline
              autoPlay
              preload="auto"
              onError={() => setVideoError(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-background/15 via-transparent to-background/45" />
        </div>

      {/* Layer 2: Scrim — only interactive while drawer is open */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            key="drawer-scrim"
            className="fixed inset-0 bg-black/50 z-40"
            variants={scrimVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={closeDrawer}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Layer 3: Single slim top bar with drawer toggle */}
      <div className="fixed top-0 left-0 right-0 z-40">
        <Header onMenuClick={() => setDrawerOpen(true)} />
      </div>

      {/* Layer 4: Scrollable foreground dock — full-bleed, content centered on a readable width with drawer offset */}
      <div className="relative z-10 w-full min-h-screen flex flex-col pt-20 pb-24 sm:px-8 py-6">
        <main className="flex-1 mx-auto w-full max-w-3xl flex flex-col gap-6 px-6 sm:px-8 py-6">
          {children}
        </main>
      </div>

      {/* Collapsible Drawer — only mounted while open so it can NEVER intercept page clicks */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.aside
            key="nav-drawer"
            className={cn(
              'fixed z-50 left-0 right-0 bottom-0 mx-auto w-full max-w-md rounded-t-3xl border-2 border-border bg-card shadow-[0_-18px_50px_-20px_rgba(14,116,196,0.45)] h-auto max-h-[85vh] overflow-y-auto'
            )}
            variants={drawerVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            role="dialog"
            aria-label="Menu"
            aria-modal="true"
          >
            <Drawer onClose={closeDrawer} />
          </motion.aside>
        )}
      </AnimatePresence>

        <FamilyContactModal />
        <DemoPresetsDrawer />
      </div>
    </HeroSettledProvider>
  );
}