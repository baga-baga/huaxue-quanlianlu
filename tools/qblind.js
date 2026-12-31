#!/usr/bin/env node
/* qblind.js — the questions of some sections without answers, explanations or station ids, for someone who answers them blind.
   node tools/qblind.js s73-potential [more]          print the questions
   node tools/qblind.js --grade answers.json          answers.json = {"s73-q01":"B","s73-q02":true,…}: prints every mismatch with key and reasons */
'use strict';
const fs = require('fs'), path = require('path'); const Q = path.resolve(__dirname, '..', 'src', 'q');
const a = process.argv.slice(2);
if (a[0] === '--grade') {
  const ans = JSON.parse(fs.readFileSync(a[1], 'utf8')), all = {}; fs.readdirSync(Q).filter(f => f.endsWith('.json')).forEach(f => JSON.parse(fs.readFileSync(path.join(Q, f), 'utf8')).forEach(q => all[q.id] = q));
  let ok = 0, n = 0; const miss = [];
  Object.keys(ans).forEach(id => { const q = all[id]; if (!q) return console.log('unknown id ' + id); n++; const key = q.type === 'judge' ? q.a : 'ABCD'[q.a], g = ans[id] === '对' ? true : ans[id] === '错' ? false : typeof ans[id] === 'string' ? ans[id].trim().toUpperCase() : ans[id]; if (g === key) ok++; else miss.push({ id, you: g, key, q: q.q, o: q.o, why: q.why, trap: q.trap }); });
  console.log(`${ok}/${n} agree`); miss.forEach(m => console.log(JSON.stringify(m, null, 1)));
} else a.forEach(s => JSON.parse(fs.readFileSync(path.join(Q, s + '.json'), 'utf8')).forEach(q => { console.log(`\n[${q.id}] ${q.type === 'judge' ? '判断' : '单选'}  ${q.q}`); if (q.o) q.o.forEach((x, k) => console.log(`   ${'ABCD'[k]}. ${x}`)); }));
