'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

type ToastItem = { id: number; tone: 'ok' | 'err'; message: string };

let emit: ((item: Omit<ToastItem, 'id'>) => void) | null = null;

export function toast(message: string, tone: 'ok' | 'err' = 'ok') {
  emit?.({ message, tone });
}

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);

  emit = (item) => {
    const id = Date.now() + Math.random();
    setItems((current) => [...current.slice(-3), { ...item, id }]);
    window.setTimeout(() => {
      setItems((current) => current.filter((entry) => entry.id !== id));
    }, 4200);
  };

  useEffect(() => () => {
    emit = null;
  }, []);

  return (
    <div className="toast-stack" aria-live="polite">
      {items.map((item) => (
        <p key={item.id} className={item.tone === 'err' ? 'toast toast-err' : 'toast toast-ok'} role={item.tone === 'err' ? 'alert' : 'status'}>
          {item.tone === 'err' ? <AlertCircle className="icon" aria-hidden="true" /> : <CheckCircle2 className="icon" aria-hidden="true" />}
          <span>{item.message}</span>
        </p>
      ))}
    </div>
  );
}
