// All candidate data comes from the authenticated roster snapshot. Only the
// explicit, previewed selection is returned to the server. Never infer a flag
// from the realm, or rebind a draft by rank alone.
export function mountReview({api, applySnapshot, refresh, isBusy, locked, when, fmt, el, addOption}) {
  const $ = id => document.getElementById(id)
  const dialog = $('reviewDialog'), box = $('reviewRows')
  const server = $('reviewServer'), filter = $('reviewFilter'), search = $('reviewSearch')
  const country = $('reviewCountry'), market = $('reviewMarket')
  const reason = $('reviewReason'), identity = $('reviewIdentity')
  const fields = [country,market,reason,identity]
  const label = {AP:'亞服 AP', NA:'美服 NA', EU:'歐服 EU'}
  const locationOf = r => label[r.server] + ' #' + r.rank + ' · S' + r.season
  const norm = s => s.normalize('NFKC').toLowerCase().trim()
  const rows = () => snapshot?.discovery?.skippedRows || []
  const same = (a,b) => a.name === b.name && a.server === b.server && a.season === b.season
  let snapshot = null, draft = null, preview = null
  function message(id, text = '') {
    $(id).textContent = text
    $(id).hidden = !text
  }
  function syncLocks() {
    const busy = isBusy()
    for (const button of document.querySelectorAll('#studioReview button')) button.disabled = busy
    for (const field of fields) field.disabled = busy || !draft?.row.canApprove
    $('reviewPreview').disabled = busy || !draft?.row.canApprove
    $('reviewCommit').disabled = busy || !preview
  }
  function invalidate() {
    preview = null
    $('reviewResult').hidden = true
    $('reviewImpact').textContent = ''
    $('reviewPreview').hidden = false
    message('reviewFeedback')
    syncLocks()
  }
  function clearDraft() {
    if (dialog.open) dialog.close()
    draft = null
    country.replaceChildren()
    market.replaceChildren()
    reason.value = ''
    identity.checked = false
    for (const id of ['reviewName','reviewRank','reviewCause']) $(id).textContent = ''
    message('reviewChanged')
    invalidate()
  }
  function describe(row) {
    $('reviewName').textContent = row.name
    $('reviewRank').textContent = locationOf(row)
    $('reviewCause').textContent = '略過原因 · ' + row.reason
  }
  function select(row) {
    if (isBusy() || !row.canApprove || dialog.open) return
    message('reviewSaved')
    draft = {row, id:'S-' + crypto.randomUUID().replaceAll('-','')}
    describe(row)
    addOption(country, '', '請選擇已核對的國旗')
    addOption(market, '', '選擇國旗後自動帶入')
    // Reuse the roster's translated options, scoped to exact flag codes.
    for (const m of snapshot.markets) {
      addOption(market, m.symbol, m.name)
      const group = el('optgroup')
      group.label = m.name
      for (const option of $('country').options) {
        if (snapshot.countryMarkets[option.value] === m.symbol && /^[A-Z]{2}$/.test(option.value))
          group.append(option.cloneNode(true))
      }
      if (group.childElementCount) country.append(group)
    }
    reason.value = '已人工核對官方 ID、國旗及所屬指數'
    invalidate()
    dialog.showModal()
    dialog.scrollTop = 0
    country.focus()
  }
  function resetFilters() {
    server.value = filter.value = search.value = ''
    box.scrollTop = 0
  }
  function renderRows(reset = false) {
    const offset = reset ? 0 : box.scrollTop, query = norm(search.value), state = filter.value
    const matches = rows().filter(r => (!server.value || r.server === server.value) &&
      (!state || r.status === state || (state === 'eligible' && r.canApprove) || (state === 'blocked' && !r.canApprove)) &&
      (!query || norm([r.name,r.id,locationOf(r),r.country,r.reason,r.blockedReason].join(' ')).includes(query)))
    const eligible = matches.filter(r => r.canApprove).length
    $('reviewCount').textContent = '顯示 ' + matches.length + ' 筆　可核定 ' + eligible + ' 筆　暫不可核定 ' + (matches.length - eligible) + ' 筆'
    $('reviewReset').hidden = !server.value && !state && !query
    const list = document.createDocumentFragment()
    if (!matches.length) {
      const d = snapshot?.discovery
      const empty = !d?.at || d.status === 'stale' ? '等待有效的天梯資料。' : rows().length ?
        '沒有符合篩選條件的 ID。' : d.skipped ? '這一輪沒有可供查閱的 ID。' : '本輪有效榜單沒有略過的 ID。'
      list.append(el('p', empty, 'scan-empty'))
    }
    for (const row of matches) {
      const item = el('div','','review-row')
      const who = el('div')
      who.append(el('bdi', row.name), el('small', locationOf(row)))
      const why = el('div', row.reason, 'rv-reason')
      if (row.id) why.append(el('small','在冊代碼 · ' + row.id))
      if (row.country) why.append(el('small','來源國旗 · ' + row.country))
      if (row.blockedReason && row.blockedReason !== row.reason) why.append(el('small',row.blockedReason))
      item.append(who, why)
      if (row.canApprove) {
        const button = el('button','手動核定')
        button.type = 'button'
        button.setAttribute('aria-haspopup','dialog')
        button.setAttribute('aria-label','手動核定 ' + row.name + ' ' + locationOf(row))
        button.onclick = () => select(row)
        item.append(button)
      } else item.append(el('span','暫不可核定','rv-blocked'))
      list.append(item)
    }
    box.replaceChildren(list)
    box.scrollTop = offset
  }
  function render(next) {
    const changed = snapshot?.revision !== next.revision || snapshot?.stateAt !== next.stateAt
    snapshot = next
    const d = next.discovery, valid = d?.at && d.status !== 'stale'
    $('reviewTotal').textContent = valid ? d.skipped + ' 筆' : '—'
    $('reviewStamp').textContent = valid ? '掃描 ' + d.scanned + ' 筆 · ' + when(d.at) + '（台北）' : '尚無有效掃描'
    const missing = d?.unavailableSkipped ?? Math.max(0,(d?.skipped || 0) - rows().length)
    const warnings = []
    if (d?.status === 'partial') warnings.push('部分伺服器尚未更新，只列出有效榜單。')
    if (valid && missing) warnings.push('其中 ' + missing + ' 筆來自舊版掃描，只保留筆數。下次成功掃描後會列出新一輪明細。')
    message('reviewWarning', warnings.join('\n'))
    message('reviewError')
    if (draft) {
      const match = rows().filter(r => same(r, draft.row))
      const row = match.length === 1 && match[0].canApprove ? match[0] : null
      if (!row || changed || row.at !== draft.row.at || row.rank !== draft.row.rank) {
        identity.checked = false
        if (row) {
          draft.row = row
          describe(row)
          message('reviewChanged', '名冊或行情已更新。請核對最新名次與身分，再重新預覽。')
        } else {
          draft.row = {...draft.row,canApprove:false}
          message('reviewChanged', '此 ID 已不在可核定清單中，請返回名單確認最新狀態。')
        }
        invalidate()
      }
    }
    if (changed || !box.childElementCount || !valid || d.status !== 'recent' || !box.contains(document.activeElement)) renderRows()
    syncLocks()
  }
  function fail(text, field) {
    message('reviewFeedback', text)
    field?.focus()
  }
  async function submit(save) {
    if (isBusy() || !draft?.row.canApprove || (save && !preview)) return
    if (!country.value) return fail('請先選擇國旗。',country)
    if (snapshot.countryMarkets[country.value] !== market.value) return fail('所屬指數與國旗不符，請重新核對。',market)
    if (!reason.value.trim()) return fail('請填寫核定理由。',reason)
    if (!identity.checked) return fail('請先勾選身分、國旗與指數核對欄。',identity)
    const {name,server,season,rank,at} = draft.row
    const operation = {op:'approve',id:draft.id,name,lookup:name,server,season,rank,at,
      country:country.value,market:market.value,reason:reason.value.trim(),identityConfirmed:true}
    locked(true)
    try {
      if (save) {
        const {revision,stateAt,operation,previewToken} = preview
        const result = await api('commit',{revision,stateAt,operation,previewToken,confirm:true})
        const summary = name + ' 已核定為 ' + operation.country + ' · ' + market.selectedOptions[0].textContent + '，已加入名冊。'
        clearDraft()
        applySnapshot(result,true)
        message('reviewSaved',summary)
        box.focus({preventScroll:true})
      } else {
        preview = await api('preview',{revision:snapshot.revision,stateAt:snapshot.stateAt,operation})
        const impact = preview.impact.find(m => m.market === operation.market)
        $('reviewImpact').textContent = [name + ' · ' + locationOf(draft.row),
          country.selectedOptions[0].textContent + ' → ' + impact.name,
          '成分數 ' + impact.before.count + ' → ' + impact.after.count + ' 組',
          '指數點數 ' + fmt(impact.before.level) + ' → ' + fmt(impact.after.level)].join('\n')
        message('reviewFeedback')
        message('reviewChanged')
        $('reviewPreview').hidden = true
        $('reviewResult').hidden = false
      }
    } catch (e) {
      if (!draft) return // The authentication handler already closed this dialog.
      invalidate()
      if (e.status === 409 || save) {
        identity.checked = false
        try { applySnapshot(await api('roster'),true) }
        catch { if (draft) message('reviewError','重新讀取失敗，請稍後再試。') }
      }
      if (draft) fail(e.message)
    } finally {
      locked(false)
      if (dialog.open) {
        if (preview) $('reviewCommit').focus()
        else if (!$('reviewFeedback').hidden) $('reviewFeedback').scrollIntoView({block:'nearest'})
      }
    }
  }
  country.onchange = () => {
    market.value = snapshot.countryMarkets[country.value] || ''
    identity.checked = false
    invalidate()
  }
  market.onchange = () => { identity.checked = false; invalidate() }
  identity.onchange = reason.oninput = invalidate
  $('reviewPreview').onclick = () => submit(false)
  $('reviewCommit').onclick = () => submit(true)
  $('reviewCancel').onclick = clearDraft
  dialog.oncancel = event => { event.preventDefault(); if (!isBusy()) clearDraft() }
  $('reviewRefresh').onclick = refresh
  $('reviewReset').onclick = () => { resetFilters(); renderRows(true) }
  search.oninput = filter.onchange = server.onchange = () => renderRows(true)
  return {
    render, syncLocks,
    failed() { if (snapshot) message('reviewError','重讀名單失敗，目前顯示上次資料。請重新讀取。') },
    clear() {
      clearDraft()
      snapshot = null
      resetFilters()
      box.replaceChildren()
      for (const id of ['reviewWarning','reviewError','reviewSaved']) message(id)
      for (const id of ['reviewTotal','reviewStamp','reviewCount']) $(id).textContent = ''
    }
  }
}
