'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export default function Sheet({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => { dialog.close(); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  return <dialog ref={ref} className={`feature-dialog ${wide ? 'wide' : ''}`} aria-label={title} onCancel={e => { e.preventDefault(); e.stopPropagation(); closeRef.current(); }}>
    <div className="feature-dialog-header"><span className="eyebrow">YOUR PERSONAL TRAINING SPACE</span><button autoFocus className="icon-button" onClick={onClose} aria-label={`Close ${title}`}><X size={20} /></button></div>
    <div className="feature-dialog-content">{children}</div>
  </dialog>;
}
