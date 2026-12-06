const fs=require('node:fs'),assert=require('node:assert/strict');
const bank=JSON.parse(fs.readFileSync('audio/manifest.json','utf8'));
const h=fs.readFileSync('index.html','utf8'),courses=JSON.parse(h.match(/<script[^>]*id="data"[^>]*>([\s\S]*?)<\/script>/)[1]);
let n=0;
for(const lang of ['HU','EN','DE']){
 const rows=courses.filter(c=>c.lang===lang).flatMap(c=>c.translations[lang].map(x=>x.a));
 if(lang!=='DE')rows.push(...JSON.parse(fs.readFileSync('data/definitions-'+lang.toLowerCase()+'.json','utf8')).entries.map(e=>e.term+'. '+e.definition));
 for(const text of rows){const clip=bank.clips[lang][text];assert.ok(new RegExp('^audio/'+lang+'/[a-f0-9]{24}\\.mp3$').test(clip),lang+' missing reference');assert.ok(fs.statSync(clip).size>0,'empty clip '+clip);n++;}
}
console.log('PASS '+n+' speech references with nonempty audio files (not audible quality).');
