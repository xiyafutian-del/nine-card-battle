import { useState, useMemo, useEffect } from 'react';
import { ZoomContext } from './zoomContext.js';
import { CardLayout, CARD_W, CARD_H } from './CardDesign.jsx';

// 拡大カードの大きさ。画面（スマホ・PC・横向き）からはみ出して
// 中心がずれないよう、表示領域に収まる最大サイズへ合わせる。
function zoomSize() {
  const vw = window.visualViewport?.width || window.innerWidth;
  const vh = window.visualViewport?.height || window.innerHeight;
  const w = Math.max(120, Math.min(252, vw * 0.86, (vh * 0.78 * CARD_W) / CARD_H));
  return { w, h: (w * CARD_H) / CARD_W };
}

// アプリ全体を包む。長押ししている間、カードを大きく表示する
export function ZoomProvider({ children }) {
  const [item, setItem] = useState(null);
  const [size, setSize] = useState(() => zoomSize());
  const api = useMemo(() => ({ show: setItem, hide: () => setItem(null) }), []);

  useEffect(() => {
    const calc = () => setSize(zoomSize());
    calc();
    window.addEventListener('resize', calc);
    window.visualViewport?.addEventListener('resize', calc);
    return () => {
      window.removeEventListener('resize', calc);
      window.visualViewport?.removeEventListener('resize', calc);
    };
  }, []);

  return (
    <ZoomContext.Provider value={api}>
      {children}
      {item && (
        <div className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-black/60 pointer-events-none">
          <div style={{ width: size.w, height: size.h, flexShrink: 0 }}>
            <CardLayout
              card={item.card}
              image={item.image}
              skin={item.skin}
              w={size.w} h={size.h}
              zoom={false}
            />
          </div>
          {item.card?.baseName && item.card.baseName !== item.card.name && (
            <div className="mt-2 bg-white text-black text-xs font-bold px-2 py-1">
              元のカード: {item.card.baseName}
            </div>
          )}
        </div>
      )}
    </ZoomContext.Provider>
  );
}
