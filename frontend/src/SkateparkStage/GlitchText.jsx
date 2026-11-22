import { useEffect, useRef } from 'react';

/*
  «Программный» текст в стиле моделей: моноширинный шрифт, RGB-расслоение,
  линии-сканы, мигающий курсор.

  Смена слова:  старое «рассыпается» в мусор (OUT) → новое декодируется
  слева направо из случайных символов (IN). Потом редкие микро-глитчи.

  Props:
    text     — слово
    active   — false: ничего не показываем (пока висит загрузчик)
    color    — цвет текста
    reduced  — true: без анимации, просто текст
    style    — добавочные стили (fontSize и т.п.)
*/

const MONO =
  '"JetBrains Mono","IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,"Courier New",monospace';
const GLYPHS = '01<>/\\[]{}#$%&*+=-_▓▒░';
const NBSP = '\u00A0';
const OUT = 380; // мс: рассыпание старого слова
const IN = 900; // мс: декодирование нового

const glyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];

// горизонтальные «линии развёртки», как на моделях
const SCAN =
  'repeating-linear-gradient(to bottom, #000 0, #000 3px, rgba(0,0,0,.4) 3px, rgba(0,0,0,.4) 4px)';

export default function GlitchText({
  text,
  active = true,
  color = '#cfe3ff',
  reduced = false,
  className = '',
  style,
}) {
  const el = useRef(null);
  const shown = useRef('');

  useEffect(() => {
    const node = el.current;
    if (!node) return;

    if (!active) {
      node.textContent = '';
      shown.current = '';
      return;
    }
    if (reduced) {
      node.textContent = text;
      shown.current = text;
      return;
    }

    const prev = shown.current;
    const out = prev ? OUT : 0;
    const t0 = performance.now();
    let nextMicro = t0 + 1800 + Math.random() * 2000;
    let microEnd = 0;
    let raf;

    const split = (a, shake = 0) => {
      node.style.textShadow = `${a}em 0 rgba(255,60,120,.75), ${-a}em 0 rgba(60,220,255,.75)`;
      node.style.transform = shake ? `translateX(${((Math.random() - 0.5) * shake).toFixed(3)}em)` : '';
    };
    const draw = (str) => {
      if (node.textContent !== str) node.textContent = str;
      shown.current = str;
    };

    const frame = (now) => {
      const t = now - t0;

      if (t < out) {
        // старое слово рассыпается
        const k = t / out;
        const n = prev.length;
        draw(
          [...prev]
            .map((c, i) => (i / n > 1 - k ? NBSP : Math.random() < k ? glyph() : c))
            .join('')
        );
        split(0.06, 0.05);
      } else if (t < out + IN) {
        // новое декодируется слева направо
        const u = (t - out) / IN;
        const n = text.length;
        draw(
          [...text]
            .map((c, i) => {
              const start = (i / n) * 0.6;
              if (u < start) return NBSP;
              return u < start + 0.4 ? glyph() : c;
            })
            .join('')
        );
        split(0.05 * (1 - u) + 0.015, 0.04 * (1 - u));
      } else {
        // удержание + редкие микро-глитчи
        if (now > nextMicro) {
          microEnd = now + 90 + Math.random() * 120;
          nextMicro = now + 2000 + Math.random() * 2500;
        }
        if (now < microEnd) {
          const arr = [...text];
          for (let j = 0; j < 1 + ((Math.random() * 2) | 0); j++) {
            arr[(Math.random() * arr.length) | 0] = glyph();
          }
          draw(arr.join(''));
          split(0.05, 0.03);
        } else {
          draw(text);
          split(0.015);
        }
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [text, active, reduced]);

  return (
    <h1
      aria-label={text}
      className={`select-none whitespace-nowrap text-center uppercase leading-none ${className}`}
      style={{
        fontFamily: MONO,
        fontWeight: 600,
        letterSpacing: '0.02em',
        color,
        WebkitMaskImage: SCAN,
        maskImage: SCAN,
        ...style,
      }}
    >
      <span ref={el} aria-hidden="true" />
      <span
        aria-hidden="true"
        className="inline-block animate-pulse"
        style={{ width: '0.5em', textAlign: 'left' }}
      >
        _
      </span>
    </h1>
  );
}