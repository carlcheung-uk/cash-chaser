export function closingReceivables({ openingReceivables, cashCollected, badDebt, released = 0 }) {
  const opening = Number(openingReceivables) || 0
  const cash = Number(cashCollected) || 0
  const writtenOff = Number(badDebt) || 0
  const settled = Number(released) || 0
  return Math.max(0, opening - cash - writtenOff - settled)
}

export function calculateDso({ accountsReceivable, creditSales, periodDays }) {
  const sales = Number(creditSales) || 0
  const days = Number(periodDays) || 0
  if (sales <= 0 || days <= 0) return 0
  const receivables = Math.max(0, Number(accountsReceivable) || 0)
  return (receivables / sales) * days
}

export function formatDso(value) {
  if (!Number.isFinite(value)) return 0
  return Math.round(value)
}
