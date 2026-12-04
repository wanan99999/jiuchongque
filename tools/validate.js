/* 九重阙 · 剧情校验：引用完整性 / 好坏比例 / 蒙特卡洛通关 / 结局可达 / 文本占位符
   用法：node tools/validate.js [每身份模拟局数=20000] */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(s => !s.endsWith('js/ui.js'));
const ctx = { console, Math, JSON, Date };
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of scripts) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
const G = ctx.GAME, Eng = ctx.Eng;
const N = +process.argv[2] || 20000;

let errors = [], warns = [];
const evIds = Object.keys(G.events), endIds = Object.keys(G.endings);

/* 1. 静态检查 */
let good = 0, bad = 0;
const refOk = id => id.startsWith('END:') ? !!G.endings[id.slice(4)] : !!G.events[id];
function staticGo(g, where) {
  if (typeof g === 'string') { if (!refOk(g)) errors.push(`${where}: 去向不存在 ${g}`); }
  else if (Array.isArray(g)) g.forEach(x => staticGo(typeof x === 'string' ? x : x[1], where));
}
for (const id of evIds) {
  const ev = G.events[id];
  if (!ev.ch || !ev.place || !ev.text) errors.push(`${id}: 缺 ch/place/text`);
  staticGo(ev.go, id);
  if (!ev.choices && !ev.go) errors.push(`${id}: 既无选项也无去向`);
  (ev.choices || []).forEach((c, i) => {
    staticGo(c.go, `${id}#${i}`);
    if (!c.go && !ev.go) errors.push(`${id}#${i}: 无去向`);
    if (!c.r) errors.push(`${id}#${i}: 缺结果文字`);
    if (c.bad) { bad++; if (!c.why || String(c.why).length < 20) errors.push(`${id}#${i}: 坏选项缺少充分的线索说明`); }
    else good++;
  });
  const badN = (ev.choices || []).filter(c => c.bad).length;
  if (badN > 1) warns.push(`${id}: 一个事件里有 ${badN} 个坏选项`);
}
for (const id of endIds) {
  const e = G.endings[id];
  if (!e.poem || e.poem.length !== 4 || e.poem.some(l => [...l].length !== 7)) errors.push(`结局 ${id}: 签诗须为四句七言`);
}

/* 2. 蒙特卡洛 */
const PH = /\{\w+\}/;
function checkText(arr, where) { for (const t of arr) if (PH.test(t)) errors.push(`${where}: 残留占位符 ${t.match(PH)[0]}`); }
const visited = new Set(), endHit = {}, seenChoice = new Set();
const report = {};

function play(idKey, policy) {
  const I = G.identities[idKey];
  const s = Eng.newState(idKey, I.def[0], I.def[1]);
  let id = s.ev, guard = 0, shownGood = 0, shownBad = 0, picks = 0, badPicks = 0;
  while (guard++ < 200) {
    if (id.startsWith('END:')) {
      const eid = id.slice(4);
      const r = Eng.ending(s, eid);
      checkText(r.text.concat([r.title]), `结局 ${eid}`);
      return { end: eid, steps: s.steps, shownGood, shownBad, picks, badPicks, s };
    }
    if (!G.events[id]) { errors.push(`从 ${s.ev} 跳到不存在的事件 ${id}`); return null; }
    Eng.enter(s, id);
    visited.add(id);
    const ev = G.events[id];
    checkText(Eng.text(s, ev).concat([Eng.fmt(s, Eng.val(s, ev.place)), Eng.fmt(s, Eng.val(s, ev.ch))]), id);
    if (!ev.choices) { id = Eng.next(s); if (!id) { errors.push(`${s.ev}: 去向为空`); return null; } continue; }
    const opts = Eng.choices(s, ev);
    checkText(opts.map(o => o.text), id + ' 选项');
    opts.forEach(o => (ev.choices[o.i].bad ? shownBad++ : shownGood++));
    const avail = opts.filter(o => o.ok);
    if (!avail.length) { errors.push(`${id}: 没有可选选项`); return null; }
    let pool = avail;
    if (policy === 'good') pool = avail.filter(o => !ev.choices[o.i].bad).length ? avail.filter(o => !ev.choices[o.i].bad) : avail;
    if (policy === 'bad') pool = avail.filter(o => ev.choices[o.i].bad).length ? avail.filter(o => ev.choices[o.i].bad) : avail;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    seenChoice.add(id + '#' + pick.i);
    picks++; if (ev.choices[pick.i].bad) badPicks++;
    let out;
    try { out = Eng.choose(s, pick.i); } catch (e) { errors.push(`${id}#${pick.i}: ${e.message}`); return null; }
    if (PH.test(out.r)) errors.push(`${id}#${pick.i}: 结果残留占位符`);
    s.res = null;
    id = out.next;
  }
  errors.push(`${idKey}: 死循环`);
  return null;
}

for (const idKey of G.identityOrder) {
  report[idKey] = {};
  for (const policy of ['random', 'good', 'bad']) {
    const ends = {}; let steps = 0, sg = 0, sb = 0, n = 0, minS = 1e9, maxS = 0, bp = 0;
    const runs = policy === 'random' ? N : Math.ceil(N / 4);
    for (let k = 0; k < runs; k++) {
      const r = play(idKey, policy);
      if (!r) continue;
      n++; ends[r.end] = (ends[r.end] || 0) + 1; steps += r.steps; sg += r.shownGood; sb += r.shownBad; bp += r.badPicks;
      minS = Math.min(minS, r.steps); maxS = Math.max(maxS, r.steps);
      endHit[r.end] = (endHit[r.end] || 0) + 1;
    }
    report[idKey][policy] = { n, ends, avgSteps: (steps / n).toFixed(1), minS, maxS, shownGoodPct: (100 * sg / (sg + sb)).toFixed(1), avgBadPicks: (bp / n).toFixed(2) };
  }
}

/* 3. 覆盖 */
for (const id of evIds) if (!visited.has(id)) errors.push(`事件 ${id} 从未被走到`);
for (const id of endIds) if (!endHit[id]) errors.push(`结局 ${id} 从未达成`);
for (const id of evIds) (G.events[id].choices || []).forEach((c, i) => { if (!seenChoice.has(id + '#' + i)) warns.push(`选项 ${id}#${i} 从未被选到`); });

/* 输出 */
const name = id => (G.endings[id] ? G.endings[id].name : id);
console.log(`事件 ${evIds.length} 个，结局 ${endIds.length} 个，选项 ${good + bad} 个：好 ${good} / 坏 ${bad} = ${(100 * good / (good + bad)).toFixed(1)}% : ${(100 * bad / (good + bad)).toFixed(1)}%`);
for (const idKey of G.identityOrder) {
  console.log(`\n【${G.identities[idKey].name}】`);
  for (const p of ['random', 'good', 'bad']) {
    const r = report[idKey][p];
    const ends = Object.entries(r.ends).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${name(k)} ${(100 * v / r.n).toFixed(1)}%`).join('，');
    console.log(`  ${p.padEnd(6)} 局数${r.n} 步数均${r.avgSteps}(${r.minS}-${r.maxS}) 呈现好选项${r.shownGoodPct}% 平均踩坑${r.avgBadPicks}\n         ${ends}`);
  }
}
console.log('\n结局达成总次数：', endIds.map(id => `${name(id)}:${endHit[id] || 0}`).join('  '));
const uniq = a => [...new Set(a)];
if (warns.length) console.log('\n⚠ 提醒：\n  ' + uniq(warns).join('\n  '));
if (errors.length) { console.log('\n✗ 错误：\n  ' + uniq(errors).slice(0, 80).join('\n  ')); process.exit(1); }
console.log('\n✓ 全部校验通过');
