import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  LineSegments,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import { LIT_ROOM, type LitCafeHandles } from "./cafe-scene";

const DROP_COUNT = 2600;
/** 雨丝分布的范围（米）：以店为中心的一个大方盒，画面里店外的空白都在里面。 */
const FIELD = { half: 9, minY: -3, maxY: 6 } as const;

/**
 * 店外的雨：斜着落下的雨丝，只画在店外的空白里。
 * 店没有屋顶，挡在店内画面前面的雨丝不画。
 */
function createStreaks() {
  const positions = new Float32Array(DROP_COUNT * 6);
  const ends = new Float32Array(DROP_COUNT * 2);
  const seeds = new Float32Array(DROP_COUNT * 2);
  for (let i = 0; i < DROP_COUNT; i++) {
    const x = (Math.random() * 2 - 1) * FIELD.half;
    const y = Math.random() * (FIELD.maxY - FIELD.minY);
    const z = (Math.random() * 2 - 1) * FIELD.half;
    positions.set([x, y, z, x, y, z], i * 6);
    ends.set([0, 1], i * 2);
    seeds.fill(Math.random(), i * 2, i * 2 + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("tail", new BufferAttribute(ends, 1));
  geometry.setAttribute("seed", new BufferAttribute(seeds, 1));
  const material = new ShaderMaterial({
    uniforms: { time: { value: 0 }, amount: { value: 0 }, color: { value: new Color() } },
    vertexShader: `
      attribute float tail;
      attribute float seed;
      uniform float time;
      uniform float amount;
      varying float vAlpha;
      void main() {
        float height = ${(FIELD.maxY - FIELD.minY).toFixed(1)};
        vec3 p = position;
        p.y = ${FIELD.minY.toFixed(1)} + mod(position.y - time * (8.0 + seed * 3.0), height);
        // 雨被风吹斜，越往下越偏左。
        p.x += (p.y - 1.5) * 0.16;
        // 正对某个轴时视线分量是 0，加一点点避免除以 0。
        vec3 forward = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) + 1e-5;
        // 从雨滴沿视线往前，和店的方盒求交：先后穿过三对平面，进入点在离开点之前就是相交。
        // 盒底放到地板下 1 米：雨滴在地板下面时，拖在上方的尾巴也不能露进店里。
        vec3 boxMin = vec3(${(LIT_ROOM.minX - 0.3).toFixed(2)}, -1.0, ${(LIT_ROOM.minZ - 0.3).toFixed(2)});
        vec3 boxMax = vec3(${(LIT_ROOM.maxX + 0.3).toFixed(2)}, ${(LIT_ROOM.wallHeight + 0.1).toFixed(2)}, ${(LIT_ROOM.maxZ + 0.3).toFixed(2)});
        vec3 toMin = (boxMin - p) / forward;
        vec3 toMax = (boxMax - p) / forward;
        vec3 near = min(toMin, toMax);
        vec3 far = max(toMin, toMax);
        float enter = max(max(near.x, near.y), near.z);
        float leave = min(min(far.x, far.y), far.z);
        bool inside = enter < leave && leave > 0.0;
        vAlpha = (inside || seed > amount) ? 0.0 : (0.35 + 0.65 * fract(seed * 37.0)) * (1.0 - tail * 0.8);
        float streak = tail * (0.45 + seed * 0.35);
        p.y += streak;
        p.x += streak * 0.16;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 color;
      varying float vAlpha;
      void main() {
        gl_FragColor = vec4(color * vAlpha, vAlpha);
      }
    `,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const streaks = new LineSegments(geometry, material);
  streaks.frustumCulled = false;
  return streaks;
}

/** 窗边地上的水痕：雨天没有窗格光斑，换成两片很淡的冷光，里面有顺着玻璃流下的水的影子。 */
function createWindowRipples(windows: LitCafeHandles["sunWindows"]) {
  const length = 2.3;
  const geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const material = new ShaderMaterial({
    uniforms: { time: { value: 0 }, amount: { value: 0 }, color: { value: new Color() } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform float amount;
      uniform vec3 color;
      varying vec2 vUv;
      void main() {
        // 每道水痕占一条，左右轻轻扭动，影子一段一段往店里流。
        float lane = vUv.y * 9.0 + 0.35 * sin(vUv.x * 9.0 + floor(vUv.y * 9.0) * 2.1);
        float id = floor(lane);
        float line = 1.0 - smoothstep(0.12, 0.3, abs(fract(lane) - 0.5));
        float flow = smoothstep(0.35, 0.8, sin(vUv.x * 7.0 - time * (1.4 + fract(id * 0.37)) + id * 4.7));
        float edge = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.8, vUv.y) * smoothstep(1.0, 0.35, vUv.x);
        float light = edge * (1.0 - 0.75 * line * flow) * amount;
        gl_FragColor = vec4(color * light, light);
      }
    `,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const root = new Group();
  for (const { z } of windows) {
    const patch = new Mesh(geometry, material);
    patch.position.set(LIT_ROOM.minX + 0.4 + length / 2, 0.01, (z[0] + z[1]) / 2);
    patch.scale.set(length, 1, z[1] - z[0]);
    root.add(patch);
  }
  return { root, geometry, material };
}

/** 雨天的画面：店外的雨丝和窗边地上的水痕影子。 */
export function createCafeRain(windows: LitCafeHandles["sunWindows"]) {
  const streaks = createStreaks();
  const ripples = createWindowRipples(windows);
  const root = new Group();
  root.add(streaks, ripples.root);
  root.visible = false;

  return {
    root,
    /** amount 是雨量（0~1）；sky、windowColor 是当前的天色和窗户的颜色，雨丝和水痕跟着变亮变暗。 */
    set(amount: number, sky: Color, windowColor: Color, windowIntensity: number) {
      root.visible = amount > 0;
      streaks.material.uniforms.amount.value = amount;
      streaks.material.uniforms.color.value.copy(sky).multiplyScalar(1.6).addScalar(0.045);
      ripples.material.uniforms.amount.value = amount;
      ripples.material.uniforms.color.value
        .copy(windowColor)
        .multiplyScalar(0.07 * windowIntensity);
    },
    update(time: number) {
      streaks.material.uniforms.time.value = time;
      ripples.material.uniforms.time.value = time;
    },
    dispose() {
      streaks.geometry.dispose();
      streaks.material.dispose();
      ripples.geometry.dispose();
      ripples.material.dispose();
    },
  };
}
