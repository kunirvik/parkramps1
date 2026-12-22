import { useEffect, useRef } from 'react';

/*
  Ненавязчивая «подложка» под текст в стиле моделей: тонкая рамка, уголки,
  полупрозрачное стекло с линиями-сканами и едва заметным RGB-расслоением.
  Появляется «ступенчатой шторкой», при смене слова коротко мерцает.

  <GlitchPlate active={visible} trigger={index} color="#cfe3ff">
    <GlitchText text="> Skateparks" cursor />
  </GlitchPlate>

  Props:
    active   — показывать / убрать
    trigger  — меняйте (например, индекс слова), чтобы проиграть мерцание
    color    — цвет рамки и подсветки (hex)
    reduced  — без анимации
*/

const rgba = (hex, a) => {
  const h = (hex || '#ffffff').replace('#', '');
  const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, 'f').slice(0, 6);
  const n = parseInt(f, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

export default function GlitchPlate({
  children,
  active = true,
  trigger = 0,
  color = '#cfe3ff',
  reduced = false,
  className = '',
}) {
  const el = useRef(null);

  // при смене слова — короткое мерцание
  useEffect(() => {
    const node = el.current;
    if (reduced || !active || !node || !node.animate) return;
    const a = node.animate(
      [
        { opacity: 0.35, transform: 'translateX(-2px)' },
        { opacity: 1, transform: 'translateX(2px)' },
        { opacity: 0.5, transform: 'translateX(0)' },
        { opacity: 1, transform: 'translateX(0)' },
      ],
      { duration: 320, easing: 'steps(4, end)' }
    );
    return () => a.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);

  const edge = rgba(color, 0.7);
  const corner = (style) => (
    <span aria-hidden="true" className="pointer-events-none absolute h-[7px] w-[7px]" style={style} />
  );

  return (
    <div
      ref={el}
      className={`relative px-5 py-2.5 ${className}`}
      style={{
        background: `linear-gradient(90deg, ${rgba(color, 0.12)}, ${rgba(color, 0.04)})`,
        border: `1px solid ${rgba(color, 0.22)}`,
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
        boxShadow: '2px 0 0 rgba(255,60,120,.10), -2px 0 0 rgba(60,220,255,.10)',
        clipPath: active ? 'inset(0 0 0 0)' : 'inset(0 100% 0 0)',
        transition: reduced ? 'none' : 'clip-path .5s steps(10, end)',
      }}
    >
      {/* линии-сканы, как на моделях */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'repeating-linear-gradient(to bottom, rgba(255,255,255,.05) 0, rgba(255,255,255,.05) 1px, transparent 1px, transparent 4px)',
        }}
      />
      {/* уголки */}
      {corner({ top: -1, left: -1, borderTop: `1px solid ${edge}`, borderLeft: `1px solid ${edge}` })}
      {corner({ top: -1, right: -1, borderTop: `1px solid ${edge}`, borderRight: `1px solid ${edge}` })}
      {corner({ bottom: -1, left: -1, borderBottom: `1px solid ${edge}`, borderLeft: `1px solid ${edge}` })}
      {corner({ bottom: -1, right: -1, borderBottom: `1px solid ${edge}`, borderRight: `1px solid ${edge}` })}

      <div className="relative">{children}</div>
    </div>
  );
}