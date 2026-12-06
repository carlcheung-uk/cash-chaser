import '@fontsource/fraunces/latin-600.css'
import '@fontsource/fraunces/latin-700-italic.css'
import '@fontsource/outfit/latin-400.css'
import '@fontsource/outfit/latin-500.css'
import '@fontsource/outfit/latin-700.css'
import './style.css'
import { summariseBuckets } from './logic/ageing.js'
import { AUTOMATION_HINT, CREDIT_LINE, HIGH_SCORE_KEY, MUTE_KEY } from './logic/copy.js'
import {
  applyMove,
  automateStatements,
  buildReport,
  continueRun,
  createCampaign,
  dismissManager,
  tick,
} from './logic/engine.js'
import { getPhoneScript, MOVES } from './logic/moves.js'
import { comboMultiplier, pickHighScore } from './logic/scoring.js'

const app = document.querySelector('#app')
const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 })
const pointsFormat = new Intl.NumberFormat('en-GB')

let state = null
let muted = readMuted()
let audioCtx = null
let lastFrame = performance.now()

render()
requestAnimationFrame(frame)

app.addEventListener('click', onClick)

function frame(now) {
  const dt = Math.min(80, now - lastFrame)
  lastFrame = now
  if (state && state.phase !== 'end' && !document.hidden) {
    const prevPhase = state.phase
    const prevRev = state.rev
    state = tick(state, dt)
    if (state.phase !== prevPhase || state.rev !== prevRev) render()
    else paintLive()
  }
  requestAnimationFrame(frame)
}

function onClick(event) {
  const button = event.target.closest('[data-action]')
  if (!button || button.disabled) return
  const action = button.dataset.action
  if (action === 'mute') {
    muted = !muted
    writeMuted(muted)
    render()
    return
  }
  if (action === 'start') {
    resumeAudio()
    state = createCampaign(performance.now())
    render()
    return
  }
  if (action === 'again') {
    state = null
    render()
    return
  }
  if (!state) return
  if (action === 'continue') {
    state = continueRun(state)
    render()
    return
  }
  if (action === 'select' && state.phase === 'playing') {
    state = { ...state, selectedId: button.dataset.id, rev: state.rev + 1 }
    render()
    return
  }
  if (action === 'move' && state.phase === 'playing' && state.selectedId) {
    resumeAudio()
    commitView(applyMove(state, state.selectedId, button.dataset.move))
    return
  }
  if (action === 'choice' && state.phase === 'phone') {
    resumeAudio()
    commitView(applyMove(state, state.phoneAccountId, 'phone', button.dataset.choice))
    return
  }
  if (action === 'hangup' && state.phase === 'phone') {
    commitView(applyMove(state, state.phoneAccountId, 'phone', 'hang-up'))
    return
  }
  if (action === 'dismiss' && state.phase === 'manager') {
    state = dismissManager(state)
    render()
    return
  }
  if (action === 'automate' && state.phase === 'playing') {
    resumeAudio()
    commitView(automateStatements(state))
  }
}

function commitView(next) {
  const prevPhase = state.phase
  state = next
  render()
  if (prevPhase !== 'celebrate' && state.phase === 'celebrate') {
    playCash()
    burstAccount(state.celebrate?.accountId)
  } else if (prevPhase !== 'sweep' && state.phase === 'sweep') {
    playSweep()
    burstSweep()
  } else if (prevPhase !== 'manager' && state.phase === 'manager') {
    playManager()
  } else if (prevPhase === 'playing' && state.phase === 'playing') {
    playWrong()
  }
}

function render() {
  ensureHighScore()
  document.body.classList.toggle('in-play', Boolean(state && state.phase !== 'end' && state.phase !== 'breath'))
  const scroll = document.querySelector('.ledger-scroll')?.scrollTop ?? 0
  app.innerHTML = `<div class="shell">${brandBar()}${view()}</div>`
  const scroller = document.querySelector('.ledger-scroll')
  if (scroller) scroller.scrollTop = scroll
  paintLive()
}

function view() {
  if (!state) return titleScreen()
  if (state.phase === 'breath') return breathScreen()
  if (state.phase === 'end') return endScreen()
  return playScreen()
}

function brandBar() {
  return `
    <header class="brand-bar">
      <div>
        <p class="eyebrow">Kestrel &amp; Wold Trading</p>
        <p class="desk">Credit control desk</p>
      </div>
      <button type="button" class="ghost" data-action="mute" aria-pressed="${muted}">
        ${muted ? 'Sound off' : 'Sound on'}
      </button>
    </header>`
}

function titleScreen() {
  const best = readHighScore()
  return `
    <section class="hero">
      <div class="stamp" aria-hidden="true"><span>Credit<br/>control</span></div>
      <p class="kicker">A month on the ledger</p>
      <h1>Cash <em>Chaser</em></h1>
      <p class="lede">You are the credit controller. The customers are overdue, the cash-flow bar is sinking, and every account wants a different kind of chase.</p>
      <ol class="rules">
        <li>Read the tell, then pick the move that actually fits.</li>
        <li>Debt slides from 30 to 60 to 90+. Leave the red bucket and it becomes bad debt.</li>
        <li>Chain the right moves. At combo x2 you can automate the statement run.</li>
      </ol>
      <div class="hero-actions">
        <button type="button" class="primary" data-action="start">Open the ledger</button>
        <p class="high-score">High score: ${best > 0 ? pointsFormat.format(best) : '—'}</p>
      </div>
    </section>`
}

function breathScreen() {
  return `
    <section class="hero breath">
      <p class="kicker">Next on the book</p>
      <h1>${esc(state.stage.breathTitle)}</h1>
      <p class="lede">${esc(state.stage.breathCopy)}</p>
      <div class="mini-stats">
        <span>Collected ${money.format(state.cashCollected)}</span>
        <span>Cash flow ${Math.round(state.cashBar)}</span>
      </div>
      <button type="button" class="primary" data-action="continue">Start ${esc(state.stage.breathTitle)}</button>
    </section>`
}

function endScreen() {
  const report = buildReport(state)
  const best = state.highScore ?? readHighScore()
  const fresh = report.points > (state.previousHigh ?? 0)
  const headline = {
    'cash-out': 'The cash bar hit zero.',
    cleared: 'The book is clear.',
    closed: 'The year is shut.',
  }[state.endReason] || 'The ledger is closed.'
  return `
    <section class="report">
      <p class="kicker">End report</p>
      <h1>${esc(headline)}</h1>
      <p class="grade" aria-label="Grade ${esc(report.grade)}">${esc(report.grade)}</p>
      <dl class="report-grid">
        <div><dt>Cash collected</dt><dd>${money.format(report.cashCollected)}</dd></div>
        <div><dt>Debtor days (DSO)</dt><dd>${report.dsoRounded} days</dd></div>
        <div><dt>Customers kept</dt><dd>${report.customersKept} / ${report.customersTotal}</dd></div>
        <div><dt>Grade</dt><dd>${esc(report.grade)}</dd></div>
      </dl>
      <p class="support">Bad debt ${money.format(report.badDebt)} · Score ${pointsFormat.format(report.points)} · Best combo ${state.bestStreak}</p>
      <p class="high-score">${fresh && report.points === best ? 'New high score' : 'High score'}: ${best > 0 ? pointsFormat.format(best) : '—'}</p>
      <p class="credit">${esc(CREDIT_LINE)}</p>
      <button type="button" class="primary" data-action="again">Chase another month</button>
    </section>`
}

function playScreen() {
  const buckets = summariseBuckets(state.stage.accounts)
  const book = buckets['30'] + buckets['60'] + buckets['90+']
  const open = state.stage.accounts.filter((account) => account.status === 'open')
    .slice()
    .sort((a, b) => b.daysOverdue - a.daysOverdue)
  const settled = state.stage.accounts.filter((account) => account.status !== 'open')
  const phone = state.phase === 'phone' ? phoneAccount() : null
  const script = phone ? getPhoneScript(phone.archetype) : null
  return `
    <section class="play ${state.phase === 'sweep' ? 'is-sweeping' : ''} ${state.cashBar < 28 ? 'is-low' : ''}">
      <div class="hud">
        <div class="hud-copy">
          <p class="kicker">${esc(state.stage.kicker)}</p>
          <h2>${esc(state.stage.title)}</h2>
        </div>
        <div class="hud-metrics">
          <p id="combo" class="combo">${comboText(state.streak)}</p>
          <p id="points" class="points">${pointsFormat.format(state.points)} pts</p>
          <p id="collected" class="collected">${money.format(state.cashCollected)} in</p>
        </div>
      </div>
      <div class="cash-row">
        <div class="cash-tube" id="cash-tube">
          <div id="cash-fill" class="cash-fill"></div>
          <span id="cash-label" class="cash-label"></span>
        </div>
        <p id="clock" class="clock"></p>
      </div>
      <div class="jars" aria-label="Aged debt buckets">
        ${jar('30', '30 days', buckets['30'], book)}
        ${jar('60', '60 days', buckets['60'], book)}
        ${jar('90+', '90+ days', buckets['90+'], book)}
      </div>
      ${state.phase === 'sweep' ? `<div class="auto-banner" role="status"><p class="auto-hint">${esc(AUTOMATION_HINT)}</p><p class="sweep-amount">${money.format(state.sweepCash)} in one pass</p></div>` : state.hint ? `<p class="auto-hint" role="status">${esc(state.hint)}</p>` : ''}
      ${toastHtml()}
      <div class="ledger-frame">
        ${state.phase === 'sweep' ? '<div class="sweep-light" aria-hidden="true"></div>' : ''}
        <div class="ledger-scroll">
        <div class="ledger ${state.phase === 'sweep' ? 'sweeping' : ''}">
          <div class="ledger-head">
            <span>Account</span><span>Age</span><span>Balance</span>
          </div>
          ${open.map((account) => card(account)).join('') || '<p class="empty-book">The open book is clear.</p>'}
          ${settled.map((account) => settledRow(account)).join('')}
        </div>
        </div>
      </div>
      <div class="dock">
        <button type="button" class="automate" data-action="automate" ${state.charges > 0 && state.phase === 'playing' ? '' : 'disabled'}>
          <strong>Automate statements</strong>
          <small>${state.charges > 0 ? 'One click, the whole batch' : state.streak >= 5 ? 'Spent — build another x2' : 'Unlocks at combo x2'}</small>
        </button>
        <div class="moves">
          ${MOVES.map((move) => `
            <button type="button" class="move ${move.id === 'hold' || move.id === 'collections' ? 'is-hot' : ''}"
              data-action="move" data-move="${move.id}"
              ${state.phase === 'playing' && state.selectedId ? '' : 'disabled'}>
              <strong>${esc(move.label)}</strong>
              <small>${esc(move.hint)}</small>
            </button>`).join('')}
        </div>
        <p class="dock-note">${state.selectedId ? 'Pick the move that fits the tell.' : 'Select an account to chase it.'}</p>
      </div>
      ${state.phase === 'celebrate' && state.celebrate ? celebrateHtml(state.celebrate) : ''}
      ${phone && script ? phoneHtml(phone, script) : ''}
      ${state.phase === 'manager' && state.manager ? managerHtml(state.manager) : ''}
    </section>`
}

function jar(id, label, amount, book) {
  const height = amount > 0 && book > 0 ? Math.max(14, Math.round((amount / book) * 100)) : 0
  return `
    <div class="jar ${id === '90+' ? 'is-old' : ''}">
      <div class="jar-glass">
        <div class="jar-fill" data-jar="${id}" style="height:${height}%"></div>
      </div>
      <span class="jar-label">${label}</span>
      <strong data-jar-amount="${id}">${money.format(amount)}</strong>
    </div>`
}

function card(account) {
  const selected = account.id === state.selectedId
  const bucket = account.daysOverdue <= 30 ? '30' : account.daysOverdue <= 60 ? '60' : '90+'
  const bucketClass = bucket === '90+' ? 'old' : bucket
  return `
    <button type="button" class="card bucket-${bucketClass} ${selected ? 'is-selected' : ''} ${account.daysOverdue >= 90 ? 'is-ancient' : ''}"
      data-action="select" data-id="${esc(account.id)}" data-account="${esc(account.id)}"
      data-sweep="${account.sweepHit ? '1' : '0'}" aria-pressed="${selected}">
      <span class="mark mark-${esc(account.archetype)}" aria-hidden="true">${esc(initials(account.name))}</span>
      <span class="card-main">
        <span class="card-title">${esc(account.name)} ${account.held ? '<em class="hold-chip">On hold</em>' : ''}</span>
        <span class="card-meta">${esc(account.town)} · ${esc(account.invoice)}</span>
        <span class="tell">“${esc(account.tell)}”</span>
      </span>
      <span class="age">${account.daysOverdue}d<span>${bucket}</span></span>
      <span class="balance">${money.format(account.balance)}</span>
    </button>`
}

function settledRow(account) {
  const label = { collected: 'Paid', lost: 'Lost', 'bad-debt': 'Bad debt' }[account.status] || account.status
  return `
    <p class="settled is-${esc(account.status)}">
      <span>${label}</span>
      <span>${esc(account.name)}</span>
      <span>${money.format(account.originalBalance)}</span>
    </p>`
}

function toastHtml() {
  if (!state.toast || state.now > state.toastUntil) return ''
  return `<p class="toast" role="status">${esc(state.toast)}</p>`
}

function celebrateHtml(celebrate) {
  return `
    <div class="overlay cash-in" role="status">
      <div class="pop">
        <div class="coin-row" aria-hidden="true">${'<span class="coin">£</span>'.repeat(5)}</div>
        <p class="pop-amount">${money.format(celebrate.amount)} in</p>
        <p>${esc(celebrate.name)} paid up.</p>
      </div>
    </div>`
}


function phoneHtml(account, script) {
  return `
    <div class="overlay scene" role="dialog" aria-modal="true" aria-label="Phone call with ${esc(account.name)}">
      <div class="scene-card">
        <p class="kicker">Phone call</p>
        <div class="caller">
          <span class="mark mark-${esc(account.archetype)}">${esc(initials(account.name))}</span>
          <span>
            <strong>${esc(account.name)}</strong>
            <small>${esc(account.town)} · ${money.format(account.balance)} · ${account.daysOverdue} days</small>
          </span>
        </div>
        <p class="tell scene-tell">“${esc(account.tell)}”</p>
        <blockquote>${esc(script.opener)}</blockquote>
        <div class="choices">
          ${script.choices.map((choice) => `
            <button type="button" data-action="choice" data-choice="${esc(choice.id)}">${esc(choice.label)}</button>
          `).join('')}
        </div>
        <button type="button" class="texty" data-action="hangup">Hang up</button>
      </div>
    </div>`
}

function managerHtml(manager) {
  return `
    <div class="overlay scene manager" role="dialog" aria-modal="true" aria-label="Sales manager">
      <div class="scene-card manager-card">
        <p class="kicker">From the sales floor</p>
        <div class="wax" aria-hidden="true">Hold</div>
        <h2>The sales manager is furious</h2>
        <p class="shout">You put ${esc(manager.name)} on hold?</p>
        <p>They are a key account. The buyer is angry, and sales wants that hold lifted now. The order book just took a hit.</p>
        <button type="button" class="primary" data-action="dismiss">Put the phone down</button>
      </div>
    </div>`
}

function phoneAccount() {
  return state.stage.accounts.find((account) => account.id === state.phoneAccountId) || null
}

function paintLive() {
  if (!state || state.phase === 'end' || state.phase === 'breath' || !state.stage) return
  const fill = document.querySelector('#cash-fill')
  if (!fill) return
  const width = Math.max(0, Math.min(100, state.cashBar))
  fill.style.width = `${width}%`
  const label = document.querySelector('#cash-label')
  if (label) label.textContent = `Cash flow ${Math.round(width)}`
  const clock = document.querySelector('#clock')
  if (clock) {
    const left = Math.max(0, state.stage.endsAt - state.now)
    clock.textContent = `${state.stage.clockLabel} ${formatClock(left)}`
  }
  const tube = document.querySelector('#cash-tube')
  if (tube) tube.classList.toggle('is-low', width < 28)
}

function comboText(streak) {
  const mult = comboMultiplier(streak)
  const shown = Number.isInteger(mult) ? `x${mult}` : `x${mult}`
  if (streak <= 0) return 'Combo —'
  return `Combo ${shown} · ${streak}`
}

function formatClock(ms) {
  const total = Math.ceil(ms / 1000)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

function initials(name) {
  return name.split(/[^A-Za-z]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]))
}

function ensureHighScore() {
  if (!state || state.phase !== 'end' || state.scoreChecked) return
  const previous = readHighScore()
  const best = writeHighScore(state.points)
  state = { ...state, scoreChecked: true, highScore: best, previousHigh: previous }
}

function readHighScore() {
  try {
    const value = Number(localStorage.getItem(HIGH_SCORE_KEY))
    return Number.isFinite(value) ? value : 0
  } catch {
    return 0
  }
}

function writeHighScore(score) {
  const best = pickHighScore(readHighScore(), score)
  try {
    localStorage.setItem(HIGH_SCORE_KEY, String(best))
  } catch {
    /* private mode */
  }
  return best
}

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

function writeMuted(value) {
  try {
    localStorage.setItem(MUTE_KEY, value ? '1' : '0')
  } catch {
    /* ignore */
  }
}

function burstAccount(id) {
  const from = document.querySelector(`[data-account="${CSS.escape(id || '')}"]`) || document.querySelector('.cash-in')
  const to = document.querySelector('#cash-tube')
  if (!from || !to) return
  spawnCoins(from.getBoundingClientRect(), to.getBoundingClientRect(), 12)
}

function burstSweep() {
  const to = document.querySelector('#cash-tube')
  if (!to) return
  const cards = [...document.querySelectorAll('[data-sweep="1"]')].slice(0, 6)
  if (cards.length === 0) {
    const banner = document.querySelector('.sweep-pop')
    if (banner) spawnCoins(banner.getBoundingClientRect(), to.getBoundingClientRect(), 14)
    return
  }
  cards.forEach((card, index) => {
    setTimeout(() => spawnCoins(card.getBoundingClientRect(), to.getBoundingClientRect(), 7), index * 140)
  })
}

function spawnCoins(from, to, count) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  for (let i = 0; i < count; i += 1) {
    const coin = document.createElement('div')
    coin.className = 'fly-coin'
    coin.textContent = '£'
    coin.style.left = `${from.left + from.width / 2}px`
    coin.style.top = `${from.top + from.height / 2}px`
    document.body.appendChild(coin)
    const dx = to.left + to.width * 0.72 - (from.left + from.width / 2)
    const dy = to.top + to.height / 2 - (from.top + from.height / 2)
    const drift = (Math.random() - 0.5) * 90
    coin.animate([
      { transform: 'translate(-50%, -50%) scale(0.5)', opacity: 0 },
      { transform: `translate(calc(-50% + ${dx * 0.35 + drift}px), calc(-50% + ${dy * 0.15 - 80}px)) scale(1)`, opacity: 1, offset: 0.4 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.4)`, opacity: 0.2 },
    ], { duration: 860 + i * 35, delay: i * 40, easing: 'cubic-bezier(.18,.8,.22,1)', fill: 'forwards' })
    window.setTimeout(() => coin.remove(), 1500 + i * 40)
  }
}

function resumeAudio() {
  if (muted) return
  const ctx = context()
  if (ctx?.state === 'suspended') ctx.resume().catch(() => {})
}

function context() {
  if (muted) return null
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return null
    audioCtx = new Ctx()
  }
  return audioCtx
}

function tone(freq, dur, type, gain, delay = 0) {
  const ctx = context()
  if (!ctx) return
  const start = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  amp.gain.setValueAtTime(gain, start)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  osc.connect(amp)
  amp.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + dur + 0.02)
}

function playCash() {
  tone(620, 0.09, 'triangle', 0.045)
  tone(930, 0.14, 'triangle', 0.04, 0.07)
}

function playWrong() {
  tone(170, 0.16, 'sawtooth', 0.02)
}

function playSweep() {
  ;[523, 659, 784, 1046].forEach((freq, index) => tone(freq, 0.14, 'triangle', 0.04, index * 0.09))
}

function playManager() {
  tone(130, 0.28, 'square', 0.03)
  tone(86, 0.36, 'square', 0.025, 0.12)
}
