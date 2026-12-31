'use client';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKey } from 'react';
import { createPortal } from 'react-dom';
import { lines } from '@/data/lines';
import type { LineId, Station } from '@/data/types';

type Props = {
  label: string;
  /** Stations that may be picked. */
  stations: Station[];
  selected: string[];
  onPick: (id: string) => void;
  /** Single choice: the input shows the pick and the menu closes after choosing. */
  single?: boolean;
};

const WIDTH = 224;

/** Where the menu goes: below the input, or above it when there is little room. */
function place(anchor: DOMRect) {
  const narrow = window.innerWidth < 640;
  const below = window.innerHeight - anchor.bottom - 12;
  const up = below < 260 && anchor.top > below;
  const vertical = up ? { bottom: window.innerHeight - anchor.top + 4 } : { top: anchor.bottom + 4 };
  const maxHeight = Math.min(420, up ? anchor.top - 12 : below);
  // Phones get a bottom sheet instead of a floating menu.
  if (narrow) {
    const sheet = { left: 8, right: 8, bottom: 8, maxHeight: '70dvh' };
    return { narrow, main: sheet, sub: sheet };
  }
  const left = Math.max(8, Math.min(anchor.left, window.innerWidth - WIDTH - 8));
  // The submenu opens to the right, and flips only if it would leave the screen.
  const right = left + WIDTH + 4;
  const subLeft = right + WIDTH <= window.innerWidth - 8 ? right : Math.max(8, left - WIDTH - 4);
  return { narrow, main: { ...vertical, maxHeight, left, width: WIDTH }, sub: { ...vertical, maxHeight, left: subLeft, width: WIDTH } };
}

export default function StationPicker({ label, stations, selected, onPick, single }: Props) {
  const [open, setOpen] = useState(false);
  const [line, setLine] = useState<LineId | null>(null);
  const [query, setQuery] = useState('');
  const [pos, setPos] = useState<ReturnType<typeof place> | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const close = () => { setOpen(false); setLine(null); setQuery(''); };

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => setPos(place(input.current!.getBoundingClientRect()));
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => { window.removeEventListener('resize', update); window.removeEventListener('scroll', update, true); };
  }, [open, selected.length]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menu.current?.contains(t) && !input.current?.contains(t)) close();
    };
    // Capture phase, so Esc closes one level here before Settings hears it.
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      e.preventDefault();
      if (line) setLine(null); else close();
      input.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('keydown', escape, true);
    return () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('keydown', escape, true); };
  }, [open, line]);

  const focusIn = (panel: string) => setTimeout(() => menu.current?.querySelector<HTMLElement>(`[data-panel="${panel}"] button:not(:disabled)`)?.focus());
  const keys = (e: ReactKey) => {
    const el = document.activeElement as HTMLElement;
    const panel = el.closest<HTMLElement>('[data-panel]');
    if (!panel) return;
    const items = [...panel.querySelectorAll<HTMLElement>('button:not(:disabled)')];
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step) items[(items.indexOf(el) + step + items.length) % items.length]?.focus();
    else if (e.key === 'ArrowRight' && el.dataset.line) { setLine(el.dataset.line as LineId); focusIn('stations'); }
    else if (e.key === 'ArrowLeft' && line) { setLine(null); focusIn('lines'); }
    else return;
    e.preventDefault();
  };

  const pick = (id: string) => {
    onPick(id);
    if (single) { close(); input.current?.focus(); } else setQuery('');
  };
  const byName = (a: Station, b: Station) => a.name.localeCompare(b.name);
  const row = (s: Station) => {
    const on = selected.includes(s.id);
    return (
      <button key={s.id} type="button" className={`menu-row ${on ? 'opacity-50' : ''}`} disabled={on && !single} onClick={() => pick(s.id)}>
        <span className="flex-1">{s.name}</span>{on && <Check size={14} />}
      </button>
    );
  };
  const current = lines.find((l) => l.id === line);
  const onLine = stations.filter((s) => line && s.lineIds.includes(line)).sort(byName);
  const found = stations.filter((s) => s.name.toLowerCase().includes(query.trim().toLowerCase())).sort(byName);
  const searching = !!query.trim();
  const value = single ? stations.find((s) => s.id === selected[0])?.name ?? '' : '';

  const header = (
    <div className="menu-head">
      <input className="field" aria-label="Search stations" placeholder="Search stations" value={query} onChange={(e) => { setLine(null); setQuery(e.target.value); }} />
      <button type="button" className="rounded-full p-2" aria-label="Close picker" onClick={close}><X size={18} /></button>
    </div>
  );

  return (
    <>
      <input ref={input} className="field" aria-label={label} aria-haspopup="menu" aria-expanded={open} placeholder={label} autoComplete="off" readOnly={typeof window !== 'undefined' && window.innerWidth < 640}
        value={open && !pos?.narrow ? query : value}
        onClick={() => setOpen(true)}
        onChange={(e) => { setOpen(true); setLine(null); setQuery(e.target.value); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); focusIn(searching ? 'results' : 'lines'); }
          if (e.key === 'Enter') { e.preventDefault(); if (searching && found[0] && !selected.includes(found[0].id)) pick(found[0].id); else setOpen(true); }
          if (e.key === 'Tab') close();
        }} />
      {open && pos && createPortal(
        // Portalled to <body> so no modal or scroll container can clip it.
        <div ref={menu} className={document.querySelector('.dark-ui') ? 'dark-ui' : ''} onKeyDown={keys}>
          {pos.narrow && <div aria-hidden className="fixed inset-0 z-[1390] bg-black/40" onClick={close} />}
          {searching ? (
            <div data-panel="results" role="menu" className="panel menu" style={pos.main as CSSProperties}>
              {pos.narrow && header}
              {found.length ? found.map(row) : <p className="px-2 py-1">No matching station.</p>}
            </div>
          ) : (
            <>
              {!(pos.narrow && line) && (
                <div data-panel="lines" role="menu" className="panel menu menu-slide" style={pos.main as CSSProperties}>
                  {pos.narrow && header}
                  {lines.map((l) => (
                    <button key={l.id} type="button" data-line={l.id} disabled={!stations.some((s) => s.lineIds.includes(l.id))}
                      aria-expanded={line === l.id} className={`menu-row disabled:opacity-40 ${line === l.id ? 'bg-blue-500/20' : ''}`}
                      onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !pos.narrow && !e.currentTarget.disabled) setLine(l.id); }}
                      onClick={() => setLine(l.id)}>
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: l.color }} />
                      <span className="flex-1">{l.name}</span><ChevronRight size={14} />
                    </button>
                  ))}
                </div>
              )}
              {line && (
                <div key={line} data-panel="stations" role="menu" aria-label={current?.name} className="panel menu menu-slide" style={(pos.narrow ? pos.main : pos.sub) as CSSProperties}>
                  {pos.narrow && (
                    <div className="menu-head">
                      <button type="button" className="menu-row font-semibold" onClick={() => setLine(null)}><ChevronLeft size={16} />Back to lines</button>
                      <button type="button" className="rounded-full p-2" aria-label="Close picker" onClick={close}><X size={18} /></button>
                    </div>
                  )}
                  {onLine.map(row)}
                </div>
              )}
            </>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
