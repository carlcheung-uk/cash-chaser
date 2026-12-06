import assert from 'node:assert/strict'
import test from 'node:test'
import {
  comboMultiplier,
  gradeForIndex,
  gradeResult,
  penaltyPoints,
  pickHighScore,
  pointsForCash,
  scoreIndex,
} from '../src/logic/scoring.js'

test('combo multiplier steps up at 3, 5 and 8', () => {
  assert.equal(comboMultiplier(0), 1)
  assert.equal(comboMultiplier(2), 1)
  assert.equal(comboMultiplier(3), 1.5)
  assert.equal(comboMultiplier(4), 1.5)
  assert.equal(comboMultiplier(5), 2)
  assert.equal(comboMultiplier(8), 3)
  assert.equal(comboMultiplier(12), 3)
})

test('cash points apply the combo multiplier', () => {
  assert.equal(pointsForCash(10000, 1), 100)
  assert.equal(pointsForCash(10000, 1.5), 150)
  assert.equal(pointsForCash(6400, 2), 128)
  assert.equal(pointsForCash(0, 3), 0)
})

test('penalties are harsher for disasters, lost customers and bad debt', () => {
  assert.equal(penaltyPoints('wrong'), 40)
  assert.equal(penaltyPoints('disaster'), 350)
  assert.equal(penaltyPoints('lost'), 220)
  assert.equal(penaltyPoints('bad-debt', 7200), 152)
})

test('a clean book scores 100 and an empty chase scores nothing', () => {
  assert.equal(scoreIndex({
    cashCollected: 100,
    collectable: 100,
    customersKept: 10,
    customersTotal: 10,
    dso: 25,
    badDebt: 0,
  }), 100)
  assert.equal(scoreIndex({
    cashCollected: 0,
    collectable: 100,
    customersKept: 0,
    customersTotal: 10,
    dso: 105,
    badDebt: 0,
  }), 0)
})

test('grade bands follow the performance index', () => {
  assert.equal(gradeForIndex(100), 'A+')
  assert.equal(gradeForIndex(97), 'A+')
  assert.equal(gradeForIndex(96), 'A')
  assert.equal(gradeForIndex(92), 'A')
  assert.equal(gradeForIndex(80), 'B')
  assert.equal(gradeForIndex(65), 'C')
  assert.equal(gradeForIndex(64), 'D')
})

test('gradeResult packages the index and the letter', () => {
  const result = gradeResult({
    cashCollected: 50,
    collectable: 100,
    customersKept: 10,
    customersTotal: 10,
    dso: 25,
    badDebt: 0,
  })
  assert.equal(result.index, 73)
  assert.equal(result.grade, 'C')
})

test('high score keeps the better run', () => {
  assert.equal(pickHighScore(0, 0), 0)
  assert.equal(pickHighScore(120, 80), 120)
  assert.equal(pickHighScore(80, 120), 120)
})
