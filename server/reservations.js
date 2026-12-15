import { Router } from 'express';
import { db, Reservation, Slot, User } from './database.js';
import { requireAdmin, requireUser } from './auth.js';
import { validDate, future, validGuests, canChange, fail } from './rules.js';

export const bookings = Router();
const active = ['pending', 'confirmed'];
const order = [['date', 'DESC'], ['time', 'DESC'], ['id', 'DESC']];

bookings.get('/availability', async (req, res) => {
  const { date } = req.query;
  if (!validDate(date)) fail(400, 'Choose today or a later date.');
  const slots = await Slot.findAll({ order: [['time', 'ASC']] });
  const taken = await Reservation.findAll({
    where: { date, status: active }, attributes: ['time', 'guests']
  });
  res.json(slots.map(({ time, capacity }) => {
    const used = taken.filter(row => row.time === time).reduce((sum, row) => sum + row.guests, 0);
    return { time, remaining: Math.max(0, capacity - used), passed: !future(date, time) };
  }));
});

bookings.use(requireUser);

bookings.get('/reservations', async (req, res) => {
  res.json(await Reservation.findAll({ where: { userId: req.user.id }, order }));
});

bookings.post('/reservations', async (req, res) => {
  const { date, time, guests } = req.body || {};
  if (!validDate(date) || typeof time !== 'string' || !/^\d{2}:\d{2}$/.test(time)) {
    fail(400, 'Choose a valid date and time.');
  }
  if (!validGuests(guests)) fail(400, 'Choose 1 to 6 guests.');

  const booking = await db.transaction(async transaction => {
    // Lock the slot before counting seats so two requests cannot take the same last seats.
    const slot = await Slot.findByPk(time, { transaction, lock: transaction.LOCK.UPDATE });
    if (!slot || !future(date, time)) fail(400, 'Choose an upcoming service time.');
    const existing = await Reservation.findAll({
      where: { date, time, status: active }, transaction
    });
    if (existing.some(row => row.userId === req.user.id)) {
      fail(409, 'You already have a reservation at this time. See My bookings.');
    }
    const used = existing.reduce((sum, row) => sum + row.guests, 0);
    if (used + guests > slot.capacity) fail(409, 'Too few seats left. Select another time.');
    return Reservation.create({ userId: req.user.id, date, time, guests }, { transaction });
  });
  res.status(201).json(booking);
});

bookings.get('/admin/reservations', requireAdmin, async (req, res) => {
  res.json(await Reservation.findAll({
    order, include: { model: User, attributes: ['name', 'email'] }
  }));
});

async function changeStatus(req, res, asAdmin) {
  if (!/^[1-9]\d{0,9}$/.test(req.params.id)) fail(400, 'Invalid reservation number.');
  const where = { id: req.params.id };
  if (!asAdmin) where.userId = req.user.id;
  const booking = await Reservation.findOne({ where });
  if (!booking) fail(404, 'Reservation not found.');

  const next = req.body?.status;
  if (!asAdmin && next !== 'cancelled') fail(403, 'You can only cancel your own reservation.');
  if (!canChange(booking.status, next, asAdmin) || !future(booking.date, booking.time)) {
    fail(409, 'This reservation can no longer be changed.');
  }
  // Update only if the status has not changed since we loaded the row.
  const [count] = await Reservation.update({ status: next }, {
    where: { ...where, status: booking.status }
  });
  if (!count) fail(409, 'This reservation has changed. Please refresh the list.');
  res.json({ id: booking.id, status: next });
}

bookings.patch('/reservations/:id', (req, res) => changeStatus(req, res, false));
bookings.patch('/admin/reservations/:id', requireAdmin, (req, res) => changeStatus(req, res, true));
