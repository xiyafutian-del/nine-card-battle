// ============ ガチャの回数制限 ============
// 無料ガチャは8時間に1回。広告視聴で追加で1回引ける（無料枠のタイマーは進めない）。
// 保存先は localStorage のみ（サーバー側の管理は無いため、端末の時刻変更や
// ストレージ削除で回避できる点は既知の制限。スキンは見た目だけなので許容する）。

export const GACHA_INTERVAL_MS = 8 * 60 * 60 * 1000;
const LAST_FREE_GACHA_KEY = "nine-card-last-free-gacha-at";

export function getLastFreeGachaAt() {
  try {
    const v = Number(localStorage.getItem(LAST_FREE_GACHA_KEY));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

// 無料ガチャが次に引けるまでの残りミリ秒（0なら今引ける）
export function msUntilFreeGacha(now = Date.now()) {
  const last = getLastFreeGachaAt();
  if (!last) return 0;
  return Math.max(0, last + GACHA_INTERVAL_MS - now);
}

export function canFreeGacha(now = Date.now()) {
  return msUntilFreeGacha(now) === 0;
}

export function recordFreeGacha(now = Date.now()) {
  try {
    localStorage.setItem(LAST_FREE_GACHA_KEY, String(now));
  } catch {
    // 保存できなくてもガチャ自体は成立させる
  }
}

// 残り時間を「7:59:59」形式に
export function formatCountdown(ms) {
  const totalSec = Math.ceil(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return `${h}:${pad(m)}:${pad(s)}`;
}

// 広告SDK接続用フック。
// 実広告（AdMob / AdSense H5 Games Ads 等）を入れる場合は、
//   window.NineCardAds = { showRewarded: async () => true/false }
// を用意すればそちらが使われる。未接続の間は null を返し、
// 画面側のプレースホルダー表示（カウントダウン）にフォールバックする。
export async function showRewardedAd() {
  const hook = typeof window !== "undefined" ? window.NineCardAds : null;
  if (hook && typeof hook.showRewarded === "function") {
    try {
      return (await hook.showRewarded()) === true;
    } catch {
      return false;
    }
  }
  return null; // 実広告未接続
}
