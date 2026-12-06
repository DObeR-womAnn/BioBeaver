// UI-state regression tests with an intentionally minimal DOM double.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const run=async(read,execute,assert)=>{
 let checks=0;const eq=(a,b)=>{assert.equal(a,b);checks++};
 function node(tag,text=''){return {tag,textContent:text,children:[],className:'',append(...x){for(const c of x){if(c.tag==='fragment')this.children.push(...c.children);else this.children.push(c);}},replaceChildren(...x){this.children=[];this.append(...x);},setAttribute(){}};}
 const document={createElement:tag=>node(tag),createTextNode:t=>node('text',t),createDocumentFragment:()=>node('fragment')};
 const flat=n=>[n,...n.children.flatMap(flat)];
 const find=(r,p)=>{const n=flat(r).find(p);assert.ok(n,'element not found');return n};
 const click=(r,t)=>find(r,x=>x.tag==='button'&&x.textContent===t).onclick();
 const field=(r,type)=>find(r,x=>x.tag==='input'&&x.type===type);
 const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve()};
 const db={};let failSave=false,allowReset=false;
 const storage={getItem:k=>db[k]??null,setItem(k,v){if(failSave)throw Error('quota');db[k]=v},removeItem(k){if(failSave)throw Error('quota');delete db[k]}};
 const HU={lang:'HU',code:'AOK-OMK151',key:'biobenny-study-hu-v1',fn:'renderStudy',labels:['Fogalmak','Tanulókártyák','Gyakorló teszt','Haladás','Tudom','Ismétlendő','Definíció megmutatása','Tudom!','Következő kérdés','Haladás törlése','Újrapróbálkozás']};
 const EN={lang:'EN',code:'AOK-OAK151',key:'biobenny-study-en-v1',fn:'renderStudyEN',labels:['Terms','Flashcards','Practice quiz','Progress','I know it','Review','Reveal definition','I know it!','Next question','Reset progress','Retry']};
 const datasets={};for(const l of [HU,EN])datasets[l.lang]=JSON.parse(read('data/definitions-'+l.lang.toLowerCase()+'.json'));
 const root=node('main'),window={},state={window,document,localStorage:storage,tab:'Study',lang:'HU',current:0,courses:[{code:HU.code},{code:EN.code}],confirm:()=>allowReset,fetch:async url=>({ok:true,json:async()=>datasets[url.includes('-hu.')?'HU':'EN']})};
 // The executor keeps global lang/current mutable across script evaluations.
 const runtime=execute(state);
 for(const l of [HU,EN])runtime.eval(read('scripts/study_'+l.lang.toLowerCase()+'.js'));
 for(const [index,l] of [HU,EN].entries()){
  const [dict,cards,quiz,progress,known,review,reveal,cardKnown,next,reset]=l.labels;
  runtime.set('lang',l.lang);runtime.set('current',index);window[l.fn](root);await flush();
  const articles=()=>flat(root).filter(x=>x.tag==='article');
  eq(articles().length,886);
  const scope=find(root,x=>x.tag==='select');scope.value='core';scope.onchange();eq(articles().length,641);
  const entry=datasets[l.lang].entries.find(e=>e.group==='core');let search=field(root,'search');search.value=entry.term;search.oninput();
  let item=find(root,x=>x.tag==='article'&&x.children[0].textContent===entry.term);
  click(item,known);eq(JSON.parse(db[l.key])[entry.id],'known');
  item=find(root,x=>x.tag==='article'&&x.children[0].textContent===entry.term);click(item,review);eq(JSON.parse(db[l.key])[entry.id],'review');
  click(root,cards);click(root,reveal);const cardTitle=find(root,x=>x.className==='study-flashcard').children[1].textContent;
  click(root,progress);click(root,cards);eq(find(root,x=>x.className==='study-flashcard').children[1].textContent,cardTitle);
  click(root,cardKnown);eq(Object.values(JSON.parse(db[l.key])).includes('known'),true);
  search=field(root,'search');search.value='';search.oninput();click(root,quiz);
  let card=find(root,x=>x.className==='study-flashcard'),definition=card.children[2].textContent;
  const answer=datasets[l.lang].entries.find(e=>e.definition===definition);assert.ok(answer);
  let opts=find(root,x=>x.className==='study-options');eq(opts.children.length,4);const answerButton=opts.children.find(x=>x.textContent===answer.term);assert.ok(answerButton);answerButton.onclick();answerButton.onclick();
  eq(JSON.parse(db[l.key])[answer.id],'known');eq(flat(root).filter(x=>x.className==='study-correct').length,1);eq(flat(root).filter(x=>x.tag==='button'&&x.disabled).length,4);
  eq(flat(root).some(x=>x.tag==='p'&&x.textContent.endsWith('1 / 1')),true);
  click(root,progress);click(root,quiz);eq(flat(root).some(x=>x.tag==='p'&&x.textContent.endsWith('1 / 1')),true);
  click(root,next);card=find(root,x=>x.className==='study-flashcard');definition=card.children[2].textContent;
  const right=datasets[l.lang].entries.find(e=>e.definition===definition);opts=find(root,x=>x.className==='study-options');opts.children.find(x=>x.textContent!==right.term).onclick();eq(JSON.parse(db[l.key])[right.id],'review');
  click(root,progress);allowReset=false;const snapshot=db[l.key];click(root,reset);eq(db[l.key],snapshot);
  click(root,dict);failSave=true;click(articles()[0],review);eq(flat(root).some(x=>x.className==='notice'&&x.tag==='p'),true);failSave=false;
  // Simulate fresh script launch: persisted marks survive, session state is deliberately new.
  runtime.eval(read('scripts/study_'+l.lang.toLowerCase()+'.js'));window[l.fn](root);await flush();click(root,progress);
  eq(Number(find(root,x=>x.tag==='progress').value),Object.values(JSON.parse(db[l.key])).filter(x=>x==='known').length);
  // Reset only the current language, after explicit confirmation.
  allowReset=true;const other=l.lang==='HU'?EN.key:HU.key,otherBefore=db[other];click(root,reset);eq(db[l.key],undefined);eq(db[other],otherBefore);allowReset=false;
 }
 // Delayed HU request fails after the user switches to English; it must not replace the English view.
 let rejectHU;state.window={};const raceRoot=node('main');
 const race=execute({...state,window:state.window,lang:'HU',current:0,tab:'Study',fetch:url=>url.includes('-hu.')?new Promise((_,reject)=>{rejectHU=reject}):Promise.resolve({ok:true,json:async()=>datasets.EN})});
 race.eval(read('scripts/study_hu.js'));race.eval(read('scripts/study_en.js'));
 state.window.renderStudy(raceRoot);race.set('lang','EN');race.set('current',1);state.window.renderStudyEN(raceRoot);await flush();eq(flat(raceRoot).filter(x=>x.tag==='article').length,886);
 rejectHU(Error('network'));await flush();eq(flat(raceRoot).filter(x=>x.tag==='article').length,886);
 race.set('lang','HU');race.set('current',0);state.window.renderStudy(raceRoot);rejectHU(Error('offline'));await flush();
 eq(flat(raceRoot).some(x=>x.textContent===HU.labels[10]),true);
 // Retry now succeeds; repeated clicks do not duplicate the loading view.
 race.set('fetch',async()=>({ok:true,json:async()=>datasets.HU}));click(raceRoot,HU.labels[10]);await flush();eq(flat(raceRoot).filter(x=>x.tag==='article').length,886);
 return checks;
};
function execute(state){const ctx=vm.createContext(state);return {eval:code=>vm.runInContext(code,ctx),set:(k,v)=>{ctx[k]=v}};}
run(p=>fs.readFileSync(p,'utf8'),execute,assert).then(n=>console.log('PASS study UI-state cases: '+n)).catch(e=>{console.error(e);process.exitCode=1});
