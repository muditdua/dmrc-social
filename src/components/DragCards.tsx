'use client';
import { useEffect } from 'react';
import { load, save } from '@/lib/storage';

// Cards move with CSS `translate`, so their markup and internal layout stay untouched.
const CARDS = ['planner-sheet', 'route-card', 'friends-card'];
export default function DragCards() {
  useEffect(() => {
    let pos = load<Record<string, { x: number; y: number }>>('mc-card-pos', {});
    let z = 1001, frame = 0;
    const root = document.documentElement;
    const locked = () => load('mc-card-lock', false);
    const fit = (el: HTMLElement, name: string, x: number, y: number) => {
      const r = el.getBoundingClientRect();
      const [ox = 0, oy = 0] = el.style.translate.split(' ').map((v) => parseFloat(v) || 0);
      const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
      const nx = clamp(x, 8 - (r.left - ox), innerWidth - 8 - (r.right - ox));
      const ny = clamp(y, 8 - (r.top - oy), innerHeight - 8 - (r.bottom - oy));
      const next = `${nx}px ${ny}px`;
      if (el.style.translate !== next) el.style.translate = next;
      return { x: nx, y: ny };
    };
    const apply = () => {
      root.classList.toggle('mc-unlocked', !locked());
      CARDS.forEach((name) => {
        const el = document.querySelector<HTMLElement>(`.${name}`);
        if (!el) return;
        if (innerWidth < 768 || !pos[name]) el.style.translate = '';
        else fit(el, name, pos[name].x || 0, pos[name].y || 0);
      });
    };
    const soon = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(apply); };
    const down = (e: PointerEvent) => {
      const target = e.target as HTMLElement;
      const el = target.closest<HTMLElement>(CARDS.map((c) => `.${c}`).join());
      if (!el) return;
      el.style.zIndex = String((z = Math.min(z + 1, 1200)));
      const name = CARDS.find((c) => el.classList.contains(c))!;
      // Handle: the card's top strip, or a header marked data-drag.
      const onHandle = e.clientY - el.getBoundingClientRect().top < 16 || target.closest('[data-drag]');
      if (!onHandle || target.closest('button,input,select,a') || locked() || innerWidth < 768 || e.button) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      el.classList.add('mc-dragging');
      const [sx = 0, sy = 0] = el.style.translate.split(' ').map((v) => parseFloat(v) || 0);
      const move = (m: PointerEvent) => { pos[name] = fit(el, name, sx + m.clientX - e.clientX, sy + m.clientY - e.clientY); };
      const up = () => { el.classList.remove('mc-dragging'); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); save('mc-card-pos', pos); };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    };
    const reset = () => { pos = {}; save('mc-card-pos', pos); apply(); };
    const watch = new MutationObserver((list) => { if (list.some((m) => !(m.target as Element).closest?.('.leaflet-container'))) soon(); });
    watch.observe(document.body, { childList: true, subtree: true });
    addEventListener('pointerdown', down); addEventListener('resize', soon);
    addEventListener('mc-lock', apply); addEventListener('mc-reset', reset);
    apply();
    return () => { watch.disconnect(); cancelAnimationFrame(frame); removeEventListener('pointerdown', down); removeEventListener('resize', soon); removeEventListener('mc-lock', apply); removeEventListener('mc-reset', reset); };
  }, []);
  return null;
}
