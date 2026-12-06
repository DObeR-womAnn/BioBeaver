// Update lifecycle regression, no real device or network required.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync('scripts/update_check.js','utf8');
(async()=>{
 let checks=0;const eq=(a,b)=>{assert.equal(a,b);checks++};
 function node(tag){return {tag,children:[],dataset:{},textContent:'',classList:{add(){}},append(...x){this.children.push(...x)},after(x){this.next=x},setAttribute(){},addEventListener(k,f){this[k]=f},querySelector(t){return this.children.find(x=>x.tag===t)},cloneNode(){const n=node(tag);n.children=this.children.map(x=>x.cloneNode());return n}}}
 const flush=async()=>{for(let i=0;i<15;i++)await Promise.resolve()};
 async function env({published='0.6.37',url='https://example.test/BioBeaver/',reject=false,deferred=false,mounted=true}={}){
  let time=100000,resolveFetch;const actions=[],events={},docEvents={};const footer=node('footer'),header=node('header'),mount=node('div');
  const doc={hidden:false,documentElement:{lang:'hu'},querySelector:s=>s==='header'?header:{content:'0.6.37'},getElementById:id=>id==='footer'?footer:id==='headerUpdate'&&mounted?mount:null,createElement:node,addEventListener:(k,f)=>docEvents[k]=f};
  const get=()=>({ok:true,text:async()=>'<meta name="application-version" content="'+published+'">'});
  const ctx={URL,Date:{now:()=>time},document:doc,window:{addEventListener:(k,f)=>events[k]=f},location:{href:url,replace:u=>actions.push(u)},MutationObserver:class{constructor(f){this.f=f}observe(){ctx.languageChanged=this.f}},fetch:()=>deferred?new Promise(r=>resolveFetch=r):reject?Promise.reject(Error('offline')):Promise.resolve(get())};
  vm.runInNewContext(code,ctx);await flush();
  return {ctx,doc,actions,events,docEvents,advance:()=>{time+=16000},setPublished:v=>published=v,setReject:v=>reject=v,finish:()=>resolveFetch(get()),top:mounted?mount.children[0]:header.next,bottom:footer.next};
 }
 let e=await env();eq(e.actions.length,0);eq(e.top.querySelector('button').textContent,'Frissítés');eq(e.bottom.querySelector('span').textContent,'BioBenny · v0.6.37');
 e.top.querySelector('button').click();eq(new URL(e.actions[0]).searchParams.get('v'),'0.6.37');eq(new URL(e.actions[0]).searchParams.has('refresh'),true);
 e=await env({published:'0.6.38'});eq(e.actions.length,1);eq(new URL(e.actions[0]).searchParams.get('v'),'0.6.38');
 e=await env({published:'0.6.36'});eq(e.actions.length,0);
 e=await env({published:'0.6.38',url:'https://example.test/BioBeaver/?v=0.6.38'});eq(e.actions.length,0);eq(e.top.dataset.update,'true');
 e=await env({published:'0.6.38',deferred:true});e.events.pointerdown();e.finish();await flush();eq(e.actions.length,0);eq(e.top.dataset.update,'true');eq(e.top.querySelector('button').textContent,'Frissítés megnyitása');
 e.doc.documentElement.lang='de';e.ctx.languageChanged();eq(e.top.querySelector('button').textContent,'Update öffnen');
 e.top.querySelector('button').click();eq(new URL(e.actions[0]).searchParams.get('v'),'0.6.38');
 e=await env({reject:true});eq(e.actions.length,0);eq(e.top.querySelector('span').textContent.includes('nem ellenőrizhető'),true);
 e.setReject(false);e.setPublished('0.6.38');e.advance();e.events.focus();await flush();eq(e.actions.length,0);eq(e.top.dataset.update,'true');
 e=await env({mounted:false});eq(e.top.querySelector('button').textContent,'Frissítés');
 console.log('PASS update lifecycle: '+checks);
})().catch(e=>{console.error(e);process.exitCode=1});
