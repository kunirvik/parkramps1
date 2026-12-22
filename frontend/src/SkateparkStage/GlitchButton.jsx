import { useState } from 'react';
import GlitchText, { MONO } from './GlitchText';

/*
  Кнопка в стиле заставки: моноширинный шрифт, рамка, [ скобки ],
  при наведении — перекодирование текста и RGB-расслоение рамки.

  <GlitchButton label="explore" onClick={...} color="#cfe3ff" />
*/
export default function GlitchButton({
  label,
  onClick,
  color = '#cfe3ff',
  active = true,
  reduced = false,
  disabled = false,
  className = '',
}) {
  const [hover, setHover] = useState(false);
  const [tick, setTick] = useState(0);
  const enter = () => {
    setHover(true);
    setTick((t) => t + 1);
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      onPointerEnter={enter}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setTick((t) => t + 1)}
      className={`cursor-pointer px-6 py-3 text-sm uppercase transition-transform active:scale-95 ${className}`}
      tabIndex={active ? 0 : -1}
      style={{
        opacity: active ? 1 : 0, // рамка гаснет вместе с рассыпающимся текстом
        pointerEvents: active ? 'auto' : 'none',
        fontFamily: MONO,
        letterSpacing: '0.18em',
        color,
        border: `1px solid ${color}`,
        background: hover ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        boxShadow: hover
          ? '0.18em 0 0 rgba(255,60,120,.55), -0.18em 0 0 rgba(60,220,255,.55)'
          : 'none',
        transition: `background .15s, box-shadow .1s, transform .1s, opacity ${active ? '.2s' : '.3s .25s'}`,
      }}
    >
      <span aria-hidden="true" style={{ opacity: 0.7 }}>[ </span>
      <GlitchText
        text={label}
        active={active}
        reduced={reduced}
        fast
        trigger={tick}
        scan={false}
        color={color}
      />
      <span aria-hidden="true" style={{ opacity: 0.7 }}> ]</span>
    </button>
  );
}