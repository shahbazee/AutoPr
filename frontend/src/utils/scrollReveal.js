import { useEffect } from 'react';

/**
 * Observe `[data-reveal]` blocks inside `rootRef` and reveal them once visible.
 * Content remains visible if IntersectionObserver is unavailable or reduced motion is preferred.
 */
export function useScrollReveal(rootRef, triggerKey = '') {
  useEffect(() => {
    const root = rootRef?.current;
    if (!root || typeof window === 'undefined') return undefined;

    const prefersReduced =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const targets = Array.from(root.querySelectorAll('[data-reveal]'));
    if (targets.length === 0) return undefined;

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      document.documentElement.classList.remove('reveal-enabled');
      targets.forEach((el) => el.classList.add('is-revealed'));
      return undefined;
    }

    document.documentElement.classList.add('reveal-enabled');

    // Immediately mark elements already near/inside the viewport so fold never flickers
    const vh = window.innerHeight || 900;
    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.96) {
        el.classList.add('is-revealed');
      }
    });

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.06, rootMargin: '0px 0px -24px 0px' }
    );

    targets.forEach((el) => {
      if (!el.classList.contains('is-revealed')) {
        observer.observe(el);
      }
    });

    // Safety fallback so scrolled content never remains hidden
    const fallbackTimer = setTimeout(() => {
      targets.forEach((el) => el.classList.add('is-revealed'));
    }, 1800);

    return () => {
      clearTimeout(fallbackTimer);
      observer.disconnect();
    };
  }, [rootRef, triggerKey]);
}
