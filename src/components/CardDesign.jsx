import { ATTR_LABELS, TYPES } from '../constants/index.js';
import { useRef, useEffect, useState, memo } from 'react';
import { SkinFrame } from './SkinFrame.jsx';
import { useZoomPress } from './zoomContext.js';
import { isFrozen, frozenRemaining, modeLabel } from '../engine/modes.js';

// シンプルなカードデザイン:
// 配置は従来どおり（左上コスト＋名前 / イラスト / ATK・射程・HP / タグ / 効果）。
// 黒い太枠の代わりに、属性色の細い枠線と薄い罫線だけを使う。
// コスト・ATK・HP・名前に背景プレートは付けず、文字だけを置く。

// 属性色（枠線用に少し濃く、プレースホルダー用に薄く）
const ATTR_LINE = {
  none: "#a89a7d", machine: "#7d8fa3", dragon: "#c46a5a", wall: "#9a8a76",
  earth: "#c49a4a", grass: "#6fa85e", bug: "#93b04e",
  crystal: "#c47ba6", trump: "#7d7dc0", eu: "#5f8fc0",
  yinyang: "#4a4a52", ice: "#5fa8c8", zodiac: "#8a6fc0",
};
const ATTR_COLORS = {
  none: "#f0ead9", machine: "#e2e9f0", dragon: "#f8e0d8", wall: "#eae2d4",
  earth: "#f6e8c4", grass: "#dff0d2", bug: "#ecf3cc",
  crystal: "#f8e2ef", trump: "#e6e6f4", eu: "#dcebf8",
  yinyang: "#e8e8ec", ice: "#dff2fa", zodiac: "#ece4fa",
};

export const CARD_W = 59;
export const CARD_H = 86;
// スキン枠の帯の太さ（CARD_W 基準）。スキンの有無によらず常にこの太さの枠を
// 確保し、中身のサイズ・位置は変えない。スキンはこの帯の中に描かれる。
export const FRAME_BAND = 3;

export function rangeText(card) {
  if (!card) return "";
  if (card.rangeType === "diamond") return `d${card.dRange || 1}`;
  return `${card.hRange || 1}.${card.vRange || 1}`;
}

function FitText({ text, base, min }) {
  const len = (text || "").length;
  const size = len <= 6  ? base
             : len <= 9  ? base * 0.85
             : len <= 12 ? base * 0.72
             : min;
  return <span style={{ fontSize:`${size}px`, lineHeight:1.0 }}>{text}</span>;
}

export const CardLayout = memo(function CardLayout({
  card, image, extraBottom,
  dimmed=false, w=CARD_W, h=CARD_H,
  rotateDeg=0, skin=null, zoom=true,
}) {
  // 長押しで拡大表示（拡大表示側のカードでは無効）
  const press = useZoomPress(() => ({ card, image, skin }));
  const pp = zoom ? press : {};
  const noSelect = { WebkitTouchCallout: "none", userSelect: "none" };

  const isSpellMagic = card.type === TYPES.SPELL || card.type === TYPES.MAGIC;
  const isCore = card.isCore || card.id === "core";

  const scale = w / CARD_W;
  const line = ATTR_LINE[card.attr] || ATTR_LINE.none;
  const bw = Math.max(0.75, scale * 1);                    // 外枠（細く）
  const bs = `${bw}px solid ${line}`;
  const hair = `0.5px solid rgba(90,75,50,0.35)`;          // 内側の罫線
  const r  = `${4 * scale}px`;

  // 枠線は子要素を覆う別レイヤーとして描く（フレームスキンと同じ外形にぴったり重ねるため）
  const borderLayer = (
    <div style={{
      position: "absolute", left: 0, top: 0, right: 0, bottom: 0,
      boxSizing: "border-box", border: bs, borderRadius: r,
      pointerEvents: "none", zIndex: 9,
    }}/>
  );
  const rootStyle = {
    width: `${w}px`, height: `${h}px`, borderRadius: r,
    opacity: dimmed ? 0.45 : 1,
    transform: `rotate(${rotateDeg}deg)`, transformOrigin: "center center",
    boxShadow: `0 ${1*scale}px ${2*scale}px rgba(40,30,15,0.25)`,
    background: isCore ? "#f3e5c0" : (ATTR_COLORS[card.attr] || ATTR_COLORS.none),
    color: "#2e2a22",
    ...noSelect,
  };
  // 枠の帯は常時確保する（スキン適用で中身を縮めない）
  const band = FRAME_BAND * scale;
  const inset = band;
  const availW = w - inset * 2;
  const availH = h - inset * 2;

  if (isCore) {
    return (
      <div {...pp} className="relative" style={rootStyle}>
        <div className="flex flex-col overflow-hidden"
          style={{ width: "100%", height: "100%", borderRadius: r, background: "#fffdf5",
                   padding: inset, boxSizing: "border-box" }}>
          <div className="flex items-center justify-center flex-shrink-0"
            style={{ height: "30%", borderBottom: hair }}>
            <span className="font-bold" style={{ fontSize: `${7*scale}px` }}>コア</span>
          </div>
          <div className="flex-1 flex items-center justify-center">
            <span className="font-bold" style={{ fontSize: `${18*scale}px` }}>{card.hp}</span>
          </div>
        </div>
        {borderLayer}
        {skin && <SkinFrame skin={skin} w={w} h={h} band={band} radius={4 * scale}/>}
      </div>
    );
  }

  const costW  = availW * 0.30 * 0.7;
  const nameH  = availW * 0.30 * 0.7;
  const illH   = availH * 0.36;
  const statsH = availH * 0.13;
  const hasTags = card.tags?.length > 0;
  const tagsH  = hasTags ? availH * 0.10 : 0;

  return (
    <div {...pp} className="relative" style={rootStyle}>
      <div className="flex flex-col overflow-hidden"
        style={{ width: "100%", height: "100%", borderRadius: r, background: "#fffdf5",
                 padding: inset, boxSizing: "border-box" }}>

      {/* コスト + 名前（背景なし、文字だけ） */}
      <div className="flex items-stretch flex-shrink-0" style={{ height:`${nameH}px` }}>
        <div className="flex items-center justify-center flex-shrink-0"
          style={{ width:`${costW}px`, borderRight:hair, borderBottom:hair }}>
          <span className="font-bold" style={{ fontSize:`${9*scale*0.7}px` }}>{card.cost}</span>
        </div>
        <div className="flex items-center overflow-hidden flex-1"
          style={{ padding:`0 ${2*scale}px` }}>
          <FitText text={card.name} base={6.5*scale*0.7} min={3.5*scale*0.7}/>
        </div>
      </div>

      {/* イラスト */}
      <div className="relative flex-shrink-0" style={{ height:`${illH}px` }}>
        {image
          ? <img src={image} alt={card.name} draggable={false} loading="lazy" decoding="async"
              className="absolute inset-0 w-full h-full object-cover"/>
          : <div className="absolute inset-0 flex items-center justify-center"
              style={{ backgroundColor: ATTR_COLORS[card.attr] || ATTR_COLORS.none }}>
              <span className="font-bold" style={{ fontSize:`${16*scale}px`, lineHeight:1, color: line }}>
                {ATTR_LABELS[card.attr] || (card.name || "?").slice(0, 1)}
              </span>
            </div>
        }
        {/* 陰陽モードの色味＋バッジ（イラスト未設定でも見分けられる） */}
        {card.modes && (
          <>
            <div className="absolute inset-0 pointer-events-none" style={{
              background: card.harmony
                ? "linear-gradient(135deg, rgba(30,30,60,0.35) 50%, rgba(255,220,150,0.35) 50%)"
                : card.mode === "yang" ? "rgba(255,200,110,0.28)" : "rgba(30,30,70,0.32)",
            }}/>
            <div className="absolute font-bold pointer-events-none"
              style={{ right:0, top:0, fontSize:`${5.5*scale}px`, padding:`${1*scale}px ${2*scale}px`,
                       lineHeight:1.2, color:"#fff",
                       background: card.harmony ? "#6a5a9a" : card.mode === "yang" ? "#c07a2a" : "#2e2e4a" }}>
              {modeLabel(card)}
            </div>
          </>
        )}
        {/* 凍結（施設化）オーバーレイ＋残りターン */}
        {isFrozen(card) && (
          <>
            <div className="absolute inset-0 pointer-events-none"
              style={{ background: "rgba(160,220,250,0.55)" }}/>
            <div className="absolute font-bold pointer-events-none"
              style={{ left:0, bottom:0, fontSize:`${5.5*scale}px`, padding:`${1*scale}px ${2*scale}px`,
                       lineHeight:1.2, background:"#2a7aa8", color:"#fff" }}>
              凍結{frozenRemaining(card)}
            </div>
          </>
        )}
        {card.custom && (
          <div className="absolute font-bold"
            style={{ left:0, top:0, fontSize:`${5*scale}px`, padding:`${1*scale}px ${2*scale}px`,
                     lineHeight:1.2, background: "#f2d06b", color: "#4a3808" }}>
            自作
          </div>
        )}
      </div>

      {/* 境界線 */}
      <div style={{ borderTop:hair, flexShrink:0 }}/>

      {/* ATK・射程・HP（背景なし、数字だけ） */}
      {!isSpellMagic && (
        <div className="flex items-center justify-between flex-shrink-0"
          style={{ height:`${statsH}px`, padding:`0 ${3*scale}px`, borderBottom:hair }}>
          <span className="font-bold" style={{ fontSize:`${6*scale}px` }}>{card.atk > 0 ? card.atk : "－"}</span>
          <span style={{ fontSize:`${5*scale}px`, opacity: 0.65 }}>{rangeText(card)}</span>
          <span className="font-bold" style={{ fontSize:`${6*scale}px` }}>{card.hp}</span>
        </div>
      )}

      {/* タグ */}
      {hasTags && (
        <div className="flex flex-wrap flex-shrink-0"
          style={{ height:`${tagsH}px`, padding:`0 ${3*scale}px`, alignItems:"center", gap:`${scale}px` }}>
          {card.tags.map((t, i) => (
            <span key={i} style={{ fontSize:`${5*scale}px`, lineHeight:1.0 }}>({t})</span>
          ))}
        </div>
      )}

      {/* 効果テキスト */}
      <div className="overflow-hidden" style={{ padding:`${1*scale}px ${3*scale}px`, flex:"1 1 0" }}>
        <span style={{ fontSize:`${4.8*scale}px`, lineHeight:1.15, display:"block" }}>
          {card.desc || ""}
        </span>
      </div>

        {extraBottom}
      </div>

      {borderLayer}

      {/* フレームスキン */}
      {skin && <SkinFrame skin={skin} w={w} h={h} band={band} radius={4 * scale}/>}
    </div>
  );
});

// 手札（59×86固定）
export function CardFace({ card, image, skin=null }) {
  return <CardLayout card={card} image={image} skin={skin} w={CARD_W} h={CARD_H}/>;
}

// 場のカード（59×86固定）
export const UnitCell = memo(function UnitCell({ unit, pushed }) {
  return (
    <div style={{
      width:`${CARD_W}px`, height:`${CARD_H}px`,
      transition:"transform 0.3s",
      transform: pushed ? "translateY(5px)" : "none",
      display:"flex", alignItems:"center", justifyContent:"center",
    }}>
      <CardLayout
        card={{
          ...unit,
          cost: unit.originalCost ?? unit.cost,
          tags: unit.tags || [],
          desc: unit.desc || "",
        }}
        image={unit.image}
        skin={unit.skin || null}
        w={CARD_W} h={CARD_H}
        rotateDeg={unit.rotateDeg || 0}
      />
    </div>
  );
});

// デッキ・図鑑（親の幅に合わせて表示）
export function CardGrid({ card, image, count, onInc, onDec, skin=null }) {
  const ref = useRef(null);
  const [w, setW] = useState(70);

  useEffect(() => {
    if (!ref.current) return;
    const obs = new ResizeObserver(entries => {
      setW(Math.round(entries[0].contentRect.width));
    });
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  const h = Math.round(w * CARD_H / CARD_W);
  const scale = w / CARD_W;
  const btnStyle = {
    width:`${16*scale}px`, height:`${16*scale}px`, fontSize:`${8*scale}px`,
    borderRadius: `${4*scale}px`, background: "#fffdf5",
    border: "0.5px solid rgba(90,75,50,0.45)", color: "#2e2a22",
  };

  return (
    <div ref={ref} style={{ width:"100%" }}>
      <CardLayout card={card} image={image} skin={skin} w={w} h={h}/>
      {onInc && (
        <div className="flex items-center justify-between"
          style={{ padding:`${2*scale}px` }}>
          <button onClick={onDec}
            className="font-bold flex items-center justify-center"
            style={btnStyle}>－</button>
          <span className="font-mono font-bold" style={{ fontSize:`${7*scale}px` }}>{count||0}</span>
          <button onClick={onInc}
            className="font-bold flex items-center justify-center"
            style={btnStyle}>＋</button>
        </div>
      )}
    </div>
  );
}
