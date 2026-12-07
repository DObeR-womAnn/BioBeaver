// Real browser smoke suite. Speech is simulated so tests do not depend on installed voices.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,firefox,webkit}=require('playwright');
const root=process.cwd();
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.mp3':'audio/mpeg','.ico':'image/x-icon'};
const server=http.createServer((req,res)=>{
 let p;try{p=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch(e){res.writeHead(400).end();return}
 const file=path.resolve(root,'.'+(p==='/'?'/index.html':p));if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 fs.stat(file,(err,st)=>{if(err||!st.isFile()){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res)});
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
 try{
 for(const [name,type] of Object.entries({chromium,firefox,webkit})){
  const browser=await type.launch({headless:true});
  try{
   for(const width of [390,1280]){
    const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
    try{
     await context.addInitScript(()=>{
      localStorage.setItem('beaverWelcomeV0617','1');localStorage.setItem('beaverAuto','0');
      window.__speechLog=[];class Utterance{constructor(text){this.text=text}}
      Object.defineProperty(window,'SpeechSynthesisUtterance',{value:Utterance,configurable:true});
      const speech={speaking:false,pending:false,paused:false,getVoices:()=>[],addEventListener(){},cancel(){this.speaking=false},resume(){},speak(u){window.__speechLog.push({text:u.text,lang:u.lang});this.speaking=true;u.onstart?.();setTimeout(()=>{this.speaking=false;u.onend?.()},20)}};
      Object.defineProperty(window,'speechSynthesis',{value:speech,configurable:true});
     });
     const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
     await page.goto(url);await page.locator('#bioQuestion').waitFor();
     for(const [language,email] of [['Magyar','office.mdbio@med.u-szeged.hu'],['English','office.mdbio@med.u-szeged.hu'],['Deutsch','prazsak.istvan@med.u-szeged.hu'],['Magyar','office.mdbio@med.u-szeged.hu']]){await page.locator('#languages').getByRole('button',{name:language,exact:true}).click();assert.equal(await page.locator('#courseContact').innerText(),email);assert.equal(await page.locator('#courseContact').getAttribute('href'),'mailto:'+email);}

     await page.locator('#headerUpdate .app-version-top button').waitFor();
     assert.equal(await page.locator('header #installGuide').count(),1);
     assert.equal(await page.locator('header .brand img[alt="MdBio"]').count(),1);
     assert.ok(await page.locator('header .brand img').evaluate(img=>img.complete&&img.naturalWidth>0));
     const layout=await page.evaluate(()=>{const a=document.querySelector('.header-inner').getBoundingClientRect(),b=document.querySelector('main').getBoundingClientRect();return Math.abs(a.left-b.left)<3&&Math.abs(a.width-b.width)<3});
     assert.ok(layout,'Header/main width alignment');
     const guide=page.locator('#installGuide');assert.equal(await guide.getAttribute('open'),null);await guide.locator('summary').click();assert.ok(await guide.locator('#installAppleSteps').isVisible());assert.match(await guide.locator('#installAppleSteps').innerText(),/Főképernyőhöz/);await page.locator('#languages').getByRole('button',{name:'English',exact:true}).click();assert.match(await guide.locator('#installAppleSteps').innerText(),/Add to Home Screen/);assert.notEqual(await guide.getAttribute('open'),null);await page.locator('#languages').getByRole('button',{name:'Deutsch',exact:true}).click();assert.match(await guide.locator('#installAppleSteps').innerText(),/Home-Bildschirm/);await page.locator('#languages').getByRole('button',{name:'Magyar',exact:true}).click();await guide.locator('summary').click();assert.equal(await guide.getAttribute('open'),null);

     assert.equal(await page.locator('#institutionDepartment').innerText(),'Orvosi Biológiai Intézet');
     const overflow=async()=>{const info=await page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth,offenders:[...document.querySelectorAll('body *')].map(e=>({tag:e.tagName,id:e.id,cls:String(e.className),right:Math.round(e.getBoundingClientRect().right),left:Math.round(e.getBoundingClientRect().left),width:Math.round(e.getBoundingClientRect().width)})).filter(e=>e.right>innerWidth+2||e.left< -2).slice(0,15)}));assert.ok(info.scroll<=info.viewport+2,name+' overflow at '+width+' '+JSON.stringify(info));};
     await overflow();
     await page.locator('#nav').getByRole('button',{name:'Fogalomtár és tanulás',exact:true}).click();
     await page.locator('.study-term').first().waitFor();assert.equal(await page.locator('.study-term').count(),886);
     await page.locator('input[type=search]').fill('apoptózis');
     const term=page.locator('.study-term').filter({has:page.locator('strong',{hasText:/^Apoptózis$/})}).first();await term.waitFor();
     await term.getByRole('button',{name:'Felolvasás'}).click();
     await page.waitForFunction(()=>window.__speechLog.some(x=>x.lang==='hu-HU'));
     await term.getByRole('button',{name:'Tudom',exact:true}).click();
     assert.ok(await page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('biobenny-study-hu-v1'))).includes('known')));
     await page.locator('.study-nav').getByRole('button',{name:'Tanulókártyák'}).click();
     await page.getByRole('button',{name:'Definíció megmutatása'}).click();
     await overflow();
     await page.locator('#languages').getByRole('button',{name:'English'}).click();
     await page.locator('#nav').getByRole('button',{name:'Glossary & study'}).click();
     await page.locator('.study-term').first().waitFor();assert.equal(await page.locator('.study-term').count(),886);
     await page.locator('.study-nav').getByRole('button',{name:'Practice quiz'}).click();
     await page.locator('.study-options button').first().click();assert.equal(await page.locator('.study-options button:disabled').count(),4);
     await page.locator('#languages').getByRole('button',{name:'Deutsch'}).click();
     assert.equal(await page.locator('#institutionUniversity').innerText(),'Universität Szeged');
     await page.locator('#nav').getByRole('button',{name:/Vorlesungsbonus/}).click();await overflow();
     // Exercise all course variants and every available navigation tab.
     for(const language of ['Magyar','English','Deutsch']){
       await page.locator('#languages').getByRole('button',{name:language,exact:true}).click();
       const options=await page.locator('#course option').evaluateAll(nodes=>nodes.map(n=>n.value));
       assert.equal(options.length,language==='Deutsch'?3:7);
       for(const value of options){
         await page.locator('#course').selectOption(value);
         await page.locator('#bioQuestion').waitFor();
         await overflow();
         const count=await page.locator('#nav button').count();
         for(let i=1;i<count;i++){
           await page.locator('#nav button').nth(i).click();
           if(await page.locator('.study-nav').count()===0&&await page.locator('#content').getByText(/betöltése|Loading glossary/).count())await page.locator('.study-nav').waitFor();
           assert.ok((await page.locator('#content').innerText()).trim().length>0);
           await overflow();
         }
       }
     }
     await page.reload();assert.ok(await page.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('biobenny-study-hu-v1'))).includes('known')));
     assert.deepEqual(errors,[],name+' '+width+' uncaught errors');
     console.log('PASS '+name+' '+width+'px');
    }finally{await context.close()}
   }
  }finally{await browser.close()}
 }
 }finally{server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
