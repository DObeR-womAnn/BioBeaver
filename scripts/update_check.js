/* Check the currently published HTML rather than relying on a second manually maintained version file. */
(() => {
  'use strict';
  const version = document.querySelector('meta[name="application-version"]')?.content;
  if (!version || !/^\d+\.\d+\.\d+$/.test(version)) return;
  const root = new URL('./', location.href);
  const started = Date.now();
  let interacted = false, inFlight = false, lastCheck = 0, latest = null, failed = false;
  function newer(a,b) {
    if (!/^\d+\.\d+\.\d+$/.test(a) || !/^\d+\.\d+\.\d+$/.test(b)) return false;
    const x=a.split('.').map(Number), y=b.split('.').map(Number);
    for(let i=0;i<3;i++){if(x[i]!==y[i])return x[i]>y[i];}
    return false;
  }
  function freshURL(target) {
    const url=new URL(root.href);
    url.searchParams.set('v',target||version);
    url.searchParams.set('refresh',String(Date.now()));
    return url.href;
  }
  const footer=document.getElementById('footer');
  if(!footer)return;
  const bar=document.createElement('div');bar.className='app-version-bar';
  const note=document.createElement('span');note.setAttribute('aria-live','polite');
  const button=document.createElement('button');button.type='button';
  bar.append(note,button);footer.after(bar);
  const top=bar.cloneNode(true);top.classList.add('app-version-top');
  const topNote=top.querySelector('span'),topButton=top.querySelector('button');
  const mount=document.getElementById('headerUpdate');const header=document.querySelector('header');if(mount)mount.append(top);else if(header)header.after(top);
  const words={
    hu:{update:'Új verzió elérhető',refresh:'Frissítés',open:'Frissítés megnyitása',error:'Az új verzió nem ellenőrizhető'},
    en:{update:'New version available',refresh:'Refresh',open:'Open update',error:'Unable to check for updates'},
    de:{update:'Neue Version verfügbar',refresh:'Aktualisieren',open:'Update öffnen',error:'Updates konnten nicht geprüft werden'}
  };
  function draw(){
    const t=words[document.documentElement.lang.toLowerCase()]||words.hu;
    note.textContent='BioBenny · v'+version+(latest?' · '+t.update+' (v'+latest+')':failed?' · '+t.error:'');
    button.textContent=latest?t.open:t.refresh;
    topNote.textContent=note.textContent;topButton.textContent=button.textContent;
    top.dataset.update=String(Boolean(latest));
  }
  for(const control of [button,topButton])control.addEventListener('click',()=>location.replace(freshURL(latest)));
  new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  draw();
  function noteInteraction(){interacted=true;}
  window.addEventListener('pointerdown',noteInteraction,{once:true,capture:true});
  window.addEventListener('keydown',noteInteraction,{once:true,capture:true});
  window.addEventListener('touchstart',noteInteraction,{once:true,capture:true,passive:true});
  async function check(initial=false){
    if(inFlight||document.hidden||Date.now()-lastCheck<15000)return;
    inFlight=true;lastCheck=Date.now();
    try{
      const url=new URL(root.href);url.searchParams.set('_version_check',String(Date.now()));
      const response=await fetch(url.href,{cache:'no-store',credentials:'same-origin'});
      if(!response.ok)throw Error('HTTP '+response.status);
      const html=await response.text();
      const found=html.match(/<meta\s+name=["']application-version["']\s+content=["'](\d+\.\d+\.\d+)["']/i)?.[1];
      if(!found)throw Error('Version marker missing');
      failed=false;latest=newer(found,version)?found:null;draw();
      // Automatically reload only immediately after launch, before any user interaction.
      // When returning to an ongoing study or chat session, offer the update without interrupting.
      if(latest&&initial&&!interacted&&!document.hidden&&Date.now()-started<5000){
        const requested=new URL(location.href).searchParams.get('v');
        if(requested!==latest)location.replace(freshURL(latest));
      }
    }catch(_){failed=true;draw();}
    finally{inFlight=false;}
  }
  window.addEventListener('pageshow',e=>check(!e.persisted));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check(!interacted);});
  window.addEventListener('focus',()=>check(!interacted));
  check(true);
})();
