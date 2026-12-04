/* 九重阙 · 纯逻辑引擎（不碰 DOM，浏览器与校验脚本共用） */
'use strict';
(function (root) {
  var G = root.GAME;
  var Eng = {};

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function clamp(v) { return Math.max(0, Math.min(100, v)); }
  function arr(x) { return x == null ? [] : (Array.isArray(x) ? x : [x]); }

  Eng.val = function (s, v) { return typeof v === 'function' ? v(s) : v; };

  Eng.newState = function (idKey, xing, name) {
    var I = G.identities[idKey];
    return {
      v: 1, id: idKey, xing: xing, name: name,
      st: clone(I.stats), rank: I.rank || 0, fh: '', ot: '',
      flags: [], ev: I.start, entered: '', res: null,
      log: [], mis: [], tmp: {}, steps: 0, t0: Date.now()
    };
  };

  Eng.pxing = function (s) { return G.identities[s.id].palaceXing || s.xing; };

  Eng.titleOf = function (s) {
    if (s.rank >= 8) return '皇后';
    if (s.rank >= 4) return (s.fh || Eng.pxing(s)) + G.RANKS[s.rank];
    if (s.rank >= 1) return Eng.pxing(s) + G.RANKS[s.rank];
    return s.ot || G.identities[s.id].base;
  };
  G.titleOf = Eng.titleOf;

  Eng.fmt = function (s, str) {
    return String(str == null ? '' : str).replace(/\{(\w+)\}/g, function (m, k) {
      switch (k) {
        case 'name': return s.name;
        case 'xing': return s.xing;
        case 'full': return s.xing + s.name;
        case 'title': return Eng.titleOf(s);
        case 'pxing': return Eng.pxing(s);
        case 'oldTitle': return (s.tmp && s.tmp.oldTitle) || Eng.titleOf(s);
      }
      return m;
    });
  };

  Eng.text = function (s, ev) {
    var t = Eng.val(s, ev.text) || [];
    if (typeof t === 'string') t = [t];
    return t.filter(function (x) { return x !== '' && x != null; }).map(function (x) { return Eng.fmt(s, x); });
  };

  /* 当前事件可见的选项（含因条件不足而锁定的） */
  Eng.choices = function (s, ev) {
    var out = [];
    (ev.choices || []).forEach(function (c, i) {
      if (c.show && !c.show(s)) return;
      out.push({ i: i, ok: !c.req || !!c.req(s), text: Eng.fmt(s, Eng.val(s, c.t)), reqText: c.reqText || '' });
    });
    return out;
  };

  function snap(s) { return { st: clone(s.st), rank: s.rank, title: Eng.titleOf(s) }; }

  /* 施加效果，返回变化摘要 */
  Eng.apply = function (s, eff) {
    eff = Eng.val(s, eff) || {};
    var b = snap(s);
    G.STATS.forEach(function (x) {
      if (typeof eff[x.k] === 'number') s.st[x.k] = clamp(s.st[x.k] + eff[x.k]);
    });
    arr(eff.f).forEach(function (f) { if (s.flags.indexOf(f) < 0) s.flags.push(f); });
    arr(eff.uf).forEach(function (f) { var i = s.flags.indexOf(f); if (i >= 0) s.flags.splice(i, 1); });
    if (typeof eff.rank === 'number' && eff.rank > s.rank) s.rank = Math.min(eff.rank, 8);
    if (typeof eff.rankUp === 'number' && eff.rankUp > 0 && s.rank >= 1) s.rank = Math.min(s.rank + eff.rankUp, 7);
    if (eff.ot) s.ot = eff.ot;
    if (s.rank >= 4 && !s.fh) s.fh = G.identities[s.id].fenghao;
    var d = { stats: [], rank: null };
    G.STATS.forEach(function (x) {
      var dv = s.st[x.k] - b.st[x.k];
      if (dv) d.stats.push([x.k, dv]);
    });
    if (s.rank > b.rank) {
      d.rank = { from: b.title, to: Eng.titleOf(s) };
      s.tmp.promoted = true;
      s.tmp.oldTitle = b.title;
    } else if (eff.ot && b.title !== Eng.titleOf(s)) {
      d.rank = { from: b.title, to: Eng.titleOf(s) };
    }
    return d;
  };

  Eng.resolve = function (s, go) {
    if (!go) return null;
    if (typeof go === 'function') return go(s);
    if (Array.isArray(go)) {
      for (var i = 0; i < go.length; i++) {
        var x = go[i];
        if (typeof x === 'string') return x;
        if (x[0](s)) return x[1];
      }
      return null;
    }
    return go;
  };

  Eng.deathCheck = function (s) {
    if (s.st.health <= 0) return 'END:xiangxiao';
    if (s.st.danger >= 100) return 'END:bailing';
    return null;
  };

  /* 进入事件：执行 enter 效果（读档时不会重复执行） */
  Eng.enter = function (s, id) {
    s.ev = id;
    if (s.entered === id) return null;
    s.tmp = {};
    s.entered = id;
    var ev = G.events[id];
    return ev && ev.enter ? Eng.apply(s, ev.enter) : null;
  };

  /* 无选项事件的去向 */
  Eng.next = function (s) {
    var ev = G.events[s.ev];
    return Eng.deathCheck(s) || Eng.resolve(s, ev.go);
  };

  /* 做出选择 */
  Eng.choose = function (s, idx) {
    var ev = G.events[s.ev];
    var c = ev.choices[idx];
    if (!c) throw new Error('无此选项');
    if (c.show && !c.show(s)) throw new Error('选项不可见');
    if (c.req && !c.req(s)) throw new Error('条件不足');
    var label = Eng.fmt(s, Eng.val(s, c.t));
    var rRaw = Eng.val(s, c.r) || '';          // 结果文字按选择前的状态取
    var why = c.bad ? Eng.val(s, c.why) : '';
    var go = c.go || ev.go;
    var eff = Eng.val(s, c.eff) || {};
    /* 稳妥行事，风头渐过：每个好选项额外平息一点险境 */
    if (!c.bad) {
      eff = Object.assign({}, eff);
      eff.danger = (eff.danger || 0) - (G.DECAY || 0);
      if (s.st.health < 60) eff.health = (eff.health || 0) + (G.REGEN || 0);   // 身子虚时，安稳度日也能慢慢养回来
    }
    var d = Eng.apply(s, eff);
    var r = Eng.fmt(s, rRaw);                   // 占位符按选择后的状态填（如新位分）
    var ch = Eng.fmt(s, Eng.val(s, ev.ch)), place = Eng.fmt(s, Eng.val(s, ev.place));
    s.log.push({ ch: ch, place: place, t: label, r: r, bad: !!c.bad });
    if (c.bad) s.mis.push({ ch: ch, place: place, t: label, why: Eng.fmt(s, why) });
    s.steps++;
    var next = Eng.deathCheck(s) || Eng.resolve(s, go);
    if (!next) throw new Error('事件 ' + s.ev + ' 的选项 ' + idx + ' 没有去向');
    s.res = { ch: ch, place: place, t: label, r: r, d: d };
    s.ev = next;
    return { r: r, d: d, next: next };
  };

  Eng.ending = function (s, id) {
    var e = G.endings[id];
    return {
      e: e,
      title: e.title ? Eng.fmt(s, Eng.val(s, e.title)) : Eng.titleOf(s),
      text: (Eng.val(s, e.text) || []).filter(Boolean).map(function (x) { return Eng.fmt(s, x); })
    };
  };

  root.Eng = Eng;
})(typeof window !== 'undefined' ? window : globalThis);
