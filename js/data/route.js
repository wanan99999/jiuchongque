/* 九重阙 · 剧情路由：按顺序表串联事件（必须在全部剧情文件之后加载）
   每个顺序表里的条目：'事件id' 或 {id, when} 或 {jump:'目标', when}。
   事件结束后，从它在表中的位置往后找第一个满足 when 的条目；找不到则用事件原本的 go。 */
'use strict';
(function () {
  var Y = function (k) { return function (s) { return s.id === k; }; };
  var F = function (f) { return function (s) { return has(s, f); }; };
  var NOT = function (f) { return function (s) { return !has(s, f); }; };
  var once = function (flag, cond) { return function (s) { return !has(s, flag) && cond(s); }; };

  GAME.SEQ = {
    /* 序章 */
    gongnu: ['g1', 'g2', 'gN1', 'g3', 'gN2', 'gN3', 'g4'],
    gongnu_harem: ['g5', 'g6', { jump: 'm_enter' }],
    shijia: ['s1', 'sN1', 's2', 'sN2', 's3', { jump: 'm_enter' }],
    huakui: ['h1', 'hN1', 'h2', 'hN2', 'h3', 'h4', { jump: 'm_enter' }],
    yinv: ['y1', 'yN1', 'y2', 'yN2', 'y3', 'y4'],

    /* 后宫主线（四身份共用） */
    main: [
      'm_enter', 'm_queen', 'm_neiwu', 'm_banquet', 'm_dog', 'm_study',
      { id: 'm_chess', when: function (s) { return s.st.wit >= 40; } },
      'm_night', 'm_taihou', 'm_seat', 'p1',
      'm_jiang', 'm_maid',
      { id: 'g_letter', when: Y('gongnu') }, { id: 's_letter1', when: Y('shijia') },
      { id: 'h_mid', when: Y('huakui') }, { id: 'y_mid', when: Y('yinv') },
      'm_rumor', 'm_shufei', 'm_qixi', 'm_midautumn', 'm_minfei', 'p2',
      { id: 'm_sick', when: once('sick1', function (s) { return s.st.health < 45; }) },
      { id: 'm_preg', when: function (s) { return s.st.favor >= 40; } },
      { id: 'm_cold', when: NOT('preg') },
      { id: 'm_cold2', when: F('cold') },
      'm_pearl',
      { id: 'm_birth', when: F('preg') },
      'm_maidpreg', 'm_zhongyuan', 'm_wugu',
      { id: 'h_expose', when: Y('huakui') },
      'm_drown',
      { id: 't_virtue', when: once('t_virtue', function (s) { return s.st.virtue >= 75; }) },
      'p_autumn', 'm_hunt', 'm_assassin',
      { id: 'g_hunt', when: Y('gongnu') },
      'm_frugal',
      { id: 't_danger', when: once('t_danger', function (s) { return s.st.danger >= 60; }) },
      'm_wanshou', 'm_north',
      { id: 's_letter2', when: Y('shijia') },
      { id: 'h_final', when: Y('huakui') },
      { id: 'h_choice', when: function () { return false; } },
      'm_wenfall', 'm_queenfall', 'p3',
      { id: 'm_sick2', when: once('sick2', function (s) { return s.st.health < 30; }) },
      { id: 'm_lihou', when: F('queen_fallen') },
      { id: 'm_backlash', when: NOT('queen_fallen') },
      'm_xinren',
      { id: 's_sister', when: Y('shijia') },
      'm_xinren2',
      { id: 't_wit', when: once('t_wit', function (s) { return s.st.wit >= 70; }) },
      'm_taihou_ill', 'm_taihou_will', 'm_princes',
      { id: 'm_son', when: F('son') },
      { id: 'm_orphan', when: NOT('son') },
      'p4', 'm_emperor_ill', 'm_heir', 'm_lastnight', 'm_final'
    ],

    /* 青灯支线 */
    qing: ['q1', 'q2', 'q3'],

    /* 女官 / 医官 事业线（共用宫人事件 + 各自专属事件） */
    staff: [
      { id: 'go1', when: Y('gongnu') }, { id: 'yo1', when: Y('yinv') },
      'w_boss', 'w_kneel', 'w_gamble',
      { id: 'go_apprentice', when: Y('gongnu') }, { id: 'yo_herb', when: Y('yinv') },
      'w_guifei', 'w_theft', 'w_promote', 'w_queen_bait',
      { id: 'go2', when: Y('gongnu') }, { id: 'yo_prince', when: Y('yinv') },
      'w_fire', 'w_letter', 'w_emperor', 'w_fan',
      { id: 'go3', when: Y('gongnu') }, { id: 'yo2', when: Y('yinv') },
      'w_coal', 'w_moon', 'w_witness', 'w_outside', 'w_jiang',
      { id: 'go_tribute', when: Y('gongnu') }, { id: 'yo_envoy', when: Y('yinv') },
      'w_wugu', 'w_wenfall', 'w_maid_ask', 'w_snow', 'w_newyear',
      { id: 'go_exam', when: Y('gongnu') }, { id: 'yo_exam', when: Y('yinv') },
      'w_revenge', 'w_eunuch', 'w_taihou_talk', 'w_heir_side', 'w_fuji',
      { id: 'go_audit', when: Y('gongnu') }, { id: 'yo_epidemic2', when: Y('yinv') },
      'w_student', 'w_rain', 'w_old_friend', 'w_rumor', 'w_last_storm',
      { id: 'go4', when: Y('gongnu') }, { id: 'yo3', when: Y('yinv') },
      'w_farewell',
      { id: 'go5', when: Y('gongnu') }, { id: 'yo4', when: Y('yinv') }
    ],

    /* 世家：王府支线；花魁：布衣支线 */
    wangfu: ['s_wang', 'wf1', 'wa_huimen', 'wf2', 'wa_banquet', 'wf3', 'wa_spy', 'wf4', 'wa_tenant', 'wf5', 'wa_shop',
      'wf6', 'wf7', 'wa_emperor', 'wf8', 'wa_shilu', 'wa_flood', 'wf9', 'wa_study', 'wa_su', 'wa_taihou', 'wa_mourning', 'wf10',
      { jump: 'END:wangfu' }],
    buyi: ['bu1', 'ba_boat', 'bu2', 'ba_wedding', 'bu3', 'ba_field', 'ba_school', 'bu4', 'ba_sick', 'bu5', 'ba_tax', 'bu6',
      'ba_child', 'bu7', 'ba_bandit', 'ba_hongyi', 'bu8', 'bu9', 'ba_post', 'ba_banquet', 'ba_case', { jump: 'END:buyi' }]
  };

  function entryId(e) { return typeof e === 'string' ? e : (e.id || e.jump); }
  function entryOk(e, s) { return typeof e === 'string' || !e.when || e.when(s); }

  Object.keys(GAME.SEQ).forEach(function (name) {
    var list = GAME.SEQ[name];
    list.forEach(function (e, i) {
      if (typeof e === 'object' && e.jump) return;
      var id = entryId(e), ev = GAME.events[id];
      if (!ev) throw new Error('路由表 ' + name + ' 引用了不存在的事件 ' + id);
      if (ev.route) throw new Error('事件 ' + id + ' 出现在多个路由表中');
      ev.route = name;
      var orig = ev.go;
      ev.go = function (s) {
        for (var j = i + 1; j < list.length; j++) {
          if (entryOk(list[j], s)) return entryId(list[j]);
        }
        return Eng.resolve(s, orig);
      };
    });
  });
})();
