// ============ 陰陽モード / 凍結（氷） ============
// 陰陽: カード定義 extra.modes = {
//   trigger: "turn_start" | "on_damage" | "on_attack",  // 切替条件
//   start: "yin" | "yang",                              // 出た時のモード（既定 yin）
//   yin:     { hp, atk, range:"1.1"|"d2", tags:[], suffix:"（陰）", image:null },
//   yang:    { hp, atk, range, tags, suffix:"（陽）", image },
//   harmony: { hp, atk, range, tags, suffix:"（調和）", image }, // 省略時は両モードの大きい方＋タグ合体
// }
// 調和: 自分の場に陰モードと陽モードの陰陽ユニットが両方いると、その全員が調和モードになる。
//       条件が崩れると元のモード（陰/陽）に戻る。凍結中は調和の条件にも対象にもならない。
// HP: モード切替時は受けたダメージを引き継ぐ（現在HP = 新最大HP - 受けたダメージ、最低1）。
//
// 凍結（氷）: frozenTurns = あと何回、所有者のターンを休むか。
//   凍結中は施設扱い: 移動・攻撃・スキル・能動/ターン開始/リンク/常在効果が使えない。
//   コアと施設には効かない。所有者のターン開始時に1回分を消費してそのターンは行動不可。

export const isFrozen = u => !!u && ((u.frozenTurns || 0) > 0 || !!u.frozenThisTurn);
export const frozenRemaining = u =>
  Math.max(0, (u?.frozenTurns || 0) + (u?.frozenThisTurn ? 1 : 0));

function parseRange(r) {
  if (typeof r === "string" && r.startsWith("d"))
    return { rangeType: "diamond", dRange: parseInt(r.slice(1)) || 1, hRange: 1, vRange: 1 };
  const p = String(r || "1.1").split(".");
  return { rangeType: "rect", hRange: parseInt(p[0]) || 1, vRange: parseInt(p[1]) || 1, dRange: 1 };
}

const MODE_LABEL = { yin: "陰", yang: "陽", harmony: "調和" };
export const modeLabel = u => (u?.modes ? MODE_LABEL[u.harmony ? "harmony" : u.mode] || "" : "");

function harmonyDef(modes) {
  if (modes.harmony) return modes.harmony;
  const a = modes.yin || {}, b = modes.yang || {};
  return {
    hp: Math.max(a.hp || 1, b.hp || 1),
    atk: Math.max(a.atk || 0, b.atk || 0),
    range: (a.atk || 0) >= (b.atk || 0) ? a.range : b.range,
    tags: [...new Set([...(a.tags || []), ...(b.tags || [])])],
    suffix: "（調和）",
  };
}

// モードのステータスをユニットへ適用する（ダメージ引き継ぎ）
export function applyModeStats(unit, modeKey) {
  const def = modeKey === "harmony" ? harmonyDef(unit.modes) : unit.modes?.[modeKey];
  if (!def) return unit;
  const damage = Math.max(0, (unit.maxHp || def.hp) - (unit.hp ?? def.hp));
  unit.maxHp = def.hp;
  unit.hp = Math.max(1, def.hp - damage);
  unit.baseAtk = def.atk;
  unit.atk = def.atk + (unit.atkTempUp || 0);
  const r = parseRange(def.range);
  unit.rangeType = r.rangeType; unit.hRange = r.hRange;
  unit.vRange = r.vRange; unit.baseVRange = r.vRange; unit.dRange = r.dRange;
  unit.baseTags = [...(def.tags || [])];
  unit.tags = [...unit.baseTags];
  unit.name = (unit.baseName || unit.name) + (def.suffix ?? `（${MODE_LABEL[modeKey]}）`);
  unit.image = def.image || unit.baseImage || null;
  unit.mode = modeKey === "harmony" ? unit.mode : modeKey;
  unit.harmony = modeKey === "harmony";
  return unit;
}

// 陰⇔陽を反転する。調和中は裏側のモードだけ反転し、表示は調和のまま。
export function flipMode(unit, log) {
  if (!unit?.modes || isFrozen(unit)) return false;
  unit.mode = unit.mode === "yang" ? "yin" : "yang";
  if (!unit.harmony) applyModeStats(unit, unit.mode);
  if (log) log.push(`${unit.baseName || unit.name}が${MODE_LABEL[unit.mode]}モードに切り替わった`);
  return true;
}

// 調和の成立/解除を盤面全体で再判定する（applyConditionals から呼ぶ）
export function updateHarmony(state) {
  for (const side of ["blue", "red"]) {
    const units = (state.board[side] || []).flat().filter(u => u?.modes && !isFrozen(u));
    const hasYin = units.some(u => u.mode === "yin");
    const hasYang = units.some(u => u.mode === "yang");
    const active = hasYin && hasYang;
    for (const u of (state.board[side] || []).flat()) {
      if (!u?.modes) continue;
      const want = active && !isFrozen(u);
      if (want && !u.harmony) applyModeStats(u, "harmony");
      else if (!want && u.harmony) applyModeStats(u, u.mode || "yin");
    }
  }
  return state;
}

// 凍結させる。コア・施設には効かない。既に凍結中なら残りターンの大きい方を取る。
export function freezeUnit(unit, turns, log) {
  if (!unit || unit.isCore || unit.type === "facility" || unit.isFacility) return false;
  const n = Math.max(1, turns || 1);
  unit.frozenTurns = Math.max(unit.frozenTurns || 0, n);
  unit.acted = true;
  unit.rotateDeg = -90;
  if (log) log.push(`${unit.name}が凍結した（${unit.frozenTurns}ターン施設化）`);
  return true;
}
