// import { useEffect, useMemo, useRef } from 'react';
// import { useFrame, useThree } from '@react-three/fiber';
// import { useGLTF } from '@react-three/drei';
// import * as THREE from 'three';

// /*
//   Сцена з кількома прозорими глітч-моделями.

//   Цикл переходу:
//     out (збій, модель стирається зверху вниз, ~0.55 с)
//       → зміна моделі
//       → in (перемальовування знизу вгору зі світлою лінією, ~1.5 с)
//       → hold (з короткими мікро-збоями)

//   Два способи керування:
//     1) Керований: передайте activeIndex. Коли він змінюється, сцена сама
//        робить out → in на потрібну модель. Автоматичного циклу немає.
//        Так модель синхронізується зі зміною тексту.
//     2) Автоматичний (activeIndex не передано): збій раз на 4–6 секунд,
//        у mode='swap' змінює модель по колу, у mode='cluster'
//        перемальовує всі моделі разом.

//   Props:
//     models      — [{ url, scale, position }]
//     mode        — 'swap' | 'cluster'
//     activeIndex — номер моделі (керований режим, тільки swap)
//     blending    — 'additive' (для темного фону) | 'normal' (для світлого)
//     color       — колір ліній
//     onIndex     — (i) => void, коли змінилась активна модель (автоматичний режим)
//     readoutRef  — ref на DOM-елемент для кута обертання
//     triggerRef  — ref, у який кладеться функція "запустити збій зараз"
//     reduced     — true: без анімацій
// */

// const vertex = /* glsl */ `
//   uniform float uTime;
//   uniform float uGlitch;
//   uniform float uSize;
//   uniform float uMinY;
//   uniform float uHeight;
//   uniform float uReveal;
//   varying vec3 vNormal;
//   varying vec3 vView;
//   varying float vYn;

//   float rand(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

//   void main() {
//     vec3 pos = position;
//     float yn = (pos.y - uMinY) / uHeight;

//     float band = floor(yn * 14.0);
//     float tick = floor(uTime * 14.0);

//     float tear = step(0.75, rand(band + tick)) * uGlitch;
//     pos.x += tear * (rand(band * 3.1 + tick) - 0.5) * uSize * 0.22;
//     pos.z += tear * (rand(band * 7.7 + tick) - 0.5) * uSize * 0.08;

//     float front = 1.0 - smoothstep(0.0, 0.1, abs(yn - uReveal));
//     float inside = step(0.001, uReveal) * step(uReveal, 0.999);
//     pos.x += front * inside * (rand(band + tick * 1.3) - 0.5) * uSize * 0.05;

//     vec4 mv = modelViewMatrix * vec4(pos, 1.0);
//     vNormal = normalize(normalMatrix * normal);
//     vView = -mv.xyz;
//     vYn = yn;
//     gl_Position = projectionMatrix * mv;
//   }
// `;

// const fragment = /* glsl */ `
//   uniform float uTime;
//   uniform float uGlitch;
//   uniform float uWire;
//   uniform float uReveal;
//   uniform vec3 uColor;
//   varying vec3 vNormal;
//   varying vec3 vView;
//   varying float vYn;

//   void main() {
//     if (vYn > uReveal) discard;

//     float fres = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.2);
//     float scan = 0.5 + 0.5 * sin(vYn * 220.0 - uTime * 2.5);
//     float flick = step(0.96, fract(sin(floor(uTime * 18.0) * 91.7) * 43758.5)) * uGlitch;

//     float solid = fres * 0.85 + scan * 0.07;
//     float wire = 0.32 + scan * 0.1;
//     float a = mix(solid, wire, uWire);
//     a *= 1.0 - flick * 0.8;

//     float edge = 1.0 - smoothstep(0.0, 0.05, uReveal - vYn);
//     a += edge * 0.7 * step(uReveal, 0.999);

//     gl_FragColor = vec4(uColor, clamp(a, 0.0, 1.0));
//   }
// `;

// function makeMaterial(color, maxDim, minY, height, wire, blending) {
//   return new THREE.ShaderMaterial({
//     vertexShader: vertex,
//     fragmentShader: fragment,
//     transparent: true,
//     depthWrite: false,
//     side: THREE.DoubleSide,
//     blending: blending === 'normal' ? THREE.NormalBlending : THREE.AdditiveBlending,
//     wireframe: wire,
//     uniforms: {
//       uTime: { value: 0 },
//       uGlitch: { value: 0 },
//       uSize: { value: maxDim },
//       uMinY: { value: minY },
//       uHeight: { value: height },
//       uReveal: { value: 0 },
//       uWire: { value: wire ? 1 : 0 },
//       uColor: { value: new THREE.Color(color) },
//     },
//   });
// }

// function applyMaterial(root, material) {
//   root.traverse((o) => {
//     if (o.isMesh) o.material = material;
//   });
//   return root;
// }

// function prepare(scene, color, model, blending) {
//   const box = new THREE.Box3().setFromObject(scene);
//   const dim = box.getSize(new THREE.Vector3());
//   const center = box.getCenter(new THREE.Vector3());
//   const maxDim = Math.max(dim.x, dim.y, dim.z) || 1;
//   const k = (2 / maxDim) * (model.scale ?? 1);

//   const solidMat = makeMaterial(color, maxDim, box.min.y, dim.y || 1, false, blending);
//   const wireMat = makeMaterial(color, maxDim, box.min.y, dim.y || 1, true, blending);

//   return {
//     solid: applyMaterial(scene.clone(true), solidMat),
//     wire: applyMaterial(scene.clone(true), wireMat),
//     mats: [solidMat, wireMat],
//     k,
//     offset: center.multiplyScalar(-k),
//     position: model.position ?? [0, 0, 0],
//   };
// }

// export const preloadModels = (models) => useGLTF.preload(models.map((m) => m.url));

// export default function SkateparkStage({
//   models,
//   mode = 'swap',
//   activeIndex,
//   blending = 'additive',
//   color = '#b8b8b8',
//   speed = 0.35,
//   onIndex,
//   readoutRef,
//   triggerRef,
//   reduced = false,
// }) {
//   const urls = models.map((m) => m.url);
//   const gltfs = useGLTF(urls);
//   const { size, camera } = useThree();

//   const controlled = activeIndex !== undefined;
//   const target = useRef(activeIndex ?? 0);
//   target.current = activeIndex ?? 0;

//   const spin = useRef();
//   const groups = useRef([]);
//   // стартуємо з фази 'in': при появі модель сама перемальовується з нуля
//   const fx = useRef({
//     phase: 'in',
//     t0: -1,
//     nextAt: 4,
//     nextMicro: 1.2,
//     microEnd: 0,
//     reveal: 0,
//     glitch: 0,
//     index: Math.min(activeIndex ?? 0, models.length - 1),
//     force: false,
//     lastDeg: -1,
//   });

//   const items = useMemo(
//     () => gltfs.map((g, i) => prepare(g.scene, color, models[i], blending)),
//     [urls.join('|'), color, blending] // eslint-disable-line react-hooks/exhaustive-deps
//   );

//   useEffect(() => {
//     if (triggerRef) triggerRef.current = () => (fx.current.force = true);
//   }, [triggerRef]);

//   // на вузьких екранах відсуваємо камеру, щоб усе влізло
//   useEffect(() => {
//     const aspect = size.width / size.height;
//     camera.position.set(0, 1.4, 4.2 * Math.max(1, 1.15 / aspect));
//     camera.lookAt(0, 0, 0);
//     camera.updateProjectionMatrix();
//   }, [size, camera]);

//   useFrame(({ clock }, delta) => {
//     const t = clock.elapsedTime;
//     const f = fx.current;
//     const n = items.length;

//     if (reduced) {
//       // без анімацій: просто показуємо потрібну модель
//       f.reveal = 1;
//       f.glitch = 0;
//       if (controlled) f.index = target.current;
//     } else if (f.phase === 'hold') {
//       f.reveal = 1;
//       if (t > f.nextMicro) {
//         f.microEnd = t + 0.1 + Math.random() * 0.15;
//         f.nextMicro = t + 1.5 + Math.random() * 2.5;
//       }
//       f.glitch = t < f.microEnd ? 1 : 0;

//       const needSwap = controlled && target.current !== f.index;
//       if (needSwap || f.force || (!controlled && t > f.nextAt)) {
//         f.force = false;
//         f.phase = 'out';
//         f.t0 = t;
//       }
//     } else if (f.phase === 'out') {
//       const k = Math.min((t - f.t0) / 0.55, 1);
//       f.glitch = 1;
//       f.reveal = 1 - k * k;
//       if (k >= 1) {
//         if (controlled) {
//           // беремо найновіше значення, навіть якщо воно змінилось під час стирання
//           f.index = Math.min(target.current, n - 1);
//         } else if (mode === 'swap' && n > 1) {
//           f.index = (f.index + 1) % n;
//           onIndex?.(f.index);
//         }
//         f.phase = 'in';
//         f.t0 = t;
//       }
//     } else {
//       if (f.t0 < 0) f.t0 = t;
//       const k = Math.min((t - f.t0) / 1.5, 1);
//       f.reveal = 1 - Math.pow(1 - k, 3);
//       f.glitch = k > 0 && k < 0.35 && Math.random() < 0.5 ? 1 : 0;
//       if (k >= 1) {
//         f.phase = 'hold';
//         f.nextAt = t + 3.5 + Math.random() * 2.5;
//         f.nextMicro = t + 1.2;
//       }
//     }

//     items.forEach((it, i) => {
//       let r;
//       if (mode === 'swap') {
//         r = i === f.index ? f.reveal : 0;
//       } else {
//         const stagger = 0.35;
//         r = THREE.MathUtils.clamp(f.reveal * (1 + stagger) - i * stagger, 0, 1);
//       }
//       it.mats.forEach((m) => {
//         m.uniforms.uTime.value = t;
//         m.uniforms.uGlitch.value = f.glitch;
//         m.uniforms.uReveal.value = r;
//       });
//       if (groups.current[i]) groups.current[i].visible = r > 0.001;
//     });

//     if (spin.current) {
//       spin.current.rotation.y += reduced ? 0 : delta * speed;
//       spin.current.position.x = f.glitch ? (Math.random() - 0.5) * 0.08 : 0;

//       const deg = Math.round((((spin.current.rotation.y * 180) / Math.PI) % 360 + 360) % 360);
//       if (readoutRef?.current && deg !== f.lastDeg) {
//         f.lastDeg = deg;
//         readoutRef.current.textContent = `rot ${String(deg).padStart(3, '0')}°`;
//       }
//     }
//   });

//   return (
//     <group ref={spin}>
//       {items.map((it, i) => (
//         <group
//           key={i}
//           ref={(g) => (groups.current[i] = g)}
//           position={mode === 'swap' ? [0, 0, 0] : it.position}
//         >
//           <group position={it.offset} scale={it.k}>
//             <primitive object={it.solid} />
//             <primitive object={it.wire} />
//           </group>
//         </group>
//       ))}
//     </group>
//   );
// }
// import { useEffect, useMemo, useRef } from 'react';
// import { useFrame, useThree } from '@react-three/fiber';
// import { useGLTF } from '@react-three/drei';
// import * as THREE from 'three';
// import { LOOKS, makeMaterial, applyLook, applyMaterial } from './GlitchMaterial';

// /*
//   Режим mesh: прозрачные глитч-модели (стирание сверху вниз → перерисовка снизу вверх).

//   Props:
//     models      — [{ url, scale, position }]
//     mode        — 'swap' | 'cluster'
//     activeIndex — номер модели (управляемый режим)
//     look        — объект из LOOKS (цвет, яркость слоёв, blending…)
//     glitchRef   — ref, куда пишется текущая сила глитча (для хроматической аберрации)
// */

// function prepare(scene, model) {
//   const box = new THREE.Box3().setFromObject(scene);
//   const dim = box.getSize(new THREE.Vector3());
//   const center = box.getCenter(new THREE.Vector3());
//   const maxDim = Math.max(dim.x, dim.y, dim.z) || 1;
//   const k = (2 / maxDim) * (model.scale ?? 1);
//   const bounds = { minY: box.min.y, height: dim.y || 1, size: maxDim };

//   const solidMat = makeMaterial(false, bounds);
//   const wireMat = makeMaterial(true, bounds);

//   return {
//     solid: applyMaterial(scene.clone(true), solidMat),
//     wire: applyMaterial(scene.clone(true), wireMat),
//     mats: [solidMat, wireMat],
//     k,
//     offset: center.multiplyScalar(-k),
//     position: model.position ?? [0, 0, 0],
//   };
// }

// export const preloadModels = (models) => useGLTF.preload(models.map((m) => m.url));

// export default function SkateparkStage({
//   models,
//   mode = 'swap',
//   activeIndex,
//   look = LOOKS.hologram,
//   zoom = 1,
//   speed = 0.35,
//   onIndex,
//   readoutRef,
//   triggerRef,
//   glitchRef,
//   reduced = false,
// }) {
//   const urls = models.map((m) => m.url);
//   const gltfs = useGLTF(urls);
//   const { size, camera } = useThree();

//   const controlled = activeIndex !== undefined;
//   const target = useRef(activeIndex ?? 0);
//   target.current = activeIndex ?? 0;

//   const spin = useRef();
//   const groups = useRef([]);
//   const fx = useRef({
//     phase: 'in',
//     t0: -1,
//     nextAt: 4,
//     nextMicro: 1.2,
//     microEnd: 0,
//     reveal: 0,
//     glitch: 0,
//     index: Math.min(activeIndex ?? 0, models.length - 1),
//     force: false,
//     lastDeg: -1,
//   });

//   // материалы НЕ пересоздаются при смене look — только обновляются uniform'ы
//   const items = useMemo(
//     () => gltfs.map((g, i) => prepare(g.scene, models[i])),
//     [urls.join('|')] // eslint-disable-line react-hooks/exhaustive-deps
//   );

//   useEffect(() => {
//     items.forEach((it) => applyLook(it.mats, look));
//   }, [items, look]);

//   useEffect(() => {
//     if (triggerRef) triggerRef.current = () => (fx.current.force = true);
//   }, [triggerRef]);

//   useEffect(() => {
//     const aspect = size.width / size.height;
//     camera.position.set(0, 1.4, 4.2 * Math.max(1, 1.15 / aspect));
//     camera.lookAt(0, 0, 0);
//     camera.updateProjectionMatrix();
//   }, [size, camera]);

//   useFrame(({ clock }, delta) => {
//     const t = clock.elapsedTime;
//     const f = fx.current;
//     const n = items.length;

//     if (reduced) {
//       f.reveal = 1;
//       f.glitch = 0;
//       if (controlled) f.index = target.current;
//     } else if (f.phase === 'hold') {
//       f.reveal = 1;
//       if (t > f.nextMicro) {
//         f.microEnd = t + 0.1 + Math.random() * 0.15;
//         f.nextMicro = t + 1.5 + Math.random() * 2.5;
//       }
//       f.glitch = t < f.microEnd ? 1 : 0;

//       const needSwap = controlled && target.current !== f.index;
//       if (needSwap || f.force || (!controlled && t > f.nextAt)) {
//         f.force = false;
//         f.phase = 'out';
//         f.t0 = t;
//       }
//     } else if (f.phase === 'out') {
//       const k = Math.min((t - f.t0) / 0.55, 1);
//       f.glitch = 1;
//       f.reveal = 1 - k * k;
//       if (k >= 1) {
//         if (controlled) {
//           f.index = Math.min(target.current, n - 1);
//         } else if (mode === 'swap' && n > 1) {
//           f.index = (f.index + 1) % n;
//           onIndex?.(f.index);
//         }
//         f.phase = 'in';
//         f.t0 = t;
//       }
//     } else {
//       if (f.t0 < 0) f.t0 = t;
//       const k = Math.min((t - f.t0) / 1.5, 1);
//       f.reveal = 1 - Math.pow(1 - k, 3);
//       f.glitch = k > 0 && k < 0.35 && Math.random() < 0.5 ? 1 : 0;
//       if (k >= 1) {
//         f.phase = 'hold';
//         f.nextAt = t + 3.5 + Math.random() * 2.5;
//         f.nextMicro = t + 1.2;
//       }
//     }

//     if (glitchRef) glitchRef.current = f.glitch;

//     items.forEach((it, i) => {
//       let r;
//       if (mode === 'swap') {
//         r = i === f.index ? f.reveal : 0;
//       } else {
//         const stagger = 0.35;
//         r = THREE.MathUtils.clamp(f.reveal * (1 + stagger) - i * stagger, 0, 1);
//       }
//       it.mats.forEach((m) => {
//         m.uniforms.uTime.value = t;
//         m.uniforms.uGlitch.value = f.glitch;
//         m.uniforms.uReveal.value = r;
//       });
//       if (groups.current[i]) groups.current[i].visible = r > 0.001;
//     });

//     if (spin.current) {
//       spin.current.rotation.y += reduced ? 0 : delta * speed;
//       spin.current.position.x = f.glitch ? (Math.random() - 0.5) * 0.08 : 0;

//       const deg = Math.round((((spin.current.rotation.y * 180) / Math.PI) % 360 + 360) % 360);
//       if (readoutRef?.current && deg !== f.lastDeg) {
//         f.lastDeg = deg;
//         readoutRef.current.textContent = `rot ${String(deg).padStart(3, '0')}°`;
//       }
//     }
//   });

//   return (
//     <group ref={spin} scale={zoom}>
//       {items.map((it, i) => (
//         <group
//           key={i}
//           ref={(g) => (groups.current[i] = g)}
//           position={mode === 'swap' ? [0, 0, 0] : it.position}
//         >
//           <group position={it.offset} scale={it.k}>
//             <primitive object={it.solid} />
//             <primitive object={it.wire} />
//           </group>
//         </group>
//       ))}
//     </group>
//   );
// } 
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import { LOOKS } from './glitchMaterial';

/*
  Режим morph: каждая модель превращается в облако точек, а при смене слова
  точки перелетают с поверхности одной модели на поверхность другой.
  Первая модель «собирается» из случайного облака.

  Props: models, activeIndex, look, count (число точек), glitchRef, reduced
*/

const vertex = /* glsl */ `
  attribute vec3 aTo;
  attribute float aRand;
  uniform float uTime;
  uniform float uProgress;
  uniform float uGlitch;
  uniform float uScatter;
  uniform float uPoint;
  uniform float uPx;
  varying float vY;

  float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

  void main() {
    // у каждой точки своя задержка → превращение идёт «волной»
    float p = clamp(uProgress * 1.7 - aRand * 0.7, 0.0, 1.0);
    p = p * p * (3.0 - 2.0 * p);
    vec3 pos = mix(position, aTo, p);

    float swirl = sin(p * 3.14159265);
    vec3 dir = vec3(hash(aRand * 91.3), hash(aRand * 17.7), hash(aRand * 53.1)) - 0.5;
    pos += dir * swirl * uScatter * 2.0;

    float band = floor((pos.y * 0.5 + 0.5) * 14.0);
    float tick = floor(uTime * 14.0);
    float tear = step(0.75, hash(band + tick)) * uGlitch;
    pos.x += tear * (hash(band * 3.1 + tick) - 0.5) * 0.4;

    vY = clamp(pos.y * 0.5 + 0.5, 0.0, 1.0);
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = uPoint * uPx * (1.0 + swirl * 0.6) * (4.2 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uColor2;
  uniform float uOpacity;
  varying float vY;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d) * uOpacity;
    gl_FragColor = vec4(mix(uColor, uColor2, vY), a);
  }
`;

function sampleModel(scene, model, count) {
  scene.updateMatrixWorld(true);
  const parts = [];
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    Object.keys(g.attributes).forEach((n) => n !== 'position' && g.deleteAttribute(n));
    g.applyMatrix4(o.matrixWorld);
    parts.push(g);
  });
  const merged = mergeGeometries(parts);
  merged.computeBoundingBox();
  const box = merged.boundingBox;
  const dim = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  const k = (2 / (Math.max(dim.x, dim.y, dim.z) || 1)) * (model.scale ?? 1);

  const sampler = new MeshSurfaceSampler(new THREE.Mesh(merged)).build();
  const out = new Float32Array(count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    sampler.sample(v);
    out[i * 3] = (v.x - c.x) * k;
    out[i * 3 + 1] = (v.y - c.y) * k;
    out[i * 3 + 2] = (v.z - c.z) * k;
  }
  return out;
}

export default function MorphPoints({
  models,
  activeIndex = 0,
  look = LOOKS.hologram,
  enabled = true,
  zoom = 1,
  lift = 0,
  dive = false,
  diveSec = 1.1,
  count = 24000,
  speed = 0.35,
  readoutRef,
  glitchRef,
  reduced = false,
}) {
  const urls = models.map((m) => m.url);
  const gltfs = useGLTF(urls);
  const { size, camera, gl } = useThree();

  const target = useRef(activeIndex);
  target.current = activeIndex;
  const spin = useRef();
  const dv = useRef(-1); // момент старта «наезда» на камеру
  const fx = useRef({ index: 0, t0: -1, lastDeg: -1 });

  const samples = useMemo(
    () => gltfs.map((g, i) => sampleModel(g.scene, models[i], count)),
    [urls.join('|'), count] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const { geometry, material } = useMemo(() => {
    const from = new Float32Array(count * 3);
    const rnd = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = 2.5 * Math.cbrt(Math.random());
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      from[i * 3] = r * Math.sin(ph) * Math.cos(th);
      from[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
      from[i * 3 + 2] = r * Math.cos(ph);
      rnd[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(from, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aTo', new THREE.BufferAttribute(samples[0].slice(), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));
    const m = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uGlitch: { value: 0 },
        uScatter: { value: 0.6 },
        uPoint: { value: 2 },
        uPx: { value: gl.getPixelRatio() },
        uOpacity: { value: 0.7 },
        uColor: { value: new THREE.Color('#fff') },
        uColor2: { value: new THREE.Color('#fff') },
      },
    });
    fx.current = { index: 0, t0: -1, lastDeg: -1 };
    return { geometry: g, material: m };
  }, [samples, count, gl]);

  useEffect(() => {
    const aspect = size.width / size.height;
    camera.position.set(0, 1.4, 4.2 * Math.max(1, 1.15 / aspect));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [size, camera]);

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    const f = fx.current;
    if (!enabled) {
      // загрузчик: прогреваем шейдер, анимацию сборки не стартуем
      material.uniforms.uProgress.value = 0;
      f.t0 = -1;
      return;
    }
    if (f.t0 < 0) f.t0 = t;

    if (target.current !== f.index) {
      const pos = geometry.attributes.position;
      const to = geometry.attributes.aTo;
      pos.array.set(samples[f.index]); // старт — с предыдущей модели
      to.array.set(samples[target.current]);
      pos.needsUpdate = true;
      to.needsUpdate = true;
      f.index = target.current;
      f.t0 = t;
    }

    const k = Math.min((t - f.t0) / 1.8, 1);
    const u = material.uniforms;
    u.uTime.value = t;
    u.uProgress.value = reduced ? 1 : k;
    let dk = 0;
    if (dive && !reduced) {
      if (dv.current < 0) dv.current = t;
      dk = Math.min((t - dv.current) / diveSec, 1);
    } else dv.current = -1;
    const glitch = (!reduced && k < 0.25 && Math.random() < 0.5) || dk > 0.1 ? 1 : 0;
    u.uGlitch.value = glitch;
    u.uScatter.value = look.scatter;
    u.uPoint.value = look.point;
    u.uOpacity.value = look.dots;
    u.uColor.value.set(look.color);
    u.uColor2.value.set(look.color2);
    material.blending = look.blending === 'normal' ? THREE.NormalBlending : THREE.AdditiveBlending;
    if (glitchRef) glitchRef.current = glitch;

    if (spin.current) {
      spin.current.rotation.y += reduced ? 0 : delta * speed;
      spin.current.position.y = lift;
      spin.current.position.z = dk * dk * dk * (camera.position.z - 0.5);
      const deg = Math.round((((spin.current.rotation.y * 180) / Math.PI) % 360 + 360) % 360);
      if (readoutRef?.current && deg !== f.lastDeg) {
        f.lastDeg = deg;
        readoutRef.current.textContent = `rot ${String(deg).padStart(3, '0')}°`;
      }
    }
  });

  return (
    <group ref={spin} scale={zoom}>
      <points geometry={geometry} material={material} frustumCulled={false} />
    </group>
  );
}

// import { useEffect, useMemo, useRef } from 'react';
// import { useFrame, useThree } from '@react-three/fiber';
// import { useGLTF } from '@react-three/drei';
// import * as THREE from 'three';
// import { LOOKS, makeMaterial, applyLook, applyMaterial } from './GlitchMaterial';

// /*
//   Режим mesh: прозрачные глитч-модели (стирание сверху вниз → перерисовка снизу вверх).

//   Props:
//     models      — [{ url, scale, position }]
//     mode        — 'swap' | 'cluster'
//     activeIndex — номер модели (управляемый режим)
//     look        — объект из LOOKS (цвет, яркость слоёв, blending…)
//     glitchRef   — ref, куда пишется текущая сила глитча (для хроматической аберрации)
// */

// function prepare(scene, model) {
//   const box = new THREE.Box3().setFromObject(scene);
//   const dim = box.getSize(new THREE.Vector3());
//   const center = box.getCenter(new THREE.Vector3());
//   const maxDim = Math.max(dim.x, dim.y, dim.z) || 1;
//   const k = (2 / maxDim) * (model.scale ?? 1);
//   const bounds = { minY: box.min.y, height: dim.y || 1, size: maxDim };

//   const solidMat = makeMaterial(false, bounds);
//   const wireMat = makeMaterial(true, bounds);

//   return {
//     solid: applyMaterial(scene.clone(true), solidMat),
//     wire: applyMaterial(scene.clone(true), wireMat),
//     mats: [solidMat, wireMat],
//     k,
//     offset: center.multiplyScalar(-k),
//     position: model.position ?? [0, 0, 0],
//   };
// }

// export const preloadModels = (models) => useGLTF.preload(models.map((m) => m.url));

// export default function SkateparkStage({
//   models,
//   mode = 'swap',
//   activeIndex,
//   look = LOOKS.hologram,
//   speed = 0.35,
//   onIndex,
//   readoutRef,
//   triggerRef,
//   glitchRef,
//   reduced = false,
// }) {
//   const urls = models.map((m) => m.url);
//   const gltfs = useGLTF(urls);
//   const { size, camera } = useThree();

//   const controlled = activeIndex !== undefined;
//   const target = useRef(activeIndex ?? 0);
//   target.current = activeIndex ?? 0;

//   const spin = useRef();
//   const groups = useRef([]);
//   const fx = useRef({
//     phase: 'in',
//     t0: -1,
//     nextAt: 4,
//     nextMicro: 1.2,
//     microEnd: 0,
//     reveal: 0,
//     glitch: 0,
//     index: Math.min(activeIndex ?? 0, models.length - 1),
//     force: false,
//     lastDeg: -1,
//   });

//   // материалы НЕ пересоздаются при смене look — только обновляются uniform'ы
//   const items = useMemo(
//     () => gltfs.map((g, i) => prepare(g.scene, models[i])),
//     [urls.join('|')] // eslint-disable-line react-hooks/exhaustive-deps
//   );

//   useEffect(() => {
//     items.forEach((it) => applyLook(it.mats, look));
//   }, [items, look]);

//   useEffect(() => {
//     if (triggerRef) triggerRef.current = () => (fx.current.force = true);
//   }, [triggerRef]);

//   useEffect(() => {
//     const aspect = size.width / size.height;
//     camera.position.set(0, 1.4, 4.2 * Math.max(1, 1.15 / aspect));
//     camera.lookAt(0, 0, 0);
//     camera.updateProjectionMatrix();
//   }, [size, camera]);

//   useFrame(({ clock }, delta) => {
//     const t = clock.elapsedTime;
//     const f = fx.current;
//     const n = items.length;

//     if (reduced) {
//       f.reveal = 1;
//       f.glitch = 0;
//       if (controlled) f.index = target.current;
//     } else if (f.phase === 'hold') {
//       f.reveal = 1;
//       if (t > f.nextMicro) {
//         f.microEnd = t + 0.1 + Math.random() * 0.15;
//         f.nextMicro = t + 1.5 + Math.random() * 2.5;
//       }
//       f.glitch = t < f.microEnd ? 1 : 0;

//       const needSwap = controlled && target.current !== f.index;
//       if (needSwap || f.force || (!controlled && t > f.nextAt)) {
//         f.force = false;
//         f.phase = 'out';
//         f.t0 = t;
//       }
//     } else if (f.phase === 'out') {
//       const k = Math.min((t - f.t0) / 0.55, 1);
//       f.glitch = 1;
//       f.reveal = 1 - k * k;
//       if (k >= 1) {
//         if (controlled) {
//           f.index = Math.min(target.current, n - 1);
//         } else if (mode === 'swap' && n > 1) {
//           f.index = (f.index + 1) % n;
//           onIndex?.(f.index);
//         }
//         f.phase = 'in';
//         f.t0 = t;
//       }
//     } else {
//       if (f.t0 < 0) f.t0 = t;
//       const k = Math.min((t - f.t0) / 1.5, 1);
//       f.reveal = 1 - Math.pow(1 - k, 3);
//       f.glitch = k > 0 && k < 0.35 && Math.random() < 0.5 ? 1 : 0;
//       if (k >= 1) {
//         f.phase = 'hold';
//         f.nextAt = t + 3.5 + Math.random() * 2.5;
//         f.nextMicro = t + 1.2;
//       }
//     }

//     if (glitchRef) glitchRef.current = f.glitch;

//     items.forEach((it, i) => {
//       let r;
//       if (mode === 'swap') {
//         r = i === f.index ? f.reveal : 0;
//       } else {
//         const stagger = 0.35;
//         r = THREE.MathUtils.clamp(f.reveal * (1 + stagger) - i * stagger, 0, 1);
//       }
//       it.mats.forEach((m) => {
//         m.uniforms.uTime.value = t;
//         m.uniforms.uGlitch.value = f.glitch;
//         m.uniforms.uReveal.value = r;
//       });
//       if (groups.current[i]) groups.current[i].visible = r > 0.001;
//     });

//     if (spin.current) {
//       spin.current.rotation.y += reduced ? 0 : delta * speed;
//       spin.current.position.x = f.glitch ? (Math.random() - 0.5) * 0.08 : 0;

//       const deg = Math.round((((spin.current.rotation.y * 180) / Math.PI) % 360 + 360) % 360);
//       if (readoutRef?.current && deg !== f.lastDeg) {
//         f.lastDeg = deg;
//         readoutRef.current.textContent = `rot ${String(deg).padStart(3, '0')}°`;
//       }
//     }
//   });

//   return (
//     <group ref={spin}>
//       {items.map((it, i) => (
//         <group
//           key={i}
//           ref={(g) => (groups.current[i] = g)}
//           position={mode === 'swap' ? [0, 0, 0] : it.position}
//         >
//           <group position={it.offset} scale={it.k}>
//             <primitive object={it.solid} />
//             <primitive object={it.wire} />
//           </group>
//         </group>
//       ))}
//     </group>
//   );
// }