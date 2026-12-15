import React, { useState } from 'react';
import { ArrowRight, Check, Clock, Users, CalendarDays, RotateCw } from 'lucide-react';
import { api, useData } from './api.js';

const today = () => new Date().toISOString().slice(0, 10);
const prettyDate = date => new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB',
  { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function Times({ date, guests, time, setTime }) {
  const { data, error, refresh } = useData('/availability?date=' + date);
  if (error) return <p role="alert">{error} <button type="button" className="link" onClick={refresh}>Retry</button></p>;
  if (!data) return <p role="status">Checking availability…</p>;
  return <fieldset>
    <legend>Time in Dakar</legend>
    <div className="times">
      {data.map(slot => <button type="button" key={slot.time}
        aria-pressed={time === slot.time} onClick={() => setTime(slot.time)}
        disabled={slot.passed || slot.remaining < guests}>
        {slot.time}
        <small>{slot.passed ? 'Past' : slot.remaining === 0 ? 'Full' :
          slot.remaining + (slot.remaining === 1 ? ' seat' : ' seats')}</small>
      </button>)}
    </div>
    {!data.some(s => !s.passed && s.remaining >= guests) &&
      <p role="status">No tables for this party size. Try another date.</p>}
  </fieldset>;
}

export function Booking({ user }) {
  const [date, setDate] = useState(today);
  const [guests, setGuests] = useState(2);
  const [time, setTime] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(null);
  const [version, setVersion] = useState(0);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const row = await api('/reservations', 'POST', { date, time, guests });
      setSaved(row);
    } catch (err) {
      setError(err.message);
      setTime('');
      setVersion(v => v + 1);
    } finally {
      setBusy(false);
    }
  }

  if (saved) return <section className="wrap page success" role="status">
    <Check size={44} />
    <h1>Request received</h1>
    <p>Booking #{saved.id} · {prettyDate(saved.date)} at {saved.time} · Party of {saved.guests}</p>
    <p>Your table is pending confirmation. Check the status in My bookings.</p>
    <a className="btn" href="#/bookings">My bookings <ArrowRight size={18} /></a>
  </section>;

  return <section className="wrap page split">
    <div>
      <div className="eyebrow">Reservations</div>
      <h1>Book a table</h1>
      <p>Choose a time for up to six guests. Once the restaurant confirms your request, your table will show as confirmed in My bookings.</p>
      <div className="account-info"><strong>{user.name}</strong><br/>{user.email}</div>
    </div>
    <form className="panel" onSubmit={submit}>
      <div className="row">
        <label>Date
          <input type="date" required min={today()} value={date} onChange={e => {
            setDate(e.target.value); setTime(''); setError('');
          }} />
        </label>
        <label>Guests
          <select value={guests} onChange={e => {
            setGuests(Number(e.target.value)); setTime(''); setError('');
          }}>
            {[1,2,3,4,5,6].map(n => <option key={n} value={n}>{n} {n === 1 ? 'guest' : 'guests'}</option>)}
          </select>
        </label>
      </div>
      {date && <Times key={date + '-' + version} date={date} guests={guests} time={time} setTime={setTime} />}
      {error && <p role="alert">{error}</p>}
      <button className="btn wide" disabled={!time || busy}>{busy ? 'Saving…' : 'Request a table'} <ArrowRight size={18}/></button>
    </form>
  </section>;
}

export function Bookings({ admin = false }) {
  const path = admin ? '/admin/reservations' : '/reservations';
  const { data, error, refresh } = useData(path);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('all');
  const rows = data?.filter(row => filter === 'all' || row.status === filter);
  async function update(id, status) {
    if (status !== 'confirmed' && !window.confirm(
      (status === 'cancelled' ? 'Cancel' : 'Decline') + ' booking #' + id + '?')) return;
    setBusy(true);
    try {
      await api(path + '/' + id, 'PATCH', { status });
      setMessage('Booking #' + id + ' ' + status + '.');
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
      refresh();
    }
  }

  return <section className="wrap page">
    <div className="eyebrow">{admin ? 'Restaurant administration' : 'Your account'}</div>
    <div className="section-title">
      <h1>{admin ? 'Reservations' : 'My bookings'}</h1>
      <button className="text-btn" onClick={() => { refresh(); setMessage(''); }}><RotateCw size={16}/> Refresh</button>
    </div>
    {admin && <div className="filters" role="group" aria-label="Filter reservations">
      {['all', 'pending', 'confirmed', 'declined', 'cancelled'].map(value =>
        <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>
          {value[0].toUpperCase() + value.slice(1)}
        </button>)}
    </div>}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
    {!data && !error && <p role="status">Loading reservations…</p>}
    {rows?.length === 0 && <p>{admin ? 'No matching reservations.' : 'You have no bookings yet.'}</p>}
    {rows?.map(row => {
      const upcoming = Date.parse(row.date + 'T' + row.time + ':00Z') > Date.now();
      const pending = row.status === 'pending';
      return <article key={row.id} className="booking">
        <div>
          <div className="booking-title">
            <h3>#{row.id} {admin ? row.User.name : ''}</h3>
            <span className={'status ' + row.status}>{row.status}</span>
          </div>
          {admin && <p>{row.User.email}</p>}
          <div className="details">
            <span><CalendarDays size={16}/>{prettyDate(row.date)}</span>
            <span><Clock size={16}/>{row.time}</span>
            <span><Users size={16}/>{row.guests}</span>
          </div>
        </div>
        {upcoming && (pending || row.status === 'confirmed') && <div className="actions">
          {admin && pending && <button className="btn" disabled={busy}
            onClick={() => update(row.id, 'confirmed')}>Confirm</button>}
          <button className="link danger" disabled={busy}
            onClick={() => update(row.id, admin && pending ? 'declined' : 'cancelled')}>
            {admin && pending ? 'Decline' : 'Cancel booking'}
          </button>
        </div>}
      </article>;
    })}
    {!admin && <a className="btn more" href="#/book">Book a table <ArrowRight size={18}/></a>}
  </section>;
}
