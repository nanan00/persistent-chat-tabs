import { createElement as h, useState } from 'react'

const options = {
  enabled: 'Enable browser-style chat tabs',
  rows: 'Open sidebar conversations in tabs',
  independent: 'Always create a new tab, even with a blank draft open',
  fresh: 'Open New chat in a tab (single-agent sidebar)',
  plus: 'Show a new chat tab button in the toolbar',
  compact: 'Use 144 px tabs and scroll long titles on hover with 3+ chats',
  scroll: 'Scroll the chat tabs with the mouse wheel',
  pins: 'Alt-click a tab to keep it visible while scrolling'
}
const chat = '[data-tree-tab="workspace"], [data-tree-tab^="session-tile:"]'
const tools = 'button[data-slot="portal-chats-toggle"],button[data-slot="portal-side-panel-toggle"]'
const marked = 'data-pct-pin'

export default {
  id: 'persistent-chat-tabs',
  name: 'Persistent Chat Tabs',
  register(ctx) {
    const prefs = Object.fromEntries(Object.keys(options).map(k => [k, ctx.storage.get(k) !== false]))
    const stored = ctx.storage.get('pinsList')
    const pins = new Set(Array.isArray(stored) ? stored : [])
    const buttons = new Map()
    const style = document.createElement('style')
    style.textContent = `
      html [data-zone-tabstrip] [data-pct-compact] :is(${chat}):not([data-pct-pin]) {
        box-sizing:border-box!important; flex:0 0 144px!important; inline-size:144px!important;
        min-inline-size:144px!important; max-inline-size:144px!important;
      }
      html [data-zone-tabstrip] [data-pct-compact],
      html [data-pct-compact] :is(${chat}) > .pane-tab-content,
      html [data-pct-compact] :is(${chat}) [data-slot="pane-tab-label"] > span {
        mask-image:none!important; -webkit-mask-image:none!important;
      }
      html [data-pct-compact] [data-pct-hover] > .pane-tab-content {
        padding-right:var(--pct-clearance,0px)!important;
      }
      html [data-pct-compact] :is(${chat}) [data-slot="pane-tab-label"] > span[data-pct-read] {
        text-overflow:clip!important; mask-image:none!important; scroll-behavior:auto!important;
      }
      button[data-pct-add] { -webkit-app-region:no-drag; font:400 19px/1 system-ui; }
      html [data-zone-tabstrip] [role=tab][data-pct-pin] {
        position:sticky!important; inset-inline-start:var(--pct-start); inset-inline-end:var(--pct-end);
        z-index:3; flex:0 0 94px!important; min-width:94px!important; max-width:94px!important;
        background:var(--background,Canvas)!important; box-shadow:inset 0 -2px var(--ui-accent,currentColor)!important;
      }
      html [data-zone-tabstrip] [role=tab][data-pct-pin][data-active=true] { outline:1px solid var(--ui-accent,currentColor); outline-offset:-2px; }
    `
    document.head.append(style)
    // The official new-tab command coalesces untouched drafts. A center drop
    // instead creates a real unlisted session tile. Read only the mounted
    // component props; never write React state, edit a draft or cache a route.
    function centerDrop() {
      if (!prefs.enabled || !prefs.independent) return null
      for (const el of document.querySelectorAll('[data-slot="composer-root"],.portal-new-session-main,[data-slot="portal-chats-toggle"],[data-slot="composer-surface"]')) {
        const key = Object.keys(el).find(k => k.startsWith('__reactFiber$'))
        for (let node = key && el[key]; node; node = node.return) {
          const p = node.memoizedProps
          const actions = p?.actions?.onNewSessionSplit ? p.actions : p
          if (typeof actions?.onNewSessionSplit === 'function' && typeof actions.onNewSessionInWorkspace === 'function') return actions.onNewSessionSplit
        }
      }
      return null
    }
    function independentTab() {
      const open = centerDrop()
      if (!open) return false
      open('center', {listed:false})
      return true
    }
    // Built-ins have priority over contributed commands. The settings editor
    // can move the native action to Mod+Alt+Shift+T, retaining a reuse fallback.
    const commandId = 'persistent-chat-tabs.blank'
    function nativeTab(fromShortcut=false) {
      let overrides
      try { overrides = JSON.parse(localStorage.getItem('hermes.desktop.keybinds') || '{}') } catch { return false }
      if (!overrides || typeof overrides !== 'object') return false
      const combo = overrides['session.newTab']?.[0] ?? ('session.newTab' in overrides ? null : 'mod+t')
      if (!['mod+t','mod+alt+shift+t'].includes(combo)) return false
      const alt = combo === 'mod+alt+shift+t'
      if (fromShortcut && !alt) return false
      if (Object.entries(overrides).some(([id,v]) => id !== 'session.newTab' && Array.isArray(v) && v.some(k => String(k).toLowerCase().replace(/^(ctrl|cmd|meta)\+/, 'mod+')===combo))) return false
      const mac = /Mac/.test(navigator.platform)
      const event = new KeyboardEvent('keydown', { key:'t', code:'KeyT', ctrlKey:!mac, metaKey:mac, altKey:alt, shiftKey:alt, bubbles:true, cancelable:true })
      document.body.dispatchEvent(event)
      return event.defaultPrevented
    }
    function newTab() {
      return independentTab() || nativeTab()
    }
    ctx.register?.({ id:'blank', area:'keybinds', data:{
      id:commandId, category:'session', label:'New independent chat tab', defaults:['mod+t'],
      run:()=>{
        if (independentTab()) return
        // Avoid dispatching the contributed chord back into itself.
        nativeTab(true)
      }
    } })
    function click(e) {
      if (!prefs.enabled || e.defaultPrevented || e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey || !(e.target instanceof Element)) return
      const el = e.target
      if (e.altKey) {
        const tab = el.closest(chat)
        if (!prefs.pins || !tab?.closest('[data-zone-tabstrip]') || el.closest('[data-slot="pane-tab-close"]')) return
        e.preventDefault(); e.stopPropagation()
        const id = tab.dataset.treeTab
        if (!pins.delete(id)) pins.add(id)
        ctx.storage.set('pinsList', [...pins].slice(-100))
        sync()
        return
      }
      const row = el.closest('.portal-session-row')
      if (prefs.rows && row?.querySelector('.portal-session-open')) {
        if (el.closest('a,input,textarea,select,[contenteditable=true],[data-row-actions],[data-reorder-handle],[data-session-actions],[data-slot="session-row-leading"],[data-slot="session-row-trailing"]')) return
        const control = el.closest('button,[role=button]')
        if (control && control !== row && !control.matches('.portal-session-open')) return
        // Let Hermes resolve the owner, focus existing tabs and process draft rows.
        e.preventDefault(); e.stopPropagation()
        row.dispatchEvent(new MouseEvent('click', { bubbles:true, cancelable:true, ctrlKey:true, view:window, detail:e.detail }))
      } else if (prefs.fresh && el.closest('.portal-new-session-main') && !el.closest('[data-slot="new-session-split"]')?.querySelector('.portal-new-session-picker')) {
        if (newTab()) { e.preventDefault(); e.stopPropagation() }
      }
    }
    function wheel(e) {
      if (!prefs.enabled || !prefs.scroll || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.deltaX || !e.deltaY) return
      const list = e.target.closest?.('[data-zone-tabstrip] [role=tablist]')
      if (!list?.querySelector(chat) || list.scrollWidth <= list.clientWidth) return
      e.preventDefault()
      list.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 20 : e.deltaMode === 2 ? list.clientWidth : 1)
    }
    function clearPin(tab) {
      tab.removeAttribute(marked)
      tab.style.removeProperty('--pct-start'); tab.style.removeProperty('--pct-end')
    }
    let reading = null
    function stopReading() {
      if (!reading) return
      const { tab, label, timer, frame } = reading
      clearTimeout(timer)
      if (frame) window.cancelAnimationFrame(frame)
      label.scrollLeft = 0
      label.removeAttribute('data-pct-read')
      tab.removeAttribute('data-pct-hover')
      tab.style.removeProperty('--pct-clearance')
      reading = null
    }
    function hover(e) {
      if (e.buttons || e.pointerType === 'touch' || !(e.target instanceof Element)) return
      const tab = e.target.closest(chat)
      if (!tab?.closest('[data-pct-compact]') || tab === reading?.tab) return
      stopReading()
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const label = tab.querySelector('[data-slot="pane-tab-label"] > span')
      if (!label) return
      const state = reading = { tab, label }
      // Keep the text outside the close button instead of fading it underneath.
      const close = tab.querySelector('[data-slot="pane-tab-close"]')
      const content = tab.querySelector('.pane-tab-content')
      if (close && content) {
        const box = close.getBoundingClientRect()
        const area = content.getBoundingClientRect()
        if (box.width && box.left > area.left + area.width / 2) {
          tab.style.setProperty('--pct-clearance', `${Math.max(0, Math.ceil(area.right-box.left)+4)}px`)
          tab.setAttribute('data-pct-hover','')
        }
      }
      if (label.scrollWidth <= label.clientWidth + 1) return
      label.setAttribute('data-pct-read','')
      function run() {
        if (reading !== state) return
        if (!label.isConnected) return stopReading()
        const distance = label.scrollWidth - label.clientWidth
        if (distance <= 1) return stopReading()
        const direction = window.getComputedStyle(label).direction === 'rtl' ? -1 : 1
        const start = window.performance.now()
        function tick(time) {
          if (reading !== state) return
          const pixels = Math.max(0, time - start) * 0.044
          label.scrollLeft = direction * Math.min(distance, pixels)
          if (pixels < distance) state.frame = window.requestAnimationFrame(tick)
          else state.timer = setTimeout(() => {
            if (reading !== state) return
            label.scrollLeft = 0
            run()
          }, 2000)
        }
        state.frame = window.requestAnimationFrame(tick)
      }
      state.timer = setTimeout(run,350)
    }
    function leave(e) {
      if (reading && !reading.tab.contains(e.relatedTarget instanceof window.Node ? e.relatedTarget : null)) stopReading()
    }
    function sync() {
      for (const list of document.querySelectorAll('[data-zone-tabstrip] [role=tablist], [data-pct-compact]')) {
        list.toggleAttribute('data-pct-compact',prefs.enabled && prefs.compact && list.querySelectorAll(chat).length >= 3)
      }
      if (reading && (!reading.label.isConnected || !reading.tab.closest('[data-pct-compact]'))) stopReading()
      const anchors = new Set()
      if (prefs.enabled && prefs.plus) {
        for (const a of document.querySelectorAll(tools)) {
          const group = a.closest('[data-tree-group]') || a.parentElement
          if (a.dataset.slot === 'portal-side-panel-toggle' && group.querySelector('[data-slot="portal-chats-toggle"]')) continue
          anchors.add(a)
        }
      }
      for (const [a,b] of buttons) if (!anchors.has(a) || !b.isConnected) { b.remove(); buttons.delete(a) }
      for (const a of anchors) if (!buttons.has(a)) {
        const b = document.createElement('button')
        b.className = a.className; b.type = 'button'; b.dataset.pctAdd = ''
        b.title = 'New chat tab'; b.setAttribute('aria-label','New chat tab'); b.textContent = '+'
        b.onpointerdown = e => e.stopPropagation()
        b.onclick = e => {
          e.stopPropagation()
          if (!newTab()) b.title = 'Use the Hermes New session tab keyboard shortcut (check Settings → Keybindings)'
        }
        a.before(b); buttons.set(a,b)
      }
      const active = prefs.enabled && prefs.pins
      for (const tab of document.querySelectorAll(`[${marked}]`)) if (!active || !pins.has(tab.dataset.treeTab)) clearPin(tab)
      if (!active || !pins.size) return
      for (const list of document.querySelectorAll('[data-zone-tabstrip] [role=tablist]')) {
        const tabs = [...list.querySelectorAll(chat)].filter(t => pins.has(t.dataset.treeTab))
        // Leave room for unpinned tabs, including in split panes. Keep DOM order
        // unchanged so drag and Close to the right agree with Hermes.
        const count = Math.min(tabs.length, Math.max(0, Math.floor((list.clientWidth-160)/98)))
        tabs.forEach((t,i) => {
          t.setAttribute(marked,'')
          t.style.setProperty('--pct-start',i<count ? `${98*i}px` : 'auto')
          t.style.setProperty('--pct-end',i<count ? `${98*(count-i-1)}px` : 'auto')
        })
      }
    }
    const watch = new MutationObserver(records => {
      const selector = `${tools},[data-pct-add],[data-tree-tab]`
      for (const r of records) for (const node of [...r.addedNodes,...r.removedNodes]) {
        if (node.nodeType === 1 && (node.matches(selector) || node.querySelector(selector))) return sync()
      }
    })
    function Settings() {
      const [, redraw] = useState(0)
      return h('div',{style:{padding:18}},...Object.entries(options).map(([k,label]) => h('label',{key:k,style:{display:'block',paddingBlock:7}},
        h('input',{type:'checkbox',checked:prefs[k],disabled:k!=='enabled'&&!prefs.enabled,onChange:e=>{
          prefs[k]=e.target.checked; ctx.storage.set(k,prefs[k]); sync(); redraw(v=>v+1)
        }}),' ',label)),h('p',null,'Pins hold tab positions during scrolling, not against closing. Agent pickers, keyboard shortcuts and session history remain native.'))
    }
    ctx.registerSettingsPage({id:'preferences',title:'Persistent Chat Tabs',icon:'multiple-windows',render:()=>h(Settings)})
    const events = { pointerover:hover, pointerout:leave, pointerdown:stopReading }
    for (const [type,fn] of Object.entries(events)) document.addEventListener(type,fn,true)
    window.addEventListener('blur',stopReading)
    ctx.onDispose(() => {
      for (const [type,fn] of Object.entries(events)) document.removeEventListener(type,fn,true)
      window.removeEventListener('blur',stopReading)
      stopReading()
      watch.disconnect(); document.removeEventListener('click',click,true); document.removeEventListener('wheel',wheel,true)
      window.removeEventListener('resize',sync); prefs.enabled=false; sync(); style.remove()
    })
    document.addEventListener('click',click,true)
    document.addEventListener('wheel',wheel,{capture:true,passive:false})
    window.addEventListener('resize',sync)
    watch.observe(document.body,{childList:true,subtree:true})
    sync()
  }
}