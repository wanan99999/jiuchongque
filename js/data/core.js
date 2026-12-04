/* 九重阙 · 数据核心：全局容器、辅助函数、身份定义 */
'use strict';
window.GAME = { events: {}, endings: {}, endingOrder: [], identities: {}, identityOrder: [] };

/* 注册事件 / 结局 */
window.E = function (id, o) {
  if (GAME.events[id]) throw new Error('事件重复: ' + id);
  o.id = id;
  GAME.events[id] = o;
};
window.END = function (id, o) {
  if (GAME.endings[id]) throw new Error('结局重复: ' + id);
  o.id = id;
  GAME.endings[id] = o;
  GAME.endingOrder.push(id);
};

/* 条件辅助 */
window.has = function (s, f) { return s.flags.indexOf(f) >= 0; };
window.st = function (s, k) { return s.st[k]; };

/* 五维属性 */
GAME.STATS = [
  { k: 'favor',  n: '圣宠', d: '帝王的眷顾。高则晋位有望，低则门庭冷落。' },
  { k: 'wit',    n: '心计', d: '识人辨局的本事。达到一定程度会解锁更高明的应对。' },
  { k: 'virtue', n: '人望', d: '太后、妃嫔与宫人对你的口碑。' },
  { k: 'health', n: '体魄', d: '身子骨。归零则香消玉殒。' },
  { k: 'danger', n: '险境', d: '你身上的嫌隙与杀机。满百则大祸临头。' }
];

/* 后宫位分 */
GAME.RANKS = ['', '答应', '常在', '贵人', '嫔', '妃', '贵妃', '皇贵妃', '皇后'];

/* 身份 */
function ID(key, o) { o.key = key; GAME.identities[key] = o; GAME.identityOrder.push(key); }

ID('gongnu', {
  name: '浣衣宫女', seal: '婢', base: '宫女', fenghao: '婉',
  start: 'g1', rank: 0,
  stats: { favor: 0, wit: 30, virtue: 20, health: 70, danger: 0 },
  def: ['苏', '青禾'],
  pool: { xing: ['苏', '林', '沈', '叶', '许', '江', '方', '白'], ming: ['青禾', '晚晴', '素问', '小满', '槿', '如意', '采薇', '玉箫', '春柔', '惜月'] },
  diff: 2,
  tag: '起于微末',
  blurb: '江南绣娘之女，十四岁被选入宫，如今在浣衣局搓洗六宫的衣裳。一双巧手、一颗冷静的心，是你全部的本钱。往上，是御前与后宫；往旁，是尚宫局的女官之路；往外，是二十五岁放出宫的那扇门。',
  routes: '可入后宫 · 可为女官 · 可出宫'
});

ID('shijia', {
  name: '世家小姐', seal: '闺', base: '秀女', fenghao: '瑾',
  start: 's1', rank: 0,
  stats: { favor: 5, wit: 25, virtue: 40, health: 60, danger: 5 },
  def: ['谢', '蕴仪'],
  pool: { xing: ['谢', '王', '崔', '卢', '郑', '顾', '陆', '萧'], ming: ['蕴仪', '令姝', '清嘉', '婉宁', '明微', '知意', '景和', '素衿', '书瑶', '静姝'] },
  diff: 1,
  tag: '家世为凭',
  blurb: '吏部侍郎府的嫡长女，自幼读书知礼。父亲送你入宫，是要你做{xing}家在宫里的倚仗——可家族的期望，有时也是最沉的枷锁。起点最高，牵绊也最多。',
  routes: '起步贵人 · 家族牵连 · 可避选'
});

ID('huakui', {
  name: '秦淮花魁', seal: '魁', base: '花魁', fenghao: '容', palaceXing: '云',
  start: 'h1', rank: 0,
  stats: { favor: 10, wit: 40, virtue: 5, health: 60, danger: 10 },
  def: ['林', '知微'],
  pool: { xing: ['林', '温', '宋', '程', '杜', '柳', '秦', '韩'], ming: ['知微', '念卿', '若离', '照影', '雪衣', '惊鸿', '如晦', '昭昭', '疏桐', '晚照'] },
  diff: 3,
  tag: '血仇在身',
  blurb: '秦淮揽月楼的头牌“云裳”，一曲琵琶千金难求。无人知道你本是兵部主事之女——五年前父亲被诬通敌，满门抄斩，你没入教坊，流落风尘。你要进宫，因为仇人的妹妹，正是如今最得宠的贵妃。',
  routes: '翻案复仇 · 身世隐患 · 可赎身'
});

ID('yinv', {
  name: '太医署医女', seal: '医', base: '医女', fenghao: '惠',
  start: 'y1', rank: 0,
  stats: { favor: 0, wit: 35, virtue: 25, health: 80, danger: 0 },
  def: ['许', '知安'],
  pool: { xing: ['许', '温', '孟', '杜', '华', '秦', '傅', '姚'], ming: ['知安', '杏儿', '若兰', '本草', '晴川', '半夏', '茯苓', '素心', '芷兰', '归荑'] },
  diff: 2,
  tag: '悬壶深宫',
  blurb: '乡野郎中之女，凭一手医术考进太医署做医女。医女要替贵人们诊那些不便让男太医瞧的病——也因此最容易看见，那些本不该被看见的东西。',
  routes: '识毒辨药 · 可入后宫 · 可为医官'
});


/* 稳妥行事的缓冲：每个好选项额外 险境-DECAY；体魄低于 60 时额外 +REGEN（数值经 validate.js 蒙特卡洛调定） */
GAME.DECAY = 3;
GAME.REGEN = 2;
