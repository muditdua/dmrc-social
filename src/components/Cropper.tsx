'use client';
import { useEffect, useRef, useState, type PointerEvent as P } from 'react';
import { createPortal } from 'react-dom';

const SIZE = 256;
export default function Cropper({ file, onCancel, onUse }: { file: File; onCancel: () => void; onUse: (blob: Blob, url: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const points = useRef(new Map<number, { x: number; y: number }>());
  const [img, setImg] = useState<ImageBitmap | null>(null);
  const [view, setView] = useState({ x: 0, y: 0, z: 1 });
  const [error, setError] = useState('');
  // Zoom stays in range and the picture always covers the circle.
  const fit = (x: number, y: number, z: number) => {
    const zoom = Math.min(4, Math.max(1, z)), s = img ? (SIZE / Math.min(img.width, img.height)) * zoom : 1;
    const mx = img ? (img.width * s - SIZE) / 2 : 0, my = img ? (img.height * s - SIZE) / 2 : 0;
    return { x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)), z: zoom };
  };
  useEffect(() => { createImageBitmap(file).then(setImg, () => setError('Could not read that image')); }, [file]);
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c || !img) return;
    const s = (SIZE / Math.min(img.width, img.height)) * view.z, w = img.width * s, h = img.height * s;
    c.clearRect(0, 0, SIZE, SIZE);
    c.drawImage(img, (SIZE - w) / 2 + view.x, (SIZE - h) / 2 + view.y, w, h);
  }, [img, view]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onCancel(); } };
    addEventListener('keydown', esc, true);
    return () => removeEventListener('keydown', esc, true);
  }, [onCancel]);
  const move = (e: P<HTMLCanvasElement>) => {
    const before = points.current.get(e.pointerId);
    if (!before) return;
    const k = SIZE / e.currentTarget.clientWidth, now = { x: e.clientX, y: e.clientY };
    const other = [...points.current].find(([id]) => id !== e.pointerId)?.[1];
    points.current.set(e.pointerId, now);
    if (other) {
      const ratio = Math.hypot(now.x - other.x, now.y - other.y) / (Math.hypot(before.x - other.x, before.y - other.y) || 1);
      setView((v) => fit(v.x, v.y, v.z * ratio));
    } else setView((v) => fit(v.x + (now.x - before.x) * k, v.y + (now.y - before.y) * k, v.z));
  };
  const drop = (e: P) => { points.current.delete(e.pointerId); };
  const zoom = (z: number) => setView((v) => fit(v.x, v.y, z));
  const use = () => canvas.current?.toBlob((blob) => (blob ? onUse(blob, canvas.current!.toDataURL(blob.type)) : setError('Could not export the photo')), 'image/webp', 0.8);
  return createPortal(
    <div data-cropper className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/70 p-3">
      <div role="dialog" aria-modal="true" aria-label="Adjust your photo" className="panel w-full max-w-xs space-y-3 !rounded-2xl p-4 text-sm">
        <b>Adjust your photo</b>
        {error && <p role="alert" className="text-red-400">{error}</p>}
        <canvas ref={canvas} width={SIZE} height={SIZE} className="mx-auto size-64 touch-none cursor-grab rounded-full border-2 border-white" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); points.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} />
        <div className="flex items-center gap-2">
          <button type="button" className="px-2 text-lg" aria-label="Zoom out" onClick={() => zoom(view.z - 0.2)}>−</button>
          <input type="range" aria-label="Zoom" className="flex-1" min={1} max={4} step={0.01} value={view.z} onChange={(e) => zoom(+e.target.value)} />
          <button type="button" className="px-2 text-lg" aria-label="Zoom in" onClick={() => zoom(view.z + 0.2)}>+</button>
        </div>
        <div className="flex gap-2"><button type="button" className="field flex-1" onClick={onCancel}>Cancel</button><button type="button" className="flex-1 rounded-xl bg-blue-600 py-2 text-white" disabled={!img} onClick={use}>Use photo</button></div>
      </div>
    </div>, document.body);
}
