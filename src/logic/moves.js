export const MOVES = [
  { id: 'reminder', label: 'Friendly reminder', hint: 'A light nudge' },
  { id: 'statement', label: 'Send statement', hint: 'Put it in writing' },
  { id: 'phone', label: 'Phone call', hint: 'Talk it through' },
  { id: 'plan', label: 'Offer payment plan', hint: 'Split the balance' },
  { id: 'hold', label: 'Put account on hold', hint: 'Stop further supply' },
  { id: 'collections', label: 'Escalate to collections', hint: 'Hand it to the agency' },
]

export const ARCHETYPES = [
  'promiser',
  'disputer',
  'key',
  'keyPhone',
  'vip',
  'struggling',
  'fast',
  'paperwork',
  'seasonal',
]

function outcome(partial) {
  return {
    tier: 'wrong',
    cashFraction: 0,
    close: false,
    lose: false,
    salesManager: false,
    hold: false,
    timePenalty: 8,
    message: '',
    openPhone: false,
    ...partial,
  }
}

const phone = outcome({
  tier: 'ok',
  timePenalty: 0,
  openPhone: true,
  message: '',
})

const PROFILES = {
  promiser: {
    opener: "Oh, hello. The cheque went in Friday's post. You should have it any day now.",
    moves: {
      reminder: outcome({ message: 'They reply that the cheque is in the post. It is not.' }),
      statement: outcome({ message: 'Another statement, another promise, and still no cash.' }),
      plan: outcome({ message: 'They agree a plan they have no intention of keeping.' }),
      hold: outcome({
        tier: 'ok',
        timePenalty: 2,
        hold: true,
        message: 'Account on hold. The balance is contained, but nothing is paid.',
      }),
      collections: outcome({
        tier: 'best',
        cashFraction: 0.75,
        close: true,
        timePenalty: 0,
        message: 'Collections recovered most of it. A reminder was never going to.',
      }),
    },
    choices: [
      { id: 'wait-cheque', label: "We'll watch the post.", ...outcome({ message: 'You agree to wait. The cheque never arrives.' }) },
      { id: 'demand-funds', label: 'We need cleared funds, not a promise.', ...outcome({ message: 'They swear a transfer is leaving today. The bank stays quiet.' }) },
      { id: 'warn-collections', label: 'Next step is collections.', ...outcome({ tier: 'ok', timePenalty: 2, message: 'They go quiet. The money will not move without the agency.' }) },
    ],
  },
  disputer: {
    opener: "We're not paying that. The price on the delivery does not match the quote.",
    moves: {
      reminder: outcome({ message: 'They send the query straight back. Nothing is payable until it is answered.' }),
      statement: outcome({ message: 'The statement lands on the same unanswered query. No cash.' }),
      plan: outcome({ message: 'They will not split a balance they say is wrong.' }),
      hold: outcome({ message: 'The hold makes them dig in. The query is still open.' }),
      collections: outcome({
        tier: 'disaster',
        lose: true,
        timePenalty: 14,
        message: 'The agency bounced it. You never answered the query, and the customer is gone.',
      }),
    },
    choices: [
      { id: 'pay-now', label: 'Pay first. We will look at the query after.', ...outcome({ message: 'They refuse. The query has to come first.' }) },
      { id: 'resolve-query', label: 'Let us sort the query before we talk payment.', ...outcome({ tier: 'best', cashFraction: 1, close: true, timePenalty: 0, message: 'Query cleared, invoice agreed, and the balance is paid.' }) },
      { id: 'threaten', label: 'Pay today or this goes to collections.', ...outcome({ tier: 'disaster', lose: true, timePenalty: 14, message: 'They take the threat badly and close the account. The query is still open.' }) },
    ],
  },
  key: {
    opener: 'Kestrel & Wold? We are mid range review. Make it quick.',
    moves: {
      reminder: outcome({
        tier: 'best',
        cashFraction: 1,
        close: true,
        timePenalty: 0,
        message: 'A light reminder was enough. The key account pays in full.',
      }),
      statement: outcome({
        tier: 'ok',
        cashFraction: 1,
        close: true,
        timePenalty: 3,
        message: 'They pay from the statement, a little slower than a nudge would have been.',
      }),
      plan: outcome({ message: 'A payment plan insults them. The buyer goes quiet.' }),
      hold: outcome({
        tier: 'disaster',
        salesManager: true,
        timePenalty: 16,
        message: 'The hold hits the order book. Sales is already on the phone.',
      }),
      collections: outcome({
        tier: 'disaster',
        lose: true,
        timePenalty: 14,
        message: 'You sent a key account to the agency. They will not trade with you again.',
      }),
    },
    choices: [
      { id: 'polite-nudge', label: 'Just a courtesy nudge on the open balance.', ...outcome({ tier: 'ok', cashFraction: 1, close: true, timePenalty: 3, message: 'They pay. A reminder would have done the same job faster.' }) },
      { id: 'chase-hard', label: 'This is overdue. I need it paid today.', ...outcome({ message: 'The buyer bristles and ends the call. No cash.' }) },
      { id: 'mention-hold', label: 'We may have to put the account on hold.', ...outcome({ tier: 'disaster', salesManager: true, timePenalty: 16, message: 'You threatened a hold. Sales heard about it before you hung up.' }) },
    ],
  },
  keyPhone: {
    opener: "Emails go to a shared inbox we don't read. If it's money, say it now.",
    moves: {
      reminder: outcome({ message: 'The reminder sits unread. This buyer only picks up the phone.' }),
      statement: outcome({ message: 'The statement is filed and forgotten. They wanted a call.' }),
      plan: outcome({ message: 'A plan by email never reaches the buyer.' }),
      hold: outcome({
        tier: 'disaster',
        salesManager: true,
        timePenalty: 16,
        message: 'You held a key account without even speaking to them. Sales is furious.',
      }),
      collections: outcome({
        tier: 'disaster',
        lose: true,
        timePenalty: 14,
        message: 'The agency calls a buyer who would have paid you directly. The account is lost.',
      }),
    },
    choices: [
      { id: 'polite-nudge', label: 'Courtesy call — the balance is ready when you are.', ...outcome({ tier: 'best', cashFraction: 1, close: true, timePenalty: 0, message: 'They pay on the call. This one never answers paper.' }) },
      { id: 'chase-hard', label: 'Pay today or we stop supply.', ...outcome({ message: 'Too sharp. They hang up, and the balance stays.' }) },
      { id: 'mention-hold', label: 'I am putting the account on hold.', ...outcome({ tier: 'disaster', salesManager: true, timePenalty: 16, message: 'The hold threat reaches sales before the buyer calls back.' }) },
    ],
  },
  vip: {
    opener: 'We saw the note. Keep it civil and we will sort it.',
    moves: {
      reminder: outcome({
        tier: 'best',
        cashFraction: 1,
        close: true,
        timePenalty: 0,
        message: 'A light reminder. They pay the same afternoon.',
      }),
      statement: outcome({
        tier: 'ok',
        cashFraction: 1,
        close: true,
        timePenalty: 3,
        message: 'The statement works, though it felt heavier than they like.',
      }),
      plan: outcome({ message: 'Offering a plan spooks a customer who was about to pay.' }),
      hold: outcome({
        tier: 'disaster',
        salesManager: true,
        timePenalty: 16,
        message: 'You put a quiet key account on hold. The sales manager is livid.',
      }),
      collections: outcome({
        tier: 'disaster',
        lose: true,
        timePenalty: 14,
        message: 'Collections on a fast, careful payer. They leave.',
      }),
    },
    choices: [
      { id: 'polite-nudge', label: 'A short, polite reminder of the balance.', ...outcome({ tier: 'ok', cashFraction: 1, close: true, timePenalty: 4, message: 'They pay. The call was heavier than the nudge they wanted.' }) },
      { id: 'chase-hard', label: 'I need this cleared before I do anything else.', ...outcome({ message: 'Too much pressure. They ask you to put it in a short note instead.' }) },
      { id: 'mention-hold', label: 'Supply stops until this is paid.', ...outcome({ tier: 'disaster', salesManager: true, timePenalty: 16, message: 'Mentioning a hold was enough. Sales wants a word.' }) },
    ],
  },
  struggling: {
    opener: 'We want to pay you. We just cannot do it in one go this month.',
    moves: {
      reminder: outcome({ message: 'They already know what they owe. A nudge does not create cash they do not have.' }),
      statement: outcome({ message: 'They have the invoices. The problem is the money, not the paperwork.' }),
      plan: outcome({
        tier: 'best',
        cashFraction: 1,
        close: true,
        timePenalty: 0,
        message: 'Plan agreed. The instalments clear the balance and you keep the customer.',
      }),
      hold: outcome({
        tier: 'disaster',
        lose: true,
        timePenalty: 14,
        message: 'Stopping supply finishes them off. The account, and the customer, are gone.',
      }),
      collections: outcome({
        tier: 'disaster',
        lose: true,
        cashFraction: 0.15,
        close: true,
        timePenalty: 12,
        message: 'The agency takes a slice and the relationship. A plan would have collected the lot.',
      }),
    },
    choices: [
      { id: 'offer-plan', label: 'We can split this into a payment plan.', ...outcome({ tier: 'best', cashFraction: 1, close: true, timePenalty: 0, message: 'They take the plan and the cash starts landing.' }) },
      { id: 'demand-full', label: 'We need the full balance this week.', ...outcome({ message: 'They go quiet. The full balance is not there.' }) },
      { id: 'threaten', label: 'Then it goes to collections.', ...outcome({ tier: 'disaster', lose: true, timePenalty: 14, message: 'The threat is the last straw. You lose a customer who would have paid on a plan.' }) },
    ],
  },
  fast: {
    opener: 'Hi — is this about the last invoice? I can sort it while we are talking.',
    moves: {
      reminder: outcome({
        tier: 'best',
        cashFraction: 1,
        close: true,
        timePenalty: 0,
        message: 'One nudge. The payment lands.',
      }),
      statement: outcome({
        tier: 'ok',
        cashFraction: 1,
        close: true,
        timePenalty: 3,
        message: 'They pay from the statement. A reminder would have been quicker.',
      }),
      plan: outcome({
        tier: 'ok',
        cashFraction: 1,
        close: true,
        timePenalty: 4,
        message: 'They pay in full, slightly baffled that you offered a plan.',
      }),
      hold: outcome({
        tier: 'disaster',
        lose: true,
        timePenalty: 14,
        message: 'You held a customer who was about to pay. They take their trade elsewhere.',
      }),
      collections: outcome({
        tier: 'disaster',
        lose: true,
        timePenalty: 14,
        message: 'Collections, for someone who only needed a reminder. The customer is lost.',
      }),
    },
    choices: [
      { id: 'nudge', label: 'Just checking you have the invoice.', ...outcome({ tier: 'ok', cashFraction: 1, close: true, timePenalty: 4, message: 'They pay on the call. A reminder would have saved the time.' }) },
      { id: 'demand-full', label: 'Why is this still open?', ...outcome({ tier: 'ok', cashFraction: 1, close: true, timePenalty: 5, message: 'They pay, a bit put out. You spent a call on an easy one.' }) },
      { id: 'threaten', label: 'Pay now or I stop the account.', ...outcome({ tier: 'disaster', lose: true, timePenalty: 14, message: 'Far too heavy. They pay someone else from now on.' }) },
    ],
  },
  paperwork: {
    opener: 'We will pay it. We just never received a copy we can post to.',
    moves: {
      reminder: outcome({ message: 'They still do not have the invoice. A nudge with no paperwork goes nowhere.' }),
      statement: outcome({
        tier: 'best',
        cashFraction: 1,
        close: true,
        timePenalty: 0,
        message: 'The statement arrives. They pay it the same day.',
      }),
      plan: outcome({ message: 'They do not need time. They need the document.' }),
      hold: outcome({ message: 'Holding them punishes a customer who was waiting on paperwork.' }),
      collections: outcome({
        tier: 'disaster',
        lose: true,
        timePenalty: 14,
        message: 'You escalated a missing invoice. They close the account.',
      }),
    },
    choices: [
      { id: 'send-statement', label: "I'll send a statement straight after this.", ...outcome({ tier: 'best', cashFraction: 1, close: true, timePenalty: 2, message: 'You promise the statement and they pay as soon as it lands.' }) },
      { id: 'just-pay', label: 'You already have the invoices. Please just pay.', ...outcome({ message: 'They cannot post what they never received.' }) },
      { id: 'threaten', label: 'This is now a collections matter.', ...outcome({ tier: 'disaster', lose: true, timePenalty: 14, message: 'A paperwork chase became a threat. The customer leaves.' }) },
    ],
  },
  seasonal: {
    opener: 'Send it through properly and we will clear it with the week-end payment run.',
    moves: {
      reminder: outcome({
        tier: 'ok',
        cashFraction: 0.35,
        timePenalty: 2,
        message: 'A part payment. The rest waits until the statement is on the file.',
      }),
      statement: outcome({
        tier: 'best',
        cashFraction: 1,
        close: true,
        timePenalty: 0,
        message: 'Statement on the file. They settle the lot in the payment run.',
      }),
      plan: outcome({ message: 'They are not short of a plan. They are waiting for the statement.' }),
      hold: outcome({ message: 'The hold delays the very payment run that would have cleared this.' }),
      collections: outcome({
        tier: 'disaster',
        lose: true,
        timePenalty: 14,
        message: 'You escalated a customer who pays like clockwork once the statement is in.',
      }),
    },
    choices: [
      { id: 'ask-statement', label: 'Shall I put a statement on the file?', ...outcome({ tier: 'ok', timePenalty: 1, message: 'They want it in writing. Send the statement next.' }) },
      { id: 'demand-full', label: 'Skip the run and pay it now.', ...outcome({ message: 'They will not break the payment run for a phone call.' }) },
      { id: 'threaten', label: 'I am passing this to collections today.', ...outcome({ tier: 'disaster', lose: true, timePenalty: 14, message: 'The threat costs you a customer who was about to pay.' }) },
    ],
  },
}

export function getPhoneScript(archetype) {
  const profile = PROFILES[archetype]
  if (!profile) return null
  return {
    opener: profile.opener,
    choices: profile.choices.map((choice) => ({ id: choice.id, label: choice.label })),
  }
}

export function resolveMove(account, move, choice = null) {
  const profile = PROFILES[account?.archetype]
  if (!profile) {
    return outcome({ message: 'That account is not on the book.' })
  }
  if (move === 'phone' && (choice == null || choice === '')) {
    return { ...phone }
  }
  if (move === 'phone' && choice === 'hang-up') {
    return outcome({
      tier: 'wrong',
      timePenalty: 4,
      message: 'You hang up. The balance is still sitting there.',
    })
  }
  if (move === 'phone') {
    const found = profile.choices.find((item) => item.id === choice)
    if (!found) return outcome({ message: 'The call goes nowhere.' })
    const { id, label, ...result } = found
    void id
    void label
    return { ...result }
  }
  return profile.moves[move]
    ? { ...profile.moves[move] }
    : outcome({ message: 'That move does not fit this account.' })
}
