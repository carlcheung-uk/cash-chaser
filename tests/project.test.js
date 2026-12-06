import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { AUTOMATION_HINT, CREDIT_LINE, FOOTER_LINE } from '../src/logic/copy.js'

test('the on-screen lines stay exactly as specified', () => {
  assert.equal(AUTOMATION_HINT, 'Automation cut this job by about 90%')
  assert.equal(CREDIT_LINE, 'Built by Carl Cheung, based on real credit control and automation work')
  assert.equal(FOOTER_LINE, 'Built with AI tools (Grok Bot and Cursor)')
})

test('vite is configured for GitHub Pages with a relative base', () => {
  const config = readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8')
  assert.match(config, /base:\s*['"]\.\/['"]/)
})

test('Pages workflow tests, builds, and deploys', () => {
  const workflow = readFileSync(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8')
  assert.match(workflow, /npm test/)
  assert.match(workflow, /npm run build/)
  assert.match(workflow, /actions\/deploy-pages@v4/)
  assert.match(workflow, /actions\/upload-pages-artifact@v3/)
})

test('the footer and the end-screen credit are wired into the page', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8')
  assert.match(html, new RegExp(FOOTER_LINE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  assert.match(main, /CREDIT_LINE/)
  assert.match(main, /AUTOMATION_HINT/)
})
