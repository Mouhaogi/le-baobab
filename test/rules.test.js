import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validDate, validGuests, future, canChange } from '../server/rules.js';

const now = new Date('2026-12-12T14:30:00Z');

test('Dates must be real and cannot be in the past', () => {
  assert.equal(validDate('2026-12-12', now), true);
  assert.equal(validDate('2028-02-29', now), true);
  for (const bad of ['2027-02-29', '2026-12-11', '2027-01-33', '12/12/2026', null]) {
    assert.equal(validDate(bad, now), false);
  }
});

test('On the same day the time must still be ahead in Dakar', () => {
  assert.equal(future('2026-12-12', '14:00', now), false);
  assert.equal(future('2026-12-12', '14:30', now), false);
  assert.equal(future('2026-12-12', '19:00', now), true);
});

test('Only whole numbers from one to six are accepted', () => {
  assert.equal(validGuests(1) && validGuests(6), true);
  for (const count of [0, -1, 7, 1.5, '2', null]) assert.equal(validGuests(count), false);
});

test('Only an administrator can confirm or decline a pending request', () => {
  assert.equal(canChange('pending', 'confirmed', false), false);
  assert.equal(canChange('pending', 'confirmed', true), true);
  assert.equal(canChange('pending', 'declined', true), true);
  assert.equal(canChange('confirmed', 'cancelled', false), true);
  assert.equal(canChange('cancelled', 'confirmed', true), false);
  assert.equal(canChange('declined', 'pending', true), false);
});
