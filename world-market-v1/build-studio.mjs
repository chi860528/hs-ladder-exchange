// Emit a self-contained, same-origin studio without embedding the seed or credentials.
import {readFileSync} from 'node:fs'
import {marketRules} from './worker/market-rules.mjs'
import {describeHealth} from './worker/studio-health/model.mjs'
import {createHealthPoll} from './worker/studio-health/poll.mjs'
import {mountReview} from './worker/studio-review/view.mjs'
import {mountHealth} from './worker/studio-health/view.mjs'

const source = name => readFileSync(new URL('./worker/' + name, import.meta.url), 'utf8')

export function renderStudio() {
  const rules = {
    ttl: marketRules.ttl,
    catalog: marketRules.catalog.map(({id, label, ticker, source, maxAge}) => ({id, label, ticker, source, maxAge}))
  }
  const script = 'const healthPage = (' + mountHealth.toString() + ')({describe: ' +
    describeHealth.toString() + ', createPoll: ' + createHealthPoll.toString() +
    ', refreshReview: autoRefresh, rules: ' + JSON.stringify(rules).replaceAll('<', '\\u003c') + '});'
  const review = 'const reviewPage = (' + mountReview.toString() +
    ')({api, applySnapshot, refresh, isBusy: () => busy, locked, when, fmt, el, addOption});'
  if (/<\/script/i.test(script + review)) throw Error('Unsafe script terminator')
  let page = source('studio.html')
  for (const [mark, value] of [
    ['/*__HEALTH_CSS__*/',source('studio-health/panel.css')],
    ['<!--__HEALTH_PANEL__-->',source('studio-health/panel.html')],
    ['/*__HEALTH_JS__*/',script],
    ['/*__REVIEW_CSS__*/',source('studio-review/panel.css')],
    ['<!--__REVIEW_PANEL__-->',source('studio-review/panel.html')],
    ['/*__REVIEW_JS__*/',review]
  ]) {
    if (page.split(mark).length !== 2) throw Error('Missing or repeated studio slot ' + mark)
    page = page.replace(mark, () => value)
  }
  return page
}
