const {createRequire}=require('node:module'), path=require('node:path'), assert=require('node:assert/strict'),fs=require('node:fs')
const desktop=createRequire(path.resolve(process.env.HERMES_HOME,'hermes-agent/apps/desktop/package.json'))
const {JSDOM}=desktop('jsdom')
const w=new JSDOM(`<section data-tree-group="main"><button data-slot="portal-chats-toggle"></button><button data-slot="portal-side-panel-toggle"></button><div data-zone-tabstrip><div role="tablist">${Array.from({length:20},(_,i)=>`<div data-tree-tab="session-tile:${i}" role="tab">Tab ${i}</div>`).join('')}</div></div></section><div class="portal-session-row"><button class="portal-session-open">Open</button><button data-row-actions>More</button></div><div data-slot="new-session-split"><button class="portal-new-session-main">New</button></div>`,{url:'https://example.invalid'}).window
const plugin=fs.readFileSync(path.join(__dirname,'plugin.js'),'utf8').replace(/^import .*from 'react'/,'').replace('export default','return')
const h=(tag,props,...children)=>({tag,props,children})
const api=Function('h','useState','window','document','navigator','localStorage','KeyboardEvent','MouseEvent','Element','MutationObserver',plugin)(h,()=>[0,()=>{}],w,w.document,w.navigator,w.localStorage,w.KeyboardEvent,w.MouseEvent,w.Element,w.MutationObserver)
const $=s=>w.document.querySelector(s),list=$('[role=tablist]'), storage=new Map()
Object.defineProperties(list,{clientWidth:{value:540},scrollWidth:{value:3000}})
let dispose,settings,opens=[],drafts=0
let command
const ctx={storage,register:entry=>{if(entry.area==="keybinds")command=entry.data},onDispose:f=>dispose=f,registerSettingsPage:p=>settings=p}
w.addEventListener('keydown',e=>{if(e.ctrlKey&&e.key==='t'){e.preventDefault();drafts++}})
$('.portal-session-row').onclick=e=>opens.push([e.ctrlKey,e.shiftKey,e.target.textContent])
api.register(ctx)
assert.equal(w.document.querySelectorAll('[data-pct-add]').length,1)
$('[data-pct-add]').click();$('.portal-new-session-main').click();assert.equal(drafts,2)
w.localStorage.setItem('hermes.desktop.keybinds',JSON.stringify({'other':['ctrl+t']}));$('[data-pct-add]').click();assert.equal(drafts,2)
const freshCalls=[]
const toolbar=$('[data-slot="portal-chats-toggle"]')
toolbar.__reactFiber$test={return:{memoizedProps:{actions:{onNewSessionInWorkspace(){},onNewSessionSplit:(where,options)=>freshCalls.push([where,options])}}}}
assert.deepEqual(command.defaults,['mod+t'])
for(let i=0;i<5;i++) $('[data-pct-add]').click()
command.run();$('.portal-new-session-main').click()
assert.deepEqual(freshCalls,Array.from({length:7},()=>['center',{listed:false}]))
const change=settings.render().tag().children[2].children[0].props.onChange
change({target:{checked:false}});command.run();assert.equal(freshCalls.length,7);assert.equal(drafts,2)
change({target:{checked:true}});delete toolbar.__reactFiber$test
console.log('PASS: separate unlisted center requests, command, sidebar, opt-out')
$('.portal-session-open').click();$('[data-row-actions]').click();$('.portal-session-open').dispatchEvent(new w.MouseEvent('click',{shiftKey:true,bubbles:true}))
assert.deepEqual(opens.map(x=>x.slice(0,2)),[[true,false],[false,false],[false,true]])
const wheel=(ctrlKey=false)=>list.dispatchEvent(new w.WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:90,ctrlKey}))
wheel();wheel(true);assert.equal(list.scrollLeft,90)
const pin=()=>list.children[1].dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true,altKey:true}))
pin();assert.equal($('[data-pct-pin]'),list.children[1]);assert.equal(list.children[1].style.getPropertyValue('--pct-start'),'0px')
dispose();assert(!$('[data-pct-add]')&&!$('[data-pct-pin]'));api.register(ctx);assert($('[data-pct-pin]'));pin();assert(!$('[data-pct-pin]'))
const toggle=settings.render().tag().children[0].children[0].props.onChange
toggle({target:{checked:false}});assert(!$('[data-pct-add]'));$('.portal-session-open').click();assert.equal(opens.at(-1)[0],false);wheel();assert.equal(list.scrollLeft,90)
toggle({target:{checked:true}});assert($('[data-pct-add]'));dispose();w.close();console.log('PASS: new tab, remap guard, plain click, menu, modifiers, 20-tab wheel, zoom, pin/unpin, reload, disable, teardown')