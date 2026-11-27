import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../App.jsx';
import { Alert } from '../components/ui.jsx';

const DEMO = [
  ['Customer', 'juan.delacruz@pulsebank.test', 'Customer@1234'],
  ['Customer', 'maria.santos@pulsebank.test', 'Customer@1234'],
  ['Fraud officer', 'officer@pulsebank.test', 'Officer@1234'],
  ['Admin', 'admin@pulsebank.test', 'Admin@1234'],
];

export default function Login() {
  const { login } = useAuth();
  const [params] = useSearchParams();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ fullName: '', email: '', password: '', phone: '' });
  const [error, setError] = useState(params.get('expired') ? 'Your session expired. Please log in again.' : null);
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === 'register') {
        await api('/auth/register', {
          method: 'POST',
          body: { fullName: form.fullName, email: form.email, password: form.password, ...(form.phone ? { phone: form.phone } : {}) },
        });
        setInfo('Account created. You can log in now.');
        setMode('login');
      } else {
        const { data } = await api('/auth/login', { method: 'POST', body: { email: form.email, password: form.password } });
        login(data.accessToken, data.user);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <section className="login-hero">
        <div className="brand big">
          <span className="brand-mark" aria-hidden>
            <svg viewBox="0 0 32 32" width="30" height="30">
              <path d="M5 17h5l3-7 5 13 3-6h6" stroke="currentColor" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          PulseBank
        </div>
        <h1>Banking that watches your back.</h1>
        <p>Every transfer is screened in real time. Anything unusual is held until a fraud officer confirms it is really you.</p>
        <ul className="hero-points">
          <li>Accounts, deposits, withdrawals and transfers</li>
          <li>Loan applications with instant amortization</li>
          <li>Real-time fraud detection and review</li>
        </ul>
      </section>

      <section className="login-card card">
        <div className="tabs">
          <button className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Log in</button>
          <button className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>Open an account</button>
        </div>
        <form onSubmit={submit} className="stack">
          {mode === 'register' && (
            <>
              <label>Full name<input value={form.fullName} onChange={set('fullName')} required maxLength={100} /></label>
              <label>Mobile number (optional)<input value={form.phone} onChange={set('phone')} placeholder="09171234567" /></label>
            </>
          )}
          <label>Email<input type="email" value={form.email} onChange={set('email')} required autoComplete="username" /></label>
          <label>
            Password
            <input type="password" value={form.password} onChange={set('password')} required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
            {mode === 'register' && <small>8+ characters with upper and lower case, a number and a symbol.</small>}
          </label>
          <Alert>{error}</Alert>
          <Alert kind="success">{info}</Alert>
          <button className="btn primary block" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
        </form>

        {mode === 'login' && (
          <div className="demo">
            <p>Demo accounts (development only). Click to fill:</p>
            {DEMO.map(([label, email, password]) => (
              <button key={email} className="demo-row" onClick={() => setForm({ ...form, email, password })}>
                <span>{label}</span>
                <code>{email}</code>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
