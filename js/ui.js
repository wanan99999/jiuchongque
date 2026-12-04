/* 九重阙 · 界面层 */
'use strict';
(function () {
  var G = window.GAME, Eng = window.Eng;
  var $ = function (q) { return document.querySelector(q); };
  var KEY = { auto: 'jcq_auto', slot: function (i) { return 'jcq_slot' + i; }, ends: 'jcq_ends', set: 'jcq_set' };
  var NUM = ['一', '二', '三', '四', '五'];
  var SPEEDS = [{ n: '瞬显', ms: 0 }, { n: '慢', ms: 55 }, { n: '中', ms: 28 }, { n: '快', ms: 12 }];

  var S = null;            // 当前局
  var typer = null;        // 打字机
  var pickId = null;       // 选择界面的身份
  var lock = false;

  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function drop(k) { try { localStorage.removeItem(k); } catch (e) {} }
  var settings = Object.assign({ speed: 2 }, load(KEY.set) || {});

  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }

  function show(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('active', s.id === id); });
    window.scrollTo(0, 0);
  }

  /* ───────── 标题 ───────── */
  function initPetals() {
    var box = document.querySelector('.petals');
    for (var i = 0; i < 16; i++) {
      var p = el('i');
      p.style.left = (Math.random() * 100) + '%';
      p.style.animationDelay = (-Math.random() * 14) + 's';
      p.style.animationDuration = (9 + Math.random() * 8) + 's';
      p.style.setProperty('--s', (0.6 + Math.random() * 0.8).toFixed(2));
      p.style.setProperty('--x', ((Math.random() - 0.5) * 160).toFixed(0) + 'px');
      box.appendChild(p);
    }
  }
  function refreshTitle() {
    var a = load(KEY.auto);
    $('#btn-continue').hidden = !(a && a.s);
    var ends = load(KEY.ends) || {};
    $('#end-count').textContent = Object.keys(ends).filter(function (k) { return G.endings[k]; }).length + '/' + G.endingOrder.length;
  }
  function toTitle() { stopTyping(); refreshTitle(); show('scr-title'); }

  /* ───────── 身份选择 ───────── */
  function stars(n) { var s = ''; for (var i = 0; i < 3; i++) s += i < n ? '◆' : '◇'; return s; }
  function renderSelect() {
    var grid = $('#id-grid'); grid.innerHTML = '';
    G.identityOrder.forEach(function (k) {
      var I = G.identities[k];
      var card = el('button', 'id-card');
      card.type = 'button';
      card.dataset.id = k;
      var bars = G.STATS.map(function (x) {
        return '<div class="mini"><span>' + x.n + '</span><i><b style="width:' + I.stats[x.k] + '%"' + (x.k === 'danger' ? ' class="d"' : '') + '></b></i><em>' + I.stats[x.k] + '</em></div>';
      }).join('');
      card.innerHTML =
        '<div class="id-top"><span class="seal">' + I.seal + '</span><div><h3>' + I.name + '</h3><small>' + I.tag + ' · 难度 ' + stars(I.diff) + '</small></div></div>' +
        '<p class="id-blurb">' + esc(I.blurb.replace(/\{xing\}/g, I.def[0])) + '</p>' +
        '<p class="id-routes">' + I.routes + '</p>' +
        '<div class="minis">' + bars + '</div>';
      card.addEventListener('click', function () { pickIdentity(k); });
      grid.appendChild(card);
    });
    $('#name-box').hidden = true;
    pickId = null;
  }
  function pickIdentity(k) {
    pickId = k;
    document.querySelectorAll('.id-card').forEach(function (c) { c.classList.toggle('on', c.dataset.id === k); });
    var I = G.identities[k];
    $('#in-xing').value = I.def[0];
    $('#in-ming').value = I.def[1];
    $('#name-note').textContent = I.palaceXing ? '入宫后你将以“' + I.palaceXing + '氏”的身份示人；本姓只在翻案时用到。' : '';
    var nb = $('#name-box'); nb.hidden = false;
    setTimeout(function () { nb.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 30);
  }
  function randomName() {
    if (!pickId) return;
    var P = G.identities[pickId].pool;
    $('#in-xing').value = P.xing[Math.floor(Math.random() * P.xing.length)];
    $('#in-ming').value = P.ming[Math.floor(Math.random() * P.ming.length)];
  }
  function clean(v, max) { return (v || '').replace(/[\s{}<>"'&]/g, '').slice(0, max); }
  function startGame() {
    if (!pickId) return;
    var I = G.identities[pickId];
    var xing = clean($('#in-xing').value, 2) || I.def[0];
    var ming = clean($('#in-ming').value, 3) || I.def[1];
    S = Eng.newState(pickId, xing, ming);
    show('scr-game');
    goEvent(S.ev);
  }

  /* ───────── 游戏 HUD ───────── */
  function renderHud() {
    var I = G.identities[S.id];
    $('#h-seal').textContent = I.seal;
    $('#h-title').textContent = Eng.titleOf(S);
    $('#h-name').textContent = S.xing + S.name + (I.palaceXing && S.rank >= 1 ? '（化名' + I.palaceXing + '氏）' : '');
    var box = $('#stats');
    if (!box.children.length) {
      G.STATS.forEach(function (x) {
        var d = el('div', 'stat s-' + x.k);
        d.title = x.d;
        d.innerHTML = '<span class="lb">' + x.n + '</span><i class="bar"><b></b></i><span class="v"></span>';
        box.appendChild(d);
      });
    }
    G.STATS.forEach(function (x, i) {
      var d = box.children[i], v = S.st[x.k];
      d.querySelector('b').style.width = v + '%';
      d.querySelector('.v').textContent = v;
      d.classList.toggle('warn', (x.k === 'danger' && v >= 70) || (x.k === 'health' && v <= 25));
    });
  }

  function deltaHtml(d) {
    if (!d) return '';
    var out = [];
    if (d.rank) out.push('<span class="chip rank">' + esc(d.rank.from) + ' → ' + esc(d.rank.to) + '</span>');
    d.stats.forEach(function (p) {
      var x = G.STATS.filter(function (y) { return y.k === p[0]; })[0];
      var goodDir = p[0] === 'danger' ? p[1] < 0 : p[1] > 0;
      out.push('<span class="chip ' + (goodDir ? 'up' : 'down') + '">' + x.n + ' ' + (p[1] > 0 ? '+' : '') + p[1] + '</span>');
    });
    return out.join('');
  }
  function flash(d) {
    if (!d) return;
    d.stats.forEach(function (p) {
      var i = G.STATS.map(function (x) { return x.k; }).indexOf(p[0]);
      var node = $('#stats').children[i];
      node.classList.remove('pulse'); void node.offsetWidth; node.classList.add('pulse');
    });
  }

  /* ───────── 打字机 ───────── */
  function stopTyping() { if (typer) { clearTimeout(typer.h); typer = null; } }
  function typeInto(box, paras, done) {
    stopTyping();
    box.innerHTML = '';
    var ms = SPEEDS[settings.speed].ms;
    var nodes = paras.map(function (t) {
      var p = el('p', /^　·/.test(t) ? 'li' : '');
      box.appendChild(p);
      return { p: p, t: Array.from(t) };
    });
    var pi = 0, ci = 0;
    var T = { h: null, done: false, finish: finish };
    function finish() {
      if (T.done) return;
      T.done = true; clearTimeout(T.h);
      nodes.forEach(function (n) { n.p.textContent = n.t.join(''); n.p.classList.add('shown'); });
      if (typer === T) typer = null;
      done && done();
    }
    function tick() {
      if (pi >= nodes.length) return finish();
      var n = nodes[pi];
      n.p.classList.add('shown');
      var step = ms <= 12 ? 3 : 1;
      ci = Math.min(ci + step, n.t.length);
      n.p.textContent = n.t.slice(0, ci).join('');
      if (ci >= n.t.length) { pi++; ci = 0; T.h = setTimeout(tick, ms * 8); }
      else T.h = setTimeout(tick, ms);
    }
    typer = T;
    if (!ms) finish(); else tick();
    return T;
  }

  /* ───────── 事件流程 ───────── */
  function goEvent(id) {
    if (!id) return;
    if (id.indexOf('END:') === 0) return showEnding(id.slice(4));
    var d = Eng.enter(S, id);
    autosave();
    renderEvent(d);
  }

  function renderEvent(enterD) {
    var ev = G.events[S.ev];
    renderHud();
    $('#h-chap').textContent = Eng.fmt(S, Eng.val(S, ev.ch));
    var card = $('#card');
    card.className = 'card scene-' + (ev.scene || 'palace') + (ev.kind === 'promote' ? ' promote' : '');
    card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter');
    $('#place').innerHTML = '<span>' + esc(Eng.fmt(S, Eng.val(S, ev.place))) + '</span>';
    $('#result').hidden = true;
    $('#choices').innerHTML = '';
    $('#enter-d').innerHTML = '';
    $('#tap-hint').hidden = settings.speed === 0;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    typeInto($('#text'), Eng.text(S, ev), function () {
      $('#tap-hint').hidden = true;
      if (enterD) { $('#enter-d').innerHTML = deltaHtml(enterD); flash(enterD); }
      renderChoices(ev);
    });
  }

  function renderChoices(ev) {
    var box = $('#choices'); box.innerHTML = '';
    if (!ev.choices) {
      var b = el('button', 'choice cont', '继 续');
      b.addEventListener('click', function () { if (lock) return; goEvent(Eng.next(S)); });
      box.appendChild(b);
      reveal(box);
      return;
    }
    var n = 0;
    Eng.choices(S, ev).forEach(function (o) {
      var b = el('button', 'choice' + (o.ok ? '' : ' locked'));
      b.type = 'button';
      b.innerHTML = '<span class="no">' + (o.ok ? NUM[n] : '锁') + '</span><span class="ct">' + esc(o.text) + (o.ok ? '' : '<em>（' + esc(o.reqText) + '）</em>') + '</span>';
      if (o.ok) {
        b.dataset.key = String(++n);
        b.addEventListener('click', function () { choose(o.i); });
      } else {
        b.disabled = true;
      }
      box.appendChild(b);
    });
    reveal(box);
  }
  function reveal(box) {
    Array.prototype.forEach.call(box.children, function (c, i) { c.style.animationDelay = (i * 90) + 'ms'; c.classList.add('in'); });
  }

  function choose(i) {
    if (lock) return;
    lock = true;
    var out;
    try { out = Eng.choose(S, i); }
    catch (e) { lock = false; toast('出了点岔子：' + e.message); return; }
    autosave();
    renderResult();
    lock = false;
  }

  function renderResult() {
    var res = S.res;
    renderHud();
    $('#choices').innerHTML = '';
    $('#enter-d').innerHTML = '';
    var R = $('#result'); R.hidden = false;
    R.classList.remove('in'); void R.offsetWidth; R.classList.add('in');
    $('#r-pick').textContent = res.t;
    $('#r-d').innerHTML = '';
    if ($('#text').children.length === 0) {
      // 读档时直接进入结果页：补上地点与章节
      $('#h-chap').textContent = res.ch;
      $('#place').innerHTML = '<span>' + esc(res.place) + '</span>';
    }
    $('#tap-hint').hidden = settings.speed === 0;
    setTimeout(function () { R.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
    typeInto($('#r-text'), [res.r], function () {
      $('#tap-hint').hidden = true;
      $('#r-d').innerHTML = deltaHtml(res.d);
      flash(res.d);
      var b = el('button', 'choice cont', '继 续');
      b.addEventListener('click', function () { if (lock) return; S.res = null; goEvent(S.ev); });
      $('#choices').appendChild(b);
      reveal($('#choices'));
    });
  }

  /* ───────── 结局 ───────── */
  function showEnding(id) {
    stopTyping();
    var r = Eng.ending(S, id), e = r.e;
    var ends = load(KEY.ends) || {};
    var first = !ends[id];
    ends[id] = { n: ((ends[id] && ends[id].n) || 0) + 1, t: (ends[id] && ends[id].t) || Date.now(), who: S.id };
    store(KEY.ends, ends);
    drop(KEY.auto);

    var I = G.identities[S.id];
    var got = Object.keys(ends).filter(function (k) { return G.endings[k]; }).length;
    var w = $('#end-wrap');
    var mis = S.mis.length
      ? S.mis.map(function (m, k) {
          return '<li><div class="m-h"><b>' + NUM[k % 5] + '</b>' + esc(m.ch) + ' · ' + esc(m.place) + '</div><div class="m-t">你选了：' + esc(m.t) + '</div><div class="m-w">' + esc(m.why) + '</div></li>';
        }).join('')
      : '<li class="none">这一局你没有踩中任何一处陷阱。了不起。</li>';
    w.innerHTML =
      '<div class="end-card ' + e.cls + '">' +
        '<div class="lot"><span>' + e.lv + '</span></div>' +
        '<h2 class="end-name">' + esc(e.name) + '</h2>' +
        (first ? '<div class="new-tag">新结局</div>' : '') +
        '<div class="poem">' + e.poem.map(function (l) { return '<span>' + l + '</span>'; }).join('') + '</div>' +
        '<div class="end-who"><span class="seal">' + I.seal + '</span>' + esc(S.xing + S.name) + ' · ' + esc(r.title) + '</div>' +
        '<div class="end-text">' + r.text.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</div>' +
        '<div class="end-stats">' + G.STATS.map(function (x) { return '<span><em>' + x.n + '</em>' + S.st[x.k] + '</span>'; }).join('') + '<span><em>抉择</em>' + S.steps + '</span><span><em>失策</em>' + S.mis.length + '</span></div>' +
        '<details class="review"' + (S.mis.length ? ' open' : '') + '><summary>复盘 · 本局失策 ' + S.mis.length + ' 处</summary><ol>' + mis + '</ol></details>' +
        '<p class="end-count">已解锁结局 ' + got + ' / ' + G.endingOrder.length + '</p>' +
        '<div class="end-btns"><button class="btn primary" data-act="new">再入宫门</button><button class="btn" data-act="gallery">结局图鉴</button><button class="btn" data-act="title">返回标题</button></div>' +
      '</div>';
    show('scr-end');
  }

  /* ───────── 存读档 ───────── */
  function autosave() { if (S) store(KEY.auto, { s: S, t: Date.now() }); }
  function summary(rec) {
    if (!rec || !rec.s) return null;
    var s = rec.s, I = G.identities[s.id];
    if (!I) return null;
    var ev = G.events[s.ev], ch = s.res ? s.res.ch : (ev ? Eng.fmt(s, Eng.val(s, ev.ch)) : '结局');
    var d = new Date(rec.t);
    var ts = (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    return '<b>' + esc(s.xing + s.name) + '</b> · ' + I.name + ' · ' + esc(Eng.titleOf(s)) + '<br><small>' + esc(ch) + ' · ' + ts + '</small>';
  }
  function validState(s) {
    return s && G.identities[s.id] && (G.events[s.ev] || (typeof s.ev === 'string' && s.ev.indexOf('END:') === 0 && G.endings[s.ev.slice(4)]));
  }
  function resume(rec) {
    if (!rec || !validState(rec.s)) { toast('存档已损坏或版本不符'); return; }
    S = rec.s;
    S.tmp = S.tmp || {};
    closeModal();
    show('scr-game');
    if (S.ev.indexOf('END:') === 0) return showEnding(S.ev.slice(4));
    if (S.res) { $('#text').innerHTML = ''; renderResult(); return; }
    var ev = G.events[S.ev];
    if (S.entered === S.ev) renderEvent(null); else goEvent(S.ev);
  }
  function slotsHtml(mode) {
    var h = '';
    if (mode === 'load') {
      var a = load(KEY.auto), sa = summary(a);
      h += '<div class="slot' + (sa ? '' : ' empty') + '"><div class="slot-n">自动</div><div class="slot-i">' + (sa || '（空）') + '</div>' + (sa ? '<button class="btn small" data-slot="auto">读取</button>' : '') + '</div>';
    }
    for (var i = 1; i <= 3; i++) {
      var r = load(KEY.slot(i)), sm = summary(r);
      h += '<div class="slot' + (sm ? '' : ' empty') + '"><div class="slot-n">' + NUM[i - 1] + '</div><div class="slot-i">' + (sm || '（空）') + '</div>' +
        (mode === 'save' ? '<button class="btn small" data-slot="' + i + '">' + (sm ? '覆盖' : '存入') + '</button>' : (sm ? '<button class="btn small" data-slot="' + i + '">读取</button>' : '')) + '</div>';
    }
    return h;
  }
  function openSave() {
    if (!S) return;
    openModal('存档', '<div class="slots">' + slotsHtml('save') + '</div>');
    bindSlots(function (k) {
      if (store(KEY.slot(k), { s: S, t: Date.now() })) { toast('已存入第' + NUM[k - 1] + '格'); openSave(); }
      else toast('存档失败：浏览器存储不可用');
    });
  }
  function openLoad() {
    openModal('读档', '<div class="slots">' + slotsHtml('load') + '</div><p class="note">每次抉择后都会自动存档；手动存档请在游戏中点“存档”。</p>');
    bindSlots(function (k) { resume(load(k === 'auto' ? KEY.auto : KEY.slot(k))); });
  }
  function bindSlots(fn) {
    document.querySelectorAll('#modal-body [data-slot]').forEach(function (b) {
      b.addEventListener('click', function () { var k = b.dataset.slot; fn(k === 'auto' ? k : +k); });
    });
  }

  /* ───────── 弹窗 ───────── */
  function openModal(title, html) {
    $('#modal-title').textContent = title;
    $('#modal-body').innerHTML = html;
    $('#modal').hidden = false;
    document.body.classList.add('modal-open');
  }
  function closeModal() { $('#modal').hidden = true; document.body.classList.remove('modal-open'); }

  function openLog() {
    if (!S || !S.log.length) return openModal('记事', '<p class="note">尚无记事。你的每一次抉择，都会记在这里。</p>');
    var h = '<ol class="log">' + S.log.map(function (l) {
      return '<li><div class="l-h">' + esc(l.ch) + ' · ' + esc(l.place) + '</div><div class="l-t">' + esc(l.t) + '</div><div class="l-r">' + esc(l.r) + '</div></li>';
    }).join('') + '</ol>';
    openModal('记事', h);
    var body = $('#modal-body'); body.scrollTop = body.scrollHeight;
  }

  function openGallery() {
    var ends = load(KEY.ends) || {};
    var got = 0;
    var h = '<div class="gallery">' + G.endingOrder.map(function (id) {
      var e = G.endings[id], u = ends[id];
      if (u) got++;
      if (u) return '<div class="lotcard ' + e.cls + '"><div class="lc-lv">' + e.lv + '</div><div class="lc-name">' + e.name + '</div><div class="lc-poem">' + e.poem.join('，') + '。</div><div class="lc-who">' + e.who + (u.n > 1 ? ' · 达成' + u.n + '次' : '') + '</div></div>';
      return '<div class="lotcard locked"><div class="lc-lv">未解</div><div class="lc-name">？？？</div><div class="lc-poem">' + (e.hidden ? '隐藏结局，条件不明。' : esc(e.hint)) + '</div><div class="lc-who">' + e.who + '</div></div>';
    }).join('') + '</div>';
    openModal('结局图鉴 · ' + got + ' / ' + G.endingOrder.length, h);
  }

  function openHelp() {
    var stats = G.STATS.map(function (x) { return '<li><b>' + x.n + '</b>：' + x.d + '</li>'; }).join('');
    openModal('玩法说明',
      '<div class="help">' +
      '<p>《九重阙》是一款宫闱题材的文字冒险游戏。你将以四种身份之一踏入宫门，在一次次抉择中成长，走向属于你的结局。</p>' +
      '<h4>五维</h4><ul>' + stats + '</ul>' +
      '<h4>抉择</h4><p>一生约有五十次抉择（中途另择他路会短一些），每个事件有两到四个选项。<b>大约每十个选项里有三个是陷阱</b>——但陷阱从不凭空出现：它的线索一定写在当前或之前的文字里。留心人物说过的话、旁人的神色、一件衣裳的针脚。</p>' +
      '<p>部分选项需要足够的心计，或此前结下的人情才能解锁，会以“锁”字标出。</p>' +
      '<h4>结局</h4><p>共十五种结局，含一个隐藏结局。终局时会为你复盘本局的每一处失策及其线索。险境满百、体魄归零，都会提前结束这一生；而每一次稳妥的应对，都会让险境慢慢平息，虚弱的身子也能慢慢养回来。</p>' +
      '<h4>操作</h4><p>点击文字可快进；数字键 1–4 选择选项，空格或回车继续。每次抉择自动存档，另有三格手动存档。进度只保存在本机浏览器中。</p>' +
      '</div>');
  }

  function openSettings() {
    var h = '<div class="setting"><div class="st-l">文字速度</div><div class="seg">' +
      SPEEDS.map(function (sp, i) { return '<button class="' + (settings.speed === i ? 'on' : '') + '" data-speed="' + i + '">' + sp.n + '</button>'; }).join('') +
      '</div></div>' +
      '<div class="setting"><div class="st-l">清除数据</div><button class="btn small danger" id="btn-wipe">清除全部存档与图鉴</button></div>';
    openModal('设置', h);
    document.querySelectorAll('[data-speed]').forEach(function (b) {
      b.addEventListener('click', function () { settings.speed = +b.dataset.speed; store(KEY.set, settings); openSettings(); toast('文字速度：' + SPEEDS[settings.speed].n); });
    });
    $('#btn-wipe').addEventListener('click', function () {
      if (!confirm('确定清除全部存档与结局图鉴？此操作不可撤销。')) return;
      [KEY.auto, KEY.ends, KEY.slot(1), KEY.slot(2), KEY.slot(3)].forEach(drop);
      toast('已清除'); closeModal(); refreshTitle();
    });
  }

  /* ───────── 事件绑定 ───────── */
  var ACTS = {
    'new': function () { closeModal(); stopTyping(); renderSelect(); show('scr-select'); },
    'continue': function () { resume(load(KEY.auto)); },
    'load': openLoad,
    'save': openSave,
    'gallery': openGallery,
    'help': openHelp,
    'settings': openSettings,
    'log': openLog,
    'close': closeModal,
    'title': function () { closeModal(); toTitle(); }
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (b && ACTS[b.dataset.act]) { e.preventDefault(); ACTS[b.dataset.act](); }
  });
  $('#modal').addEventListener('click', function (e) { if (e.target.id === 'modal') closeModal(); });
  $('#stage').addEventListener('click', function (e) {
    if (typer && !e.target.closest('button')) typer.finish();
  });
  $('#btn-rand').addEventListener('click', randomName);
  $('#btn-start').addEventListener('click', startGame);
  ['#in-xing', '#in-ming'].forEach(function (q) {
    $(q).addEventListener('keydown', function (e) { if (e.key === 'Enter') startGame(); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'Escape' && !$('#modal').hidden) return closeModal();
    if (!$('#modal').hidden || !$('#scr-game').classList.contains('active')) return;
    if (typer && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); typer.finish(); return; }
    if (e.key === ' ' || e.key === 'Enter') {
      var c = document.querySelector('#choices .cont');
      if (c) { e.preventDefault(); c.click(); }
      return;
    }
    var k = document.querySelector('#choices [data-key="' + e.key + '"]');
    if (k) { e.preventDefault(); k.click(); }
  });

  initPetals();
  refreshTitle();
})();
