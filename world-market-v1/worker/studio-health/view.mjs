export function mountHealth({describe, createPoll, rules, refreshReview}) {
  const byId = id => document.getElementById(id)
  const root = byId('studioHealth')
  const refresh = byId('healthRefresh')
  const roster = byId('rosterPanel')
  const node = (tag, text = '', cls = '') => {
    const element = document.createElement(tag)
    if (cls) element.className = cls
    element.textContent = text
    return element
  }
  const number = n => n == null ? '—' : n.toLocaleString('zh-TW')
  const clock = new Intl.DateTimeFormat('zh-TW', {
    timeZone:'Asia/Taipei', hourCycle:'h23', hour:'2-digit', minute:'2-digit', second:'2-digit'
  })
  const date = new Intl.DateTimeFormat('zh-TW', {
    timeZone:'Asia/Taipei', year:'numeric', month:'2-digit', day:'2-digit'
  })
  const stamp = at => at ? date.format(at) + ' ' + clock.format(at) : '—'
  function tag({tone, label}) {
    const badge = node('span', label, 'hs-tag')
    badge.dataset.tone = tone
    return badge
  }
  function regionCard(item) {
    const box = node('div', '', 'hs-region')
    const top = node('div', '', 'hs-regionTop')
    const title = node('b', item.name)
    title.append(node('small', item.code))
    top.append(title, tag(item))
    const value = node('strong', number(item.rows))
    if (item.rows != null) value.append(node('small','筆'))
    const measure = node('div', '', 'hs-measure')
    const at = node('small', item.at ? (item.rows == null ? '紀錄 ' : '擷取 ') + clock.format(item.at) : '時間未知')
    at.title = stamp(item.at)
    measure.append(value, at)
    box.append(top, measure)
    return box
  }
  function line(item) {
    const row = node('div', '', 'hs-line')
    const title = node('span', item.name)
    if (item.ticker) title.append(node('small', item.ticker, 'hs-ticker'))
    if (item.progress) title.append(node('small', '候選 ' + item.progress, 'hs-progress'))
    row.append(title, tag(item))
    return row
  }
  function render(readings) {
    const s = describe(readings, rules)
    byId('hsMeta').textContent = [s.season && '第 ' + s.season + ' 季', s.version].filter(Boolean).join('　·　')
    byId('hsBanner').dataset.tone = s.tone
    byId('hsTitle').textContent = s.title
    byId('hsSchedule').textContent = s.scan.minutes ? '每 ' + s.scan.minutes + ' 分鐘採集天梯' : '採集週期未知'
    byId('hsSample').textContent = stamp(s.sampledAt)
    byId('hsSuccess').textContent = stamp(s.successAt)
    byId('hsIssues').hidden = !s.notices.length
    byId('hsIssues').replaceChildren(...s.notices.map(message => node('li', message)))
    byId('hsRegions').replaceChildren(...s.regions.map(regionCard))
    byId('hsProducts').replaceChildren(...s.products.map(line))
    byId('hsChecks').replaceChildren(...s.checks.map(line))
    byId('hsRoster').textContent = '名冊 ' + number(s.scan.memberCount) + ' 組'
    byId('hsStats').replaceChildren(...s.scan.stats.map(stat => {
      const item = node('div')
      const value = stat.key === 'skipped' ? node('button') : item
      if (value !== item) {
        value.id = 'hsReview'
        value.type = 'button'
        value.onclick = () => navigate('review')
        item.append(value)
      }
      value.append(node('small', stat.name), node('b', number(stat.value)))
      return item
    }))
  }
  function clearPanel() {
    for (const id of ['hsMeta','hsSample','hsSuccess','hsSchedule','hsRegions','hsProducts','hsChecks','hsRoster','hsStats','hsIssues'])
      byId(id).replaceChildren()
    byId('hsTitle').textContent = '讀取中'
    byId('hsBanner').dataset.tone = 'idle'
    byId('hsIssues').hidden = true
  }
  const poll = createPoll({
    request: (url, opts) => fetch(url, opts),
    render,
    loading(on) {
      refresh.disabled = on
      root.setAttribute('aria-busy', String(on))
      byId('hsRefreshText').textContent = on ? '讀取中…' : '立即更新'
    }
  })
  let signedIn = false
  function update() {
    if (signedIn && !root.hidden && !document.hidden) return poll.refresh()
  }
  function switchView() {
    const showHealth = signedIn && location.hash === '#health'
    const showReview = signedIn && location.hash === '#review'
    if (showReview && !root.hidden) refreshReview()
    root.hidden = !showHealth
    roster.hidden = showHealth || showReview
    byId('studioReview').hidden = !showReview
    byId('notice').hidden = showHealth
    byId('healthView').setAttribute('aria-pressed', String(showHealth))
    byId('reviewView').setAttribute('aria-pressed', String(showReview))
    byId('rosterView').setAttribute('aria-pressed', String(!roster.hidden))
    if (showHealth) update()
    else { poll.stop(); clearPanel() }
  }
  function navigate(view) {
    if (!signedIn || byId(view + 'View').disabled) return
    history.replaceState(null, '', '#' + view)
    switchView()
    byId(view + 'View').focus({preventScroll:true})
    window.scrollTo(0, 0)
  }
  for (const view of ['roster','review','health']) byId(view + 'View').onclick = () => navigate(view)
  refresh.onclick = update
  window.addEventListener('hashchange', () => { if (signedIn) switchView() })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { poll.stop(); clearPanel() }
    else update()
  })
  return {
    enter() { signedIn = true; switchView() },
    leave() { signedIn = false; switchView() },
    update
  }
}
