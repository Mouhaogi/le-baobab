import React, { useState } from 'react';
import { ArrowRight, Beef, Drumstick, Fish, IceCreamBowl, GlassWater, Citrus, MapPin, Sun } from 'lucide-react';
import { useData } from './api.js';

const categories = { all: 'All', main: 'Main dishes', drink: 'Drinks', dessert: 'Desserts' };
const icons = {
  'Thiéboudienne': Fish, 'Chicken Yassa': Drumstick, 'Beef Mafé': Beef,
  'Bissap Juice': GlassWater, 'Ginger Juice': Citrus, 'Thiakry': IceCreamBowl
};

function Dishes({ category }) {
  const { data, error, refresh } = useData('/menu');
  if (error) return <p role="alert">We couldn't load the menu. <button className="link" onClick={refresh}>Try again</button></p>;
  if (!data) return <p role="status">Loading the menu…</p>;
  const dishes = data.filter(dish => category === 'all' || dish.category === category);
  return <div className="dishes">
    {dishes.map(dish => {
      const Icon = icons[dish.name] || Sun;
      return <article className="dish" key={dish.id}>
        <div className="dish-icon"><Icon size={28} strokeWidth={1.5} aria-hidden="true" /></div>
        <div>
          <h3>{dish.name}</h3>
          <p>{dish.description}</p>
          <strong>{dish.price.toLocaleString('en-US')} FCFA</strong>
        </div>
      </article>;
    })}
  </div>;
}

function Stamp() {
  return <svg className="stamp" viewBox="0 0 120 120" aria-hidden="true">
    <defs>
      <path id="above" d="M 16,61 A 44,44 0 0 1 104,61" />
      <path id="below" d="M 9,60 A 51,51 0 0 0 111,60" />
    </defs>
    <circle cx="60" cy="60" r="59" fill="#f1c86d" />
    <circle cx="60" cy="60" r="55" fill="none" stroke="currentColor" />
    <text><textPath href="#above" textAnchor="middle" startOffset="50%">LE BAOBAB</textPath></text>
    <text><textPath href="#below" textAnchor="middle" startOffset="50%">DAKAR</textPath></text>
    <g fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M30 68H90M36 75H84M46 82H74M42 68a18 18 0 0 1 36 0"/>
      {Array.from({ length: 9 }, (_, index) =>
        <path d="M60 44V36" key={index} transform={'rotate(' + ((index - 4) * 18) + ' 60 68)'} />)}
    </g>
    <circle cx="15" cy="65" r="2.4"/><circle cx="105" cy="65" r="2.4"/>
  </svg>;
}

export function Home() {
  return <>
    <section className="wrap hero">
      <div className="intro">
        <div className="eyebrow"><MapPin size={16} /> Dakar, Senegal</div>
        <h1>A taste of<br/><em>Senegal.</em></h1>
        <p>From lemony chicken yassa to a generous platter of thiéboudienne, discover the dishes we love to share.</p>
        <div className="actions">
          <a className="btn" href="#/menu">Explore our menu <ArrowRight size={19}/></a>
          <a className="link" href="#/book">Book a table</a>
        </div>
      </div>
      <div className="hero-photo">
        <img src="/assets/Senegalese-dishes.jpg" alt="Platters of Senegalese fish and rice with slices of lemon" />
        <Stamp />
      </div>
    </section>
    <section className="specials">
      <div className="wrap">
        <div className="section-title">
          <h2>Our specialties</h2>
          <a className="text-btn" href="#/menu">Full menu <ArrowRight size={17}/></a>
        </div>
        <Dishes category="main" />
      </div>
    </section>
  </>;
}

export function MenuPage() {
  const [category, setCategory] = useState('all');
  return <section className="wrap page menu-page">
    <div className="eyebrow">Le Baobab · Dakar</div>
    <h1>Our menu</h1>
    <div className="filters" role="group" aria-label="Filter dishes">
      {Object.entries(categories).map(([key, label]) =>
        <button key={key} aria-pressed={category === key} onClick={() => setCategory(key)}>{label}</button>)}
    </div>
    <Dishes category={category} />
    <div className="menu-end">
      <p>Lunch from 12:00 · Dinner from 19:00</p>
      <a className="btn" href="#/book">Book a table <ArrowRight size={18}/></a>
    </div>
  </section>;
}
