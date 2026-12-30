import { TYPES, ATTRS, ATTR_LABELS } from './index.js';

export { ID_MIGRATION, migrateCardId, migrateDeckIds, autoDesc } from './cardMeta.js';
import { autoDesc, attrName } from './cardMeta.js';

// ============ 射程パース ============
function parseRange(r) {
  if (typeof r === "string" && r.startsWith("d")) {
    return { rangeType: "diamond", dRange: parseInt(r.slice(1)) || 1, hRange: 1, vRange: 1 };
  }
  const parts = String(r).split(".");
  return { rangeType: "rect", hRange: parseInt(parts[0]) || 1, vRange: parseInt(parts[1]) || 1 };
}

// ============ カード定義ヘルパー ============
import { ART_DATA } from '../assets/cards/artData.js';
// png原寸はバンドルに含めない（圧縮済みは artData.js のデータURLを使う）
const imageUrls = import.meta.glob('../assets/cards/*.{webp,jpg,jpeg}', {
  eager: true, query: '?url', import: 'default',
});
const mapFiles = import.meta.glob('../assets/cards/map.json', {
  eager: true, import: 'default',
});

const URL_BY_FILE = {};
Object.entries(imageUrls).forEach(([p, u]) => { URL_BY_FILE[p.split('/').pop()] = u; });

const FILE_FOR = {};
Object.values(mapFiles).forEach(m =>
  Object.entries(m).forEach(([file, who]) => {
    (Array.isArray(who) ? who : [who]).forEach(w => { FILE_FOR[String(w)] = file; });
  }));

function imageFor(id, name) {
  const file = FILE_FOR[String(id)] || FILE_FOR[name];
  if (file && ART_DATA[file]) return ART_DATA[file];
  if (file && URL_BY_FILE[file]) return URL_BY_FILE[file];
  for (const key of [name, String(id)])
    for (const ext of ["webp", "png", "jpg", "jpeg"]) {
      const u = URL_BY_FILE[`${key}.${ext}`];
      if (u) return u;
    }
  return null;
}

function card(id, name, cost, hp, atk, range, type, attr, extra = {}) {
  const parsedRange = parseRange(range);
  const tags = [...(extra.tags || [])];
  // 成長効果があれば成長タグも自動で付ける（表示用）
  if (extra.effect?.action === "growth" && !tags.some(t => t.startsWith("成長"))) {
    const attrs = (Array.isArray(extra.effect.filter?.attr)
      ? extra.effect.filter.attr : [extra.effect.filter?.attr])
      .filter(Boolean).map(attrName).join(",");
    tags.push(`成長${extra.effect.maxCost ?? 99}(${attrs})`);
  }
  const attrs = (Array.isArray(attr) ? attr : [attr])
    .map(a => ATTRS[String(a).toUpperCase()] || a);
  return {
    id, name, cost,
    hp, maxHp: hp, baseHp: hp,
    atk, baseAtk: atk,
    ...parsedRange,
    baseHRange: parsedRange.hRange,
    baseVRange: parsedRange.vRange,
    type: TYPES[type.toUpperCase()] || type,
    attr: attrs[0],
    attrs,
    effect: extra.effect || null,
    modes: extra.modes || null, // 陰陽モード定義（engine/modes.js 参照）
    conditional: extra.conditional || null,
    targetType: extra.targetType || "none",
    tags: tags,
    baseTags: [...tags],
    desc: autoDesc(extra.effect, extra.conditional, extra.desc || ""),
    image: extra.image || imageFor(id, name),
  };
}


export const CORE_CARD = {
  id: "core", name: "コア", cost: 0, hp: 10, atk: 1,
  hRange: 1, vRange: 1, rangeType: "rect",
  type: TYPES.UNIT, attr: ATTRS.NONE,
  tags: [], desc: "", isCore: true,
};

export const INITIAL_CARDS = [
  // ── 無属性ユニット ──
  card(101, "ソルジャー",        2, 1,  2, "1.1", "unit",     "none"),
  card(102, "シールドガード",     2, 3,  1, "1.1", "unit",     "none"),
  card(103, "アーチャー",         2, 1,  1, "d2", "unit",     "none"),
  card(104, "アサシン",           3, 1,  4, "1.1", "unit",     "none"),
  card(105, "ランサー",           4, 4,  2, "1.2", "unit",     "none"),
  card(106, "メイジ",             4, 1,  2, "3.2", "unit",     "none"),
  card(107, "ヘビーアーマー",     7, 8,  2, "1.1", "unit",     "none", { tags: ["タンク"] }),
  card(108, "バスティオン",       14, 10, 4, "1.2", "tank",     "none", { tags: ["タンク"] }),
  card(109, "スナイパー",         8, 1,  4, "d3", "unit",     "none"),
  card(110, "バーサーカー",              3, 2,  2, "1.1", "unit",     "none", { tags: ["跳躍"] }),
  card(111, "バリスタ",           9, 5,  3, "3.2", "unit",     "none"),
  card(112, "やぐら",             8, 3,  2, "d3", "facility", "none"),
  card(113, "カカシ",             1, 1,  0, "1.1", "tank",     "none", { tags: ["タンク"] }),
  card(114, "柵",                 1, 3,  0, "1.1", "facility", "none"),
  
  // ── 日本 ──
  card(1101, "侍",              3, 2,  2, "1.1", "unit",     "none", { tags: ["速攻"] }),
  card(1102, "小次郎",          8, 5,  2, "3.1", "unit",     "none", { tags: ["2回行動"] }),
  card(1103, "忍者",            8, 2,  3, "3.1", "unit",     "none", { tags: ["速攻"] }),
  card(1104, "火縄銃",          8, 3,  4, "1.3", "unit",     "none", { tags: ["速攻", "反動"] }),
  card(1105, "狐",              9, 7, 1, "3.3", "unit",     "none", { tags: ["速攻","2回行動"] }),

  // ── 施設 ──
  card(151, "太陽光発電機",      6, 5,  0, "1.1", "facility", "none",
    { effect: { trigger: "turn_start", action: "gain_cost", amount: 1 },
      desc: "ターン開始時コスト+1" }),
  card(152, "鍛冶場",            6, 6, 0, "1.1", "facility", "none",
    { effect: { trigger: "passive", action: "forge_adj" },
      desc: "隣接するユニットのATK+1" }),
  
  // ── 魔法少女 ──
  card(201, "魔法少女ルビー",   4, 3,  1, "1.2", "unit",     "crystal", {
    conditional: { type: "cost_gte", value: 6, effect: { type: "atk_up", value: 2 } },
    desc: "コスト6以上の時ATK+2" }),
  card(202, "魔法少女サファイア", 4, 1, 2, "3.1", "unit",     "crystal", {
    conditional: { type: "cost_gte", value: 4, effect: { type: "vrange_up", value: 1 } },
    desc: "コスト4以上の時縦射程+1" }),
  card(203, "魔法少女エメラルド", 6, 4, 2, "d3", "unit",     "crystal", {
    conditional: { type: "cost_gte", value: 6, effect: { type: "add_tag", value: "2回行動" } },
    desc: "コスト6以上の時2回行動" }),
  card(204, "魔法少女ダイヤモンド", 5, 4, 4, "1.1", "unit",    "crystal", {
    conditional: { type: "cost_gte", value: 8, effect: { type: "add_tag", value: "タンク" } },
    desc: "コスト8以上の時タンク" }),

  // ── スペル ──
  card(2001, "乾電池",           0, 0,  0, "1.1", "spell",    "none",
    { effect: { trigger: "activate", target: "self", action: "gain_cost", amount: 1 },
      desc: "1コスト獲得" }),
  card(2002, "鉛蓄電池",         3, 0,  0, "1.1", "spell",    "none",
    { effect: { trigger: "activate", target: "self", action: "gain_cost", amount: 5 },
      desc: "5コスト獲得" }),
  card(2003, "加速",             3, 0, 0, "1.1", "spell",    "none",
    { effect: { trigger: "activate", target: "self", action: "draw", amount: 3 },
      desc: "3枚ドロー" }),
  card(2004, "薬草",             2, 0, 0, "1.1", "spell",    "none",
    { effect: { trigger: "activate", target: "select_ally", action: "heal", amount: 3 },
      targetType: "ally", desc: "味方1体HP+3回復" }),
  card(2005, "投石",             1, 0, 0, "1.1", "spell",    "none",
    { effect: { trigger: "activate", target: "random_enemy", action: "damage", amount: 1 },
      desc: "ランダムな敵に1ダメージ" }),
  card(2006, "アロー",           2, 0, 0, "1.1", "spell",    "none",
    { effect: { trigger: "activate", target: "select_enemy_noncore", action: "damage", amount: 1 },
      targetType: "enemy_noncore", desc: "敵プレイヤー以外に1ダメージ" }),
  card(2007, "スナイプ",         2, 0, 0, "1.1", "spell",    "none",
    { effect: { trigger: "activate", target: "enemy_core", action: "damage", amount: 1 },
      desc: "敵プレイヤーに1ダメージ" }),
    card(2008, "落雷の書",             6, 0, 0, "1.1", "spell",    "none",
    { effect: { trigger: "activate", target: "select_enemy", action: "damage", amount: 3},
      targetType: "enemy", desc: "敵1体に3ダメージ" }),
  card(2009, "咆哮",             7, 0, 0, "1.1", "spell",    "none",
    { effect: { trigger: "activate", target: "all_enemy_front", action: "stun" },
      desc: "相手前列全体をスタン（行動不可）" }),

  // ── 魔法 ──
  card(2101, "爆炎",             5, 0, 0, "1.1", "magic",    "none",
    { effect: { trigger: "activate", target: "all_enemy_front", action: "damage", amount: 1 },
      desc: "敵前列全体に1ダメージ" }),
  //card(28, "強化",         4, 0, 0, "1.1", "magic",    "none",
    //{ effect: { trigger: "activate", target: "select_ally", action: "atk_up_temp", amount: 3 },
      //targetType: "ally", desc: "味方1体ATK+3（このターン）" }),

  // ── 機械属性 ──
  card(1201, "ルンバ",          1, 1,  0, "1.1", "unit",     "machine",
    { tags: ["オーバークロック"], desc: "発動で追加行動。ターン終了時に破壊" }),
  card(1202, "銃撃ドローン",    3, 1,  1, "d2",  "unit",     "machine",
    { tags: ["オーバークロック"], desc: "発動で追加行動。ターン終了時に破壊" }),
  card(1203, "電脳侍",          7, 6,  1, "3.1", "unit",     "none",
    { tags: ["2回行動", "オーバークロック"], desc: "発動で追加行動。ターン終了時に破壊" }),
  card(1204, "工場",            9, 8,  0, "1.1", "facility", "none",
    { effect: { trigger: "passive", action: "cost_minus_attr", filter: { attr: "machine" }, amount: 1 },
      desc: "場にいる間機械属性の召喚コスト-1" }),
  card(1205, "機械龍",          16, 10, 1, "d2", "unit",     "machine",
    { effect: { trigger: "link_machine", target: "self", action: "atk_up", amount: 1 },
      desc: "機械属リンク時ATK+1" }),
  card(1206, "大型採掘機",      11, 9, 0, "1.1", "facility", "machine",
    { effect: { trigger: "link_machine", target: "self", action: "gain_cost", amount: 1 },
      desc: "機械属リンク時コスト+1" }),
  card(1207, "タレット",        7, 3,  1, "1.1", "facility", "machine",
    { effect: { trigger: "link_machine", target: "enemy_front_col", action: "damage", amount: 1 },
      desc: "機械属リンク時前列に1ダメージ" }),
  card(1208, "冷却器",          4, 0,  0, "1.1", "spell",    "machine",
    { effect: { trigger: "activate", target: "select_ally", action: "unrotate" },
      targetType: "ally_machine", desc: "機械属1体を行動可能にする" }),

  // ── 龍属性 ──
  card(1401, "幼龍",             5, 3,  1, "1.1", "unit",     "dragon",
    { effect: { trigger: "passive", action: "cost_minus_attr", filter: { attr: "dragon" }, amount: 1, maxStack: 3 },
      desc: "場にいる間龍属性の召喚コスト-1（最大3体まで重なる）" }),
  card(1402, "龍",               8, 6,  3, "d2",  "unit",     "dragon"),
  card(1403, "骨龍",             19, 9, 6, "d2", "unit",     ["undead","dragon"],
    { effect: { trigger: "passive", action: "cost_minus_by_grave", filter: { attr: "dragon" } },
      desc: "墓地の龍属性の数コスト-1" }),
  card(1404, "龍王",             17, 15, 3, "3.2", "unit",    "dragon",
    { effect: { trigger: "passive", action: "atk_plus_by_field", filter: { attr: "dragon" }, amount: 1 },
      desc: "場の龍属性1体につきATK+1（自身を含む）" }),
  card(1405, "土龍",             16, 13, 0, "1.1", "unit",     ["earth","dragon"],
    { effect: { trigger: "active", action: "damage_multi", amount: 3, times: 3, consumesAction: true },
      desc: "スキル：ランダムな敵を3回選び、選ばれた回数×3ダメージ（1ターン1回・行動消費）" }),

  // ── 壁属性 ──
  card(1501, "土壁",             2, 3,  0, "1.1", "facility", "wall", { tags: ["施設"], desc: "安い壁" }),
  card(1502, "岩壁",             5, 6,  0, "1.1", "facility", "wall", { tags: ["施設"], desc: "硬い壁" }),

  // ── 土属性 ──
  card(1503, "ゴーレム",         6, 3,  2, "1.1", "unit",     "earth",
    { effect: { trigger: "passive", action: "cost_minus_attr", filter: { attr: "wall" }, amount: 1 },
      desc: "場にいる間壁属性の召喚コスト-1" }),
  card(1504, "キングゴーレム",   9, 5,  3, "3.1", "unit",     "earth",
    { effect: { trigger: "passive", action: "cost_minus_attr", filter: { attr: "wall" }, amount: 2 },
      desc: "場にいる間壁属性の召喚コスト-2" }),
  card(1505, "マッドゴーレム",   3, 3, 2, "1.1", "unit",     "earth",
    { effect: { trigger: "on_summon", target: "adj_wall", action: "swap" },
      desc: "召喚時隣接する壁属性と位置を入れ替え" }),
  card(1506, "サンドゴーレム",   3, 1, 1, "1.1", "unit",     "earth",
    { effect: { trigger: "activate", target: "select_ally_wall", action: "swap_self" },
      targetType: "ally_wall", desc: "場の壁属性と位置を入れ替え" }),
  card(1507, "マグネットゴーレム", 3, 3, 1, "1.1", "unit",   "earth",
    { effect: { trigger: "passive", action: "magnet" },
      tags: ["磁力"], desc: "ランダム効果の対象を自身に向ける" }),

  // ── トランプ属性 ──
  card(1001, "スペードのA",     1, 1,  1, "1.1", "unit",     "trump", {
    conditional: { type: "cost_gte", value: 10, effect: { type: "atk_up", value: 10 } },
    desc: "コスト10以上の時ATK+10" }),
  card(1002, "スペードの2",     2, 1,  1, "1.1", "unit",     "trump", { tags: ["2回行動", "反動"] }),
  card(1003, "スペードの3",     3, 1,  1, "1.1", "unit",     "trump",
    { effect: { trigger: "passive", action: "cost_minus_attr", filter: { attr: "trump" }, amount: 1 },
      desc: "トランプ属性の召喚コスト-1" }),
  card(1004, "スペードの4",     4, 2,  2, "1.4", "unit",     "trump"),
  card(1005, "スペードの5",     5, 3,  2, "5.1", "unit",     "trump"),
  card(1006, "スペードの6",     6, 7,  2, "1.1", "unit",     "none", { tags: ["タンク"] }),
  card(1007, "スペードの7",     7, 1,  1, "1.1", "unit",     "trump", {
    conditional: { type: "row_attr", value: "7", count: 3, effect: { type: "atk_up", value: 7 } },
    desc: "同行に7が3体で攻撃+7" }),
  card(1008, "スペードの8",     8, 5,  3, "1.1", "unit",     "trump", { tags: ["速攻"] }),
  card(1011, "スペードのJ",     11, 1, 11, "1.1", "unit",    "trump"),

  // ── ヨーロッパ属性 ── (ID重複防止のため1300番台に変更)
  card(1301, "盾兵",           4, 5,  1, "1.1", "unit",     "eu", {
    conditional: { type: "row_attr", value: "eu", count: 3, effect: { type: "add_tag", value: "タンク" } },
    desc: "同行にヨーロッパ属性3体でタンク" }),
  card(1302, "弓兵",           4, 2,  2, "1.2", "unit",     "eu", {
    conditional: { type: "row_attr", value: "eu", count: 3, effect: { type: "vrange_up", value: 1 } },
    desc: "同行にヨーロッパ属性3体で縦射程+1" }),
  card(1303, "槍兵",           6, 3,  2, "1.2", "unit",     "eu", {
    conditional: { type: "col_attr", value: "eu", count: 2, effect: { type: "atk_up", value: 2 } },
    desc: "同列にヨーロッパ属性2体で攻撃+2" }),
  card(1304, "カタパルト",     12, 5,  4, "3.2", "unit",     "eu", {
    tags: ["反動"],
    conditional: { type: "col_attr", value: "eu", count: 3, effect: { type: "vrange_up", value: 2 } },
    desc: "同列にヨーロッパ属性3体で縦射程+2" }),
  card(1305, "チャリオット",   17, 9,  2, "1.1", "unit",     ["eu","Arcana"], {
    tags: ["2回行動"],
    conditional: { type: "col_attr", value: "eu", count: 3, effect: { type: "atk_up", value: 2 } },
    desc: "同列にヨーロッパ属性3体で攻撃+2" }),

  // ── 草属性施設 ──
  card(3201, "地衣類",           0, 1,  0, "1.1", "facility", "grass",
    { effect: { trigger: "activate", action: "growth", filter: { attr: ["grass", "bug"] }, maxCost: 3 },
      tags: ["成長3(草,虫)"], desc: "手札の草・虫属性コスト3以下を召喚" }),
  card(3202, "草本",             1, 2,  0, "1.1", "facility", "grass",
    { effect: { trigger: "activate", action: "growth", filter: { attr: ["grass", "bug"] }, maxCost: 4 },
      tags: ["成長4(草,虫)"], desc: "手札の草・虫属性コスト4以下を召喚" }),
  card(3203, "低木林",           4, 2,  0, "1.1", "facility", "grass",
    { effect: { trigger: "activate", action: "growth", filter: { attr: "grass" }, maxCost: 7 },
      tags: ["成長7(草)"], desc: "手札の草属性コスト7以下を召喚" }),
  card(3204, "陽樹林",           7, 3,  0, "1.1", "facility", "grass",
    { effect: { trigger: "activate", action: "growth", filter: { attr: "grass" }, maxCost: 10 },
      tags: ["成長10(草)"], desc: "手札の草属性コスト10以下を召喚" }),
  card(3205, "混合林",           8, 4,  0, "1.1", "facility", "grass",
    { effect: { trigger: "activate", action: "growth", filter: { attr: "grass" }, maxCost: 11 },
      tags: ["成長11(草)"], desc: "手札の草属性コスト11以下を召喚" }),
  card(3206, "陰樹林",           10, 5, 0, "1.1", "facility", "grass",
    { effect: { trigger: "activate", action: "growth", filter: { attr: "grass" }, maxCost: 13 },
      tags: ["成長13(草)"], desc: "手札の草属性コスト13以下を召喚" }),
  card(3207, "極相樹",           12, 6, 0, "1.1", "facility", "grass",
    { effect: { trigger: "activate", action: "growth", filter: { attr: "grass" }, maxCost: 15 },
      tags: ["成長15(草)"], desc: "手札の草属性コスト15以下を召喚" }),

  // ── 虫・草属性ユニット ──
  card(3100, "アリ",            1, 1,  1, "1.1", "unit",     "bug"),
  card(3101, "シダンゴ虫",       3, 4,  1, "1.1", "unit",     "bug"),
  card(3102, "羽葉蝶",         4, 1,  2, "3.1", "unit",     "bug",{ tags: ["跳躍"] }),
  card(3103, "点灯虫",         6, 1,  3, "d2",  "unit",     "bug", { tags: ["タンク"] }),
  card(3104, "食虫木",         5, 3,  2, "1.1", "unit",     "grass",
    { effect: { trigger: "on_attack", target: "self", action: "heal", amount: "damage_dealt" },
      desc: "攻撃時与ダメージ分HP回復" }),
  card(3105, "ボムツリー",       7, 6,  2, "3.1", "unit",     "grass",
    { effect: { trigger: "on_death", target: "adj_all", action: "damage", amount: 1 },
      desc: "破壊時隣接する全カードに1ダメージ" }),
  card(3106, "自然龍",         14, 13, 2, "d3",  "unit",     "grass",
    { effect: { trigger: "passive", action: "cost_minus_attr", filter: { attr: "grass" }, amount: 1 },
      desc: "草属性の召喚コスト-1" }),
  card(3107, "世界樹",         15, 15, 0, "1.1", "facility", "grass",
    { effect: { trigger: "passive", action: "cost_minus_attr", filter: { attr: "grass" }, amount: 2 },
      desc: "草属性の召喚コスト-2" }),

  // ── 草魔法 ──
  card(3301, "大自然の循環",     12, 0,  0, "1.1", "magic",    "grass",
    { effect: { trigger: "activate", target: "grave", action: "recycle", filter: { attr: "grass" } },
      desc: "墓地の草属性を全てデッキに戻す" }),

  card(4100, "小型召喚陣",           3, 3,  0, "1.1", "facility", "summoner",
    { effect: { trigger: "activate", action: "growth", filter: { attr: ["summon"] }, maxCost: 99 },
      tags: ["成長99(召喚獣)"], desc: "手札の召喚獣コスト99以下を召喚" }),
  card(4101, "キマイラ",            99, 8,  3, "3.1", "unit",     "summon"),

  
  // ── 陰陽属性（テンプレート）──
  // モードは所持コストで決まる: 奇数=陰 / 偶数=陽。最大HPは全モード共通。
  // 調和は自動発動しない。効果（action:"harmony"）でのみ、使ったターン＋次の相手のターンまで。
  // modes の書き方は engine/modes.js 冒頭を参照。基礎値は陽モードと一致させる。
  card(5101, "陰陽の巫女", 5, 5, 3, "1.1", "unit", "yinyang", {
    modes: {
      yin:     { atk: 1, range: "1.2", tags: [] },
      yang:    { atk: 3, range: "1.1", tags: [] },
      harmony: { atk: 3, range: "1.2", tags: [] } },
    desc: "所持コスト奇数で陰（攻1・射程1.2）、偶数で陽（攻3）" }),
  card(5102, "陰陽の剣士", 6, 5, 4, "1.1", "unit", "yinyang", {
    modes: {
      yin:  { atk: 2, range: "1.1", tags: ["タンク"] },
      yang: { atk: 4, range: "1.1", tags: ["速攻"] } },
    desc: "所持コスト奇数で陰（攻2・タンク）、偶数で陽（攻4・速攻）" }),
  card(5103, "陰陽の守護者", 7, 7, 3, "3.1", "unit", "yinyang", {
    modes: {
      yin:  { atk: 1, range: "1.1", tags: ["タンク"] },
      yang: { atk: 3, range: "3.1", tags: [] } },
    desc: "所持コスト奇数で陰（攻1・タンク）、偶数で陽（攻3・射程3.1）" }),
  card(5104, "調和の札", 3, 0, 0, "1.1", "spell", "yinyang",
    { effect: { trigger: "activate", target: "select_ally", action: "harmony" },
      targetType: "ally", desc: "味方陰陽1体を調和モードにする（このターンと次の相手のターンまで）" }),

  // ── 氷属性（テンプレート）── 凍結=相手ユニットを永久に施設化（移動不可、攻撃・スキルは可）
  card(5201, "凍結の書", 4, 0, 0, "1.1", "spell", "ice",
    { effect: { trigger: "activate", target: "select_enemy_unit", action: "freeze" },
      targetType: "enemy_unit", desc: "敵ユニット1体を永久に施設化（凍結）" }),
  card(5202, "氷の精霊", 6, 4, 2, "d2", "unit", "ice",
    { tags: ["凍結"], desc: "攻撃が当たった敵を永久に施設化（凍結）" }),
  card(5203, "氷結の女王", 8, 6, 2, "3.2", "unit", "ice",
    { effect: { trigger: "active", target: "random_enemy", action: "freeze", consumesAction: true },
      desc: "スキル：ランダムな敵1体を永久に施設化（1ターン1回・行動消費）" }),

  // ── 12星座（テンプレート）──
  // 属性: 星座＋季節（春/夏/秋/冬）＋元素（火/地/風/水）
  // 同列（縦）に同じ季節3体 / 同行（横）に同じ元素3体で効果。説明文は自動生成。
  card(5301, "牡羊座", 4, 6, 1, "1.1", "unit", ["zodiac", "spring", "fire"], { tags: ["タンク"] }, {
    conditional: [
      { type: "col_attr", value: "spring", count: 3, effect: { type: "atk_up", value: 3 } },
      { type: "row_attr", value: "fire", count: 3, effect: { type: "add_tag", value: "磁力" } },
    ] }),
  card(5302, "牡牛座", 5, 6, 2, "1.1", "unit", ["zodiac", "spring", "geo"], { tags: ["速攻"] }, {
    conditional: [
      { type: "col_attr", value: "spring", count: 3, effect: { type: "atk_up", value: 2 } },
      { type: "row_attr", value: "geo", count: 3, effect: { type: "add_tag", value: "跳躍" } },
    ] }),
  card(5303, "双子座", 6, 3, 2, "1.2", "unit", ["zodiac", "spring", "wind"], { tags: ["2回行動"] }, {
    conditional: [
      { type: "col_attr", value: "spring", count: 3, effect: { type: "hrange_up", value: 1 } },
      { type: "row_attr", value: "wind", count: 3, effect: { type: "hrange_up", value: 1 } },
    ] }),
  card(5304, "蟹座", 7, 9, 2, "1.1", "unit", ["zodiac", "summer", "water"], { tags: ["2回行動"] }, {
    conditional: [
      { type: "col_attr", value: "summer", count: 3, effect: { type: "atk_up", value: 1 } },
      { type: "row_attr", value: "water", count: 3, effect: { type: "atk_up", value: 1 } },
    ] }),
  card(5305, "獅子座", 8, 6, 4, "1.1", "unit", ["zodiac", "summer", "fire"], { tags: ["速攻","跳躍"] }, {
    conditional: [
      { type: "col_attr", value: "summer", count: 3, effect: { type: "vrange_up", value: 1 } },
      { type: "row_attr", value: "fire", count: 3, effect: { type: "atk_up", value: 2 } },
    ] }),
  card(5306, "乙女座", 9, 10, 2, "5.1", "unit", ["zodiac", "summer", "geo"], {
    conditional: [
      { type: "col_attr", value: "summer", count: 3, effect: { type: "add_tag", value: "磁力" } },
      { type: "row_attr", value: "geo", count: 3, effect: { type: "add_tag", value: "タンク" } },
    ] }),
  card(5307, "天秤座", 10, 12, 2, "1.1", "unit", ["zodiac", "autumn", "wind"], {
    conditional: [
      { type: "col_attr", value: "autumn", count: 3, effect: { type: "hrange_up", value: 5 } },
      { type: "row_attr", value: "wind", count: 3, effect: { type: "vrange_up", value: 2 } },
    ] }),
  card(5308, "蠍座", 11, 13, 3, "3.1", "unit", ["zodiac", "autumn", "water"], {
    conditional: [
      { type: "col_attr", value: "autumn", count: 3, effect: { type: "add_tag", value: "タンク" } },
      { type: "row_attr", value: "water", count: 3, effect: { type: "add_tag", value: "2回行動" } },
    ] }),
  card(5309, "射手座", 12, 7, 5, "d2", "unit", ["zodiac", "autumn", "fire"], {
    conditional: [
      { type: "col_attr", value: "autumn", count: 3, effect: { type: "vrange_up", value: 1 } },
      { type: "row_attr", value: "fire", count: 3, effect: { type: "vrange_up", value: 1 } },
    ] }),
  card(5310, "山羊座", 1, 1, 1, "1.1", "unit", ["zodiac", "winter", "geo"], {
    conditional: [
      { type: "col_attr", value: "winter", count: 3, effect: { type: "add_tag", value: "2回行動" } },
      { type: "row_attr", value: "geo", count: 3, effect: { type: "hrange_up", value: 1 } },
    ] }),
  card(5311, "水瓶座", 2, 2, 1, "3.1", "unit", ["zodiac", "winter", "wind"], {
    conditional: [
      { type: "col_attr", value: "winter", count: 3, effect: { type: "add_tag", value: "タンク" } },
      { type: "row_attr", value: "wind", count: 3, effect: { type: "vrange_up", value: 1 } },
    ] }),
  card(5312, "魚座", 3, 3, 1, "1.1", "unit", ["zodiac", "winter", "water"], {
    conditional: [
      { type: "col_attr", value: "winter", count: 3, effect: { type: "add_tag", value: "タンク" } },
      { type: "row_attr", value: "water", count: 3, effect: { type: "vrange_up", value: 1 } },
    ] }),

  // ── 特殊 ──
  card(9001, "モノリス",        11, 11, 0, "1.1", "facility", "none",
    { effect: { trigger: "on_summon", action: "draw_all", both: true },
      desc: "召喚時お互いのプレイヤーは山札を全て引く" }),
];
