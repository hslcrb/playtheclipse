import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { compileHistory } from './build-integrated-history.mjs';
const md = fs.readFileSync(new URL('../docs/INTEGRATED-HISTORY.md',import.meta.url),'utf8');
test('all locales and deterministic TSX',()=>{
  const a=compileHistory(md);
  assert.deepEqual(Object.keys(a),['history.tsx','ko.html','en.html','ja.html']);
  for(const k of ['ko','en','ja']) assert.match(a[k+'.html'],new RegExp('lang="'+k+'"'));
  assert.deepEqual(a,compileHistory(md));
});
test('source edit propagates and preserves other locales',()=>{
  const a=compileHistory(md), b=compileHistory(md.replace('문제와 설계','문제와 설계 변경'));
  assert.notEqual(a['ko.html'],b['ko.html']);
  assert.notEqual(a['history.tsx'],b['history.tsx']);
  assert.equal(a['en.html'],b['en.html']);
  assert.equal(a['ja.html'],b['ja.html']);
});
test('invalid input fails',()=>{
  assert.throws(()=>compileHistory(md.split('## ja')[0]),/missing locale/);
  assert.throws(()=>compileHistory(md+'\n## ko\n'),/duplicate locale/);
  assert.throws(()=>compileHistory(md+'\n<script>'),/unsupported markup/);
  assert.throws(()=>compileHistory(md+'\n### empty'),/empty section/);
  assert.throws(()=>compileHistory(md+'\nextra'),/section mismatch/);
});
test('text is escaped and locale links are local',()=>{
  const a=compileHistory(md.replace('문제와 설계','문제와 설계 & "문자"'));
  assert.match(a['ko.html'],/&amp; &quot;문자&quot;/);
  for(const k of ['ko','en','ja']) assert.match(a[k+'.html'],/aria-current="page"/);
  assert.doesNotMatch(a['ko.html'],/href="https?:/);
});
