import {
  AdditiveBlending,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  Mesh,
  PointLight,
  Points,
  ShaderMaterial,
  SpotLight,
  Vector3,
} from "three";
import type { LitTuning } from "../../engine/tuning";
import { LIT_ROOM, type LitCafeHandles, type LitLampId } from "./cafe-scene";

/**
 * 窗光的光柱：每扇障子窗的上沿和下沿各拉一片斜面，顺着窗光方向一直落到地面。
 * uv.y 在窗口是 1、落地是 0，uv.x 横跨窗宽。窗光方向随时刻变化，aim 重新摆放落地的一端。
 */
function createWindowGodRays(windows: LitCafeHandles["sunWindows"]) {
  const material = new ShaderMaterial({
    uniforms: {
      color: { value: new Color("#ffd48c") },
      strength: { value: 0.2 },
      time: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 color;
      uniform float strength;
      uniform float time;
      varying vec2 vUv;
      void main() {
        float along = vUv.y;
        float lengthFade = pow(clamp(along, 0.0, 1.0), 1.55) * smoothstep(1.0, 0.9, along);
        // 正好落在边缘的像素 sin 会算出极小的负数，pow 得到 NaN 后会被泛光扩散成一大块黑，所以截到 0。
        float edge = pow(max(sin(vUv.x * 3.14159265), 0.0), 1.7);
        float drift = 0.92 + 0.08 * sin(vUv.y * 8.0 - time * 0.45 + vUv.x * 4.0);
        float alpha = lengthFade * edge * drift * strength;
        gl_FragColor = vec4(color * alpha, alpha);
      }
    `,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
  });

  // 每片光柱四个顶点：窗口左、落地左、窗口右、落地右。
  const slices = windows.flatMap((window) => window.y.map((y) => ({ y, z: window.z })));
  const positions = new Float32BufferAttribute(new Float32Array(slices.length * 12), 3);
  const uvs: number[] = [];
  const indices: number[] = [];
  for (const [index] of slices.entries()) {
    const base = index * 4;
    uvs.push(0, 1, 0, 0, 1, 1, 1, 0);
    indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", positions);
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);

  return {
    root: new Mesh(geometry, material),
    material,
    aim(sunDirection: Vector3) {
      for (const [index, { y, z }] of slices.entries()) {
        const reach = y / -sunDirection.y;
        for (const [side, edge] of z.entries()) {
          const vertex = index * 4 + side * 2;
          positions.setXYZ(vertex, LIT_ROOM.minX, y, edge);
          positions.setXYZ(
            vertex + 1,
            LIT_ROOM.minX + sunDirection.x * reach,
            0,
            edge + sunDirection.z * reach,
          );
        }
      }
      positions.needsUpdate = true;
      geometry.computeBoundingSphere();
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

function createPendantCones(positions: Vector3[]) {
  const height = 1.05;
  const geometry = new CylinderGeometry(0.11, 0.6, height, 28, 1, true);
  const material = new ShaderMaterial({
    uniforms: {
      color: { value: new Color("#ffca82") },
      strength: { value: 0.08 },
    },
    vertexShader: `
      varying float vFall;
      varying vec3 vNormalView;
      varying vec3 vPositionView;
      void main() {
        vFall = 0.5 - position.y / ${height.toFixed(2)};
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vPositionView = mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 color;
      uniform float strength;
      varying float vFall;
      varying vec3 vNormalView;
      varying vec3 vPositionView;
      void main() {
        float facing = abs(dot(normalize(vNormalView), normalize(-vPositionView)));
        float alpha = pow(max(1.0 - vFall, 0.0), 1.85) * pow(facing, 1.8) * strength;
        gl_FragColor = vec4(color * alpha, alpha);
      }
    `,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    side: DoubleSide,
  });

  const group = new Group();
  for (const pos of positions) {
    const cone = new Mesh(geometry, material);
    cone.position.set(pos.x, pos.y - height / 2, pos.z);
    group.add(cone);
  }

  return {
    root: group,
    material,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

function createParticles(steamAnchors: Vector3[]) {
  const dustCount = 320;
  const dustPos = new Float32Array(dustCount * 3);
  const dustPhase = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = LIT_ROOM.minX + Math.random() * (LIT_ROOM.maxX - LIT_ROOM.minX);
    dustPos[i * 3 + 1] = 0.4 + Math.random() * 1.8;
    dustPos[i * 3 + 2] = LIT_ROOM.minZ + Math.random() * (LIT_ROOM.maxZ - LIT_ROOM.minZ);
    dustPhase[i] = Math.random() * Math.PI * 2;
  }
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute("position", new BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("aPhase", new BufferAttribute(dustPhase, 1));
  const dustMat = new ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      color: { value: new Color("#ffdfa8") },
      pointScale: { value: 1 },
      strength: { value: 0.52 },
    },
    vertexShader: `
      attribute float aPhase;
      uniform float time;
      uniform float pointScale;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(time * 0.35 + aPhase) * 0.14;
        p.y += cos(time * 0.28 + aPhase * 1.3) * 0.1;
        vAlpha = 0.4 + 0.6 * sin(time * 1.1 + aPhase * 2.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = 2.5 * pointScale;
      }
    `,
    fragmentShader: `
      uniform vec3 color;
      uniform float strength;
      varying float vAlpha;
      void main() {
        float soft = smoothstep(0.5, 0.08, length(gl_PointCoord - 0.5));
        float a = soft * vAlpha * strength;
        gl_FragColor = vec4(color * a, a);
      }
    `,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    depthTest: true,
  });

  const puffsPerAnchor = 6;
  const steamCount = steamAnchors.length * puffsPerAnchor;
  const steamPos = new Float32Array(steamCount * 3);
  const steamSeed = new Float32Array(steamCount);
  let idx = 0;
  for (const anchor of steamAnchors) {
    for (let k = 0; k < puffsPerAnchor; k++) {
      steamPos[idx * 3] = anchor.x;
      steamPos[idx * 3 + 1] = anchor.y;
      steamPos[idx * 3 + 2] = anchor.z;
      steamSeed[idx] = k / puffsPerAnchor + Math.random() * 0.1;
      idx += 1;
    }
  }
  const steamGeo = new BufferGeometry();
  steamGeo.setAttribute("position", new BufferAttribute(steamPos, 3));
  steamGeo.setAttribute("aSeed", new BufferAttribute(steamSeed, 1));
  const steamMat = new ShaderMaterial({
    uniforms: { time: { value: 0 }, pointScale: { value: 1 }, boost: { value: 0 } },
    vertexShader: `
      attribute float aSeed;
      uniform float time;
      uniform float pointScale;
      uniform float boost;
      varying float vFade;
      void main() {
        float life = fract(time * (0.22 + boost * 0.16) + aSeed);
        vec3 p = position;
        p.y += life * (0.38 + boost * 0.18);
        p.x += sin(life * 5.2 + aSeed * 12.0) * (0.04 + boost * 0.02);
        vFade = sin(life * 3.14159265) * (1.0 - life * 0.4);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (3.2 + life * 4.0) * (1.0 + boost * 0.45) * pointScale;
      }
    `,
    fragmentShader: `
      uniform float boost;
      varying float vFade;
      void main() {
        float soft = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5));
        float a = soft * vFade * (0.15 + boost * 0.24);
        gl_FragColor = vec4(vec3(1.0, 0.94, 0.85) * a, a);
      }
    `,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    depthTest: true,
  });

  const group = new Group();
  group.add(new Points(dustGeo, dustMat), new Points(steamGeo, steamMat));
  return {
    root: group,
    dustMat,
    steamMat,
    dispose() {
      dustGeo.dispose();
      dustMat.dispose();
      steamGeo.dispose();
      steamMat.dispose();
    },
  };
}

/**
 * 开店时灯亮起的顺序：先开吧台，最后点前墙双人桌的灯和烛台；打烊时倒过来，吧台最后熄。
 */
const LAMP_ORDER: readonly LitLampId[] = [
  "bar",
  "register",
  "shelves",
  "kitchen",
  "door",
  "stairs",
  "bench",
  "frontTables",
];

export function createLitLighting(cafe: LitCafeHandles) {
  const lightGroup = new Group();

  const hemiLight = new HemisphereLight("#52628a", "#332219", 0.42);
  const ambientLight = new AmbientLight("#2e3348", 0.28);
  lightGroup.add(hemiLight, ambientLight);

  // 1. 窗光：从左墙外斜照进来，只能穿过两扇木格玻璃窗，窗格的影子落在长椅角前面的地上。
  // 方向随时刻变化（调光参数的高度角、水平偏转），灯始终在照射点外 12 米。
  const windowLight = new DirectionalLight("#ffcb7d", 5.0);
  windowLight.target.position.set(-1.5, 0, 0.25);
  const sunDirection = new Vector3();
  windowLight.castShadow = true;
  windowLight.shadow.mapSize.set(2048, 2048);
  windowLight.shadow.camera.left = -5.5;
  windowLight.shadow.camera.right = 5.5;
  windowLight.shadow.camera.top = 5.5;
  windowLight.shadow.camera.bottom = -5.5;
  windowLight.shadow.camera.near = 3;
  windowLight.shadow.camera.far = 22;
  windowLight.shadow.bias = -0.0005;
  windowLight.shadow.normalBias = 0.02;
  windowLight.shadow.radius = 2.4;
  lightGroup.add(windowLight, windowLight.target);

  // 2. 吧台主光：从客区上方斜照吧台，台面、器物和她的正面受光，吧台是全店最亮的地方。
  const barSpot = new SpotLight("#ffbe70", 7.2, 5.6, Math.PI * 0.36, 0.72, 1.3);
  barSpot.position.set(0.35, 2.3, 0.9);
  barSpot.target.position.set(0.35, 0.3, -1.7);
  barSpot.castShadow = true;
  barSpot.shadow.mapSize.set(1024, 1024);
  barSpot.shadow.bias = -0.0004;
  barSpot.shadow.radius = 2.6;
  lightGroup.add(barSpot, barSpot.target);

  // 3. 长椅角两张小桌的吊灯聚光
  const benchSpot = new SpotLight("#ffbe6e", 4.2, 3.6, Math.PI * 0.4, 0.76, 1.4);
  benchSpot.position.set(-2.35, 1.9, 0.4);
  benchSpot.target.position.set(-2.64, 0, 0.4);
  benchSpot.castShadow = true;
  benchSpot.shadow.mapSize.set(1024, 1024);
  benchSpot.shadow.bias = -0.0005;
  benchSpot.shadow.radius = 2.4;
  lightGroup.add(benchSpot, benchSpot.target);

  // 精简后的暖色点光：只保留与实体灯具和烛光一一对应的克制光源，各自归属一盏灯。
  const fills: { light: PointLight; weight: number; lamp: LitLampId }[] = [];
  for (const [x, y, z, dist, weight, lamp] of [
    // 吧台两盏吊灯
    [-0.65, 1.56, -0.54, 2.9, 1.1, "bar"],
    [1.15, 1.56, -0.54, 2.9, 1.1, "bar"],
    // 左墙长椅两张方桌的吊灯
    [-2.64, 1.2, -0.25, 2.2, 0.85, "bench"],
    [-2.64, 1.2, 1.05, 2.2, 0.85, "bench"],
    // 收银台台灯
    [2.1, 0.75, -1.72, 2.1, 1.05, "register"],
    // 后厨门纸格透出的微光
    [0.6, 1.2, -2.18, 2.3, 0.5, "kitchen"],
    // 楼梯间中段暖壁灯
    [3.04, 1.72, -1.55, 2.8, 1.0, "stairs"],
    // 右墙推拉门内侧柔和门光：覆盖石砖土間、风铃与葉丸小窝前上方，让小窝内的叶丸受暖光不发灰
    [2.88, 1.45, 2.12, 3.3, 0.88, "door"],
    // 前墙两张双人桌的小台灯与烛光
    [-2.03, 0.62, 1.94, 2.4, 0.95, "frontTables"],
    [0.29, 0.65, 1.92, 2.2, 0.7, "frontTables"],
  ] as const) {
    const p = new PointLight("#ffba66", 1.55 * weight, dist, 1.65);
    p.position.set(x, y, z);
    lightGroup.add(p);
    fills.push({ light: p, weight, lamp });
  }
  const candleFill = fills[fills.length - 1];

  const godRays = createWindowGodRays(cafe.sunWindows);
  const barCones = createPendantCones(cafe.pendantPositions.bar);
  const benchCones = createPendantCones(cafe.pendantPositions.bench);
  const particles = createParticles(cafe.steamAnchors);
  lightGroup.add(godRays.root, barCones.root, benchCones.root, particles.root);

  const background = new Color();
  const shadowCasters = [windowLight, barSpot, benchSpot];
  let tuning: LitTuning;
  let steamBoost = 0;
  const lampOn: Record<LitLampId, boolean> = {
    bar: true,
    register: true,
    shelves: true,
    kitchen: true,
    door: true,
    stairs: true,
    bench: true,
    frontTables: true,
  };
  const lit = (lamp: LitLampId) => (lampOn[lamp] ? 1 : 0);

  /** 各盏灯的灯光强度：调光参数里的灯具强度，乘上这盏灯开没开。 */
  function applyLampIntensities() {
    barSpot.intensity = tuning.pendantIntensity * 3.1 * lit("bar");
    benchSpot.intensity = tuning.pendantIntensity * 1.85 * lit("bench");
    for (const fill of fills) {
      fill.light.intensity = tuning.pendantIntensity * 0.85 * fill.weight * lit(fill.lamp);
    }
    barCones.material.uniforms.strength.value = tuning.coneStrength * lit("bar");
    benchCones.material.uniforms.strength.value = tuning.coneStrength * lit("bench");
  }

  function apply(next: LitTuning) {
    tuning = next;
    background.set(tuning.background);

    hemiLight.color.set(tuning.hemiSky);
    hemiLight.groundColor.set(tuning.hemiGround);
    hemiLight.intensity = tuning.hemiIntensity;
    ambientLight.color.set(tuning.ambientColor);
    ambientLight.intensity = tuning.ambientIntensity;

    windowLight.color.set(tuning.windowLightColor);
    windowLight.intensity = tuning.windowLightIntensity;
    const elevation = (tuning.sunElevation * Math.PI) / 180;
    const azimuth = (tuning.sunAzimuth * Math.PI) / 180;
    sunDirection.set(
      Math.cos(elevation) * Math.cos(azimuth),
      -Math.sin(elevation),
      Math.cos(elevation) * Math.sin(azimuth),
    );
    windowLight.position.copy(windowLight.target.position).addScaledVector(sunDirection, -12);
    godRays.aim(sunDirection);
    cafe.windowBackdropMaterial.color.set(tuning.windowBackdropColor);
    cafe.windowBackdropMaterial.emissive.set(tuning.windowBackdropColor);
    cafe.windowBackdropMaterial.emissiveIntensity = tuning.windowBackdropIntensity;

    applyLampIntensities();
    for (const light of shadowCasters) {
      light.shadow.radius = tuning.shadowSoftness;
    }

    godRays.material.uniforms.color.value.set(tuning.shaftColor);
    godRays.material.uniforms.strength.value = tuning.shaftStrength;
    particles.dustMat.uniforms.color.value.set(tuning.shaftColor);
    particles.dustMat.uniforms.strength.value = tuning.dustStrength;
  }

  return {
    lightGroup,
    background,
    apply,
    /** 亮着的灯占全部灯的比例，角色受光的下限按它在亮灯和熄灯之间过渡。 */
    get litFraction() {
      return LAMP_ORDER.filter((lamp) => lampOn[lamp]).length / LAMP_ORDER.length;
    },
    /**
     * 店里亮着的灯：level 从 0（全灭）到 1（全亮），按 LAMP_ORDER 的顺序一盏盏亮起，
     * 反过来从最后一盏开始一盏盏熄灭。灯是开关，不做渐暗。
     */
    setLamps(level: number) {
      for (const [index, lamp] of LAMP_ORDER.entries()) {
        lampOn[lamp] = level * LAMP_ORDER.length > index;
        cafe.setLampOn(lamp, lampOn[lamp]);
      }
      applyLampIntensities();
    },
    /**
     * 角色立牌受光要用的灯：环境光、天光、窗光，以及各盏点光源和聚光灯。
     * 立牌着色器按和场景材质相同的公式计算，角色和家具受到的是同一套光。
     */
    characterLights: {
      ambient: ambientLight,
      hemi: hemiLight,
      sun: windowLight,
      points: fills.map((fill) => fill.light),
      spots: [barSpot, benchSpot],
    },
    /** 粒子大小的倍率：像素网格渲染时一个画面像素更大，粒子要相应缩小。 */
    setPointScale(scale: number) {
      particles.dustMat.uniforms.pointScale.value = scale;
      particles.steamMat.uniforms.pointScale.value = scale;
    },
    /** 冲煮咖啡时短时加浓咖啡机蒸汽。 */
    boostSteam() {
      steamBoost = 1;
    },
    update(time: number, dt: number) {
      godRays.material.uniforms.time.value = time;
      particles.dustMat.uniforms.time.value = time;
      particles.steamMat.uniforms.time.value = time;
      steamBoost = Math.max(0, steamBoost - dt * 0.35);
      particles.steamMat.uniforms.boost.value = steamBoost;
      // 末位烛光点光源微弱呼吸颤动，和桌面火苗呼应
      const flicker = 1 + Math.sin(time * 7.8) * 0.08 + Math.sin(time * 13.1) * 0.04;
      candleFill.light.intensity =
        tuning.pendantIntensity * 0.85 * candleFill.weight * flicker * lit(candleFill.lamp);
    },
    dispose() {
      godRays.dispose();
      barCones.dispose();
      benchCones.dispose();
      particles.dispose();
    },
  };
}
