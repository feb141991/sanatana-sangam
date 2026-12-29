'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Moon, Pause, Play } from 'lucide-react';
import {
  formatClock,
  moonPhaseName,
  sunAltitudeDeg,
  type SolarGeometryInput,
} from './solarDayHelpers';

export type SkyPhase =
  | 'night'
  | 'predawn'
  | 'dawn'
  | 'morning'
  | 'afternoon'
  | 'dusk'
  | 'evening';

type SkyStop = {
  alt: number;
  zenith: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  fogD: number;
  sun: THREE.Color;
  light: number;
  stars: number;
};

const SKY_STOPS: SkyStop[] = [
  { alt: -18, zenith: new THREE.Color('#02040a'), horizon: new THREE.Color('#081020'), fog: new THREE.Color('#081020'), fogD: 0.011, sun: new THREE.Color('#6b7b9a'), light: 0.08, stars: 1.0 },
  { alt: -6, zenith: new THREE.Color('#0b1633'), horizon: new THREE.Color('#38314b'), fog: new THREE.Color('#272238'), fogD: 0.01, sun: new THREE.Color('#d97b55'), light: 0.2, stars: 0.65 },
  { alt: -1, zenith: new THREE.Color('#19335c'), horizon: new THREE.Color('#e89457'), fog: new THREE.Color('#b6775b'), fogD: 0.0085, sun: new THREE.Color('#ffb569'), light: 0.52, stars: 0.14 },
  { alt: 5, zenith: new THREE.Color('#255387'), horizon: new THREE.Color('#f4bc7c'), fog: new THREE.Color('#d2b08d'), fogD: 0.007, sun: new THREE.Color('#ffe09e'), light: 0.85, stars: 0 },
  { alt: 16, zenith: new THREE.Color('#1f518a'), horizon: new THREE.Color('#b4d2ec'), fog: new THREE.Color('#a4c4e0'), fogD: 0.0055, sun: new THREE.Color('#fff1c7'), light: 1.1, stars: 0 },
  { alt: 35, zenith: new THREE.Color('#16457d'), horizon: new THREE.Color('#a6cce9'), fog: new THREE.Color('#9ac0df'), fogD: 0.0045, sun: new THREE.Color('#fff7de'), light: 1.25, stars: 0 },
  { alt: 65, zenith: new THREE.Color('#103c73'), horizon: new THREE.Color('#9dc6e8'), fog: new THREE.Color('#94bede'), fogD: 0.004, sun: new THREE.Color('#fffaf0'), light: 1.32, stars: 0 },
];

const FALLBACK_GRADIENTS: Record<SkyPhase, string> = {
  night: 'linear-gradient(180deg, #040710 0%, #0A1326 52%, #162544 100%)',
  predawn: 'linear-gradient(180deg, #0B1328 0%, #222F52 55%, #7E575E 100%)',
  dawn: 'linear-gradient(180deg, #18294A 0%, #6E6378 52%, #E2945B 100%)',
  morning: 'linear-gradient(180deg, #25548A 0%, #5F99CC 56%, #C7DFF4 100%)',
  afternoon: 'linear-gradient(180deg, #1D4E87 0%, #4D88C4 56%, #B9D6EE 100%)',
  dusk: 'linear-gradient(180deg, #17213E 0%, #7C4B5C 52%, #DD7A48 100%)',
  evening: 'linear-gradient(180deg, #080F22 0%, #172544 54%, #393D5E 100%)',
};

function sampleSkyStop(altDeg: number): {
  zenith: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  fogD: number;
  sun: THREE.Color;
  light: number;
  stars: number;
} {
  if (altDeg <= SKY_STOPS[0].alt) return SKY_STOPS[0];
  const last = SKY_STOPS[SKY_STOPS.length - 1];
  if (altDeg >= last.alt) return last;
  for (let i = 0; i < SKY_STOPS.length - 1; i += 1) {
    const a = SKY_STOPS[i];
    const b = SKY_STOPS[i + 1];
    if (altDeg >= a.alt && altDeg <= b.alt) {
      const t = (altDeg - a.alt) / (b.alt - a.alt);
      const s = t * t * (3 - 2 * t);
      return {
        zenith: a.zenith.clone().lerp(b.zenith, s),
        horizon: a.horizon.clone().lerp(b.horizon, s),
        fog: a.fog.clone().lerp(b.fog, s),
        fogD: THREE.MathUtils.lerp(a.fogD, b.fogD, s),
        sun: a.sun.clone().lerp(b.sun, s),
        light: THREE.MathUtils.lerp(a.light, b.light, s),
        stars: THREE.MathUtils.lerp(a.stars, b.stars, s),
      };
    }
  }
  return last;
}

function sunPositionVector(minutes: number, sunriseMin: number, sunsetMin: number, geo: SolarGeometryInput): THREE.Vector3 {
  const altDeg = sunAltitudeDeg(minutes, geo);
  const dayLen = Math.max(60, sunsetMin - sunriseMin);
  const t = THREE.MathUtils.clamp((minutes - sunriseMin) / dayLen, -0.35, 1.35);
  const horizAngle = THREE.MathUtils.lerp(-Math.PI * 0.42, Math.PI * 0.42, t);
  const r = 48;
  const altRad = (altDeg * Math.PI) / 180;
  const y = Math.sin(altRad) * r;
  const horiz = Math.cos(altRad) * r;
  return new THREE.Vector3(Math.sin(horizAngle) * horiz, y, -Math.cos(horizAngle) * horiz);
}

interface Props {
  minutes: number;
  sunriseMin: number;
  sunsetMin: number;
  noonMin: number;
  latitudeDeg: number;
  declinationRad: number;
  moonPhaseFrac: number;
  skyPhase: SkyPhase;
  phaseLabel: string;
  playing: boolean;
  moonPeek: boolean;
  onScrubDelta: (deltaMinutes: number) => void;
  onTogglePlay: () => void;
  onToggleMoonPeek: () => void;
}

export function PanchangSkyCanvas({
  minutes,
  sunriseMin,
  sunsetMin,
  noonMin,
  latitudeDeg,
  declinationRad,
  moonPhaseFrac,
  skyPhase,
  phaseLabel,
  playing,
  moonPeek,
  onScrubDelta,
  onTogglePlay,
  onToggleMoonPeek,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const liveRef = useRef({
    minutes,
    sunriseMin,
    sunsetMin,
    noonMin,
    latitudeDeg,
    declinationRad,
    moonPhaseFrac,
    moonPeek,
  });
  liveRef.current = {
    minutes,
    sunriseMin,
    sunsetMin,
    noonMin,
    latitudeDeg,
    declinationRad,
    moonPhaseFrac,
    moonPeek,
  };

  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });
  const scrubRef = useRef(onScrubDelta);
  scrubRef.current = onScrubDelta;

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power', alpha: false });
    } catch {
      setWebglFailed(true);
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2('#10203a', 0.006);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.2, 220);
    camera.position.set(0, 4.2, 16.5);
    camera.lookAt(0, 4.6, -12);

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Sky dome shader
    const skyU = {
      uZenith: { value: new THREE.Color('#16457d') },
      uHorizon: { value: new THREE.Color('#a6cce9') },
      uSunDir: { value: new THREE.Vector3(0, 0.4, -0.9).normalize() },
      uSunColor: { value: new THREE.Color('#ffe0a8') },
    };
    const skyMat = track(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: skyU,
        vertexShader: `
          varying vec3 vWorldDir;
          void main() {
            vWorldDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uZenith;
          uniform vec3 uHorizon;
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          varying vec3 vWorldDir;
          void main() {
            vec3 d = normalize(vWorldDir);
            float h = clamp(d.y, 0.0, 1.0);
            vec3 col = mix(uHorizon, uZenith, pow(h, 0.56));
            float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
            float mie = pow(sunDot, 12.0) * 0.34 + pow(sunDot, 96.0) * 0.72;
            col += uSunColor * mie * smoothstep(-0.18, 0.16, uSunDir.y);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    );
    const skyMesh = new THREE.Mesh(track(new THREE.SphereGeometry(110, 32, 20)), skyMat);
    scene.add(skyMesh);

    // Volumetric FBM drifting clouds (1 draw call)
    const cloudU = {
      uTime: { value: 0 },
      uSkyTop: { value: new THREE.Color('#1f518a') },
      uSkyHorizon: { value: new THREE.Color('#b4d2ec') },
      uSunDir: { value: new THREE.Vector3(0, 0.4, -0.9).normalize() },
      uSunColor: { value: new THREE.Color('#fff1c7') },
    };
    const cloudMat = track(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        uniforms: cloudU,
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uSkyTop;
          uniform vec3 uSkyHorizon;
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          varying vec3 vDir;
          float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise2(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
              mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
              u.y
            );
          }
          float fbm(vec2 p) {
            float v = 0.0; float a = 0.5;
            for (int i = 0; i < 4; i++) { v += a * noise2(p); p *= 2.06; a *= 0.5; }
            return v;
          }
          void main() {
            vec3 d = normalize(vDir);
            if (d.y < 0.02) discard;
            vec2 uv = d.xz / (d.y + 0.14) * 1.45;
            uv.x += uTime * 0.008;
            uv.y += uTime * 0.003;
            float cov = smoothstep(0.49, 0.77, fbm(uv));
            float horizonFade = smoothstep(0.02, 0.25, d.y);
            float alpha = cov * horizonFade * 0.56;
            if (alpha < 0.01) discard;
            float sunScatter = pow(max(dot(d, normalize(uSunDir)), 0.0), 6.0);
            vec3 cloudCol = mix(uSkyHorizon * 1.08, uSkyTop * 0.7 + vec3(0.45), 0.58)
              + uSunColor * (0.28 * sunScatter);
            gl_FragColor = vec4(cloudCol, alpha);
          }
        `,
      }),
    );
    const cloudDome = new THREE.Mesh(track(new THREE.SphereGeometry(95, 28, 16)), cloudMat);
    scene.add(cloudDome);

    // Night stars
    const starPositions = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i += 1) {
      const th = (i * 2.39996) % (Math.PI * 2);
      const ph = Math.acos(0.18 + 0.8 * ((i * 0.6180339) % 1));
      starPositions[i * 3] = 90 * Math.sin(ph) * Math.cos(th);
      starPositions[i * 3 + 1] = 90 * Math.cos(ph);
      starPositions[i * 3 + 2] = 90 * Math.sin(ph) * Math.sin(th);
    }
    const starGeo = track(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = track(
      new THREE.PointsMaterial({ color: '#eef4ff', size: 0.42, transparent: true, opacity: 0.85, fog: false }),
    );
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Tidally-locked Procedural Tithi Moon with finite-difference craters
    const moonU = {
      uSunDir: { value: new THREE.Vector3(0.6, 0.3, -0.7).normalize() },
      uSkyBg: { value: new THREE.Color('#081020') },
      uDayBlend: { value: 0.0 },
    };
    const moonMat = track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: true,
        uniforms: moonU,
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vLocalPos;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            vLocalPos = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uSunDir;
          uniform vec3 uSkyBg;
          uniform float uDayBlend;
          varying vec3 vNormal;
          varying vec3 vLocalPos;
          float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
          float noise3(vec3 p) {
            vec3 i = floor(p); vec3 f = fract(p);
            vec3 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(mix(hash3(i), hash3(i+vec3(1,0,0)), u.x), mix(hash3(i+vec3(0,1,0)), hash3(i+vec3(1,1,0)), u.x), u.y),
              mix(mix(hash3(i+vec3(0,0,1)), hash3(i+vec3(1,0,1)), u.x), mix(hash3(i+vec3(0,1,1)), hash3(i+vec3(1,1,1)), u.x), u.y),
              u.z
            );
          }
          float fbm3(vec3 p) {
            float v = 0.0; float a = 0.5;
            for (int i = 0; i < 4; i++) { v += a * noise3(p); p *= 2.15; a *= 0.5; }
            return v;
          }
          float lunarH(vec3 p) {
            return fbm3(p * 3.4) * 0.65 + noise3(p * 14.0) * 0.25 + noise3(p * 32.0) * 0.10;
          }
          void main() {
            vec3 p = normalize(vLocalPos);
            float maria = smoothstep(0.36, 0.66, fbm3(p * 2.5 + vec3(1.1, 0.4, -0.8)));
            float cr = lunarH(p);
            float e = 0.015;
            vec3 grad = vec3(lunarH(p + vec3(e,0,0)) - cr, lunarH(p + vec3(0,e,0)) - cr, lunarH(p + vec3(0,0,e)) - cr) / e;
            vec3 N = normalize(vNormal - (grad - dot(grad, vNormal) * vNormal) * 0.16);
            vec3 L = normalize(uSunDir);
            float ndl = max(dot(N, L), 0.0);
            float term = smoothstep(-0.04, 0.08, dot(vNormal, L));
            float lommel = ndl / (ndl + max(vNormal.z, 0.15) * 0.42 + 0.001);
            vec3 albedo = mix(vec3(0.46, 0.44, 0.42), vec3(0.86, 0.84, 0.79), maria);
            albedo *= (0.85 + 0.28 * cr);
            vec3 lit = albedo * (lommel * term * 1.42 + 0.018);
            vec3 skyTint = uSkyBg * (1.0 - term * 0.42) * 0.9;
            vec3 col = mix(lit, max(lit * 0.9, skyTint), uDayBlend * 0.82);
            float rim = smoothstep(0.0, 0.2, max(vNormal.z, 0.0));
            gl_FragColor = vec4(col, rim * (1.0 - uDayBlend * 0.42));
          }
        `,
      }),
    );
    const moonMesh = new THREE.Mesh(track(new THREE.SphereGeometry(2.7, 48, 36)), moonMat);
    scene.add(moonMesh);

    const haloMat = track(
      new THREE.MeshBasicMaterial({
        color: '#dbe6fc',
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const moonHalo = new THREE.Mesh(track(new THREE.CircleGeometry(6.8, 32)), haloMat);
    scene.add(moonHalo);

    // Sun visual disc + glow
    const sunDiscMat = track(new THREE.MeshBasicMaterial({ color: '#fff3cf', fog: false }));
    const sunDisc = new THREE.Mesh(track(new THREE.SphereGeometry(1.75, 24, 16)), sunDiscMat);
    scene.add(sunDisc);

    // Lights
    const sunLight = new THREE.DirectionalLight('#fff1cf', 1.15);
    scene.add(sunLight);
    const hemi = new THREE.HemisphereLight('#8db4d8', '#332418', 0.55);
    scene.add(hemi);

    // Distant Ghat River Plane + Hills + Nagara Temple Silhouette + Evening Diyas
    const ground = new THREE.Mesh(
      track(new THREE.PlaneGeometry(180, 140)),
      track(new THREE.MeshStandardMaterial({ color: '#2b2016', roughness: 0.95 })),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.2;
    scene.add(ground);

    const riverMat = track(
      new THREE.MeshStandardMaterial({ color: '#1e3652', roughness: 0.16, metalness: 0.72 }),
    );
    const river = new THREE.Mesh(track(new THREE.PlaneGeometry(180, 32)), riverMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, -0.05, -24);
    scene.add(river);

    const stoneMat = track(new THREE.MeshStandardMaterial({ color: '#6b4f35', roughness: 0.88 }));
    const temple = new THREE.Group();
    temple.position.set(0, 0, -14);
    const pl = new THREE.Mesh(track(new THREE.BoxGeometry(8.5, 1.1, 7.2)), stoneMat);
    pl.position.y = 0.55;
    temple.add(pl);
    for (let i = 0; i < 6; i += 1) {
      const w = 3.4 - i * 0.42;
      const tier = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.9, w)), stoneMat);
      tier.position.set(0, 1.55 + i * 0.82, 0);
      temple.add(tier);
    }
    const amalaka = new THREE.Mesh(track(new THREE.CylinderGeometry(0.95, 1.05, 0.35, 16)), stoneMat);
    amalaka.position.y = 6.3;
    temple.add(amalaka);
    const kalasha = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.28, 0.95, 12)),
      track(new THREE.MeshStandardMaterial({ color: '#d89b32', roughness: 0.35, metalness: 0.8 })),
    );
    kalasha.position.y = 6.95;
    temple.add(kalasha);
    scene.add(temple);

    const diyaLight = new THREE.PointLight('#ff9d3b', 0, 16);
    diyaLight.position.set(0, 2.2, -10.5);
    scene.add(diyaLight);

    const syncSize = () => {
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(220, container.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);

    let rafId = 0;
    const t0 = performance.now();
    const currentCamY = new THREE.Vector3(0, 4.2, 16.5);
    const currentLook = new THREE.Vector3(0, 4.6, -12);

    const animate = () => {
      const cur = liveRef.current;
      const elapsed = reducedMotion ? 0 : (performance.now() - t0) / 1000;
      cloudU.uTime.value = elapsed;

      const geo: SolarGeometryInput = {
        latitudeDeg: cur.latitudeDeg,
        declinationRad: cur.declinationRad,
        noonMinutes: cur.noonMin,
      };
      const altDeg = sunAltitudeDeg(cur.minutes, geo);
      const sunVec = sunPositionVector(cur.minutes, cur.sunriseMin, cur.sunsetMin, geo);
      const stop = sampleSkyStop(altDeg);

      skyU.uZenith.value.copy(stop.zenith);
      skyU.uHorizon.value.copy(stop.horizon);
      skyU.uSunDir.value.copy(sunVec).normalize();
      skyU.uSunColor.value.copy(stop.sun);

      cloudU.uSkyTop.value.copy(stop.zenith);
      cloudU.uSkyHorizon.value.copy(stop.horizon);
      cloudU.uSunDir.value.copy(skyU.uSunDir.value);
      cloudU.uSunColor.value.copy(stop.sun);

      fog.color.copy(stop.fog);
      fog.density = stop.fogD;
      riverMat.color.copy(stop.horizon).multiplyScalar(0.5);
      starMat.opacity = stop.stars;
      stars.visible = stop.stars > 0.02;

      sunDisc.position.copy(sunVec);
      sunDisc.visible = altDeg > -5;
      sunDiscMat.color.copy(stop.sun);
      sunLight.position.copy(sunVec);
      sunLight.color.copy(stop.sun);
      sunLight.intensity = stop.light;
      diyaLight.intensity = altDeg < 4 ? THREE.MathUtils.clamp((4 - altDeg) / 10, 0, 1) * 1.4 : 0;

      // Moon celestial arc + exact phase vector
      const phaseAngle = cur.moonPhaseFrac * Math.PI * 2;
      const moonDir = new THREE.Vector3(-Math.sin(phaseAngle * 0.5) * 16, 13.5 + (cur.moonPeek ? 1.4 : 0), -46);
      moonMesh.position.copy(moonDir);
      moonMesh.lookAt(camera.position);
      const viewSun = new THREE.Vector3(Math.sin(phaseAngle), 0.14, -Math.cos(phaseAngle)).normalize();
      moonU.uSunDir.value.copy(viewSun);
      moonU.uSkyBg.value.copy(stop.zenith);
      moonU.uDayBlend.value = THREE.MathUtils.smoothstep(altDeg, -2, 18);

      moonHalo.position.copy(moonDir).add(new THREE.Vector3(0, 0, -0.5));
      moonHalo.lookAt(camera.position);
      haloMat.opacity = (1 - moonU.uDayBlend.value) * (cur.moonPeek ? 0.34 : 0.22);

      // Smooth camera tilt on Moon Focus
      const targetLookY = cur.moonPeek ? 11.8 : 4.6;
      const targetLookZ = cur.moonPeek ? -28 : -12;
      currentLook.lerp(new THREE.Vector3(0, targetLookY, targetLookZ), reducedMotion ? 1 : 0.12);
      currentCamY.lerp(new THREE.Vector3(0, cur.moonPeek ? 2.8 : 4.2, 16.5), reducedMotion ? 1 : 0.12);
      camera.position.copy(currentCamY);
      camera.lookAt(currentLook);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => {
        dragRef.current = { active: true, lastX: e.clientX };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.lastX;
        if (Math.abs(dx) >= 2) {
          dragRef.current.lastX = e.clientX;
          scrubRef.current(dx * 1.15);
        }
      }}
      onPointerUp={() => {
        dragRef.current.active = false;
      }}
      onPointerCancel={() => {
        dragRef.current.active = false;
      }}
      className="relative w-full h-[300px] sm:h-[340px] overflow-hidden select-none cursor-ew-resize"
      style={{ background: FALLBACK_GRADIENTS[skyPhase] }}
      aria-label="Interactive 3D Panchang Sky"
    >
      {!webglFailed && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full block"
          aria-hidden="true"
        />
      )}

      {/* Top readability scrim */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-28"
        style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0.22) 60%, transparent 100%)' }}
      />

      {/* Bottom dissolve scrim into CSS --surface-base */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28"
        style={{ background: 'linear-gradient(180deg, transparent 0%, var(--surface-base) 100%)' }}
      />

      {/* Bottom-left live solar & lunar clock pill + Play / Moon toggles */}
      <div className="absolute inset-x-4 bottom-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <div
          className="px-3 py-1.5 rounded-full text-[11px] font-semibold backdrop-blur-md"
          style={{
            background: 'var(--card-bg)',
            border: '1px solid var(--card-border)',
            color: 'var(--text-cream)',
          }}
        >
          {formatClock(minutes)} · {phaseLabel} · {moonPhaseName(moonPhaseFrac)}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="min-h-[36px] px-3 rounded-full text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer"
            style={{
              background: playing ? 'var(--brand-primary)' : 'var(--card-bg)',
              color: playing ? '#0C0A07' : 'var(--text-cream)',
              border: '1px solid var(--card-border)',
            }}
          >
            {playing ? <Pause size={12} /> : <Play size={12} />}
            <span>{playing ? 'Pause' : 'Play Day'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleMoonPeek}
            aria-pressed={moonPeek}
            className="min-h-[36px] px-3 rounded-full text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer"
            style={{
              background: moonPeek ? 'var(--brand-primary)' : 'var(--card-bg)',
              color: moonPeek ? '#0C0A07' : 'var(--text-cream)',
              border: '1px solid var(--card-border)',
            }}
          >
            <Moon size={12} />
            <span>Moon</span>
          </button>
        </div>
      </div>
    </div>
  );
}
