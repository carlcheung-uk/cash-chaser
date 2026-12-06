export const BUCKETS = ['30', '60', '90+']

export function bucketForDays(days) {
  const overdue = Number(days) || 0
  if (overdue <= 30) return '30'
  if (overdue <= 60) return '60'
  return '90+'
}

export function summariseBuckets(accounts) {
  const totals = { '30': 0, '60': 0, '90+': 0 }
  for (const account of accounts) {
    if (account.status !== 'open') continue
    const bucket = bucketForDays(account.daysOverdue)
    totals[bucket] += account.balance
  }
  return totals
}

export function advanceAge(account, days) {
  if (!account || account.status !== 'open') return account
  const step = Number(days) || 0
  return { ...account, daysOverdue: account.daysOverdue + step }
}

export function flagBadDebt(account, now, graceMs) {
  if (!account || account.status !== 'open') return account
  if (account.daysOverdue < 90) {
    if (account.entered90At == null) return account
    return { ...account, entered90At: null }
  }
  if (account.entered90At == null) {
    return { ...account, entered90At: now }
  }
  if (now - account.entered90At >= graceMs) {
    return { ...account, status: 'bad-debt' }
  }
  return account
}
