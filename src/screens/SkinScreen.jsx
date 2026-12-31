import { useState, useEffect, useRef } from 'react';
import { rollGacha, GACHA_TYPES } from '../skins/skinGacha.js';
import { getOwnedSkins, addSkin, getSkinName } from '../skins/skinManager.js';
import { SkinPreview } from '../components/SkinFrame.jsx';
import {
  msUntilFreeGacha, recordFreeGacha, formatCountdown, showRewardedAd,
} from '../skins/gachaCooldown.js';

// 実広告未接続時のプレースホルダー表示秒数
const AD_PLACEHOLDER_SEC = 5;

export function SkinScreen({ onBack }) {
  const [ownedSkins, setOwnedSkins] = useState([]);
  const [lastResult, setLastResult] = useState(null);
  const [gachaType, setGachaType] = useState(GACHA_TYPES.METAL);
  const [filterType, setFilterType] = useState("all");
  const [busy, setBusy] = useState(false);
  const [remainMs, setRemainMs] = useState(() => msUntilFreeGacha());
  const [adSecLeft, setAdSecLeft] = useState(null); // null=広告非表示
  const adTimerRef = useRef(null);

  useEffect(() => {
    setOwnedSkins(getOwnedSkins());
  }, []);

  // 無料枠の残り時間を1秒ごとに更新
  useEffect(() => {
    setRemainMs(msUntilFreeGacha());
    const t = setInterval(() => setRemainMs(msUntilFreeGacha()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => () => clearInterval(adTimerRef.current), []);

  function doGacha() {
    setBusy(true);
    setTimeout(() => {
      const result = rollGacha(gachaType);
      const newSkin = addSkin(result);
      setLastResult(newSkin);
      setOwnedSkins(getOwnedSkins());
      setBusy(false);
    }, 30);
  }

  // 無料ガチャ（8時間に1回）
  function handleFreeGacha() {
    if (busy || msUntilFreeGacha() > 0) return;
    recordFreeGacha();
    setRemainMs(msUntilFreeGacha());
    doGacha();
  }

  // 広告視聴で追加1回（無料枠のタイマーは進めない）
  async function handleAdGacha() {
    if (busy || adSecLeft !== null) return;
    const rewarded = await showRewardedAd();
    if (rewarded === true) { doGacha(); return; }
    if (rewarded === false) return; // 実広告で報酬条件を満たさなかった
    // 実広告未接続: プレースホルダーを表示してカウントダウン後に報酬
    setAdSecLeft(AD_PLACEHOLDER_SEC);
    adTimerRef.current = setInterval(() => {
      setAdSecLeft((s) => {
        if (s === null) return null;
        if (s <= 1) {
          clearInterval(adTimerRef.current);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  }

  function claimAdReward() {
    setAdSecLeft(null);
    doGacha();
  }

  const filtered = ownedSkins.filter(s => {
    if (filterType === "all") return true;
    return s.type === filterType;
  });

  return (
    <div className="min-h-screen bg-white text-black px-3 py-4">
      <div className="max-w-sm mx-auto">
        <div className="flex items-center justify-between mb-3">
          <button onClick={onBack} className="text-black text-sm">← ロビー</button>
          <h2 className="font-bold tracking-widest">フレームスキン</h2>
          <div className="text-xs text-gray-500">{ownedSkins.length}個所持</div>
        </div>

        {/* ガチャ */}
        <div className="border border-black p-3 mb-3">
          <div className="text-xs font-bold mb-2">ガチャ</div>

          {/* ガチャ種類選択 */}
          <div className="flex gap-2 mb-3">
            <button
              onClick={() => setGachaType(GACHA_TYPES.METAL)}
              className={`flex-1 py-2 border text-xs font-bold ${gachaType === GACHA_TYPES.METAL ? "border-black bg-gray-100" : "border-gray-300"}`}
            >
              金属ガチャ
              <div className="text-gray-500 font-normal" style={{fontSize:"0.5rem"}}>
                鉄・銅・銀・金・白金・隕鉄・オリハルコン
              </div>
            </button>
            <button
              onClick={() => setGachaType(GACHA_TYPES.GEM)}
              className={`flex-1 py-2 border text-xs font-bold ${gachaType === GACHA_TYPES.GEM ? "border-black bg-gray-100" : "border-gray-300"}`}
            >
              宝石ガチャ
              <div className="text-gray-500 font-normal" style={{fontSize:"0.5rem"}}>
                アメジスト・エメラルド・ルビー・サファイア・ダイヤ
              </div>
            </button>
          </div>

          {/* ガチャボタン: 無料は8時間に1回、広告視聴で追加1回 */}
          <button
            onClick={handleFreeGacha}
            disabled={busy || remainMs > 0}
            className="w-full bg-black text-white font-bold py-2 text-sm disabled:opacity-40"
          >
            {busy
              ? "生成中…"
              : remainMs > 0
                ? `無料ガチャ 次回まで ${formatCountdown(remainMs)}`
                : "1回引く（無料・8時間に1回）"}
          </button>
          <button
            onClick={handleAdGacha}
            disabled={busy || adSecLeft !== null}
            className="w-full mt-2 bg-white border border-black font-bold py-2 text-sm disabled:opacity-40"
          >
            広告を見て1回引く
          </button>

          {/* ガチャ結果 */}
          {lastResult && (
            <div className="mt-3 flex items-center gap-3 border border-black p-2">
              <SkinPreview skin={lastResult} w={32} h={46}/>
              <div>
                <div className="text-xs font-bold">{getSkinName(lastResult)}を入手！</div>
              </div>
            </div>
          )}
        </div>

        {/* 所持スキン一覧 */}
        <div className="border border-black p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs font-bold">所持スキン</div>
            <div className="flex gap-1">
              {["all", "metal", "gem"].map(t => (
                <button
                  key={t}
                  onClick={() => setFilterType(t)}
                  className={`text-xs px-2 py-0.5 border ${filterType===t?"border-black bg-gray-100":"border-gray-300"}`}
                >
                  {t === "all" ? "全て" : t === "metal" ? "金属" : "宝石"}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 && (
            <div className="text-xs text-gray-400 text-center py-4">
              スキンを所持していません
            </div>
          )}

          <div className="grid gap-2" style={{gridTemplateColumns:"repeat(4,1fr)"}}>
            {filtered.map(skin => (
              <div key={skin.instanceId} className="flex flex-col justify-center items-center gap-0.5">
                <SkinPreview skin={skin} w={36} h={52}/>
                <span className="text-center truncate w-full" style={{ fontSize: "0.55rem" }}>{getSkinName(skin)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 広告プレースホルダー（実広告SDK未接続。接続時は gachaCooldown.js の
          window.NineCardAds.showRewarded フック経由で実広告が表示される） */}
      {adSecLeft !== null && (
        <div
          className="fixed inset-0 flex items-center justify-center px-4"
          style={{ background: "rgba(0,0,0,0.72)", zIndex: 50 }}
        >
          <div className="bg-white text-black w-full max-w-sm border border-black p-4 text-center">
            <div className="text-xs text-gray-500 mb-1">広告</div>
            <div className="font-bold py-8 border border-gray-300 mb-3">
              広告表示中（プレースホルダー）
              <div className="text-xs text-gray-500 font-normal mt-1">
                実広告は未接続です
              </div>
            </div>
            <div className="h-1 bg-gray-200 mb-3">
              <div
                className="h-1 bg-black"
                style={{
                  width: `${((AD_PLACEHOLDER_SEC - adSecLeft) / AD_PLACEHOLDER_SEC) * 100}%`,
                  transition: "width 1s linear",
                }}
              />
            </div>
            {adSecLeft > 0 ? (
              <div className="text-sm font-bold">あと{adSecLeft}秒</div>
            ) : (
              <button
                onClick={claimAdReward}
                className="w-full bg-black text-white font-bold py-2 text-sm"
              >
                報酬を受け取って1回引く
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
