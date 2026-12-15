import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile();
if (process.env.NODE_ENV === 'production') throw new Error('Use a local test environment.');
process.env.DB_NAME = 'le_baobab_test';
const { db, initialize, User, Reservation, Session } = await import('../server/database.js');
const { app } = await import('../server/app.js');
let server, base;
const run = randomUUID();
const created = [];
const day = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
const table = { date: day, time: '19:00', guests: 6 };

async function send(method, path, cookie, data, expected) {
  const response = await fetch(base + path, {
    method, headers: { 'Content-Type': 'application/json', cookie: cookie || '' },
    body: JSON.stringify(data)
  });
  const body = await response.json();
  if (expected) assert.equal(response.status, expected, JSON.stringify(body));
  return { body, status: response.status, cookie: response.headers.get('set-cookie')?.split(';')[0] };
}
async function register(name) {
  const email = name + '-' + run + '@example.org';
  const account = { name, email, password: randomUUID(), role: 'admin' };
  const { cookie, body } = await send('POST', '/auth/register', null, account, 201);
  created.push(body.id);
  assert.equal(body.role, 'customer');
  assert.equal(body.passwordHash, undefined);
  assert.ok(cookie.startsWith('baobab='));
  const stored = await User.findByPk(body.id);
  assert.notEqual(stored.passwordHash, account.password);
  return { account, cookie, id: body.id };
}

before(async () => {
  await initialize();
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port + '/api';
});
after(async () => {
  if (server) server.close();
  if (created.length) {
    await Reservation.destroy({ where: { userId: created } });
    await Session.destroy({ where: { userId: created } });
    await User.destroy({ where: { id: created } });
  }
  await db.close();
});

test('Menu and availability are public. Bookings require a session.', async () => {
  const { body } = await send('GET', '/menu', null, undefined, 200);
  assert.equal(body.length, 6);
  assert.equal(body.find(dish => dish.name === 'Chicken Yassa').price, 6000);
  const availability = await send('GET', '/availability?date=' + day, null, undefined, 200);
  assert.equal(availability.body.length, 6);
  await send('POST', '/reservations', null, table, 401);
});

test('Registration, duplicate email, session revocation and sign-in', async () => {
  const { account, cookie } = await register('Fatou');
  await send('POST', '/auth/register', null, account, 409);
  await send('POST', '/auth/logout', cookie, {}, 200);
  await send('GET', '/reservations', cookie, undefined, 401);
  await send('POST', '/auth/login', null, { ...account, password: 'incorrect' }, 401);
  const login = await send('POST', '/auth/login', null, account, 200);
  const me = await send('GET', '/auth/me', login.cookie, undefined, 200);
  assert.equal(me.body.email, account.email.toLowerCase());
});

test('Ownership, input checks, duplicate requests and admin decisions', async () => {
  const alice = await register('Awa');
  const bob = await register('Bamba');
  const admin = await register('Manager');
  await User.update({ role: 'admin' }, { where: { id: admin.id } });
  await send('GET', '/admin/reservations', alice.cookie, undefined, 403);
  for (const bad of [{ time: '17:15' }, { guests: 8 }, { date: '2000-01-01' }]) {
    await send('POST', '/reservations', alice.cookie, { ...table, ...bad }, 400);
  }
  const { body } = await send('POST', '/reservations', alice.cookie,
    { ...table, userId: bob.id, status: 'confirmed' }, 201);
  assert.equal(body.userId, alice.id);
  assert.equal(body.status, 'pending');
  const path = '/reservations/' + body.id;
  await send('POST', '/reservations', alice.cookie, table, 409);
  assert.deepEqual((await send('GET', '/reservations', bob.cookie, undefined, 200)).body, []);
  await send('PATCH', path, bob.cookie, { status: 'cancelled' }, 404);
  await send('PATCH', path, alice.cookie, { status: 'confirmed' }, 403);
  await send('PATCH', '/admin' + path, alice.cookie, { status: 'confirmed' }, 403);
  const all = await send('GET', '/admin/reservations', admin.cookie, undefined, 200);
  assert.ok(all.body.some(row => row.User.email === alice.account.email.toLowerCase()));
  await send('PATCH', '/admin' + path, admin.cookie, { status: 'confirmed' }, 200);
  const mine = await send('GET', '/reservations', alice.cookie, undefined, 200);
  assert.equal(mine.body[0].status, 'confirmed');
  await send('PATCH', path, alice.cookie, { status: 'cancelled' }, 200);
  await send('PATCH', '/admin' + path, admin.cookie, { status: 'confirmed' }, 409);
});

test('Concurrent requests cannot overbook a 12-seat slot. Declining frees seats.', async () => {
  const table = { date: day, time: "20:00", guests: 6 };
  const users = await Promise.all(['Adama', 'Sophie', 'Khady'].map(register));
  const responses = await Promise.all(users.map(user => send('POST', '/reservations', user.cookie, table)));
  assert.deepEqual(responses.map(r => r.status).sort(), [201, 201, 409]);
  const availability = async () => (await send('GET', '/availability?date=' + day)).body;
  assert.equal((await availability()).find(s => s.time === table.time).remaining, 0);
  const admin = await register('Admin');
  await User.update({ role: 'admin' }, { where: { id: admin.id } });
  const booking = responses.find(r => r.status === 201).body;
  await send('PATCH', '/admin/reservations/' + booking.id, admin.cookie, { status: 'declined' }, 200);
  assert.equal((await availability()).find(s => s.time === table.time).remaining, 6);
});
