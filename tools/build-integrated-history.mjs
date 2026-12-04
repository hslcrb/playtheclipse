// Independent documentation build; no application runtime changes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const input = fs.readFileSync(path.join(root,'docs/INTEGRATED-HISTORY.md'),'utf8');
const sections = Object.create(null);
let lang;
for (const line of input.split(/\r?\n/)) {
  if (/^## (ko|en|ja)$/.test(line)) {
    lang = line.slice(3);
    if (sections[lang]) throw new Error('duplicate locale');
    sections[lang] = [];
  } else if (lang && line.trim()) {
    if (/^## /.test(line) || /[<>]/.test(line)) throw new Error('unsupported markup');
    sections[lang].push([line.startsWith('### ') ? 'h2' : 'p', line.replace(/^### /,'')]);
  }
}
for (const key of ['ko','en','ja']) {
  if (!sections[key]?.length) throw new Error('missing locale '+key);
}
const shape = sections.ko.map(x=>x[0]).join(',');
if (['en','ja'].some(k=>sections[k].map(x=>x[0]).join(',')!==shape)) throw new Error('section mismatch');
const escape = s => s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dir = path.join(root,'history-build');
fs.mkdirSync(dir,{recursive:true});
const tsx = '/* Generated from docs/INTEGRATED-HISTORY.md. */\nexport const history = '+JSON.stringify(sections,null,2)+' as const;\nexport type Locale = keyof typeof history;\n';
fs.writeFileSync(path.join(dir,'history.tsx'),tsx);
for (const key of ['ko','en','ja']) {
  const nav = ['ko','en','ja'].map(k=>'<a href="'+k+'.html" hreflang="'+k+'">'+k+'</a>').join(' · ');
  const body = sections[key].map(([tag,s])=>'<'+tag+'>'+escape(s)+'</'+tag+'>').join('\n');
  fs.writeFileSync(path.join(dir,key+'.html'),'<!doctype html><html lang="'+key+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PlayTheClipse history</title><style>body{font:16px/1.65 "Segoe UI",Tahoma,"Malgun Gothic",sans-serif;background:#f0f0f0;color:#1e1e1e;margin:0}main{max-width:48rem;margin:auto;padding:1.5rem}a{color:#1f5fa9}a:focus-visible{outline:2px solid currentColor}</style><main><nav>'+nav+'</nav><h1>PlayTheClipse</h1>'+body+'</main></html>');
}
console.log('Generated three locale pages and history.tsx');
