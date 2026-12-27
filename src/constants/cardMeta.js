import { ATTR_LABELS } from './index.js';

// ============ カードID体系（2026-12-26整理） ============
//  101-114 無属性基本 / 151-152 施設 / 201-204 魔法少女(crystal)
//  1001-1011 トランプ / 1101-1105 日本 / 1201-1208 機械 / 1301-1305 ヨーロッパ
//  1401-1405 龍 / 1501-1507 壁・土 / 2001-2009 スペル / 2101- 魔法
//  3100-3107 虫・草ユニット / 3201-3207 草施設(成長) / 3301- 草魔法
//  4100-4101 召喚 / 5101- 陰陽 / 5201- 氷 / 5301-5312 12星座 / 9001- 特殊
// 旧IDで保存されたデッキ等は ID_MIGRATION で読み替えする。
export const ID_MIGRATION = {
  "1":101,"2":102,"3":103,"4":104,"5":105,"6":106,"8":107,"14":108,"9":109,
  "1121":110,"11":111,"19":112,"13":113,"18":114,"1109":1105,"16":151,"17":152,
  "120":2001,"121":2002,"22":2003,"23":2004,"24":2005,"25":2006,"26":2007,
  "21":2008,"59":2009,"27":2101,"1210":1204,"29":1205,"30":1206,"31":1207,
  "63":1208,"34":1401,"12":1402,"32":1403,"33":1404,"44":1405,"36":1501,
  "37":1502,"38":1503,"42":1504,"40":1505,"41":1506,"43":1507,"45":3201,
  "46":3202,"47":3203,"48":3204,"49":3205,"50":3206,"51":3207,"54":3104,
  "56":3105,"57":3106,"3120":3107,"58":3301,"65":9001,
};
export const migrateCardId = id => ID_MIGRATION[String(id)] ?? id;
// 保存デッキ（counts / overlays のキー）を新IDへ読み替える
export function migrateDeckIds(deck) {
  if (!deck || typeof deck !== "object") return deck;
  const remap = obj => {
    if (!obj || typeof obj !== "object") return obj;
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      const nk = String(migrateCardId(k));
      out[nk] = typeof v === "number" ? (out[nk] || 0) + v : (out[nk] ?? v);
    }
    return out;
  };
  return { ...deck, counts: remap(deck.counts), overlays: remap(deck.overlays) };
}

export const attrName = a => ATTR_LABELS[a] || a;
const condEffectText = e => {
  if (!e) return "";
  if (e.type === "atk_up") return `攻撃+${e.value}`;
  if (e.type === "vrange_up") return `縦射程+${e.value}`;
  if (e.type === "hp_up") return `HP+${e.value}`;
  if (e.type === "add_tag" || e.type === "tag_add") return e.value;
  return "";
};

// 成長・行/列効果は、タグ/効果を設定したら説明文を自動で追加する
// （desc に既に書いてあれば重複させない）
export function autoDesc(effect, conditional, desc = "") {
  const parts = desc ? [desc] : [];
  if (effect?.action === "growth") {
    const attrs = (Array.isArray(effect.filter?.attr) ? effect.filter.attr : [effect.filter?.attr])
      .filter(Boolean).map(attrName).join("・");
    const text = `手札の${attrs}属性コスト${effect.maxCost ?? 99}以下を召喚`;
    if (!desc.includes("を召喚")) parts.push(text);
  }
  if (effect?.action === "freeze" && !desc.includes("凍結")) {
    parts.push(`敵1体を${effect.amount || 1}ターン凍結（施設化）`);
  }
  const conds = Array.isArray(conditional) ? conditional : conditional ? [conditional] : [];
  for (const c of conds) {
    const cond = c?.condition || c;
    if (cond?.type !== "row_attr" && cond?.type !== "col_attr") continue;
    const where = cond.type === "row_attr" ? "同行" : "同列";
    if (desc.includes(where)) continue;
    const text = `${where}に${attrName(cond.value)}属性${cond.count || 1}体で${condEffectText(c.effect)}`;
    if (condEffectText(c.effect)) parts.push(text);
  }
  return parts.join("。");
}
