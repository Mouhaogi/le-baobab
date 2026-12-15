import express from 'express';
import helmet from 'helmet';
import { UniqueConstraintError } from 'sequelize';
import { db, Dish } from './database.js';
import { auth, identify } from './auth.js';
import { bookings } from './reservations.js';
import { fail } from './rules.js';

export const app = express();
if (process.env.RENDER === 'true') app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: { 'upgrade-insecure-requests': process.env.NODE_ENV === 'production' ? [] : null }
  }
}));

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  // Only accept JSON writes from this website. No cross-origin API is enabled.
  if (!['GET', 'HEAD'].includes(req.method)) {
    if (req.headers['sec-fetch-site'] === 'cross-site') fail(403, 'Cross-site request rejected.');
    if (!req.is('application/json')) fail(415, 'Please send JSON data.');
  }
  next();
}, express.json({ limit: '8kb' }));

app.get('/api/health', async (req, res) => {
  await db.authenticate();
  res.json({ ok: true });
});
app.get('/api/menu', async (req, res) => {
  res.json(await Dish.findAll({
    attributes: ['id', 'name', 'category', 'description', 'price'], order: [['id', 'ASC']]
  }));
});
app.use('/api', identify);
app.use('/api/auth', auth);
app.use('/api', bookings);
app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown endpoint.' }));

// Keep bookmarks from the original HTML project working.
app.get('/menu.html', (req, res) => res.redirect('/#/menu'));
app.get('/reservation.html', (req, res) => res.redirect('/#/book'));
app.use(express.static('dist'));

app.use((error, req, res, next) => {
  if (error instanceof UniqueConstraintError) {
    return res.status(409).json({ error: 'This email is already registered. Please sign in.' });
  }
  if (error.publicMessage) return res.status(error.status).json({ error: error.publicMessage });
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ error: 'Invalid request.' });
  }
  console.error('Request failed:', error.original?.code || error.name);
  res.status(500).json({ error: 'Service unavailable. Please try again.' });
});
