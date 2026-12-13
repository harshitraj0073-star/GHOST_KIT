import { useEffect, type RefObject } from 'react';

export function useRevealOnScroll(containerRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const root = containerRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;

    const nodes = Array.from(root.querySelectorAll<HTMLElement>('.gk-reveal'));
    if (nodes.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).dataset.visible = 'true';
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -30px 0px', threshold: 0.05 }
    );

    for (const el of nodes) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [containerRef]);
}
