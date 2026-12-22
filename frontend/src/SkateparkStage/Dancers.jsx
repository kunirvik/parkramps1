// import { useEffect, useMemo, useRef } from 'react';
// import { useFrame } from '@react-three/fiber';
// import { useFBX } from '@react-three/drei';
// import * as THREE from 'three';
// import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
// import { LOOKS, makeMaterial, applyLook } from './GlitchMaterial';

// /*
//   Ряд танцующих человечков из Mixamo (FBX) в том же глитч-стиле.
//   Появляются (перерисовываются снизу вверх) когда visible=true,
//   стираются когда visible=false.

//   url        — FBX с mixamo.com: Format = FBX Binary, Skin = With Skin,
//                желательно включить «In Place»
//   count      — сколько человечков
//   height     — высота одного человечка в единицах сцены (модели ~2 высотой)
//   spacing    — расстояние между ними по X
//   y, z       — положение ряда
//   clipIndex  — какой клип проигрывать (в файле с Mixamo он один)
// */

// // границы по Y в локальных координатах геометрии (в них считает шейдер)
// function localBounds(scene) {
//   let minY = Infinity;
//   let maxY = -Infinity;
//   scene.traverse((o) => {
//     if (!o.isMesh) return;
//     o.geometry.computeBoundingBox();
//     minY = Math.min(minY, o.geometry.boundingBox.min.y);
//     maxY = Math.max(maxY, o.geometry.boundingBox.max.y);
//   });
//   const h = maxY - minY || 1;
//   return { minY, height: h, size: h };
// }

// export default function Dancers({
//   visible,
//   url,
//   count = 5,
//   height = 0.7,
//   spacing = 0.55,
//   y = -0.95,
//   z = 0.8,
//   clipIndex = 0,
//   look = LOOKS.hologram,
//   reduced = false,
// }) {
//   // useFBX возвращает THREE.Group; клипы лежат в .animations
//   const fbx = useFBX(url);
//   const groups = useRef([]);
//   const state = useRef({ m: 0 });

//   const rig = useMemo(() => {
//     fbx.updateMatrixWorld(true);
//     // Mixamo в сантиметрах (и armature с масштабом) — нормализуем по реальной высоте
//     const box = new THREE.Box3().setFromObject(fbx);
//     const dim = box.getSize(new THREE.Vector3());
//     const center = box.getCenter(new THREE.Vector3());
//     const k = height / (dim.y || 1);
//     const bounds = localBounds(fbx);
//     const clip = fbx.animations[clipIndex] ?? fbx.animations[0];

//     const dancers = Array.from({ length: count }, (_, i) => {
//       const mats = [makeMaterial(false, bounds), makeMaterial(true, bounds)];
//       const mixers = mats.map((mat) => {
//         const root = cloneSkinned(fbx);
//         root.traverse((o) => {
//           if (o.isMesh) {
//             o.material = mat; // родные FBX-материалы (в т.ч. массивы) заменяем нашим
//             o.frustumCulled = false; // skinned-меши иначе могут пропадать
//           }
//         });
//         const mixer = new THREE.AnimationMixer(root);
//         if (clip) {
//           const a = mixer.clipAction(clip);
//           a.play();
//           a.time = i * 0.43; // чтобы не танцевали синхронно
//           a.timeScale = 0.9 + 0.08 * (i % 4);
//         }
//         return { root, mixer };
//       });
//       return { mats, mixers };
//     });

//     return { dancers, k, offset: [-center.x * k, -box.min.y * k, -center.z * k] };
//   }, [fbx, count, height, clipIndex]);

//   useEffect(() => {
//     rig.dancers.forEach((d) => applyLook(d.mats, look));
//   }, [rig, look]);

//   useFrame(({ clock }, delta) => {
//     const s = state.current;
//     const dir = visible ? 1 : -1;
//     s.m = THREE.MathUtils.clamp(s.m + dir * delta * (visible ? 1 / 1.5 : 1 / 0.55), 0, 1);
//     if (reduced) s.m = visible ? 1 : 0;

//     const moving = s.m > 0 && s.m < 1;
//     const glitch = !reduced && moving && Math.random() < 0.45 ? 1 : 0;
//     const S = 0.5; // «волна» появления: человечки возникают один за другим

//     rig.dancers.forEach((d, i) => {
//       const lin = THREE.MathUtils.clamp(
//         s.m * (1 + S) - (i / Math.max(count - 1, 1)) * S,
//         0,
//         1
//       );
//       const r = 1 - Math.pow(1 - lin, 3);
//       d.mats.forEach((m) => {
//         m.uniforms.uTime.value = clock.elapsedTime;
//         m.uniforms.uGlitch.value = glitch;
//         m.uniforms.uReveal.value = r;
//       });
//       if (groups.current[i]) groups.current[i].visible = r > 0.001;
//       if (s.m > 0) d.mixers.forEach((x) => x.mixer.update(delta));
//     });
//   });

//   const mid = (count - 1) / 2;
//   return (
//     <group position={[0, y, z]}>
//       {rig.dancers.map((d, i) => (
//         <group
//           key={i}
//           ref={(g) => (groups.current[i] = g)}
//           position={[(i - mid) * spacing, 0, -Math.abs(i - mid) * 0.12]}
//         >
//           <group position={rig.offset} scale={rig.k}>
//             {d.mixers.map((x, j) => (
//               <primitive key={j} object={x.root} />
//             ))}
//           </group>
//         </group>
//       ))}
//     </group>
//   );
// }


import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useFBX } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { LOOKS, makeMaterial, applyLook } from './glitchMaterial';

/*
  Танцующие человечки из Mixamo (FBX) в том же глитч-стиле.
  Стоят в разных точках вокруг модели и повёрнуты лицом к ней.
  Появляются (перерисовываются снизу вверх) когда visible=true,
  стираются когда visible=false.

  url        — FBX с mixamo.com (Format: FBX Binary, Skin: With Skin, лучше In Place)
  spots      — где стоит каждый человечек: массив
               { pos: [x, y, z], scale?: 1, turn?: 0 }
                 pos   — координаты в сцене (модель в центре [0,0,0], камера на z≈4)
                         x — влево/вправо, y — вверх/вниз, z — ближе к камере (+) / дальше (−)
                 scale — множитель размера именно этого человечка
                 turn  — доворот в градусах (если хочется, чтобы смотрел чуть в сторону)
               Если spots не задан — человечки встают дугой перед моделью (count штук).
  count      — сколько человечков в режиме дуги
  height     — высота одного человечка (модели ~2 высотой)
  target     — точка, НА которую они смотрят (по умолчанию центр модели)
  faceOffset — общий доворот в градусах, если ваш персонаж стоит спиной (поставьте 180)
  fit        — true: на узких экранах точки сдвигаются к центру, чтобы не уйти за край
  clipIndex  — какой клип проигрывать (в файле с Mixamo он один)
*/

// границы по Y в локальных координатах геометрии (в них считает шейдер)
function localBounds(scene) {
  let minY = Infinity;
  let maxY = -Infinity;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.computeBoundingBox();
    minY = Math.min(minY, o.geometry.boundingBox.min.y);
    maxY = Math.max(maxY, o.geometry.boundingBox.max.y);
  });
  const h = maxY - minY || 1;
  return { minY, height: h, size: h };
}

export default function Dancers({
  visible,
  url,
  spots,
  count = 5,
  height = 0.7,
  target = [0, 0, 0],
  faceOffset = 0,
  fit = true,
  clipIndex = 0,
  look = LOOKS.hologram,
  reduced = false,
}) {
  // useFBX возвращает THREE.Group; клипы лежат в .animations
  const fbx = useFBX(url);
  const { size } = useThree();
  const n = spots ? spots.length : count;
  const groups = useRef([]);
  const state = useRef({ m: 0 });
  const warm = useRef(0);

  const rig = useMemo(() => {
    fbx.updateMatrixWorld(true);
    // Mixamo в сантиметрах (и armature с масштабом) — нормализуем по реальной высоте
    const box = new THREE.Box3().setFromObject(fbx);
    const dim = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const k = height / (dim.y || 1);
    const bounds = localBounds(fbx);
    const clip = fbx.animations[clipIndex] ?? fbx.animations[0];

    const dancers = Array.from({ length: n }, (_, i) => {
      const mats = [makeMaterial(false, bounds), makeMaterial(true, bounds)];
      const mixers = mats.map((mat) => {
        const root = cloneSkinned(fbx);
        root.traverse((o) => {
          if (o.isMesh) {
            o.material = mat; // родные FBX-материалы (в т.ч. массивы) заменяем нашим
            o.frustumCulled = false; // skinned-меши иначе могут пропадать
          }
        });
        const mixer = new THREE.AnimationMixer(root);
        if (clip) {
          const a = mixer.clipAction(clip);
          a.play();
          a.time = i * 0.43; // чтобы не танцевали синхронно
          a.timeScale = 0.9 + 0.08 * (i % 4);
        }
        return { root, mixer };
      });
      return { mats, mixers };
    });

    return { dancers, k, offset: [-center.x * k, -box.min.y * k, -center.z * k] };
  }, [fbx, n, height, clipIndex]);

  const lookKey = JSON.stringify(look);
  useEffect(() => {
    rig.dancers.forEach((d) => applyLook(d.mats, look));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rig, lookKey]);

  useFrame(({ clock }, delta) => {
    // первые кадры рисуем всех невидимыми (reveal 0): компиляция шейдеров и загрузка
    // геометрии происходят сразу, а не в момент первого появления
    if (warm.current < 3) {
      warm.current++;
      rig.dancers.forEach((d, i) => {
        d.mats.forEach((m) => (m.uniforms.uReveal.value = 0));
        if (groups.current[i]) groups.current[i].visible = true;
      });
      return;
    }
    const s = state.current;
    const dir = visible ? 1 : -1;
    s.m = THREE.MathUtils.clamp(s.m + dir * delta * (visible ? 1 / 1.5 : 1 / 0.55), 0, 1);
    if (reduced) s.m = visible ? 1 : 0;

    const moving = s.m > 0 && s.m < 1;
    const glitch = !reduced && moving && Math.random() < 0.45 ? 1 : 0;
    const S = 0.5; // «волна» появления: человечки возникают один за другим

    rig.dancers.forEach((d, i) => {
      const lin = THREE.MathUtils.clamp(
        s.m * (1 + S) - (i / Math.max(n - 1, 1)) * S,
        0,
        1
      );
      const r = 1 - Math.pow(1 - lin, 3);
      d.mats.forEach((m) => {
        m.uniforms.uTime.value = clock.elapsedTime;
        m.uniforms.uGlitch.value = glitch;
        m.uniforms.uReveal.value = r;
      });
      if (groups.current[i]) groups.current[i].visible = r > 0.001;
      if (s.m > 0) d.mixers.forEach((x) => x.mixer.update(delta));
    });
  });

  // где стоят человечки: свои точки (spots) или дуга перед моделью
  const aspect = size.width / size.height;
  const sx = fit ? Math.min(1, aspect / 1.6) : 1; // на узком экране сдвигаем к центру
  const places =
    spots ??
    Array.from({ length: n }, (_, i) => {
      const ang = THREE.MathUtils.lerp(-100, 100, n > 1 ? i / (n - 1) : 0.5) * (Math.PI / 180);
      return { pos: [Math.sin(ang) * 1.8, -0.75, Math.cos(ang) * 1.0] };
    });

  return (
    <group>
      {rig.dancers.map((d, i) => {
        const pl = places[i];
        const x = pl.pos[0] * sx;
        // поворот вокруг Y так, чтобы «лицо» (+Z у Mixamo) смотрело на target
        const yaw =
          Math.atan2(target[0] - x, target[2] - pl.pos[2]) +
          ((faceOffset + (pl.turn ?? 0)) * Math.PI) / 180;
        return (
          <group
            key={i}
            ref={(g) => (groups.current[i] = g)}
            position={[x, pl.pos[1], pl.pos[2]]}
            rotation={[0, yaw, 0]}
            scale={pl.scale ?? 1}
          >
            <group position={rig.offset} scale={rig.k}>
              {d.mixers.map((m, j) => (
                <primitive key={j} object={m.root} />
              ))}
            </group>
          </group>
        );
      })}
    </group>
  );
}