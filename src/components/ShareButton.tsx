'use client';
import { Share2 } from 'lucide-react';
import { useState } from 'react';

export default function ShareButton({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const share = async () => {
    const url = window.location.href;
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try { return await navigator.share({ text, url }); }
      catch (error) { if ((error as Error).name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setState('copied');
      setTimeout(() => setState('idle'), 2000);
    } catch {
      setState('manual');
    }
  };
  return (
    <>
      <button type="button" className="field flex justify-center gap-1" onClick={share}>
        <Share2 size={16} />{state === 'copied' ? 'Copied!' : 'Share'}
      </button>
      {state === 'manual' && <textarea readOnly aria-label="Route summary to copy" className="field panel absolute inset-x-0 top-20 z-10 text-xs" rows={3} value={`${text}\n${window.location.href}`} onFocus={(e) => e.target.select()} />}
    </>
  );
}
