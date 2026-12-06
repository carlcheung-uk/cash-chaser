import { LEVELS } from '../data/roster.js'
import { advanceAge, flagBadDebt } from './ageing.js'
import { AUTOMATION_HINT } from './copy.js'
import { calculateDso, closingReceivables, formatDso } from './dso.js'
import { resolveMove } from './moves.js'
import { cashBarGain, comboMultiplier, gradeResult, penaltyPoints, pointsForCash } from './scoring.js'

export function createCampaign(now = 0) {
  return beginStage(blank(now), 0)
}

export function applyMove(state, accountId, move, choice = null) {
  if (!state || !isActionPhase(state.phase)) return state
  if (state.phase === 'phone' && move !== 'phone') return state
  const account = state.stage.accounts.find((item) => item.id === accountId)
  if (!account || account.status !== 'open') return state
  const outcome = resolveMove(account, move, choice)
  if (outcome.openPhone) {
    return {
      ...state,
      phase: 'phone',
      phoneAccountId: accountId,
      selectedId: accountId,
      rev: state.rev + 1,
    }
  }
  return commit(state, account.id, outcome, { fromSweep: false })
}

export function dismissManager(state) {
  if (!state || state.phase !== 'manager') return state
  const next = { ...state, phase: 'playing', manager: null, rev: state.rev + 1 }
  if (next.cashBar <= 0) return finishRun(next, 'cash-out')
  return next
}

export function continueRun(state) {
  if (!state || state.phase !== 'breath') return state
  return beginStage(state, state.stageIndex + 1)
}

export function automateStatements(state) {
  if (!state || state.phase !== 'playing' || state.charges < 1) return state
  const open = state.stage.accounts.filter((account) => account.status === 'open')
  if (open.length === 0) return state
  const before = state.cashCollected
  let next = {
    ...state,
    charges: state.charges - 1,
    phase: 'sweep',
    phaseUntil: state.now + 2800,
    hint: AUTOMATION_HINT,
    rev: state.rev + 1,
  }
  for (const account of open) {
    const outcome = resolveMove(account, 'statement', null)
    next = commit(next, account.id, outcome, { fromSweep: true })
  }
  next.sweepCash = next.cashCollected - before
  next.hint = AUTOMATION_HINT
  next.phase = 'sweep'
  next.toast = 'The statement run goes out in one pass.'
  next.toastUntil = next.now + 3200
  return next
}

export function tick(state, dtMs) {
  if (!state || state.phase === 'end' || state.phase === 'breath') return state
  const dt = Math.max(0, Number(dtMs) || 0)
  if (dt === 0) return state

  if (state.phase === 'phone' || state.phase === 'manager') return state

  if (state.phase === 'celebrate' || state.phase === 'sweep') {
    const shifted = shiftClock(state, dt)
    if (shifted.now < state.phaseUntil) return shifted
    return finishInterlude(shifted)
  }

  if (state.phase !== 'playing') return state

  const next = structuredClone(state)
  next.now += dt
  next.cashBar = Math.max(0, next.cashBar - next.stage.drainPerSecond * (dt / 1000))

  for (const spawn of next.stage.spawns) {
    if (spawn.done) continue
    const due = next.stage.startedAt + next.stage.durationMs * spawn.atFraction
    if (next.now < due) continue
    spawn.done = true
    const account = seedAccount(spawn.debtor)
    next.stage.accounts.push(account)
    next.customersTotal += 1
    next.openingReceivables += account.balance
    next.toast = `${account.name} just landed on the ledger.`
    next.toastUntil = next.now + 3000
    next.rev += 1
  }

  if (next.now >= next.stage.nextAgeAt) {
    next.stage.accounts = next.stage.accounts.map((account) => advanceAge(account, next.stage.ageStepDays))
    next.stage.nextAgeAt += next.stage.ageEveryMs
    next.rev += 1
  }

  const before = new Map(next.stage.accounts.map((account) => [account.id, account.status]))
  next.stage.accounts = next.stage.accounts.map((account) => flagBadDebt(account, next.now, next.stage.badDebtGraceMs))
  for (const account of next.stage.accounts) {
    if (before.get(account.id) !== 'open' || account.status !== 'bad-debt') continue
    next.badDebt += account.balance
    next.badDebtAccounts += 1
    next.points = Math.max(0, next.points - penaltyPoints('bad-debt', account.balance))
    next.cashBar = Math.max(0, next.cashBar - 10)
    next.streak = 0
    next.lastGrantStreak = 0
    next.toast = `${account.name} is written off to bad debt.`
    next.toastUntil = next.now + 3400
    next.rev += 1
    if (next.selectedId === account.id) {
      next.selectedId = next.stage.accounts.find((item) => item.status === 'open')?.id ?? null
    }
  }

  if (next.cashBar <= 0) return finishRun(next, 'cash-out')
  if (next.now >= next.stage.endsAt) return completeStage(next, 'clock')
  if (!next.stage.accounts.some((account) => account.status === 'open')) return completeStage(next, 'cleared')
  return next
}

export function buildReport(state) {
  const collectable = state.openingReceivables
  const customersKept = Math.max(0, state.customersTotal - state.customersLost - state.badDebtAccounts)
  const receivables = closingReceivables({
    openingReceivables: state.openingReceivables,
    cashCollected: state.cashCollected,
    badDebt: state.badDebt,
    released: state.released,
  })
  const dso = calculateDso({
    accountsReceivable: receivables,
    creditSales: state.creditSales,
    periodDays: state.periodDays,
  })
  const graded = gradeResult({
    cashCollected: state.cashCollected,
    collectable,
    customersKept,
    customersTotal: state.customersTotal,
    dso,
    badDebt: state.badDebt,
  })
  return {
    cashCollected: state.cashCollected,
    badDebt: state.badDebt,
    dso,
    dsoRounded: formatDso(dso),
    customersKept,
    customersTotal: state.customersTotal,
    grade: graded.grade,
    index: graded.index,
    points: state.points,
    endReason: state.endReason,
    bestStreak: state.bestStreak,
  }
}

export function openAccounts(state) {
  return state.stage.accounts.filter((account) => account.status === 'open')
}

function blank(now) {
  return {
    now,
    phase: 'playing',
    phaseUntil: 0,
    stageIndex: 0,
    streak: 0,
    bestStreak: 0,
    lastGrantStreak: 0,
    charges: 0,
    points: 0,
    cashCollected: 0,
    badDebt: 0,
    badDebtAccounts: 0,
    customersTotal: 0,
    customersLost: 0,
    released: 0,
    openingReceivables: 0,
    creditSales: 0,
    periodDays: 0,
    cashBar: 100,
    selectedId: null,
    phoneAccountId: null,
    manager: null,
    celebrate: null,
    hint: '',
    toast: '',
    toastUntil: 0,
    sweepCash: 0,
    history: [],
    endReason: null,
    stage: null,
    rev: 1,
  }
}

function beginStage(state, index) {
  const level = LEVELS[index]
  const accounts = level.accounts.map(seedAccount)
  const next = {
    ...state,
    phase: 'playing',
    phaseUntil: 0,
    stageIndex: index,
    selectedId: null,
    phoneAccountId: null,
    manager: null,
    celebrate: null,
    sweepCash: 0,
    toast: level.intro,
    toastUntil: state.now + 3600,
    customersTotal: state.customersTotal + accounts.length,
    openingReceivables: state.openingReceivables + accounts.reduce((sum, account) => sum + account.balance, 0),
    creditSales: state.creditSales + level.creditSales,
    periodDays: state.periodDays + level.periodDays,
    stage: {
      id: level.id,
      title: level.title,
      kicker: level.kicker,
      clockLabel: level.clockLabel,
      endsAt: state.now + level.durationMs,
      startedAt: state.now,
      durationMs: level.durationMs,
      drainPerSecond: level.drainPerSecond,
      ageEveryMs: level.ageEveryMs,
      ageStepDays: level.ageStepDays,
      nextAgeAt: state.now + level.ageEveryMs,
      badDebtGraceMs: level.badDebtGraceMs,
      breathTitle: level.breathTitle,
      breathCopy: level.breathCopy,
      accounts,
      spawns: level.spawns.map((spawn) => ({ ...spawn, done: false })),
      resolved: false,
    },
    rev: state.rev + 1,
  }
  return next
}

function seedAccount(debtor) {
  return {
    ...debtor,
    originalBalance: debtor.balance,
    status: 'open',
    queryOpen: debtor.archetype === 'disputer',
    entered90At: null,
    held: false,
    sweepHit: false,
  }
}

function isActionPhase(phase) {
  return phase === 'playing' || phase === 'phone'
}

function commit(state, accountId, outcome, opts) {
  const next = structuredClone(state)
  const account = next.stage.accounts.find((item) => item.id === accountId)
  if (!account || account.status !== 'open') return state
  const gross = account.balance
  const cash = Math.round(gross * outcome.cashFraction)

  if (!opts.fromSweep) next.hint = ''

  if (cash > 0) {
    const multiplier = opts.fromSweep ? 1 : comboMultiplier(outcome.tier === 'best' ? next.streak + 1 : next.streak)
    account.balance = outcome.close ? 0 : Math.max(0, gross - cash)
    next.cashCollected += cash
    next.points += pointsForCash(cash, multiplier)
    next.cashBar = Math.min(100, next.cashBar + cashBarGain(cash, stageBook(next.stage)))
  }
  if (outcome.close) {
    next.released += Math.max(0, gross - cash)
    account.balance = 0
  }

  if (!opts.fromSweep && outcome.tier === 'best') {
    next.streak += 1
    next.bestStreak = Math.max(next.bestStreak, next.streak)
  } else if (!opts.fromSweep && (outcome.tier === 'wrong' || outcome.tier === 'disaster')) {
    next.streak = 0
    next.lastGrantStreak = 0
    next.points = Math.max(0, next.points - penaltyPoints(outcome.tier))
  }

  if (outcome.hold) account.held = true

  if (outcome.lose) {
    account.status = 'lost'
    account.balance = outcome.close ? 0 : account.balance
    next.customersLost += 1
    next.points = Math.max(0, next.points - penaltyPoints('lost'))
  } else if (outcome.close || account.balance <= 0) {
    account.status = 'collected'
    account.balance = 0
  }

  if (opts.fromSweep) account.sweepHit = true

  const granted = !opts.fromSweep && next.streak >= 5 && next.lastGrantStreak < 5 && next.charges < 1
  if (granted) {
    next.charges = 1
    next.lastGrantStreak = 5
  }

  next.toast = granted
    ? `${outcome.message} Automate statements is ready.`
    : outcome.message
  next.toastUntil = next.now + 3400

  if (!opts.fromSweep) {
    next.cashBar = Math.max(0, next.cashBar - outcome.timePenalty)
  }

  if (account.status !== 'open' && next.selectedId === account.id) {
    next.selectedId = next.stage.accounts.find((item) => item.status === 'open')?.id ?? null
  }

  if (outcome.salesManager && !opts.fromSweep) {
    next.manager = { accountId: account.id, name: account.name }
    next.phase = 'manager'
    next.phoneAccountId = null
    next.celebrate = null
  } else if (!opts.fromSweep && cash > 0) {
    next.phase = 'celebrate'
    next.phaseUntil = next.now + 2400
    next.phoneAccountId = null
    next.celebrate = { amount: cash, name: account.name, accountId: account.id, tier: outcome.tier }
  } else if (!opts.fromSweep) {
    next.phase = 'playing'
    next.phoneAccountId = null
    next.celebrate = null
  }

  next.rev += 1
  if (next.cashBar <= 0 && next.phase !== 'manager' && !opts.fromSweep) return finishRun(next, 'cash-out')
  return next
}

function stageBook(stage) {
  return stage.accounts.reduce((sum, account) => sum + account.originalBalance, 0)
}

function shiftClock(state, dt) {
  return {
    ...state,
    now: state.now + dt,
    stage: {
      ...state.stage,
      endsAt: state.stage.endsAt + dt,
      nextAgeAt: state.stage.nextAgeAt + dt,
      startedAt: state.stage.startedAt + dt,
    },
  }
}

function finishInterlude(state) {
  const next = {
    ...state,
    phase: 'playing',
    celebrate: null,
    rev: state.rev + 1,
  }
  if (next.cashBar <= 0) return finishRun(next, 'cash-out')
  if (!next.stage.accounts.some((account) => account.status === 'open')) return completeStage(next, 'cleared')
  if (next.now >= next.stage.endsAt) return completeStage(next, 'clock')
  return next
}

function completeStage(state, reason) {
  const next = state.stage?.resolved ? state : structuredClone(state)
  if (next.stage.resolved) return next
  next.stage.resolved = true
  if (reason === 'clock') {
    for (const account of next.stage.accounts) {
      if (account.status !== 'open' || account.daysOverdue < 90) continue
      next.badDebt += account.balance
      next.badDebtAccounts += 1
      account.status = 'bad-debt'
      next.points = Math.max(0, next.points - penaltyPoints('bad-debt', account.balance))
    }
  }
  const more = next.stageIndex < LEVELS.length - 1
  if (!more) return finishRun(next, reason === 'cleared' ? 'cleared' : 'closed')
  next.phase = 'breath'
  next.phoneAccountId = null
  next.manager = null
  next.celebrate = null
  next.cashBar = Math.min(100, next.cashBar + 12)
  next.rev += 1
  return next
}

function finishRun(state, reason) {
  const next = structuredClone(state)
  next.phase = 'end'
  next.endReason = reason
  next.phoneAccountId = null
  next.rev += 1
  return next
}
