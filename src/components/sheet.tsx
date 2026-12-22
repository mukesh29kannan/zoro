'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { lockBodyScroll } from './body-scroll-lock';

export default function Sheet({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    const release = lockBodyScroll();
    dialog.showModal();
    return () => { dialog.close(); release(); if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, []);
  return <dialog ref={ref} className={`feature-dialog ${wide ? 'wide' : ''}`} aria-label={title} onCancel={e => { e.preventDefault(); e.stopPropagation(); closeRef.current(); }}>
    <div className="feature-dialog-header"><span className="eyebrow">YOUR PERSONAL TRAINING SPACE</span><button autoFocus className="icon-button" onClick={onClose} aria-label={`Close ${title}`}><X size={20} /></button></div>
    <div className="feature-dialog-content">{children}</div>
  </dialog>;
}
