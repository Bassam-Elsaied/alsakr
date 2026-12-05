'use client';

import { MessageCircle } from 'lucide-react';

export function InquireButton({ productId, label }: { productId: string; label: string }) {
  return (
    <button
      className="btn btn-gold"
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent('alsakr:inquire', { detail: { productId } }))}
    >
      <MessageCircle className="icon" aria-hidden="true" />
      {label}
    </button>
  );
}
