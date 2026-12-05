'use client';
import React, { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import styles from './ContainerList.module.css';

// Copy button that turns green (or red if the clipboard is unavailable), then fades back
export function CopyButton({ text, label, disabled }: { text: string, label: string, disabled?: boolean }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch (err) {
      // e.g. the clipboard API is unavailable when the UI is opened over plain http from another machine
      console.error('Failed to copy:', err);
      setState('failed');
    }
    setTimeout(() => setState('idle'), 1800);
  };

  return (
    <button
      type="button"
      title={state === 'copied' ? 'Copied!' : state === 'failed' ? 'Copy failed' : label}
      aria-live="polite"
      className={`${styles.actionBtn} ${state === 'copied' ? styles.copied : state === 'failed' ? styles.copyFailed : ''}`}
      onClick={copy}
      disabled={disabled}
    >
      {state === 'copied' ? <Check size={18} /> : state === 'failed' ? <X size={18} /> : <Copy size={18} className={styles.copyIcon} />}
    </button>
  );
}
