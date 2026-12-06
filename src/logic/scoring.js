export function comboMultiplier(streak) {
  const n = Number(streak) || 0
  if (n >= 8) return 3
  if (n >= 5) return 2
  if (n >= 3) return 1.5
  return 1
}

export function pointsForCash(amount, multiplier) {
  const cash = Math.max(0, Number(amount) || 0)
  const mult = Number(multiplier) || 1
  return Math.round((cash / 100) * mult)
}

export function penaltyPoints(kind, amount = 0) {
  if (kind === 'wrong') return 40
  if (kind === 'disaster') return 350
  if (kind === 'lost') return 220
  if (kind === 'bad-debt') return Math.round((Number(amount) || 0) / 100) + 80
  return 0
}

export function cashBarGain(amount, book) {
  const cash = Math.max(0, Number(amount) || 0)
  const base = Number(book) || 0
  if (base <= 0 || cash <= 0) return 0
  return (cash / base) * 82
}

export function scoreIndex({
  cashCollected,
  collectable,
  customersKept,
  customersTotal,
  dso,
  badDebt,
}) {
  const book = Number(collectable) || 0
  const cashScore = book > 0 ? clamp01(cashCollected / book) : 0
  const totalCustomers = Number(customersTotal) || 0
  const keepScore = totalCustomers > 0 ? clamp01(customersKept / totalCustomers) : 1
  const days = Number(dso) || 0
  const dsoScore = clamp01(1 - Math.max(0, days - 25) / 80)
  const badRatio = book > 0 ? Math.max(0, (Number(badDebt) || 0) / book) : 0
  const raw = cashScore * 55 + keepScore * 30 + dsoScore * 15 - badRatio * 25
  return Math.round(Math.max(0, Math.min(100, raw)))
}

export function gradeForIndex(index) {
  const n = Number(index) || 0
  if (n >= 97) return 'A+'
  if (n >= 92) return 'A'
  if (n >= 80) return 'B'
  if (n >= 65) return 'C'
  return 'D'
}

export function gradeResult(input) {
  const index = scoreIndex(input)
  return { index, grade: gradeForIndex(index) }
}

export function pickHighScore(current, candidate) {
  const prev = Number(current) || 0
  const next = Number(candidate) || 0
  return Math.max(prev, next)
}

function clamp01(value) {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(1, value))
}
