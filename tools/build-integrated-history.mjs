// Plain-text Markdown subset; one source for HTML and typed TSX data.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const locales = ['ko', 'en', 'ja'];
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const escape = s => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function compileHistory(input) {
  const sections = Object.create(null);
  let lang, title = false;
  for (const raw of input.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (/[<>]/.test(line)) throw new Error('unsupported markup');
    if (!title && !lang && /^# \S/.test(line)) { title = true; continue; }
    if (/^## (ko|en|ja)$/.test(line)) {
      lang = line.slice(3);
      if (sections[lang]) throw new Error('duplicate locale');
      sections[lang] = [];
    } else {
      if (!lang || /^#/.test(line) && !/^### \S/.test(line)) throw new Error('unsupported heading or preamble');
      sections[lang].push([line.startsWith('### ') ? 'h2' : 'p', line.replace(/^### /,'')]);
    }
  }
  if (!title) throw new Error('missing title');
  for (const key of locales) {
    if (!sections[key]?.length) throw new Error('missing locale '+key);
    if (sections[key][0][0] !== 'h2' || sections[key].at(-1)[0] !== 'p' || sections[key].some((x,i,a)=>x[0]==='h2' && a[i+1]?.[0]!=='p')) throw new Error('empty section '+key);
  }
  const shape = sections.ko.map(x=>x[0]).join(',');
  if (locales.some(k=>sections[k].map(x=>x[0]).join(',')!==shape)) throw new Error('section mismatch');
  const output = {'history.tsx':'/* Generated from docs/INTEGRATED-HISTORY.md. */\nexport const history = '+JSON.stringify(sections,null,2)+' as const;\nexport type Locale = keyof typeof history;\n'};
  for (const key of locales) {
    const nav = locales.map(k=>'<a href="'+k+'.html" hreflang="'+k+'"'+(k===key?' aria-current="page"':'')+'>'+k+'</a>').join(' · ');
    const body = sections[key].map(([tag,s])=>'<'+tag+'>'+escape(s)+'</'+tag+'>').join('\n');
    output[key+'.html']='<!doctype html><html lang="'+key+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PlayTheClipse history</title><style>body{font:16px/1.65 "Segoe UI",Tahoma,"Malgun Gothic",sans-serif;background:#f0f0f0;color:#1e1e1e;margin:0}main{max-width:48rem;margin:auto;padding:1.5rem;overflow-wrap:anywhere}a{color:#1f5fa9}a:focus-visible{outline:2px solid currentColor}@media(prefers-color-scheme:dark){body{background:#2b2b2b;color:#d7d7d7}a{color:#83bfff}}</style></head><body><main><nav>'+nav+'</nav><h1>PlayTheClipse</h1>'+body+'</main></body></html>';
  }
  return output;
}
export function writeHistory(output, dir) {
  fs.mkdirSync(dir,{recursive:true});
  for (const [name,content] of Object.entries(output)) fs.writeFileSync(path.join(dir,name),content);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const output = compileHistory(fs.readFileSync(path.join(root,'docs/INTEGRATED-HISTORY.md'),'utf8'));
  writeHistory(output,path.join(root,'history-build'));
  console.log('Generated three locale pages and history.tsx');
}
