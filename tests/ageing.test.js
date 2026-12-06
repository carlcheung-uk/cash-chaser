import assert from 'node:assert/strict'
import test from 'node:test'
import { advanceAge, bucketForDays, flagBadDebt, summariseBuckets } from '../src/logic/ageing.js'

test('age buckets split at 30, 60 and 90+ days', () => {
  assert.equal(bucketForDays(0), '30')
  assert.equal(bucketForDays(30), '30')
  assert.equal(bucketForDays(31), '60')
  assert.equal(bucketForDays(60), '60')
  assert.equal(bucketForDays(61), '90+')
  assert.equal(bucketForDays(120), '90+')
})

test('bucket totals ignore settled accounts and sum open balances', () => {
  const totals = summariseBuckets([
    { status: 'open', daysOverdue: 12, balance: 100 },
    { status: 'open', daysOverdue: 45, balance: 250 },
    { status: 'open', daysOverdue: 95, balance: 80 },
    { status: 'collected', daysOverdue: 95, balance: 999 },
    { status: 'lost', daysOverdue: 10, balance: 400 },
  ])
  assert.deepEqual(totals, { '30': 100, '60': 250, '90+': 80 })
})

test('open accounts age, closed accounts stay put', () => {
  const open = advanceAge({ status: 'open', daysOverdue: 28, balance: 10 }, 4)
  const paid = advanceAge({ status: 'collected', daysOverdue: 28, balance: 10 }, 4)
  assert.equal(open.daysOverdue, 32)
  assert.equal(bucketForDays(open.daysOverdue), '60')
  assert.equal(paid.daysOverdue, 28)
})

test('debt inside 90 days does not start the bad-debt clock', () => {
  const account = flagBadDebt({ status: 'open', daysOverdue: 60, entered90At: 500 }, 900, 1000)
  assert.equal(account.status, 'open')
  assert.equal(account.entered90At, null)
})

test('crossing 90 days stamps the clock and does not write off yet', () => {
  const stamped = flagBadDebt({ status: 'open', daysOverdue: 92, entered90At: null }, 1000, 5000)
  assert.equal(stamped.status, 'open')
  assert.equal(stamped.entered90At, 1000)
})

test('an account left in 90+ past the grace period becomes bad debt', () => {
  const stamped = { status: 'open', daysOverdue: 96, balance: 7200, entered90At: 1000 }
  const stillOpen = flagBadDebt(stamped, 5999, 5000)
  const writtenOff = flagBadDebt(stamped, 6000, 5000)
  assert.equal(stillOpen.status, 'open')
  assert.equal(writtenOff.status, 'bad-debt')
  assert.equal(writtenOff.balance, 7200)
})
