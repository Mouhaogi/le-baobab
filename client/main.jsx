import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CalendarDays, UserRound, Menu, X } from 'lucide-react';
import { Home, MenuPage } from './Menu.jsx';
import { Account } from './Account.jsx';
import { Booking, Bookings } from './Booking.jsx';
import { api } from './api.js';
import './style.css';

const titles = { home: 'Home', menu: 'Our menu', book: 'Book a table',
  login: 'Sign in', bookings: 'My bookings', admin: 'Reservations' };
const currentPage = () => {
  const name = window.location.hash.slice(2);
  return Object.hasOwn(titles, name) ? name : 'home';
};

function Header({ page, user, logout }) {
  const [open, setOpen] = useState(false);
  const links = ['home', 'menu'];
  if (user) links.push('bookings');
  if (user?.role === 'admin') links.push('admin');
  return <header>
    <div className="wrap header-inner">
      <a href="#/home" className="logo" onClick={() => setOpen(false)}>
        <img src="/assets/baobab.svg" width="48" height="40" alt=""/>Le Baobab
      </a>
      <button className="toggle" aria-expanded={open} aria-controls="navigation" aria-label="Toggle navigation"
        onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      <nav id="navigation" aria-label="Main navigation" className={open ? 'open' : ''} onClick={() => setOpen(false)}>
        {links.map(link => <a key={link} href={'#/' + link} aria-current={page === link ? 'page' : undefined}>
          {link === 'admin' ? 'Admin' : titles[link]}</a>)}
        {user ? <button className="text-btn" onClick={logout}>Sign out</button> :
          <a href="#/login" className="text-btn"><UserRound size={17} />Sign in</a>}
        <a className="btn" href="#/book"><CalendarDays size={17}/>Book a table</a>
      </nav>
    </div>
  </header>;
}

function App() {
  const [page, setPage] = useState(currentPage);
  const [user, setUser] = useState(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/auth/me').then(setUser).catch(() => {
      setUser(null); setError('Unable to reach the server. Please reload this page.');
    });
    const changePage = () => { setPage(currentPage()); window.scrollTo(0, 0); };
    const signedOut = () => { setUser(null); setError('Your session has expired. Please sign in again.'); };
    window.addEventListener('hashchange', changePage);
    window.addEventListener('signed-out', signedOut);
    return () => {
      window.removeEventListener('hashchange', changePage);
      window.removeEventListener('signed-out', signedOut);
    };
  }, []);
  useEffect(() => { document.title = titles[page] + ' | Le Baobab'; }, [page]);

  function login(account) {
    setUser(account);
    setError('');
    if (page === 'login') window.location.hash = account.role === 'admin' ? '/admin' : '/bookings';
  }
  async function logout() {
    try {
      await api('/auth/logout', 'POST', {});
      setUser(null);
      setError('');
      window.location.hash = '/home';
    } catch {
      setError('Sign-out failed. Please try again.');
    }
  }

  function content() {
    if (page === 'home') return <Home />;
    if (page === 'menu') return <MenuPage />;
    if (user === undefined) return <p className="wrap page">Loading…</p>;
    if (!user) return <Account forBooking={page === 'book'} onSuccess={login} />;
    if (page === 'book') return <Booking user={user} />;
    if (page === 'admin' && user.role === 'admin') return <Bookings key="admin" admin />;
    return <Bookings key="mine" />;
  }

  return <>
    <Header page={page} user={user} logout={logout}/>
    <main>{error && <p className="wrap" role="alert">{error}</p>}{content()}</main>
    <footer><div className="wrap footer-inner">
      <strong>Le Baobab · Dakar, Senegal</strong>
      <span>Fictional restaurant · Student web development project</span>
    </div></footer>
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
