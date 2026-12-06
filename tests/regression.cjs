// Run from the repository root: node tests/regression.cjs
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const h=fs.readFileSync('index.html','utf8');
const read=p=>fs.readFileSync(p,'utf8');
const courses=JSON.parse(h.match(/<script[^>]*id="data"[^>]*>([\s\S]*?)<\/script>/)[1]);
assert.equal(courses.length,15);
assert.deepEqual(['HU','EN','DE'].map(l=>courses.filter(c=>c.lang===l).length),[7,7,1]);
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
console.log('PASS '+n+' counted assertions plus course and entry schema checks.');
