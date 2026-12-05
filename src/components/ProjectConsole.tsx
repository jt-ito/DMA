'use client';
import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import styles from './ContainerList.module.css';
import { CopyButton } from './CopyButton';

interface Props {
  envId: string;
  title: string;
  cwd?: string; // project folder; omitted for the system console
  configFiles?: string;
  environmentFiles?: string;
  onClose: () => void;
}

type Run = { cmd: string, stdout: string, stderr: string, code?: number };

export function ProjectConsole({ envId, title, cwd, configFiles, environmentFiles, onClose }: Props) {
  const [text, setText] = useState('');
  const [runs, setRuns] = useState<Run[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [busy, setBusy] = useState(false);
  const outputRef = useRef<HTMLPreElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    outputRef.current?.scrollTo({ top: outputRef.current.scrollHeight });
    if (!busy) inputRef.current?.focus();
  }, [runs, busy]);

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = text.trim();
    if (!cmd) return;
    setBusy(true);
    setHistoryIndex(-1);
    let result: Omit<Run, 'cmd'>;
    try {
      const res = await fetch('/api/console', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ envId, command: cmd, cwd, configFiles, environmentFiles }),
      });
      const data = await res.json();
      result = res.ok ? data.result : { stdout: '', stderr: data.error || `HTTP error ${res.status}` };
    } catch (err) {
      result = { stdout: '', stderr: err instanceof Error ? err.message : String(err) };
    }
    setRuns(prev => [...prev, { cmd, ...result }]);
    setText('');
    setBusy(false);
  };

  const output = runs
    .map(r => [`$ ${r.cmd}`, r.stdout, r.stderr, r.code ? `[Exit code: ${r.code}]` : ''].filter(Boolean).map(s => s.trimEnd()).join('\n'))
    .join('\n\n');

  // Up/down arrows walk back through earlier commands
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const next = Math.max(-1, Math.min(runs.length - 1, historyIndex + (e.key === 'ArrowUp' ? 1 : -1)));
    setHistoryIndex(next);
    setText(next === -1 ? '' : runs[runs.length - 1 - next].cmd);
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h3>Console: {title}</h3>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <CopyButton text={output} label="Copy Output" disabled={!runs.length} />
            <button className={styles.closeBtn} onClick={onClose} title="Close"><X size={20} /></button>
          </div>
        </div>
        <div className={styles.modalBody}>
          <pre className={styles.logsPre} ref={outputRef}>
            <div className={styles.muted}>
              Docker commands only, run on the host{cwd ? ` in ${cwd}` : ''}. {cwd ? "docker compose uses this project's compose and env files. " : ''}Pipes, && and redirects do not work. Commands stop after 60 seconds.
            </div>
            {runs.map((r, i) => (
              <div key={i} style={{ marginTop: '1rem' }}>
                <div style={{ color: '#00bcd4', fontWeight: 'bold' }}>$ {r.cmd}</div>
                {r.stdout && <div style={{ color: '#00bcd4' }}>{r.stdout}</div>}
                {r.stderr && <div style={{ color: r.code ? '#f44336' : '#00bcd4' }}>{r.stderr}</div>}
                {!!r.code && <div style={{ color: '#f44336' }}>[Exit code: {r.code}]</div>}
              </div>
            ))}
          </pre>
          <form onSubmit={run} style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
            <input
              ref={inputRef}
              type="text"
              className={styles.execInput}
              placeholder={cwd ? 'e.g. docker compose ps' : 'e.g. docker system df'}
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={onKeyDown}
              disabled={busy}
              autoFocus
            />
            <button type="submit" className={styles.execButton} disabled={busy || !text.trim()}>
              {busy ? 'Running...' : 'Run'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
