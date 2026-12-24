import { useEffect, useState, type ReactNode } from 'react';

type AdminUser = { email: string; role: string };

export function AdminAuthGate({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AdminUser | null>(null);
  const [email, setEmail] = useState('admin@rihla.local');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/admin/auth/me', { credentials: 'include' })
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        } else {
          setUser(null);
        }
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        setError('بيانات الدخول غير صحيحة');
        return;
      }
      const data = await res.json();
      setUser(data.user);
      setPassword('');
    } catch {
      setError('تعذّر الاتصال بالسيرفر');
    }
  }

  async function handleLogout() {
    await fetch('/api/admin/auth/logout', { method: 'POST', credentials: 'include' });
    setUser(null);
  }

  if (loading) return <div style={{ padding: 32, textAlign: 'center' }}>جاري التحقق من الجلسة...</div>;

  if (!user) {
    return (
      <div style={{ maxWidth: 380, margin: '80px auto', padding: 24, border: '1px solid #e5e7eb', borderRadius: 12 }}>
        <h2 style={{ marginBottom: 16 }}>تسجيل دخول الإدارة</h2>
        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            type="email"
            placeholder="البريد الإلكتروني"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ padding: 10, borderRadius: 8, border: '1px solid #d1d5db' }}
          />
          <input
            type="password"
            placeholder="كلمة المرور"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ padding: 10, borderRadius: 8, border: '1px solid #d1d5db' }}
          />
          {error && <div style={{ color: '#dc2626', fontSize: 14 }}>{error}</div>}
          <button
            type="submit"
            style={{ padding: 10, borderRadius: 8, background: '#111827', color: '#fff', cursor: 'pointer' }}
          >
            دخول
          </button>
        </form>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 16px', background: '#f3f4f6', fontSize: 13 }}>
        <span>{user.email} ({user.role})</span>
        <button onClick={handleLogout} style={{ cursor: 'pointer' }}>تسجيل خروج</button>
      </div>
      {children}
    </div>
  );
}