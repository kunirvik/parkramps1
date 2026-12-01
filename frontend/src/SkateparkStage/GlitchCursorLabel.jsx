import { useEffect, useRef, useState } from 'react';
import GlitchText from './GlitchText';

/*
  Оборачивает любое фото/блок. При наведении рядом с курсором
  «декодируется» подпись, плавно следует за курсором, при уходе рассыпается.
  Подпись не вылезает за края блока. На телефоне работает, пока палец на фото.

  <GlitchCursorLabel label="Skatepark No.3" color="#cfe3ff">
    <img src="/photo.jpg" alt="" className="block w-full" />
  </GlitchCursorLabel>

  Props:
    label    — текст подписи
    color    — цвет текста и рамки
    offset   — [x, y] отступ от курсора в px
    follow   — 0..1 плавность следования (меньше = плавнее, больше = жёстче)
    fontSize — размер шрифта подписи
*/
export default function GlitchCursorLabel({
  label,
  children,
  color = '#cfe3ff',
  offset = [18, 18],
  follow = 0.22,
  fontSize = '13px',
  reduced = false,
  className = '',
}) {
  const box = useRef(null);
  const tag = useRef(null);
  const [on, setOn] = useState(false);
  const pos = useRef({ x: 0, y: 0, tx: 0, ty: 0 });

  // плавное следование, пока курсор над блоком
  useEffect(() => {
    if (!on) return;
    let raf;
    const loop = () => {
      const p = pos.current;
      p.x += (p.tx - p.x) * follow;
      p.y += (p.ty - p.y) * follow;
      if (tag.current) tag.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [on, follow]);

  const move = (e) => {
    const r = box.current.getBoundingClientRect();
    const w = tag.current?.offsetWidth ?? 0;
    const h = tag.current?.offsetHeight ?? 0;
    const cx = e.clientX - r.left;
    const cy = e.clientY - r.top;
    let x = cx + offset[0];
    let y = cy + offset[1];
    // не помещается справа/снизу — ставим слева/сверху от курсора
    if (x + w > r.width) x = cx - offset[0] - w;
    if (y + h > r.height) y = cy - offset[1] - h;
    pos.current.tx = Math.max(0, x);
    pos.current.ty = Math.max(0, y);
  };

  return (
    <div
      ref={box}
      className={`relative ${className}`}
      onPointerEnter={(e) => {
        move(e);
        pos.current.x = pos.current.tx; // появляется сразу у курсора, а не летит из угла
        pos.current.y = pos.current.ty;
        setOn(true);
      }}
      onPointerMove={move}
      onPointerLeave={() => setOn(false)}
    >
      {children}

      <div
        ref={tag}
        className="pointer-events-none absolute left-0 top-0 z-10"
        style={{ willChange: 'transform' }}
      >
        <span
          className="inline-block px-2 py-1"
          style={{
            background: 'rgba(0,0,0,0.55)',
            border: `1px solid ${color}55`,
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            opacity: on ? 1 : 0,
            transition: on ? 'opacity .1s' : 'opacity .15s .3s', // исчезает после рассыпания текста
          }}
        >
          <GlitchText
            text={label}
            active={on}
            reduced={reduced}
            color={color}
            cursor
            style={{ fontSize, letterSpacing: '0.08em' }}
          />
        </span>
      </div>
    </div>
  );
}