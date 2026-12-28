// ============ 陰陽モード / 凍結（氷） ============
// 陰陽: モードは所有者の所持コストで決まる。奇数=陰 / 偶数=陽（0は陽）。
//   コストが変わるたびに再判定する（applyConditionals 経由）。
//   カード定義 extra.modes = {
//     yin:     { atk, range:"1.1"|"d2", tags:[], suffix:"（陰）", image:null },
//     yang:    { atk, range, tags, suffix:"（陽）", image },
//     harmony: { atk, range, tags, suffix:"（調和）", image }, // 省略時は両モードの大きい方＋タグ合体
//   }
//   最大HPはどのモードでも同じ（カードのHP）。切替で現在HPは変わらない。
// 調和: 自動では発動しない。カード効果（action:"harmony"）でのみ調和モードになる。
//   持続は「使ったターンと、その次の相手のターンまで」。
//   state.turn は手番ごとに+1されるので、発動ターンTなら期限は T+1。
//   期限を過ぎたら（所有者の次のターン開始時）コスト奇偶の通常モードに戻る。
//   持続中はコスト奇偶が変わっても解除されない。
//
// 凍結（氷）: 相手ユニットを永久に施設にする。変わるのは種類だけ:
//   移動できない（施設扱い）。攻撃・スキル・常在効果はそのまま使える。解凍なし。
//   コアと既に施設のものには効かない。

export const isFrozen = u => !!u?.frozen;

function parseRange(r) {
  if (typeof r === "string" && r.startsWith("d"))
    return { rangeType: "diamond", dRange: parseInt(r.slice(1)) || 1, hRange: 1, vRange: 1 };
  const p = String(r || "1.1").split(".");
  return { rangeType: "rect", hRange: parseInt(p[0]) || 1, vRange: parseInt(p[1]) || 1, dRange: 1 };
}

const MODE_LABEL = { yin: "陰", yang: "陽", harmony: "調和" };
export const modeLabel = u => (u?.modes ? MODE_LABEL[u.harmony ? "harmony" : u.mode] || "" : "");
export const modeForCost = cost => ((cost || 0) % 2 !== 0 ? "yin" : "yang");

function harmonyDef(modes) {
  if (modes.harmony) return modes.harmony;
  const a = modes.yin || {}, b = modes.yang || {};
  return {
    atk: Math.max(a.atk || 0, b.atk || 0),
    range: (a.atk || 0) >= (b.atk || 0) ? a.range : b.range,
    tags: [...new Set([...(a.tags || []), ...(b.tags || [])])],
    suffix: "（調和）",
  };
}

// モードのステータスを適用（最大HP・現在HPは変えない）
export function applyModeStats(unit, modeKey) {
  const def = modeKey === "harmony" ? harmonyDef(unit.modes) : unit.modes?.[modeKey];
  if (!def) return unit;
  unit.baseAtk = def.atk;
  unit.atk = def.atk + (unit.atkTempUp || 0);
  const r = parseRange(def.range);
  unit.rangeType = r.rangeType; unit.hRange = r.hRange;
  unit.vRange = r.vRange; unit.baseVRange = r.vRange; unit.dRange = r.dRange;
  unit.baseTags = [...(def.tags || [])];
  unit.tags = [...unit.baseTags];
  unit.name = (unit.baseName || unit.name) + (def.suffix ?? `（${MODE_LABEL[modeKey]}）`);
  unit.image = def.image || unit.baseImage || null;
  if (modeKey !== "harmony") unit.mode = modeKey;
  unit.harmony = modeKey === "harmony";
  return unit;
}

// コスト奇偶でモードを再判定する（applyConditionals から呼ぶ）。
// 調和中は期限（harmonyUntilTurn）まで奇偶に関係なく維持し、
// 期限を過ぎたら調和が解けて通常判定に戻る。
export function updateModes(state) {
  for (const side of ["blue", "red"]) {
    const cost = side === "blue" ? state.playerCost : state.aiCost;
    const parity = Math.abs(cost || 0) % 2;
    for (const u of (state.board[side] || []).flat()) {
      if (!u?.modes) continue;
      if (u.harmony) {
        if ((state.turn || 1) <= (u.harmonyUntilTurn ?? -1)) continue;
        u.harmony = false; // 期限切れ→通常判定へ
        u.harmonyUntilTurn = null;
      }
      const want = parity === 1 ? "yin" : "yang";
      if (u.mode !== want || u.harmony) applyModeStats(u, want);
      else u.mode = want;
    }
  }
  return state;
}

// 効果で調和モードにする（使ったターン＋次の相手のターンまで持続）
// turn は発動時点の state.turn。再発動したら期限は上書き（延長）される。
export function applyHarmony(unit, turn, log) {
  if (!unit?.modes) return false;
  unit.harmonyUntilTurn = (turn || 1) + 1;
  applyModeStats(unit, "harmony");
  if (log) log.push(`${unit.baseName || unit.name}が調和モードになった`);
  return true;
}

// 凍結: 永久に施設化する。攻撃・スキルはそのまま。コア・施設には効かない。
export function freezeUnit(unit, log) {
  if (!unit || unit.isCore || unit.type === "facility" || unit.isFacility) return false;
  unit.type = "facility";
  unit.isFacility = true;
  unit.frozen = true;
  if (log) log.push(`${unit.name}が凍結して施設になった`);
  return true;
}
