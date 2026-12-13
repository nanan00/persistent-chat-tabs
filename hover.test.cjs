const { chromium } = require(process.env.HERMES_HOME+'/hermes-agent/apps/desktop/node_modules/@playwright/test')
const assert=require('node:assert/strict')
const source=require('node:fs').readFileSync(__dirname+'/plugin.js','utf8').replace(/^import .*from 'react'/,'').replace('export default','window.plugin=')
async function test(){
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try {
 const p=await browser.newPage({reducedMotion:'no-preference'});p.on('pageerror',console.error)
 await p.setContent(`<style>[role=tablist]{display:flex;overflow:auto;width:490px}[role=tab]{flex:none;width:176px;padding:12px;box-sizing:border-box}span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font:14px Arial}[role=tab]{position:relative}[role=tablist],.pane-tab-content,span{mask-image:linear-gradient(to right,black,transparent)}[data-slot=pane-tab-close]{position:absolute;right:0;width:24px;top:0;height:100%}</style><div data-zone-tabstrip><div role=tablist></div></div>`)
 await p.addScriptTag({content:source})
 await p.evaluate(()=>{
 window.addTab=(id,text)=>document.querySelector('[role=tablist]').insertAdjacentHTML('beforeend',`<div role="tab" data-tree-tab="${id}"><div class="pane-tab-content"><div data-slot="pane-tab-label"><span>${text}</span></div></div><div data-slot="pane-tab-close"></div></div>`)
 addTab('workspace','The entire title can be read');addTab('session-tile:2','Short')
 plugin.register({storage:new Map(),registerSettingsPage(){},onDispose(fn){window.cleanup=fn}})
 })
 const widths=()=>p.locator('[role=tab]').evaluateAll(t=>t.map(el=>el.offsetWidth))
 assert.deepEqual(await widths(),[176,176]);await p.evaluate(()=>{addTab('session-tile:3','Third');addTab('files','Files')});assert.deepEqual(await widths(),[144,144,144,176])
 const first=p.locator('span').first(), pos=()=>first.evaluate(el=>el.scrollLeft)
 await first.hover();await p.waitForTimeout(120);assert.equal(await pos(),0);await p.waitForTimeout(550);const midway=await pos();assert(midway>0)
 await p.waitForFunction(()=>{const s=document.querySelector('span');return s.scrollLeft>0&&s.scrollLeft===s.scrollWidth-s.clientWidth},null,{timeout:4000});const end=await pos()
 const edge=await first.evaluate(s=>{
   const tab=s.closest('[role=tab]')
   return {clear:[s,s.closest('.pane-tab-content'),s.closest('[role=tablist]')].every(n=>getComputedStyle(n).maskImage==='none'), gap:tab.querySelector('[data-slot=pane-tab-close]').getBoundingClientRect().left-s.getBoundingClientRect().right}
 })
 assert(edge.clear && edge.gap>=2,JSON.stringify(edge))
 for(let n=0;n<2;n++) {
   const pause=await first.evaluate(s=>new Promise(resolve=>{const start=performance.now(),end=s.scrollLeft;function check(){if(s.scrollLeft<end||performance.now()-start>2700)resolve([performance.now()-start,s.scrollLeft]);else requestAnimationFrame(check)}check()}))
   console.log('End pause ms / reset offset:',pause);assert(pause[0]>1850&&pause[0]<2300&&pause[1]<end)
   await p.waitForFunction(end=>document.querySelector('span').scrollLeft===end,end,{timeout:4000})
 }
 await p.locator('span').nth(1).hover();await p.waitForTimeout(450);assert.equal(await pos(),0);assert.equal(await p.locator('[data-pct-read]').count(),0)
 await p.emulateMedia({reducedMotion:'reduce'});await first.hover();await p.waitForTimeout(550);assert.equal(await pos(),0)
 await p.emulateMedia({reducedMotion:'no-preference'});await p.mouse.move(1,1);await first.hover();await p.waitForTimeout(600);assert(await pos()>0);await p.locator('[role=tab]').nth(2).evaluate(el=>el.remove());assert.equal(await pos(),0);assert.deepEqual(await widths(),[176,176,176]);await p.evaluate(()=>{for(let i=3;i<=20;i++) addTab('session-tile:'+i,'chat')});assert.equal((await widths()).filter(w=>w===144).length,20);await p.evaluate(()=>cleanup());assert((await widths()).every(w=>w===176));console.log('PASS: Chrome 2/3/20 tabs, non-chat isolation, short text, hover delay, full travel, reset, reduced motion, removal, cleanup')
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})