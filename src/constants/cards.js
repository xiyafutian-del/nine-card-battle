import { TYPES, ATTRS } from './index.js';
import { ART_DATA } from '../assets/cards/artData.js';

export { ID_MIGRATION, migrateCardId, migrateDeckIds, autoDesc } from './cardMeta.js';
import { autoDesc, attrName } from './cardMeta.js';

// ============================================================================
// カードの追加方法
// ----------------------------------------------------------------------------
// INITIAL_CARDS のテーマ別ブロックに1行足すだけ。
//
//   card(ID, "名前", コスト, HP, 攻撃, "射程", "種類", "属性", 追加)
//
//   射程 … "横.縦"（例 "3.2"）またはダイヤ型 "d2" / "d3"
//   種類 … "unit" / "tank" / "facility" / "spell" / "magic"
//   属性 … "none" / "machine" / "dragon" / "wall" / "earth" / "grass" /
//          "bug" / "crystal" / "trump" / "eu" など。複数属性は ["earth","dragon"]
//   ID   … テーマごとの番号帯（cardMeta.js のID体系コメント参照）
//
// 追加（省略可）は次のどれか:
//   "速攻 反動"                  … タグを空白区切りで書く
//   "成長7(草)"                  … 成長タグ。効果と説明文が自動で付く
//                                  （属性は日本語名。複数は "成長3(草,虫)"）
//   { tags: "速攻",              … タグ＋効果などの組み合わせ
//     effect: eff("activate", "damage", { target: "select_enemy", amount: 3 }),
//     targetType: "enemy",       … 対象選択が要る時だけ
//     desc: "敵1体に3ダメージ" }  … 説明文
//
// 説明文が自動で付くもの（desc を書かなくてよい）:
//   成長タグ / row・col・costAtLeast の条件効果
// それ以外の効果は desc に書く。
// ============================================================================

// ---- 効果・条件の短縮ヘルパー ----
// eff(発動タイミング, 効果, 詳細)
//   trigger: "activate"（手動）/ "passive"（常時）/ "turn_start" /
//            "on_summon" / "on_attack" / "on_death" / "link_machine" / "active"
//   action : "damage" / "heal" / "draw" / "gain_cost" / "cost_minus_attr" など
const eff = (trigger, action, rest = {}) => ({ trigger, action, ...rest });

// 条件効果: row("eu", 3, addTag("タンク")) = 同行にヨーロッパ属性3体でタンク
const row = (attr, count, effect) => ({ type: "row_attr", value: attr, count, effect });
const col = (attr, count, effect) => ({ type: "col_attr", value: attr, count, effect });
const costAtLeast = (value, effect) => ({ type: "cost_gte", value, effect });
const atkUp = value => ({ type: "atk_up", value });
const vrangeUp = value => ({ type: "vrange_up", value });
const addTag = value => ({ type: "add_tag", value });

// ---- カード画像（assets/cards の map.json と圧縮済みデータURLから解決） ----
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

// ---- カード定義 ----
// "成長7(草)" のようなタグから成長効果を作る（属性名→キー変換）
const ATTR_KEY_BY_LABEL = {
  草: "grass", 虫: "bug", 機: "machine", 龍: "dragon", 壁: "wall",
  土: "earth", 晶: "crystal", 札: "trump", 欧: "eu", 召喚獣: "summon",
};
function growthFromTag(tag) {
  const m = /^成長(\d+)\(([^)]+)\)$/.exec(tag);
  if (!m) return null;
  const attrs = m[2].split(",").map(a => ATTR_KEY_BY_LABEL[a.trim()] || a.trim());
  return {
    trigger: "activate", action: "growth",
    filter: { attr: attrs.length === 1 ? attrs[0] : attrs },
    maxCost: Number(m[1]),
  };
}

function parseRange(r) {
  if (typeof r === "string" && r.startsWith("d")) {
    return { rangeType: "diamond", dRange: parseInt(r.slice(1)) || 1, hRange: 1, vRange: 1 };
  }
  const parts = String(r).split(".");
  return { rangeType: "rect", hRange: parseInt(parts[0]) || 1, vRange: parseInt(parts[1]) || 1 };
}

function card(id, name, cost, hp, atk, range, type, attr, extra = {}) {
  if (typeof extra === "string") extra = { tags: extra };
  const tags = typeof extra.tags === "string"
    ? extra.tags.split(/\s+/).filter(Boolean)
    : [...(extra.tags || [])];
  // 成長タグ（例 "成長7(草)"）が書いてあれば成長効果を自動で付ける
  let effect = extra.effect || null;
  if (!effect) {
    const growthTag = tags.find(t => t.startsWith("成長"));
    if (growthTag) effect = growthFromTag(growthTag);
  }
  // 成長効果があれば成長タグも自動で付ける（表示用）
  if (effect?.action === "growth" && !tags.some(t => t.startsWith("成長"))) {
    const attrs = (Array.isArray(effect.filter?.attr)
      ? effect.filter.attr : [effect.filter?.attr])
      .filter(Boolean).map(attrName).join(",");
    tags.push(`成長${effect.maxCost ?? 99}(${attrs})`);
  }
  const parsedRange = parseRange(range);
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
    effect,
    conditional: extra.conditional || null,
    targetType: extra.targetType || "none",
    tags,
    baseTags: [...tags],
    desc: autoDesc(effect, extra.conditional, extra.desc || ""),
    image: extra.image || imageFor(id, name),
  };
}

export const CORE_CARD = {
  id: "core", name: "コア", cost: 0, hp: 10, atk: 1,
  hRange: 1, vRange: 1, rangeType: "rect",
  type: TYPES.UNIT, attr: ATTRS.NONE,
  tags: [], desc: "", isCore: true,
};

// ============================================================================
// カード一覧（ID帯ごとにテーマ分け）
//   card(ID, "名前", コスト, HP, 攻撃, "射程", "種類", "属性", 追加)
// ============================================================================
export const INITIAL_CARDS = [
  // ── 無属性ユニット（101〜114）──
  card(101, "ソルジャー", 2, 1, 2, "1.1", "unit", "none"),
  card(102, "シールドガード", 2, 3, 1, "1.1", "unit", "none"),
  card(103, "アーチャー", 2, 1, 1, "d2", "unit", "none"),
  card(104, "アサシン", 3, 1, 4, "1.1", "unit", "none"),
  card(105, "ランサー", 4, 4, 2, "1.2", "unit", "none"),
  card(106, "メイジ", 4, 1, 2, "3.2", "unit", "none"),
  card(107, "ヘビーアーマー", 7, 8, 2, "1.1", "unit", "none", "タンク"),
  card(108, "バスティオン", 14, 10, 4, "1.2", "tank", "none", "タンク"),
  card(109, "スナイパー", 8, 1, 4, "d3", "unit", "none"),
  card(110, "バーサーカー", 3, 2, 2, "1.1", "unit", "none", "跳躍"),
  card(111, "バリスタ", 9, 5, 3, "3.2", "unit", "none"),
  card(112, "やぐら", 8, 3, 2, "d3", "facility", "none"),
  card(113, "カカシ", 1, 1, 0, "1.1", "tank", "none", "タンク"),
  card(114, "柵", 1, 3, 0, "1.1", "facility", "none"),

  // ── 日本（1101〜1105）──
  card(1101, "侍", 3, 2, 2, "1.1", "unit", "none", "速攻"),
  card(1102, "小次郎", 8, 5, 2, "3.1", "unit", "none", "2回行動"),
  card(1103, "忍者", 8, 2, 3, "3.1", "unit", "none", "速攻"),
  card(1104, "火縄銃", 8, 3, 4, "1.3", "unit", "none", "速攻 反動"),
  card(1105, "狐", 9, 7, 1, "3.3", "unit", "none", "速攻 2回行動"),

  // ── 施設（151〜152）──
  card(151, "太陽光発電機", 6, 5, 0, "1.1", "facility", "none",
    { effect: eff("turn_start", "gain_cost", { amount: 1 }), desc: "ターン開始時コスト+1" }),
  card(152, "鍛冶場", 6, 6, 0, "1.1", "facility", "none",
    { effect: eff("passive", "forge_adj"), desc: "隣接するユニットのATK+1" }),

  // ── 魔法少女（201〜204、crystal）── 条件の説明文は自動
  card(201, "魔法少女ルビー", 4, 3, 1, "1.2", "unit", "crystal",
    { conditional: costAtLeast(6, atkUp(2)) }),
  card(202, "魔法少女サファイア", 4, 1, 2, "3.1", "unit", "crystal",
    { conditional: costAtLeast(4, vrangeUp(1)) }),
  card(203, "魔法少女エメラルド", 6, 4, 2, "d3", "unit", "crystal",
    { conditional: costAtLeast(6, addTag("2回行動")) }),
  card(204, "魔法少女ダイヤモンド", 5, 4, 4, "1.1", "unit", "crystal",
    { conditional: costAtLeast(8, addTag("タンク")) }),

  // ── スペル（2001〜2009）──
  card(2001, "乾電池", 0, 0, 0, "1.1", "spell", "none",
    { effect: eff("activate", "gain_cost", { target: "self", amount: 1 }), desc: "1コスト獲得" }),
  card(2002, "鉛蓄電池", 3, 0, 0, "1.1", "spell", "none",
    { effect: eff("activate", "gain_cost", { target: "self", amount: 5 }), desc: "5コスト獲得" }),
  card(2003, "加速", 3, 0, 0, "1.1", "spell", "none",
    { effect: eff("activate", "draw", { target: "self", amount: 3 }), desc: "3枚ドロー" }),
  card(2004, "薬草", 2, 0, 0, "1.1", "spell", "none",
    { effect: eff("activate", "heal", { target: "select_ally", amount: 3 }),
      targetType: "ally", desc: "味方1体HP+3回復" }),
  card(2005, "投石", 1, 0, 0, "1.1", "spell", "none",
    { effect: eff("activate", "damage", { target: "random_enemy", amount: 1 }),
      desc: "ランダムな敵に1ダメージ" }),
  card(2006, "アロー", 2, 0, 0, "1.1", "spell", "none",
    { effect: eff("activate", "damage", { target: "select_enemy_noncore", amount: 1 }),
      targetType: "enemy_noncore", desc: "敵プレイヤー以外に1ダメージ" }),
  card(2007, "スナイプ", 2, 0, 0, "1.1", "spell", "none",
    { effect: eff("activate", "damage", { target: "enemy_core", amount: 1 }),
      desc: "敵プレイヤーに1ダメージ" }),
  card(2008, "落雷の書", 6, 0, 0, "1.1", "spell", "none",
    { effect: eff("activate", "damage", { target: "select_enemy", amount: 3 }),
      targetType: "enemy", desc: "敵1体に3ダメージ" }),
  card(2009, "咆哮", 7, 0, 0, "1.1", "spell", "none",
    { effect: eff("activate", "stun", { target: "all_enemy_front" }),
      desc: "相手前列全体をスタン（行動不可）" }),

  // ── 魔法（2101〜）──
  card(2101, "爆炎", 5, 0, 0, "1.1", "magic", "none",
    { effect: eff("activate", "damage", { target: "all_enemy_front", amount: 1 }),
      desc: "敵前列全体に1ダメージ" }),

  // ── 機械（1201〜1208）──
  card(1201, "ルンバ", 1, 1, 0, "1.1", "unit", "machine",
    { tags: "オーバークロック", desc: "発動で追加行動。ターン終了時に破壊" }),
  card(1202, "銃撃ドローン", 3, 1, 1, "d2", "unit", "machine",
    { tags: "オーバークロック", desc: "発動で追加行動。ターン終了時に破壊" }),
  card(1203, "電脳侍", 7, 6, 1, "3.1", "unit", "none",
    { tags: "2回行動 オーバークロック", desc: "発動で追加行動。ターン終了時に破壊" }),
  card(1204, "工場", 9, 8, 0, "1.1", "facility", "none",
    { effect: eff("passive", "cost_minus_attr", { filter: { attr: "machine" }, amount: 1 }),
      desc: "場にいる間機械属性の召喚コスト-1" }),
  card(1205, "機械龍", 16, 10, 1, "d2", "unit", "machine",
    { effect: eff("link_machine", "atk_up", { target: "self", amount: 1 }),
      desc: "機械属リンク時ATK+1" }),
  card(1206, "大型採掘機", 11, 9, 0, "1.1", "facility", "machine",
    { effect: eff("link_machine", "gain_cost", { target: "self", amount: 1 }),
      desc: "機械属リンク時コスト+1" }),
  card(1207, "タレット", 7, 3, 1, "1.1", "facility", "machine",
    { effect: eff("link_machine", "damage", { target: "enemy_front_col", amount: 1 }),
      desc: "機械属リンク時前列に1ダメージ" }),
  card(1208, "冷却器", 4, 0, 0, "1.1", "spell", "machine",
    { effect: eff("activate", "unrotate", { target: "select_ally" }),
      targetType: "ally_machine", desc: "機械属1体を行動可能にする" }),

  // ── 龍（1401〜1405）──
  card(1401, "幼龍", 5, 3, 1, "1.1", "unit", "dragon",
    { effect: eff("passive", "cost_minus_attr",
        { filter: { attr: "dragon" }, amount: 1, maxStack: 3 }),
      desc: "場にいる間龍属性の召喚コスト-1（最大3体まで重なる）" }),
  card(1402, "龍", 8, 6, 3, "d2", "unit", "dragon"),
  card(1403, "骨龍", 19, 9, 6, "d2", "unit", ["undead", "dragon"],
    { effect: eff("passive", "cost_minus_by_grave", { filter: { attr: "dragon" } }),
      desc: "墓地の龍属性の数コスト-1" }),
  card(1404, "龍王", 17, 15, 3, "3.2", "unit", "dragon",
    { effect: eff("passive", "atk_plus_by_field", { filter: { attr: "dragon" }, amount: 1 }),
      desc: "場の龍属性1体につきATK+1（自身を含む）" }),
  card(1405, "土龍", 16, 13, 0, "1.1", "unit", ["earth", "dragon"],
    { effect: eff("active", "damage_multi", { amount: 3, times: 3, consumesAction: true }),
      desc: "スキル：ランダムな敵を3回選び、選ばれた回数×3ダメージ（1ターン1回・行動消費）" }),

  // ── 壁（1501〜1502）──
  card(1501, "土壁", 2, 3, 0, "1.1", "facility", "wall", { tags: "施設", desc: "安い壁" }),
  card(1502, "岩壁", 5, 6, 0, "1.1", "facility", "wall", { tags: "施設", desc: "硬い壁" }),

  // ── 土（1503〜1507）──
  card(1503, "ゴーレム", 6, 3, 2, "1.1", "unit", "earth",
    { effect: eff("passive", "cost_minus_attr", { filter: { attr: "wall" }, amount: 1 }),
      desc: "場にいる間壁属性の召喚コスト-1" }),
  card(1504, "キングゴーレム", 9, 5, 3, "3.1", "unit", "earth",
    { effect: eff("passive", "cost_minus_attr", { filter: { attr: "wall" }, amount: 2 }),
      desc: "場にいる間壁属性の召喚コスト-2" }),
  card(1505, "マッドゴーレム", 3, 3, 2, "1.1", "unit", "earth",
    { effect: eff("on_summon", "swap", { target: "adj_wall" }),
      desc: "召喚時隣接する壁属性と位置を入れ替え" }),
  card(1506, "サンドゴーレム", 3, 1, 1, "1.1", "unit", "earth",
    { effect: eff("activate", "swap_self", { target: "select_ally_wall" }),
      targetType: "ally_wall", desc: "場の壁属性と位置を入れ替え" }),
  card(1507, "マグネットゴーレム", 3, 3, 1, "1.1", "unit", "earth",
    { effect: eff("passive", "magnet"), tags: "磁力",
      desc: "ランダム効果の対象を自身に向ける" }),

  // ── トランプ（1001〜1011）──
  card(1001, "スペードのA", 1, 1, 1, "1.1", "unit", "trump",
    { conditional: costAtLeast(10, atkUp(10)) }),
  card(1002, "スペードの2", 2, 1, 1, "1.1", "unit", "trump", "2回行動 反動"),
  card(1003, "スペードの3", 3, 1, 1, "1.1", "unit", "trump",
    { effect: eff("passive", "cost_minus_attr", { filter: { attr: "trump" }, amount: 1 }),
      desc: "トランプ属性の召喚コスト-1" }),
  card(1004, "スペードの4", 4, 2, 2, "1.4", "unit", "trump"),
  card(1005, "スペードの5", 5, 3, 2, "5.1", "unit", "trump"),
  card(1006, "スペードの6", 6, 7, 2, "1.1", "unit", "none", "タンク"),
  card(1007, "スペードの7", 7, 1, 1, "1.1", "unit", ["trump", "7"],
    { conditional: row("7", 3, atkUp(7)) }),
  card(1008, "スペードの8", 8, 5, 3, "1.1", "unit", "trump", "速攻"),
  card(1011, "スペードのJ", 11, 1, 11, "1.1", "unit", "trump"),

  // ── ヨーロッパ（1301〜1305）── 条件の説明文は自動
  card(1301, "盾兵", 4, 5, 1, "1.1", "unit", "eu",
    { conditional: row("eu", 3, addTag("タンク")) }),
  card(1302, "弓兵", 4, 2, 2, "1.2", "unit", "eu",
    { conditional: row("eu", 3, vrangeUp(1)) }),
  card(1303, "槍兵", 6, 3, 2, "1.2", "unit", "eu",
    { conditional: col("eu", 2, atkUp(2)) }),
  card(1304, "カタパルト", 12, 5, 4, "3.2", "unit", "eu",
    { tags: "反動", conditional: col("eu", 3, vrangeUp(2)) }),
  card(1305, "チャリオット", 17, 9, 2, "1.1", "unit", ["eu", "Arcana"],
    { tags: "2回行動", conditional: col("eu", 3, atkUp(2)) }),

  // ── 草施設・成長（3201〜3207）── 成長タグだけで効果と説明文が付く
  card(3201, "地衣類", 0, 1, 0, "1.1", "facility", "grass", "成長3(草,虫)"),
  card(3202, "草本", 1, 2, 0, "1.1", "facility", "grass", "成長4(草,虫)"),
  card(3203, "低木林", 4, 2, 0, "1.1", "facility", "grass", "成長7(草)"),
  card(3204, "陽樹林", 7, 3, 0, "1.1", "facility", "grass", "成長10(草)"),
  card(3205, "混合林", 8, 4, 0, "1.1", "facility", "grass", "成長11(草)"),
  card(3206, "陰樹林", 10, 5, 0, "1.1", "facility", "grass", "成長13(草)"),
  card(3207, "極相樹", 12, 6, 0, "1.1", "facility", "grass", "成長15(草)"),

  // ── 虫・草ユニット（3100〜3107）──
  card(3100, "アリ", 1, 1, 1, "1.1", "unit", "bug"),
  card(3101, "シダンゴ虫", 3, 4, 1, "1.1", "unit", "bug"),
  card(3102, "羽葉蝶", 4, 1, 2, "3.1", "unit", "bug", "跳躍"),
  card(3103, "点灯虫", 6, 1, 3, "d2", "unit", "bug", "タンク"),
  card(3104, "食虫木", 5, 3, 2, "1.1", "unit", "grass",
    { effect: eff("on_attack", "heal", { target: "self", amount: "damage_dealt" }),
      desc: "攻撃時与ダメージ分HP回復" }),
  card(3105, "ボムツリー", 7, 6, 2, "3.1", "unit", "grass",
    { effect: eff("on_death", "damage", { target: "adj_all", amount: 1 }),
      desc: "破壊時隣接する全カードに1ダメージ" }),
  card(3106, "自然龍", 14, 13, 2, "d3", "unit", "grass",
    { effect: eff("passive", "cost_minus_attr", { filter: { attr: "grass" }, amount: 1 }),
      desc: "草属性の召喚コスト-1" }),
  card(3107, "世界樹", 15, 15, 0, "1.1", "facility", "grass",
    { effect: eff("passive", "cost_minus_attr", { filter: { attr: "grass" }, amount: 2 }),
      desc: "草属性の召喚コスト-2" }),

  // ── 草魔法（3301）──
  card(3301, "大自然の循環", 12, 0, 0, "1.1", "magic", "grass",
    { effect: eff("activate", "recycle", { target: "grave", filter: { attr: "grass" } }),
      desc: "墓地の草属性を全てデッキに戻す" }),

  // ── 召喚（4100〜4101）──
  card(4100, "小型召喚陣", 3, 3, 0, "1.1", "facility", "summoner", "成長99(召喚獣)"),
  card(4101, "キマイラ", 99, 8, 3, "3.1", "unit", "summon"),

  // ── 特殊（9001）──
  card(9001, "モノリス", 11, 11, 0, "1.1", "facility", "none",
    { effect: eff("on_summon", "draw_all", { both: true }),
      desc: "召喚時お互いのプレイヤーは山札を全て引く" }),
];
