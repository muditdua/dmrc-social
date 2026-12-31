'use client';
import { Info } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const WIDTH = 240;

/** Floating fare rules: hover or focus previews, click or tap pins. Never part of the card's layout. */
export default function FareInfo() {
  const button = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);
  const [preview, setPreview] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const open = pinned || preview;
  const close = () => { setPinned(false); setPreview(false); };
  const measure = () => {
    const b = button.current!.getBoundingClientRect();
    setPos({ top: b.bottom + 6, left: Math.max(8, Math.min(b.right - WIDTH, window.innerWidth - WIDTH - 8)) });
  };

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!button.current?.contains(e.target as Node) && !tip.current?.contains(e.target as Node)) close();
    };
    // Capture phase: Esc closes only this popover, not the route behind it.
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('keydown', escape, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('keydown', escape, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <>
      <button ref={button} type="button" className="self-center rounded-full p-1" aria-label="Fare rules" aria-expanded={open} aria-describedby="fare-rules"
        onClick={() => { measure(); if (pinned) close(); else setPinned(true); }}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') { measure(); setPreview(true); } }}
        onPointerLeave={() => setPreview(false)}
        onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) { measure(); setPreview(true); } }}
        onBlur={() => setPreview(false)}>
        <Info size={16} />
      </button>
      {typeof document !== 'undefined' && createPortal(
        <div className={document.querySelector('.dark-ui') ? 'dark-ui' : ''}>
          <div ref={tip} id="fare-rules" role="tooltip" data-open={open} style={{ ...pos, width: WIDTH }} className="panel fare-tip fixed z-[1250] p-2 text-xs">
            Smart Card: 10% off the token fare. Off-peak (before 8 am, 12–5 pm, after 9 pm): an extra 10% off the Smart Card fare.
            Sundays and national holidays use lower fares, and DMRC may not give the off-peak extra then.
            <span className="mt-1 block">No off-peak extra on the Airport Express. Rapid Metro is ₹20 flat.</span>
            <span className="mt-1 block">Exit time limit: 65 min up to 12 km, 100 min for 12–21 km, 180 min beyond.</span>
            <strong className="mt-1 block">Fares and distances are estimates and may be inaccurate. Please verify on the official DMRC app or site.</strong>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
