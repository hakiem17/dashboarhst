import React, { useState, useEffect, useRef } from 'react';
import { Hand, Check } from 'lucide-react';

/**
 * Pembungkus peta untuk halaman yang bisa di-scroll di layar sentuh.
 * Peta pasif secara bawaan: geseran jari menggulir halaman. Sentuh sekali untuk
 * mengaktifkan (geser/zoom peta), lalu "Selesai" atau sentuh di luar peta untuk kembali pasif.
 */
export default function TouchMap({ className = '', passive = true, children }) {
  const [active, setActive] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!active) return undefined;
    const onPointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setActive(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [active]);

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      {children}

      {passive && !active && (
        <button
          type="button"
          onClick={() => setActive(true)}
          aria-label="Aktifkan peta: sentuh untuk menggeser dan memperbesar"
          className="absolute inset-0 z-[500] flex items-end justify-center pb-4 bg-transparent"
          style={{ touchAction: 'pan-y' }}
        >
          <span className="inline-flex items-center gap-2 px-4 min-h-11 rounded-full bg-slate-900/85 text-white text-sm font-semibold shadow-lg backdrop-blur">
            <Hand className="w-4 h-4" /> Sentuh untuk menggerakkan peta
          </span>
        </button>
      )}

      {passive && active && (
        <button
          type="button"
          onClick={() => setActive(false)}
          className="press absolute top-3 right-3 z-[500] inline-flex items-center gap-2 px-4 min-h-11 rounded-full bg-emerald-600 text-white text-sm font-bold shadow-lg"
        >
          <Check className="w-4 h-4" /> Selesai
        </button>
      )}
    </div>
  );
}
