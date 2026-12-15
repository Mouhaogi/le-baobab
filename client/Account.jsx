import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { api } from './api.js';

export function Account({ forBooking, onSuccess }) {
  const [register, setRegister] = useState(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      const user = await api(register ? '/auth/register' : '/auth/login', 'POST', form);
      onSuccess(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="wrap page split">
    <div>
      <div className="eyebrow">Le Baobab · Dakar</div>
      <h1>{forBooking ? 'Book a table' : 'Welcome'}</h1>
      <p>{forBooking ? 'Sign in or create an account to choose your date, time and party size.' :
        'Sign in to request a table, check your booking status or cancel a reservation.'}</p>
    </div>
    <form className="panel" onSubmit={submit}>
      <h2>{register ? 'Create an account' : 'Sign in'}</h2>
      {register && <label>Full name
        <input name="name" required autoComplete="name" minLength={2} maxLength={80} />
      </label>}
      <label>Email address
        <input name="email" type="email" required autoComplete="email" maxLength={254} />
      </label>
      <label htmlFor="password">Password</label>
      <div className="password">
        <input id="password" name="password" type={visible ? 'text' : 'password'} required
          minLength={8} maxLength={128} autoComplete={register ? 'new-password' : 'current-password'} />
        <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff size={18}/> : <Eye size={18}/>}
        </button>
      </div>
      {register && <small>Use at least 8 characters.</small>}
      {error && <p role="alert">{error}</p>}
      <button className="btn wide" disabled={busy}>
        {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <ArrowRight size={18}/>
      </button>
      <p className="switch">{register ? 'Already registered? ' : 'New to Le Baobab? '}
        <button type="button" className="link" onClick={() => {
          setRegister(!register); setError(''); setVisible(false);
        }}>{register ? 'Sign in' : 'Create an account'}</button>
      </p>
    </form>
  </section>;
}
