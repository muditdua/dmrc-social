'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/** One scrollable row with no scrollbar; the right edge fades while there is more to see. */
export default function ChipRow({ children }: { children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const measure = () => { const el = row.current!; setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 1); };
  useEffect(measure);
  useEffect(() => {
    const el = row.current!;
    // Let an ordinary mouse wheel scroll sideways.
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || el.scrollWidth <= el.clientWidth) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY + e.deltaX;
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);
  return (
    <div ref={row} onScroll={measure} className={`scrollbar-none flex flex-nowrap gap-1 overflow-x-auto whitespace-nowrap ${more ? 'fade-right' : ''}`}>
      {children}
    </div>
  );
}
