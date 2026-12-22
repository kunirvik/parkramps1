import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';

/*
  PNG-фото (лучше с прозрачным фоном) в том же глитч-стиле, что и модели:
  голографическая заливка, светящийся контур, линии-сканы, RGB-расслоение,
  появление снизу вверх со светлой линией и глитч-разрывами.

  <GlitchSprite src="/skater.png" position={[0, 1.1, 0.4]} height={1.3}
                visible={slide === 0} look={look} zoom={zoom} lift={lift} />

  position / height — в единицах сцены (как у моделей); zoom и lift — те же,
  что у моделей, чтобы фото оставалось «приклеено» к скейтпарку.
  Яркость фото берётся из look.fill, толщина/яркость контура — из look.lines.
*/

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uTexel;
  uniform float uTime, uGlitch, uReveal, uFill, uLines, uScan, uEdge, uCA;
  uniform vec3 uColor, uColor2;
  varying vec2 vUv;

  float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  float lum(vec4 c) { return dot(c.rgb, vec3(0.299, 0.587, 0.114)) * c.a; }

  void main() {
    if (vUv.y > uReveal) discard;

    vec2 uv = vUv;
    float band = floor(uv.y * 14.0);
    float tick = floor(uTime * 14.0);
    float tear = step(0.75, hash(band + tick)) * uGlitch;
    uv.x += tear * (hash(band * 3.1 + tick) - 0.5) * 0.10;

    vec4 c = texture2D(uMap, uv);

    // RGB-расслоение по альфе
    float k = uCA * (0.003 + uGlitch * 0.015);
    float aR = texture2D(uMap, uv + vec2(k, 0.0)).a;
    float aB = texture2D(uMap, uv - vec2(k, 0.0)).a;

    // контур по яркости и альфе
    vec2 d = uTexel * 1.5;
    float ex = lum(texture2D(uMap, uv + vec2(d.x, 0.0))) - lum(texture2D(uMap, uv - vec2(d.x, 0.0)));
    float ey = lum(texture2D(uMap, uv + vec2(0.0, d.y))) - lum(texture2D(uMap, uv - vec2(0.0, d.y)));
    float e = clamp(length(vec2(ex, ey)) * 4.0, 0.0, 1.0);

    float scan = 0.5 + 0.5 * sin(vUv.y * 220.0 - uTime * 2.5);
    float flick = step(0.96, fract(sin(floor(uTime * 18.0) * 91.7) * 43758.5)) * uGlitch;

    float a = c.a * uFill * (0.35 + 0.65 * lum(c)) + e * uLines;
    a += (max(aR - c.a, 0.0) + max(aB - c.a, 0.0)) * uCA * 0.6;
    a *= 1.0 - uScan * 0.35 * (1.0 - scan);
    a *= 1.0 - flick * 0.8;

    float edge = 1.0 - smoothstep(0.0, 0.05, uReveal - vUv.y);
    a += edge * uEdge * c.a * step(uReveal, 0.999);

    vec3 col = mix(uColor, uColor2, vUv.y)
      + vec3(max(aR - c.a, 0.0), 0.0, max(aB - c.a, 0.0)) * uCA * 2.0;
    gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
  }
`;

export default function GlitchSprite({
  src,
  position = [0, 1.1, 0.4],
  height = 1.3,
  visible = true,
  look,
  zoom = 1,
  lift = 0,
  delay = 0, // секунд до появления (чтобы фото появлялись по очереди)
  reduced = false,
}) {
  const tex = useTexture(src);
  const group = useRef();
  const state = useRef({ m: 0 });
  const since = useRef(-1);

  const { mat, aspect } = useMemo(() => {
    tex.colorSpace = THREE.SRGBColorSpace;
    const w = tex.image.width;
    const h = tex.image.height;
    const m = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: tex },
        uTexel: { value: new THREE.Vector2(1 / w, 1 / h) },
        uTime: { value: 0 },
        uGlitch: { value: 0 },
        uReveal: { value: 0 },
        uFill: { value: 0.6 },
        uLines: { value: 0.8 },
        uScan: { value: 0.3 },
        uEdge: { value: 0.6 },
        uCA: { value: 0.3 },
        uColor: { value: new THREE.Color('#fff') },
        uColor2: { value: new THREE.Color('#fff') },
      },
    });
    return { mat: m, aspect: w / h };
  }, [tex]);

  const lookKey = JSON.stringify(look);
  useEffect(() => {
    if (!look) return;
    const u = mat.uniforms;
    u.uColor.value.set(look.color);
    u.uColor2.value.set(look.color2);
    u.uFill.value = Math.min(1, 0.25 + look.fill);
    u.uLines.value = Math.min(1, look.lines * 3);
    u.uScan.value = look.scan;
    u.uEdge.value = look.edge;
    u.uCA.value = look.ca;
    mat.blending = look.blending === 'normal' ? THREE.NormalBlending : THREE.AdditiveBlending;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mat, lookKey]);

  useFrame(({ clock }, delta) => {
    const s = state.current;
    const now = clock.elapsedTime;
    if (visible) {
      if (since.current < 0) since.current = now;
    } else since.current = -1;
    const go = visible && now - since.current >= delay;
    s.m = THREE.MathUtils.clamp(s.m + (go ? 1 : -1) * delta * (go ? 1 / 1.5 : 1 / 0.55), 0, 1);
    if (reduced) s.m = go ? 1 : 0;

    const moving = s.m > 0 && s.m < 1;
    const u = mat.uniforms;
    u.uTime.value = clock.elapsedTime;
    u.uGlitch.value = !reduced && moving && Math.random() < 0.45 ? 1 : 0;
    u.uReveal.value = 1 - Math.pow(1 - s.m, 3);

    if (group.current) {
      group.current.visible = s.m > 0.001;
      // лёгкое «парение»
      group.current.position.y =
        position[1] * zoom + lift + (reduced ? 0 : Math.sin(clock.elapsedTime * 1.2) * 0.03);
    }
  });

  return (
    <group
      ref={group}
      position={[position[0] * zoom, position[1] * zoom + lift, position[2] * zoom]}
    >
      <mesh material={mat} scale={[height * aspect * zoom, height * zoom, 1]}>
        <planeGeometry args={[1, 1]} />
      </mesh>
    </group>
  );
}