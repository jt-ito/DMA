"use client";

import { useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import styles from './page.module.css';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  // False in the server-rendered page, true once React is running. Until then a submit would only reload
  // the page and clear the fields, so the button stays disabled (which also blocks the Enter key).
  const ready = useSyncExternalStore(() => () => {}, () => true, () => false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      if (!res.ok) {
        throw new Error('Invalid username or password');
      }

      router.push('/');
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={`glass-panel ${styles.loginCard}`}>
        <div className={styles.iconWrapper}>
          <Lock size={32} />
        </div>
        <h2>Admin Access</h2>
        <p className={styles.subtitle}>Enter your password to manage containers</p>

        {error && <div className={styles.error}>{error}</div>}

        <form method="post" onSubmit={handleLogin} className={styles.form}>
          <div className={styles.inputGroup}>
            <input 
              type="text" 
              value={username} 
              onChange={e => setUsername(e.target.value)} 
              placeholder="Username"
              required
              autoFocus
            />
          </div>
          <div className={styles.inputGroup}>
            <input 
              type="password" 
              value={password} 
              onChange={e => setPassword(e.target.value)} 
              placeholder="Password"
              required
            />
          </div>
          <button type="submit" className={`glass-button ${styles.submitBtn}`} disabled={!ready || loading}>
            {loading ? 'Authenticating...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
}
