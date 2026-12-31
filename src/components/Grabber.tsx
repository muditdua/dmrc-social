'use client';
import { useRef, type PointerEvent } from 'react';

/** Phone-only handle: drag the sheet down to close it. The sheet is the closest [data-sheet]. */
export default function Grabber({ onClose }: { onClose: () => void }) {
  const start = useRef<number | null>(null);
  const move = (e: PointerEvent, done = false) => {
    if (start.current === null) return;
    const sheet = e.currentTarget.closest<HTMLElement>('[data-sheet]')!;
    const dy = Math.max(0, e.clientY - start.current);
    sheet.style.transition = done ? '' : 'none';
    sheet.style.transform = done ? '' : `translateY(${dy}px)`;
    if (done) { start.current = null; if (dy > 70) onClose(); }
  };
  return (
    <div aria-hidden className="flex h-6 w-full shrink-0 cursor-grab touch-none items-center justify-center md:hidden"
      onPointerDown={(e) => { start.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={move} onPointerUp={(e) => move(e, true)} onPointerCancel={(e) => move(e, true)}>
      <span className="h-1 w-10 rounded-full bg-current opacity-30" />
    </div>
  );
}
