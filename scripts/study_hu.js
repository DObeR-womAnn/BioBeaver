/* BioBenny Hungarian study module. Source text stays separate from course regulations. */
(() => {
  'use strict';
  const KEY='biobenny-study-hu-v1';
  let dataPromise=null, data=null, progress={}, materials=null, topic='all';
  let mode='dictionary', group='all', query='', reviewOnly=false, cardId=null, revealed=false, question=null, session={correct:0,total:0};
  try { const saved=JSON.parse(localStorage.getItem(KEY)||'{}'); if(saved&&typeof saved==='object'&&!Array.isArray(saved))progress=saved; } catch (_) {}
  const norm=t=>String(t||'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('hu').trim();
  const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined&&txt!==null)n.textContent=txt;if(cls)n.className=cls;return n;};
  const btn=(txt,fn,cls)=>{const b=el('button',txt,cls);b.type='button';b.onclick=fn;return b;};
  const labelFor=x=>x.group==='core'?'Törzsanyag':'Extraanyag';
  function load(){
    if(!dataPromise)dataPromise=fetch('data/definitions-hu.json?v=3',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(x=>{
      if(x.schema!==1||!Array.isArray(x.entries)||!x.entries.length||x.entries.some(e=>!e.id||!e.term||!e.definition||!['core','extra'].includes(e.group)||!Number.isInteger(e.page)))throw Error('Érvénytelen adatbázis');
      if(new Set(x.entries.map(e=>e.id)).size!==x.entries.length)throw Error('Ismételt azonosító');
      data=x;return fetch('data/materials-hu.json?v=1',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(m=>{if(m.schema!==1||m.course!=='AOK-OMK151'||!Array.isArray(m.topics)||!m.mapping)throw Error('Invalid topic index');materials=m;return x;}).catch(()=>{materials=null;return x;});
    }).catch(e=>{dataPromise=null;throw e;});
    return dataPromise;
  }
  function filtered(entries,scope,q,only,p){
    const words=norm(q).split(/\s+/).filter(Boolean);
    return entries.filter(e=>(topic==='all'||(topic==='unassigned'?!(materials?.mapping[e.id]||[]).length:(materials?.mapping[e.id]||[]).includes(topic)))&&(scope==='all'||e.group===scope)&&(!only||p[e.id]!=='known')&&words.every(w=>norm(e.term+' '+e.definition).includes(w))).sort((a,b)=>a.term.localeCompare(b.term,'hu'));
  }
  function mark(id,value){progress[id]=value;try{localStorage.setItem(KEY,JSON.stringify(progress));}catch(_){}}
  function random(arr){return arr[Math.floor(Math.random()*arr.length)];}
  function shuffle(arr){const a=[...arr];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  function questionFor(pool,previous){if(pool.length<4)return null;const p=pool.filter(x=>x.id!==previous);const answer=random(p.length?p:pool);const options=shuffle([answer,...shuffle(pool.filter(x=>x.id!==answer.id&&x.term!==answer.term)).filter((x,i,a)=>a.findIndex(y=>y.term===x.term)===i).slice(0,3)]);return options.length===4?{answer,options,choice:null}:null;}
  function source(e){return labelFor(e)+' · forrás: '+(e.group==='core'?'törzsanyag-definíciók(1).pdf':'extra-definíciók(1).pdf')+' · '+e.page+'. oldal';}
  function speak(e){if(typeof speakBeaver==='function'){speakBeaver(e.term+'. '+e.definition,null);}}
  function materialList(parent,items){
    for(const t of items){
      const line=el('div');const a=t.url;
      if(t.verified===true&&typeof a==='string'&&/^https:\/\//i.test(a)){const link=el('a',t.title+' ↗');link.href=a;link.target='_blank';link.rel='noopener noreferrer';line.append(link);}
      else line.append(el('span',t.title+' — '+(t.availability==='planned'?'tervezett tananyag':'CooSpace-mappa; közvetlen link még nincs')));
      parent.append(line);
    }
  }
  function more(parent,e){
    if(!materials)return;
    const ids=materials.mapping[e.id]||[];
    const details=el('details');details.append(el('summary','📖 A témáról bővebben'));
    details.append(el('small','Automatikus témakörjavaslat, oktatói ellenőrzés szükséges.'));
    if(ids.length)materialList(details,materials.topics.filter(t=>ids.includes(t.id)));
    else details.append(el('p','Ehhez a fogalomhoz még nincs témakör hozzárendelve. Nézd meg a tananyagjegyzéket.'));
    parent.append(details);
  }
  function draw(root){
    root.replaceChildren();
    root.append(el('h2','BioBenny Dictionary – Fogalomtár'),el('p','Sejtbiológia és molekuláris genetika I. · Magyar képzés'));
    if(data.coverage?.core?.partial||data.coverage?.extra?.partial)root.append(el('div','A fogalomtár részleges. A teljes hivatalos listát a CooSpace-en ellenőrizd.','notice'));
    const countCore=data.entries.filter(e=>e.group==='core').length, countExtra=data.entries.filter(e=>e.group==='extra').length;
    root.append(el('small','Forrás: a 2026. december 6-i fogalomlisták. A PDF-ekből átírt szövegek szöveghűsége még oktatói ellenőrzést igényel.'));
    const nav=el('div',null,'study-nav');
    for(const [k,t] of [['dictionary','Fogalmak'],['cards','Tanulókártyák'],['quiz','Gyakorló teszt'],['progress','Haladás']])nav.append(btn(t,()=>{mode=k;revealed=false;question=null;draw(root);},mode===k?'active':''));
    root.append(nav);
    if(materials){const list=el('details');list.append(el('summary','📚 CooSpace tananyagjegyzék'),el('small','2026/27/1 · Magyar képzés. Közvetlen linkek csak ellenőrzés után.'));materialList(list,[...materials.topics,...materials.otherMaterials]);list.append(el('small','© 2026 – Minden jog fenntartva a mindenkori jogosultak számára, a jogszabályban megengedett felhasználás sérelme nélkül.'));root.append(list);}else root.append(el('small','A tananyagjegyzék jelenleg nem tölthető be. A fogalomtár továbbra is használható.'));
    const filters=el('div',null,'study-filters');
    const scopeLabel=el('label','Tananyag'),scope=el('select');
    for(const [v,t] of [['all','Összes fogalom'],['core','Törzsanyag ('+countCore+(data.coverage?.core?.partial?'; részleges':'')+')'],['extra','Extraanyag ('+countExtra+')']]){const o=el('option',t);o.value=v;scope.append(o);}
    scope.value=group;scope.onchange=()=>{group=scope.value;cardId=null;revealed=false;question=null;draw(root);};scopeLabel.append(scope);filters.append(scopeLabel);
    if(materials){const l=el('label','Előadás / témakör (javasolt)'),sel=el('select');for(const t of [{id:'all',title:'Minden témakör'},...materials.topics,{id:'unassigned',title:'Még nem besorolt fogalmak'}]){const o=el('option',t.title);o.value=t.id;sel.append(o);}sel.value=topic;sel.onchange=()=>{topic=sel.value;cardId=null;revealed=false;question=null;draw(root);};l.append(sel);filters.append(l);}
    const searchLabel=el('label','Keresés a fogalmakban és definíciókban'),search=el('input');search.type='search';search.placeholder='Pl. kromatin, DNS, apoptózis';search.value=query;searchLabel.append(search);filters.append(searchLabel);
    const review=el('label',null,'study-check'),check=el('input');check.type='checkbox';check.checked=reviewOnly;review.append(check,document.createTextNode(' Csak a még nem elsajátított fogalmak'));filters.append(review);
    const output=el('div',null,'study-output');root.append(filters,output);
    const voiceStatus=el('div',null,'voice-status');voiceStatus.id='voiceStatus';voiceStatus.setAttribute('aria-live','polite');root.append(voiceStatus);
    const refresh=()=>renderOutput(output);
    search.oninput=()=>{query=search.value;cardId=null;revealed=false;question=null;refresh();};
    check.onchange=()=>{reviewOnly=check.checked;cardId=null;revealed=false;question=null;refresh();};
    refresh();
  }
  function renderOutput(out){
    out.replaceChildren();
    const pool=filtered(data.entries,group,query,reviewOnly,progress);
    const base=filtered(data.entries,group,query,false,progress);
    const nKnown=base.filter(e=>progress[e.id]==='known').length;
    const line=el('p',pool.length+' fogalom · '+nKnown+' / '+base.length+' elsajátítottnak jelölve','study-count');line.setAttribute('aria-live','polite');out.append(line);
    if(mode==='progress'){
      const bar=el('progress');bar.max=Math.max(1,base.length);bar.value=nKnown;bar.setAttribute('aria-label','Elsajátított fogalmak');out.append(bar);
      out.append(el('p','Gyakorlandó: '+base.filter(e=>progress[e.id]==='review').length+' · Még nem jelölt: '+base.filter(e=>!progress[e.id]).length));
      out.append(el('small','A haladás önértékelésen alapul, ezen a készüléken tárolódik. Nem hivatalos érdemjegy, és nem kerül az intézethez.'));
      out.append(btn('Haladás törlése',()=>{if(confirm('Biztosan törlöd a helyi tanulási haladásodat?')){progress={};try{localStorage.removeItem(KEY)}catch(_){}renderOutput(out);}}));
      return;
    }
    if(!pool.length&&!(mode==='quiz'&&question&&question.choice!==null)){out.append(el('p','Nincs találat. Módosítsd a keresést vagy a szűrőt.'));return;}
    if(mode==='dictionary'){
      const fragment=document.createDocumentFragment();
      let previous='';
      for(const e of pool){
        const initial=e.term[0].toLocaleUpperCase('hu');if(initial!==previous){fragment.append(el('h3',initial,'study-letter'));previous=initial;}
        const item=el('article',null,'study-term');item.append(el('strong',e.term),el('small',labelFor(e),'study-category'),el('p',e.definition));
        const actions=el('div',null,'study-actions');
        actions.append(btn('🔊 Felolvasás',()=>speak(e)),btn(progress[e.id]==='known'?'✓ Tudom':'Tudom',()=>{mark(e.id,'known');renderOutput(out);}),btn('Ismétlendő',()=>{mark(e.id,'review');renderOutput(out);}));
        item.append(actions,el('small',source(e)));more(item,e);fragment.append(item);
      }out.append(fragment);return;
    }
    if(mode==='cards'){
      let e=pool.find(x=>x.id===cardId);if(!e){e=random(pool);cardId=e.id;revealed=false;}
      const card=el('section',null,'study-flashcard');card.append(el('small',labelFor(e)),el('h3',e.term));
      if(revealed){card.append(el('p',e.definition),el('small',source(e)),btn('🔊 Felolvasás',()=>speak(e)));more(card,e);}
      else{card.append(el('p','Mondd el magadban vagy hangosan a definíciót, majd ellenőrizd!'),btn('Definíció megmutatása',()=>{revealed=true;renderOutput(out);},'primary'));}
      out.append(card);
      function advance(value){if(value)mark(e.id,value);const nextPool=filtered(data.entries,group,query,reviewOnly,progress).filter(x=>x.id!==e.id);cardId=nextPool.length?random(nextPool).id:null;revealed=false;renderOutput(out);}
      const actions=el('div',null,'study-actions');actions.append(btn('Következő fogalom',()=>advance(null)));
      if(revealed)actions.append(btn('Még gyakorolnom kell',()=>advance('review')),btn('Tudom!',()=>advance('known'),'primary'));
      out.append(actions);return;
    }
    if(mode==='quiz'){
      if(!question)question=questionFor(pool,null);
      if(!question){out.append(el('p','Legalább négy különböző fogalom szükséges a teszthez. Válassz tágabb szűrést.'));return;}
      const q=question;const card=el('section',null,'study-flashcard');card.append(el('small','Gyakorló kérdés · nem hivatalos vizsgakérdés'),el('h3','Melyik fogalomhoz tartozik ez a definíció?'),el('p',q.answer.definition));
      const opts=el('div',null,'study-options');
      for(const e of q.options){const b=btn(e.term,()=>{if(q.choice!==null)return;q.choice=e.id;session.total++;if(e.id===q.answer.id)session.correct++;mark(q.answer.id,e.id===q.answer.id?'known':'review');renderOutput(out);},q.choice!==null?(e.id===q.answer.id?'study-correct':e.id===q.choice?'study-wrong':''):'');b.disabled=q.choice!==null;opts.append(b);}
      card.append(opts);
      if(q.choice!==null){card.append(el('p',q.choice===q.answer.id?'Helyes válasz!':'A helyes válasz: '+q.answer.term),el('small',source(q.answer)));more(card,q.answer);card.append(btn('Következő kérdés',()=>{question=questionFor(filtered(data.entries,group,query,reviewOnly,progress),q.answer.id);renderOutput(out);},'primary'));}
      out.append(card,el('p','Helyes válaszok ebben a gyakorlásban: '+session.correct+' / '+session.total));return;
    }
  }
  window.renderStudy = function(root){
    if(data&&dataPromise){dataPromise.then(()=>{if(tab==='Study'&&lang==='HU'&&courses[current]?.code==='AOK-OMK151')draw(root);});return;}
    root.append(el('h2','BioBenny Dictionary'),el('p','A fogalomtár betöltése…'));
    load().then(()=>{if(tab==='Study'&&lang==='HU'&&courses[current]?.code==='AOK-OMK151')draw(root);}).catch(()=>{if(tab!=='Study')return;root.replaceChildren(el('h2','Fogalomtár'),el('p','A fogalomtár nem tölthető be.'));root.append(btn('Újrapróbálkozás',()=>window.renderStudy(root)));});
  };
  window.bioBennyStudyTest={filtered,questionFor,norm};
})();
