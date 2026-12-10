import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import './tournament-results.css';

export function TournamentResultDialog({ variant, title, onClose, children }: {
  variant: 'review' | 'reconciliation';
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return <dialog ref={dialog} className="tournament-result-dialog" data-variant={variant} aria-label={title}
    onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="tournament-result-frame">
      <header><h2>{title}</h2><button type="button" aria-label={variant === 'review' ? 'Đóng xem lại' : 'Đóng đối soát'} onClick={onClose}><X size={20} /></button></header>
      {children}
    </div>
  </dialog>;
}
