import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

const STORAGE_KEY = '9xshelf_intro_seen_v1';

/**
 * Bright Warm Ivory first-visit loading screen (< 1.3s, skippable, respects reduced motion).
 */
export function LoadingScreen() {
  const reducedMotion = usePrefersReducedMotion();
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return !window.sessionStorage.getItem(STORAGE_KEY);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (reducedMotion && visible) {
      dismiss();
      return;
    }
    if (!visible) return;

    const timer = window.setTimeout(() => {
      dismiss();
    }, 1250);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        dismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [reducedMotion, visible]);

  function dismiss() {
    setVisible(false);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // ignore
    }
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="status"
          aria-label="Opening 9X Shelf"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.32, ease: 'easeOut' } }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#FFFDF8] px-6"
        >
          <div className="relative flex flex-col items-center">
            <div className="relative flex h-28 w-44 items-center justify-center perspective-1200">
              <motion.div
                initial={{ rotateY: 0, x: 0, opacity: 0.45 }}
                animate={{ rotateY: -46, x: -34, opacity: 1 }}
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                className="h-24 w-16 origin-right rounded-l-md border border-[#E6E8EF] bg-[#EEF4FF] shadow-card"
              />
              <motion.div
                initial={{ scaleY: 0.2, opacity: 0 }}
                animate={{ scaleY: 1, opacity: 1 }}
                transition={{ duration: 0.5 }}
                className="h-24 w-[3px] rounded-full bg-[#F2B84B]"
              />
              <motion.div
                initial={{ rotateY: 0, x: 0, opacity: 0.45 }}
                animate={{ rotateY: 46, x: 34, opacity: 1 }}
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                className="h-24 w-16 origin-left rounded-r-md border border-[#E6E8EF] bg-[#FFEFE5] shadow-card"
              />
              <motion.div
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.6, delay: 0.12 }}
                className="absolute inset-0 flex items-center justify-center"
              >
                <span className="font-serif text-3xl font-bold tracking-tight text-[#1F2A44]">
                  9<span className="text-[#3457C9]">X</span>
                </span>
              </motion.div>
            </div>

            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.25 }}
              className="mt-4 font-serif text-xl font-bold text-[#1F2A44]"
            >
              9X Shelf <span className="font-sans text-xs font-semibold uppercase tracking-widest text-[#5B6578]">by Quantum9X</span>
            </motion.p>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.4 }}
              className="mt-1 text-xs font-medium uppercase tracking-[0.24em] text-[#3457C9]"
            >
              Discover. Read. Grow.
            </motion.p>
          </div>

          <button
            type="button"
            onClick={dismiss}
            className="mt-10 rounded-full border border-[#E6E8EF] bg-white px-5 py-2 text-xs font-medium text-[#5B6578] shadow-sm transition-colors hover:border-[#3457C9] hover:text-[#3457C9]"
          >
            Skip intro
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
