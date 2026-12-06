import assert from 'node:assert/strict'
import test from 'node:test'
import { AUTOMATION_HINT } from '../src/logic/copy.js'
import {
  applyMove,
  automateStatements,
  buildReport,
  createCampaign,
  tick,
} from '../src/logic/engine.js'

function byArchetype(state, archetype) {
  return state.stage.accounts.find((account) => account.archetype === archetype && account.status === 'open')
}

function play(state, archetype, move, choice = null) {
  const account = byArchetype(state, archetype)
  assert.ok(account, archetype)
  let next = applyMove(state, account.id, move, choice)
  if (next.phase === 'celebrate' || next.phase === 'sweep') next = tick(next, 4000)
  return next
}

test('a right reminder collects the fast payer and starts a combo', () => {
  let state = createCampaign(1000)
  const fast = byArchetype(state, 'fast')
  state = applyMove(state, fast.id, 'reminder')
  assert.equal(state.cashCollected, fast.balance)
  assert.equal(state.streak, 1)
  assert.equal(state.phase, 'celebrate')
  assert.equal(state.stage.accounts.find((account) => account.id === fast.id).status, 'collected')
})

test('holding the key account summons the sales manager and collects nothing', () => {
  let state = createCampaign(1000)
  const key = byArchetype(state, 'key')
  state = applyMove(state, key.id, 'hold')
  assert.equal(state.phase, 'manager')
  assert.equal(state.manager.name, 'Hartham Retail Group')
  assert.equal(state.cashCollected, 0)
  assert.equal(state.streak, 0)
  assert.equal(state.stage.accounts.find((account) => account.id === key.id).status, 'open')
})

test('a wrong reminder on the promiser wastes the move and breaks nothing yet', () => {
  let state = createCampaign(1000)
  state = play(state, 'fast', 'reminder')
  assert.equal(state.streak, 1)
  const before = state.cashCollected
  state = applyMove(state, byArchetype(state, 'promiser').id, 'reminder')
  assert.equal(state.cashCollected, before)
  assert.equal(state.streak, 0)
  assert.equal(state.phase, 'playing')
})

test('five right moves unlock automate statements, which collects the paperwork account', () => {
  let state = createCampaign(1000)
  state = play(state, 'fast', 'reminder')
  state = play(state, 'struggling', 'plan')
  state = applyMove(state, byArchetype(state, 'disputer').id, 'phone')
  assert.equal(state.phase, 'phone')
  state = applyMove(state, state.phoneAccountId, 'phone', 'resolve-query')
  state = tick(state, 4000)
  state = play(state, 'promiser', 'collections')
  state = play(state, 'key', 'reminder')
  assert.equal(state.charges, 1)
  assert.equal(state.streak, 5)
  const paperwork = byArchetype(state, 'paperwork')
  assert.equal(paperwork.name, 'Holm & Copper Supplies')
  state = automateStatements(state)
  assert.equal(state.hint, AUTOMATION_HINT)
  assert.equal(state.phase, 'sweep')
  assert.equal(state.charges, 0)
  assert.equal(state.stage.accounts.find((account) => account.id === paperwork.id).status, 'collected')
  assert.ok(state.sweepCash >= paperwork.balance)
})

test('automate statements does nothing before the combo unlocks it', () => {
  const state = createCampaign(1000)
  const next = automateStatements(state)
  assert.equal(next, state)
})

test('debt left in the 90+ bucket past the grace period is written off', () => {
  let state = createCampaign(0)
  const target = state.stage.accounts[0]
  target.daysOverdue = 96
  target.entered90At = 0
  target.balance = 5000
  state.stage.badDebtGraceMs = 1000
  state.stage.drainPerSecond = 0
  state = tick(state, 1000)
  const written = state.stage.accounts.find((account) => account.id === target.id)
  assert.equal(written.status, 'bad-debt')
  assert.equal(state.badDebt, 5000)
  assert.equal(state.badDebtAccounts, 1)
  assert.equal(state.streak, 0)
})

test('the report DSO falls once cash is in and a closed shortfall leaves the book', () => {
  let state = createCampaign(1000)
  const opening = buildReport(state)
  assert.ok(opening.dso > 40)
  state = play(state, 'promiser', 'collections')
  const promiser = state.stage.accounts.find((account) => account.archetype === 'promiser')
  assert.equal(promiser.status, 'collected')
  const report = buildReport(state)
  assert.ok(report.dso < opening.dso)
  assert.ok(report.dsoRounded > 0)
  assert.equal(report.customersKept, report.customersTotal)
})

test('the month clock writes off anything still sitting in 90+', () => {
  let state = createCampaign(0)
  state.stage.drainPerSecond = 0
  state.stage.endsAt = 500
  state.stage.nextAgeAt = 100000
  const ancient = state.stage.accounts.find((account) => account.archetype === 'promiser')
  ancient.daysOverdue = 100
  state = tick(state, 500)
  assert.equal(state.phase, 'breath')
  assert.equal(state.stage.accounts.find((account) => account.id === ancient.id).status, 'bad-debt')
  assert.equal(state.badDebt, ancient.balance)
})
