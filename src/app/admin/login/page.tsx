'use client';

import { useState, FormEvent, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get('next');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.error ?? 'Invalid credentials');
        return;
      }

      // Safe navigation: only allow relative admin paths
      const destination = (nextUrl && nextUrl.startsWith('/admin') && !nextUrl.startsWith('/admin/login'))
        ? nextUrl
        : '/admin';

      router.push(destination);
    } catch {
      setError('Network error — please try again');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="admin-portal min-h-screen flex items-center justify-center px-4"
      data-admin-portal="true"
      style={{ background: 'linear-gradient(135deg, #fdf8f0 0%, #fef3e2 100%)' }}
    >
      <div className="w-full max-w-sm">
        {/* Logo / header */}
        <div className="text-center mb-8">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center text-white text-2xl mx-auto mb-4 shadow-lg"
            style={{ background: '#7B1A1A' }}
          >
            🕉️
          </div>
          <h1 className="text-2xl font-bold text-stone-900">Admin Portal</h1>
          <p className="text-sm text-stone-600 font-medium mt-1">Shoonaya · Restricted access</p>
        </div>

        {/* Card */}
        <div
          className="rounded-3xl p-8 shadow-xl"
          style={{ background: 'rgba(255,255,255,0.85)', backdropFilter: 'blur(12px)', border: '1px solid rgba(123,26,26,0.1)' }}
        >
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                Username
              </label>
              <input
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={e => setUsername(e.target.value)}
                className="w-full px-4 py-3 rounded-xl text-sm border outline-none transition focus:ring-2"
                style={{
                  background: '#fdf8f0',
                  border: '1.5px solid #e5d8c8',
                  // @ts-ignore
                  '--tw-ring-color': '#7B1A1A40',
                }}
                placeholder="admin"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl text-sm border outline-none transition focus:ring-2"
                style={{
                  background: '#fdf8f0',
                  border: '1.5px solid #e5d8c8',
                }}
                placeholder="••••••••"
              />
            </div>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-2.5">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-white font-semibold text-sm transition disabled:opacity-60"
              style={{ background: '#7B1A1A' }}
            >
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-gray-300 mt-6">
          This portal is for authorised administrators only.
        </p>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={null}>
      <AdminLoginForm />
    </Suspense>
  );
}
