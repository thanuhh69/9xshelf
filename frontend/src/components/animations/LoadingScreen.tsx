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
    }, 450);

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
          exit={{ opacity: 0, transition: { duration: 0.2, ease: 'easeOut' } }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#FFFDF8] px-6"
        >
          <div className="relative flex flex-col items-center">
            <motion.div
              initial={{ scale: 0.88, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="flex h-24 w-24 items-center justify-center"
            >
              <img
                src="/logo-mark.png"
                alt="9X Shelf"
                width={96}
                height={96}
                loading="eager"
                decoding="async"
                className="h-24 w-24 rounded-2xl object-contain shadow-card"
              />
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1 }}
              className="mt-4 font-sans text-2xl font-extrabold tracking-tight"
            >
              <span className="text-[#1F2A44]">9X </span>
              <span className="text-[#2F54C7]">Shelf</span>
            </motion.p>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3, delay: 0.16 }}
              className="mt-1 text-xs font-semibold uppercase tracking-[0.24em] text-[#5B6578]"
            >
              by Quantum9X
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
