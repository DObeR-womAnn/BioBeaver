/* BioBenny English study module. Source text stays separate from course regulations. */
(() => {
  'use strict';
  const KEY='biobenny-study-en-v1';
  let dataPromise=null, data=null, progress={}, storageError=false, requestId=0;
  let mode='dictionary', group='all', query='', reviewOnly=false, cardId=null, revealed=false, question=null, session={correct:0,total:0};
  try { const saved=JSON.parse(localStorage.getItem(KEY)||'{}'); if(saved&&typeof saved==='object'&&!Array.isArray(saved))progress=Object.fromEntries(Object.entries(saved).filter(([id,v])=>v==='known'||v==='review')); } catch (_) {storageError=true;}
  const norm=t=>String(t||'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('en').trim();
  const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined&&txt!==null)n.textContent=txt;if(cls)n.className=cls;return n;};
  const btn=(txt,fn,cls)=>{const b=el('button',txt,cls);b.type='button';b.onclick=fn;return b;};
  const labelFor=x=>x.group==='core'?'Core material':'Extra material';
  function load(){
    if(!dataPromise)dataPromise=fetch('data/definitions-en.json?v=1',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(x=>{
      if(x.schema!==1||!Array.isArray(x.entries)||!x.entries.length||x.entries.some(e=>!e.id||!e.term||!e.definition||!['core','extra'].includes(e.group)||!Number.isInteger(e.page)))throw Error('Invalid glossary data');
      if(new Set(x.entries.map(e=>e.id)).size!==x.entries.length)throw Error('Duplicate identifier');
      data=x;return x;
    }).catch(e=>{dataPromise=null;throw e;});
    return dataPromise;
  }
  function filtered(entries,scope,q,only,p){
    const words=norm(q).split(/\s+/).filter(Boolean);
    return entries.filter(e=>(scope==='all'||e.group===scope)&&(!only||p[e.id]!=='known')&&words.every(w=>norm(e.term+' '+e.definition).includes(w))).sort((a,b)=>a.term.localeCompare(b.term,'en'));
  }
  function mark(id,value){progress[id]=value;try{localStorage.setItem(KEY,JSON.stringify(progress));storageError=false;}catch(_){storageError=true;}}
  function random(arr){return arr[Math.floor(Math.random()*arr.length)];}
  function shuffle(arr){const a=[...arr];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  function questionFor(pool,previous){if(pool.length<4)return null;const p=pool.filter(x=>x.id!==previous);const answer=random(p.length?p:pool);const options=shuffle([answer,...shuffle(pool.filter(x=>x.id!==answer.id&&x.term!==answer.term)).filter((x,i,a)=>a.findIndex(y=>y.term===x.term)===i).slice(0,3)]);return options.length===4?{answer,options,choice:null}:null;}

  function speak(e){if(typeof speakBeaver==='function'){speakBeaver(e.term+'. '+e.definition,null);}}
  function stopStudyVoice(){if(typeof stopBeaver==='function')stopBeaver();}
  function draw(root){
    stopStudyVoice();
    root.replaceChildren();
    root.append(el('h2','BioBenny Dictionary'),el('p','Cell Biology and Molecular Genetics I · English program'));
    if(data.coverage?.core?.partial||data.coverage?.extra?.partial)root.append(el('div','This glossary is incomplete. Check CooSpace for the complete official list.','notice'));
    const countCore=data.entries.filter(e=>e.group==='core').length, countExtra=data.entries.filter(e=>e.group==='extra').length;
    root.append(el('small','Source: glossary lists dated 6 December 2026. Text recovered from PDFs remains subject to instructor verification.'));
    const nav=el('div',null,'study-nav');
    for(const [k,t] of [['dictionary','Terms'],['cards','Flashcards'],['quiz','Practice quiz'],['progress','Progress']])nav.append(btn(t,()=>{mode=k;draw(root);},mode===k?'active':''));
    root.append(nav);
    const filters=el('div',null,'study-filters');
    const scopeLabel=el('label','Study material'),scope=el('select');
    for(const [v,t] of [['all','All terms'],['core','Core material ('+countCore+(data.coverage?.core?.partial?'; partial':'')+')'],['extra','Extra material ('+countExtra+')']]){const o=el('option',t);o.value=v;scope.append(o);}
    scope.value=group;scope.onchange=()=>{group=scope.value;cardId=null;revealed=false;question=null;draw(root);};scopeLabel.append(scope);filters.append(scopeLabel);
    const searchLabel=el('label','Search terms and definitions'),search=el('input');search.type='search';search.placeholder='e.g. chromatin, DNA, apoptosis';search.value=query;searchLabel.append(search);filters.append(searchLabel);
    const review=el('label',null,'study-check'),check=el('input');check.type='checkbox';check.checked=reviewOnly;review.append(check,document.createTextNode(' Only terms not yet mastered'));filters.append(review);
    const output=el('div',null,'study-output');root.append(filters,output);
    const voiceStatus=el('div',null,'voice-status');voiceStatus.id='voiceStatus';voiceStatus.setAttribute('aria-live','polite');root.append(voiceStatus);
    const refresh=()=>renderOutput(output);
    search.oninput=()=>{query=search.value;cardId=null;revealed=false;question=null;refresh();};
    check.onchange=()=>{reviewOnly=check.checked;cardId=null;revealed=false;question=null;refresh();};
    refresh();
  }
  function renderOutput(out){
    stopStudyVoice();
    out.replaceChildren();
    const pool=filtered(data.entries,group,query,reviewOnly,progress);
    const base=filtered(data.entries,group,query,false,progress);
    const nKnown=base.filter(e=>progress[e.id]==='known').length;
    const line=el('p',pool.length+' terms · '+nKnown+' / '+base.length+' marked as mastered','study-count');line.setAttribute('aria-live','polite');out.append(line);
    if(storageError){const warning=el('p',"Local storage is unavailable or saving failed. Marks are visible during this session but may be lost after reopening.",'notice');warning.setAttribute('role','status');out.append(warning);}
    if(mode==='progress'){
      const bar=el('progress');bar.max=Math.max(1,base.length);bar.value=nKnown;bar.setAttribute('aria-label','Mastered terms');out.append(bar);
      out.append(el('p','To review: '+base.filter(e=>progress[e.id]==='review').length+' · Not yet marked: '+base.filter(e=>!progress[e.id]).length));
      out.append(el('small','Progress is self-assessed and stored on this device. It is not an official grade and is not sent to the department.'));
      out.append(btn('Reset progress',()=>{if(confirm('Are you sure you want to reset your local study progress?')){progress={};try{localStorage.removeItem(KEY);storageError=false;}catch(_){storageError=true;}renderOutput(out);}}));
      return;
    }
    if(!pool.length&&!(mode==='quiz'&&question&&question.choice!==null)){out.append(el('p','No matching terms. Adjust your search or filter.'));return;}
    if(mode==='dictionary'){
      const fragment=document.createDocumentFragment();
      let previous='';
      for(const e of pool){
        const initial=e.term[0].toLocaleUpperCase('en');if(initial!==previous){fragment.append(el('h3',initial,'study-letter'));previous=initial;}
        const item=el('article',null,'study-term');item.append(el('strong',e.term),el('small',labelFor(e),'study-category'),el('p',e.definition));
        const actions=el('div',null,'study-actions');
        actions.append(btn('🔊 Read aloud',()=>speak(e)),btn(progress[e.id]==='known'?'✓ I know it':'I know it',()=>{mark(e.id,'known');renderOutput(out);}),btn('Review',()=>{mark(e.id,'review');renderOutput(out);}));
        item.append(actions);fragment.append(item);
      }out.append(fragment);return;
    }
    if(mode==='cards'){
      let e=pool.find(x=>x.id===cardId);if(!e){e=random(pool);cardId=e.id;revealed=false;}
      const card=el('section',null,'study-flashcard');card.append(el('small',labelFor(e)),el('h3',e.term));
      if(revealed){card.append(el('p',e.definition),btn('🔊 Read aloud',()=>speak(e)));}
      else{card.append(el('p','Recall the definition silently or aloud, then check your answer.'),btn('Reveal definition',()=>{revealed=true;renderOutput(out);},'primary'));}
      out.append(card);
      function advance(value){if(value)mark(e.id,value);const nextPool=filtered(data.entries,group,query,reviewOnly,progress).filter(x=>x.id!==e.id);cardId=nextPool.length?random(nextPool).id:null;revealed=false;renderOutput(out);}
      const actions=el('div',null,'study-actions');actions.append(btn('Next term',()=>advance(null)));
      if(revealed)actions.append(btn('Need more practice',()=>advance('review')),btn('I know it!',()=>advance('known'),'primary'));
      out.append(actions);return;
    }
    if(mode==='quiz'){
      if(question&&question.choice===null&&!pool.some(e=>e.id===question.answer.id))question=null;
      if(!question)question=questionFor(pool,null);
      if(!question){out.append(el('p','At least four distinct terms are needed for a quiz. Broaden your filter.'));return;}
      const q=question;const card=el('section',null,'study-flashcard');card.append(el('small','Practice question · not an official exam question'),el('h3','Which term matches this definition?'),el('p',q.answer.definition));
      const opts=el('div',null,'study-options');
      for(const e of q.options){const b=btn(e.term,()=>{if(q.choice!==null)return;q.choice=e.id;session.total++;if(e.id===q.answer.id)session.correct++;mark(q.answer.id,e.id===q.answer.id?'known':'review');renderOutput(out);},q.choice!==null?(e.id===q.answer.id?'study-correct':e.id===q.choice?'study-wrong':''):'');b.disabled=q.choice!==null;opts.append(b);}
      card.append(opts);
      if(q.choice!==null){card.append(el('p',q.choice===q.answer.id?'Correct!':'Correct answer: '+q.answer.term),el('small',labelFor(q.answer)));card.append(btn('Next question',()=>{question=questionFor(filtered(data.entries,group,query,reviewOnly,progress),q.answer.id);renderOutput(out);},'primary'));}
      out.append(card,el('p','Correct answers in this session: '+session.correct+' / '+session.total));return;
    }
  }
  window.renderStudyEN = function(root){
    const ticket=++requestId;
    const active=()=>ticket===requestId&&tab==='Study'&&lang==='EN'&&courses[current]?.code==='AOK-OAK151';
    if(data){if(active())draw(root);return;}
    root.replaceChildren(el('h2','BioBenny Dictionary'),el('p',"Loading glossary…"));
    load().then(()=>{if(active())draw(root);}).catch(()=>{if(!active())return;root.replaceChildren(el('h2',"Glossary"),el('p',"Unable to load the glossary."));root.append(btn("Retry",()=>window.renderStudyEN(root)));});
  };
  window.bioBennyStudyTestEN={filtered,questionFor,norm};
})();
