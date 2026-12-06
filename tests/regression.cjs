// Run from the repository root: node tests/regression.cjs
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const h=fs.readFileSync('index.html','utf8');
const read=p=>fs.readFileSync(p,'utf8');
const courses=JSON.parse(h.match(/<script[^>]*id="data"[^>]*>([\s\S]*?)<\/script>/)[1]);
assert.equal(courses.length,17);
assert.deepEqual(['HU','EN','DE'].map(l=>courses.filter(c=>c.lang===l).length),[7,7,3]);
for(const c of courses){assert.ok(c.name&&c.source);assert.ok(c.translations[c.lang].length);for(const r of c.translations[c.lang])assert.ok(r.q.trim()&&r.a.trim());}
let n=0;const eq=(a,b)=>{assert.equal(a,b);n++};
const calc=h.slice(h.indexOf('function lectureBonus'),h.indexOf('function germanLectureCalculator'));
const {mainBonusResult}=vm.runInNewContext(calc+';({mainBonusResult})');
for(const lectures of [12,14])for(let a=0;a<=lectures;a++)for(let q=0;q<=(lectures-a)*3;q++)for(let g1=1;g1<=5;g1++)for(let g2=1;g2<=5;g2++){
 const r=mainBonusResult(a,q,g1,g2,lectures,lectures===12?8:0),attendance=[8,8,6,3,1][a]??0,limits=lectures===12?[18,23,28,33,38]:[26,31,36,41,46],bonus=2*limits.filter(x=>attendance+q>=x).length,demo=g1>=3&&g2>=3?g1+g2-5:0;
 eq(r.attendance,attendance);eq(r.collected,attendance+q);eq(r.lecture,bonus);eq(r.demo,demo);eq(r.total,bonus+demo);eq(r.average,(g1+g2)/2);
}
for(const lang of ['hu','en']){
 const data=JSON.parse(read('data/definitions-'+lang+'.json')),e=data.entries;
 eq(e.length,886);eq(e.filter(x=>x.group==='core').length,641);eq(e.filter(x=>x.group==='extra').length,245);eq(new Set(e.map(x=>x.id)).size,e.length);eq(new Set(e.map(x=>x.term.normalize('NFC').trim().toLowerCase())).size,e.length);
 for(const x of e)assert.ok(x.id&&x.term.trim()&&x.definition.trim()&&['core','extra'].includes(x.group)&&Number.isInteger(x.page)&&x.page>=1&&x.page<=data.coverage[x.group].sourcePages);
 const window={};vm.runInNewContext(read('scripts/study_'+lang+'.js'),{window,localStorage:{getItem:()=>null}});
 const api=window[lang==='hu'?'bioBennyStudyTest':'bioBennyStudyTestEN'];
 eq(api.filtered(e,'all','',false,{}).length,886);eq(api.filtered(e,'core','',false,{}).length,641);eq(api.filtered(e,'extra','',false,{}).length,245);
 for(const x of e){eq(api.filtered(e,x.group,x.term,false,{}).some(y=>y.id===x.id),true);eq(api.filtered([x],x.group,'',true,{[x.id]:'known'}).length,0);}
 for(let i=0;i<100;i++){const q=api.questionFor(e,null);eq(q.options.length,4);eq(new Set(q.options.map(x=>x.term)).size,4);eq(q.options.filter(x=>x.id===q.answer.id).length,1);}
 eq(api.questionFor(e.slice(0,3),null),null);
}
const matcher=vm.runInNewContext(h.slice(h.indexOf('const aliases='),h.indexOf('const beaverOpen'))+';matchCourseRows');
for(const [lang,q,want] of [['HU','Mikor indul a vonat Budapestre?',false],['EN','When does the train leave?',false],['DE','Wann fährt der Zug?',false],['EN','What is the weather today?',false],['HU','Hány bónuszpontot kapok?',true],['DE','Wie viele Bonuspunkte bekomme ich?',true],['EN','How many bonus points can I get?',true]]){
 const c=courses.find(x=>x.lang===lang&&/^main/.test(x.calcKind));eq(Boolean(matcher(c.translations[lang],q).length),want);
}

for(const [lang,q,want] of [["HU","Hány hiányzásom lehet?","hiányzás"],["HU","Hol találom a tananyagot?","Tananyag"],["HU","Mikor van a vizsgaidőszak?","Vizsgaidőszak"],["HU","Milyen jegyhatárok vannak?","Jegyhatárok"],["HU","Hogyan fogadhatom el a megajánlott jegyet?","elfogadása"],["HU","Mi történik ha elkések?","késés"],["HU","Hogyan pótolhatom a gyakorlatot?","pótlás"],["HU","Mi a tanszék email címe?","Kapcsolat"],["EN","How many absences are allowed?","absence"],["EN","Where can I find study materials?","Study material"],["EN","What are the grade boundaries?","Grade scale"],["EN","How do I accept my offered grade?","Accepting"],["EN","What if I arrive late?","Late arrival"],["EN","How can I make up a practical?","make-up"],["EN","When is the exam period?","Exam period"],["EN","What is the department email?","Contact"],["DE","Wie viele Fehlzeiten darf ich haben?","Fehlzeiten"],["DE","Wo finde ich Lernmaterial?","Lernmaterial"],["DE","Wann ist die Prüfungsperiode?","Prüfungsperiode"],["DE","Wie viele Bonuspunkte bekomme ich?","Bonuspunkte"],["DE","Wie lautet die E-Mail-Adresse?","Kontakt"],["DE","Was passiert wenn ich die Klausur nicht bestanden habe?","nicht bestanden"]]){
 const c=courses.find(x=>x.lang===lang&&/^main/.test(x.calcKind));
 eq(matcher(c.translations[lang],q).some(r=>r.q.toLowerCase().includes(want.toLowerCase())),true);
}
// Calculator rendering using a minimal DOM double; no browser/device claims.
function E(tag,text='',cls=''){
 const e={tag,textContent:String(text),className:cls,children:[],append(...x){this.children.push(...x)},checkValidity(){return this.value!==''&&Number.isFinite(+this.value)&&+this.value>=+this.min&&+this.value<=+this.max&&Number.isInteger(+this.value)}};
 return e;
}
const calculatorCode=h.slice(h.indexOf('function lectureBonus'),h.indexOf('render();\nif(supported())'));
let checks=0;
for(const c of courses.filter(c=>c.calcKind!=='none')){
 const root=E('root'),ctx={E,courses,current:courses.indexOf(c),lang:c.lang,tr:x=>x,calculatorInfo:()=>({heading:'Calculator'}),root};
 vm.runInNewContext(calculatorCode+';calculator(root)',ctx);
 const flat=n=>[n,...n.children.flatMap(flat)], inputs=flat(root).filter(x=>x.tag==='input'),result=flat(root).find(x=>x.className==='msg');
 assert.ok(inputs.length&&result,c.calcKind);
 function set(n,q=0,g1=3,g2=3){inputs[0].value=String(n);if(inputs[1])inputs[1].value=String(q);if(inputs[2])inputs[2].value=String(g1);if(inputs[3])inputs[3].value=String(g2);inputs[0].oninput();return result.textContent;}
 const max=c.calcKind==='practiceDE'?7:Number(inputs[0].max);
 for(let n=0;n<=max;n++){
  const out=set(n);
  if(c.calcKind==='practiceDE')assert.ok(out.includes(n===0?'Keine Fehlzeiten':n===1?'Attest':n===2?'Referat':'Keine Zulassung'));else if(['practice','practiceEN'].includes(c.calcKind))eq(out,n<=2?'No further action under the absence threshold.':n===3?'Oral report required during exam period for practical signature.':'Cannot register for exam; semester must be repeated.');
  else if(['frontiersHU','frontiersEN'].includes(c.calcKind))eq(out,'Pre-exam bonus: '+(n===0?3:n<=2?2:n===3?1:0)+'\nExam bonus: '+(n===0?15:n<=2?10:n===3?5:0));
  else if(['geneticHU','geneticEN'].includes(c.calcKind))eq(out,'Pre-exam bonus: '+(n===0?2:n===1?1:0)+'\nExam bonus: '+(n<=1?5:0));
  else if(c.calcKind==='basicsHU')eq(out,(n<=1?'10 bónuszpont':n<=3?'5 bónuszpont':'0 bónuszpont')+'\nAz elővizsgán és a vizsgán egyaránt.');
  else if(c.calcKind==='basicsEN')eq(out,(n<=1?'10 bonus points':n<=3?'5 bonus points':'0 bonus points')+'\nApplies to both the pre-exam and the regular examination.');
  else if(c.calcKind==='mainDE')assert.ok(out.includes('Anwesenheitspunkte: '+([8,8,6,3,1][n]??0)+' / 8'));
  else assert.ok(out.includes(' / 15'));
  checks++;
 }
 for(const v of c.calcKind==='practiceDE'?[-1,0.5,'']:[-1,0.5,max+1,'']){const out=set(v);assert.ok(/gültige ganze Zahlen|Enter valid whole numbers/.test(out),c.calcKind+' invalid '+v+': '+out);checks++;}
 if(c.calcKind==='mainDE'){assert.ok(set(0,17,1,5).includes('Gesamtbonus nicht bestimmbar'));assert.ok(set(0,42,1,5).includes('nicht zugelassen'));assert.ok(set(0,42,2,2).includes('Voraussetzung erfüllt'));checks+=3;}
 if(inputs[1]){const out=set(max,1);assert.ok(/Zu viele Testantworten|Quiz answers exceed/.test(out));checks++;}
}
console.log('Calculator DOM-double cases: '+checks);

console.log('PASS '+n+' counted assertions plus course and entry schema checks.');
