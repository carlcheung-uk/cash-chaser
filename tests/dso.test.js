import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateDso, closingReceivables, formatDso } from '../src/logic/dso.js'

test('DSO is receivables over credit sales, times the period', () => {
  const dso = calculateDso({ accountsReceivable: 150000, creditSales: 100000, periodDays: 30 })
  assert.equal(dso, 45)
})

test('DSO is zero when there are no credit sales or no period', () => {
  assert.equal(calculateDso({ accountsReceivable: 5000, creditSales: 0, periodDays: 30 }), 0)
  assert.equal(calculateDso({ accountsReceivable: 5000, creditSales: 20000, periodDays: 0 }), 0)
})

test('negative receivables do not produce a negative DSO', () => {
  const dso = calculateDso({ accountsReceivable: -400, creditSales: 10000, periodDays: 30 })
  assert.equal(dso, 0)
})

test('closing receivables drop cash collected and bad debt', () => {
  const closing = closingReceivables({
    openingReceivables: 59250,
    cashCollected: 40000,
    badDebt: 7200,
  })
  assert.equal(closing, 12050)
})

test('a settled shortfall leaves the ledger as well', () => {
  const closing = closingReceivables({
    openingReceivables: 7200,
    cashCollected: 5400,
    badDebt: 0,
    released: 1800,
  })
  assert.equal(closing, 0)
})

test('closing receivables never go below zero', () => {
  assert.equal(closingReceivables({
    openingReceivables: 1000,
    cashCollected: 900,
    badDebt: 900,
  }), 0)
})

test('displayed debtor days are rounded', () => {
  assert.equal(formatDso(44.4), 44)
  assert.equal(formatDso(44.5), 45)
  assert.equal(formatDso(Number.NaN), 0)
})
