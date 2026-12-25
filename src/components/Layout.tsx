import type { ReactNode } from 'react';
import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { createScrimVariants, createDrawerVariants } from '../lib/animations';
import Header from './Header';
import FamilyContactModal from './FamilyContactModal';
import DemoPresetsDrawer from './DemoPresetsDrawer';
import Drawer from './Drawer';
import { cn } from '../lib/utils';

export default function Layout({ children }: { children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const shouldReduceMotion = useReducedMotion() ?? false;

  const scrimVariants = createScrimVariants(shouldReduceMotion, drawerOpen);
  const drawerVariants = createDrawerVariants(shouldReduceMotion, drawerOpen);

  const closeDrawer = () => setDrawerOpen(false);

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-background text-foreground">
      {/* Quiet top bar */}
      <div className="fixed inset-x-0 top-0 z-50">
        <Header menuOpen={drawerOpen} onMenuClick={() => setDrawerOpen(true)} />
      </div>

      {/* Scrim */}
      <motion.div
        className="fixed inset-0 z-40 bg-foreground/30"
        variants={scrimVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        style={{ pointerEvents: drawerOpen ? 'auto' : 'none' }}
        onClick={closeDrawer}
        aria-hidden="true"
      />

      {/* Content */}
      <div className="relative z-10 flex min-h-screen w-full flex-col pt-24 pb-safe">
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-5 py-6 sm:px-8 lg:px-12">
          {children}
        </main>
      </div>

      {/* Bottom-sheet menu */}
      <motion.aside
        id="app-menu"
        className={cn(
          'fixed bottom-0 left-0 right-0 z-50 mx-auto w-full max-w-lg rounded-t-[20px] border border-b-0 border-border bg-card shadow-[0_8px_24px_rgba(0,0,0,0.08)]',
          'max-h-[85vh]'
        )}
        variants={drawerVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        role="dialog"
        aria-label="Menu"
        aria-modal="true"
        aria-hidden={!drawerOpen}
        style={{
          pointerEvents: drawerOpen ? 'auto' : 'none',
          visibility: drawerOpen ? 'visible' : 'hidden',
        }}
      >
        <Drawer onClose={closeDrawer} />
      </motion.aside>

      <FamilyContactModal />
      <DemoPresetsDrawer />
    </div>
  );
}
