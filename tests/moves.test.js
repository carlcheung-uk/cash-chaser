import assert from 'node:assert/strict'
import test from 'node:test'
import { ARCHETYPES, resolveMove } from '../src/logic/moves.js'

function account(archetype, extra = {}) {
  return { archetype, balance: 1000, queryOpen: archetype === 'disputer', ...extra }
}

test("the cheque-in-the-post customer never pays a reminder", () => {
  const result = resolveMove(account('promiser'), 'reminder')
  assert.equal(result.tier, 'wrong')
  assert.equal(result.cashFraction, 0)
  assert.equal(result.openPhone, false)
})

test('collections is the right move on a serial promiser', () => {
  const result = resolveMove(account('promiser'), 'collections')
  assert.equal(result.tier, 'best')
  assert.equal(result.cashFraction, 0.75)
  assert.equal(result.close, true)
  assert.equal(result.lose, false)
})

test('waiting on the phone for the cheque still collects nothing', () => {
  const waiting = resolveMove(account('promiser'), 'phone')
  assert.equal(waiting.openPhone, true)
  const result = resolveMove(account('promiser'), 'phone', 'wait-cheque')
  assert.equal(result.cashFraction, 0)
  assert.equal(result.tier, 'wrong')
})

test('a disputer pays only after the query is resolved', () => {
  for (const move of ['reminder', 'statement', 'plan', 'hold']) {
    const result = resolveMove(account('disputer'), move)
    assert.equal(result.cashFraction, 0, move)
    assert.equal(result.tier, 'wrong', move)
  }
  const bullied = resolveMove(account('disputer'), 'collections')
  assert.equal(bullied.tier, 'disaster')
  assert.equal(bullied.lose, true)
  const paid = resolveMove(account('disputer'), 'phone', 'resolve-query')
  assert.equal(paid.tier, 'best')
  assert.equal(paid.cashFraction, 1)
  assert.equal(paid.close, true)
})

test('putting a key account on hold calls the sales manager', () => {
  for (const archetype of ['key', 'keyPhone', 'vip']) {
    const result = resolveMove(account(archetype), 'hold')
    assert.equal(result.salesManager, true, archetype)
    assert.equal(result.tier, 'disaster', archetype)
    assert.equal(result.cashFraction, 0, archetype)
    assert.equal(result.lose, false, archetype)
  }
})

test('a key account pays a friendly reminder and a phone-only buyer pays on a polite call', () => {
  const reminder = resolveMove(account('key'), 'reminder')
  assert.equal(reminder.tier, 'best')
  assert.equal(reminder.cashFraction, 1)
  const ignored = resolveMove(account('keyPhone'), 'reminder')
  assert.equal(ignored.cashFraction, 0)
  const called = resolveMove(account('keyPhone'), 'phone', 'polite-nudge')
  assert.equal(called.tier, 'best')
  assert.equal(called.cashFraction, 1)
})

test('a struggling business pays on a plan and is lost to collections', () => {
  const plan = resolveMove(account('struggling'), 'plan')
  assert.equal(plan.tier, 'best')
  assert.equal(plan.cashFraction, 1)
  assert.equal(plan.close, true)
  const phonePlan = resolveMove(account('struggling'), 'phone', 'offer-plan')
  assert.equal(phonePlan.tier, 'best')
  const chased = resolveMove(account('struggling'), 'collections')
  assert.equal(chased.lose, true)
  assert.equal(chased.tier, 'disaster')
  assert.ok(chased.cashFraction < 0.5)
})

test('a fast payer only needed the reminder', () => {
  const reminder = resolveMove(account('fast'), 'reminder')
  assert.equal(reminder.tier, 'best')
  assert.equal(reminder.cashFraction, 1)
  const heavy = resolveMove(account('fast'), 'collections')
  assert.equal(heavy.lose, true)
  assert.equal(heavy.tier, 'disaster')
  const held = resolveMove(account('fast'), 'hold')
  assert.equal(held.lose, true)
})

test('paperwork pays on a statement, not a reminder', () => {
  assert.equal(resolveMove(account('paperwork'), 'reminder').cashFraction, 0)
  const statement = resolveMove(account('paperwork'), 'statement')
  assert.equal(statement.tier, 'best')
  assert.equal(statement.cashFraction, 1)
})

test('seasonal customers settle when the statement is on the file', () => {
  const nudge = resolveMove(account('seasonal'), 'reminder')
  assert.equal(nudge.tier, 'ok')
  assert.equal(nudge.close, false)
  assert.ok(nudge.cashFraction > 0 && nudge.cashFraction < 1)
  const statement = resolveMove(account('seasonal'), 'statement')
  assert.equal(statement.tier, 'best')
  assert.equal(statement.cashFraction, 1)
})

test('every archetype has a move that collects in full or via the right phone line', () => {
  const direct = {
    promiser: ['collections', null],
    disputer: ['phone', 'resolve-query'],
    key: ['reminder', null],
    keyPhone: ['phone', 'polite-nudge'],
    vip: ['reminder', null],
    struggling: ['plan', null],
    fast: ['reminder', null],
    paperwork: ['statement', null],
    seasonal: ['statement', null],
  }
  assert.deepEqual(Object.keys(direct).sort(), [...ARCHETYPES].sort())
  for (const archetype of ARCHETYPES) {
    const [move, choice] = direct[archetype]
    const result = resolveMove(account(archetype), move, choice)
    assert.equal(result.tier, 'best', archetype)
    assert.ok(result.cashFraction >= 0.75, archetype)
  }
})
