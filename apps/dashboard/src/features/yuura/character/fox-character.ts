import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  type Object3D,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";

/** 叶丸（小狐狸）的动作名称。 */
export type FoxActionName = "sit" | "idle" | "walk" | "sleep" | "happy";

export const foxActionLabels: Record<FoxActionName, string> = {
  sit: "坐着摇尾",
  idle: "四脚站立",
  walk: "小碎步走",
  sleep: "蜷缩打盹",
  happy: "开心蹦跶",
};

/** 放样雕塑的一层截面：[高度 y, 中心 x, 中心 z, 左右半径 rx, 前后半径 rz]。 */
type Ring = readonly [number, number, number, number, number];

const FOX_COLORS = {
  fur: "#fff9ee",
  furWarm: "#f6ecdc",
  earInner: "#eaaea6",
  eye: "#5a403c",
  nose: "#8f5a56",
  leaf: "#6ca853",
  stem: "#467038",
} as const;

/** 光照方向，和悠乃像素角色保持一致，预览页下明暗过渡统一。 */
const LIGHT_DIRECTION = new Vector3(-0.4, 0.85, 0.5).normalize();

/** 由几层椭圆截面平滑放样成封闭 3D 体积，适合捏毛茸茸身体、狐狸耳、大尾巴与弧形树叶。 */
function loftGeometry(rings: readonly Ring[], sides = 16) {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [y, cx, cz, rx, rz] of rings) {
    for (let i = 0; i <= sides; i += 1) {
      const a = (i / sides) * Math.PI * 2;
      positions.push(cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz);
    }
  }
  const stride = sides + 1;
  for (let row = 0; row < rings.length - 1; row += 1) {
    for (let i = 0; i < sides; i += 1) {
      const a = row * stride + i;
      const b = a + stride;
      // 保持外法线朝外（右手定则），确保场景打光和法线贴图明暗方向完全正确。
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const bottomCenter = positions.length / 3;
  positions.push(rings[0][1], rings[0][0], rings[0][2]);
  const topCenter = bottomCenter + 1;
  const last = rings.at(-1)!;
  positions.push(last[1], last[0], last[2]);
  const topStart = (rings.length - 1) * stride;
  for (let i = 0; i < sides; i += 1) {
    indices.push(bottomCenter, i, i + 1);
    indices.push(topCenter, topStart + i + 1, topStart + i);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function pivot(parent: Object3D, x: number, y: number, z: number) {
  const group = new Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

/**
 * 构建「叶丸」（纯奶白小狐狸，头顶一片翠绿小叶）的 3D 三渲二像素模型。
 * 全身含五官均由 3D 几何体构成，零视角绑定贴图，支持 360° 自由旋转与 0°~30° 俯视角；
 * 与悠乃共用 PIXEL = 0.04 比例尺，放进场景后恰好契合咖啡馆右下角的叶丸小窝。
 */
export function createFoxCharacter(initialAction: FoxActionName = "sit") {
  const root = new Group();
  const materials = new Map<string, ShaderMaterial>();
  const celShading = { value: 1 };

  function cel(hex: string, tone: "normal" | "soft" = "normal") {
    const key = `${hex}:${tone}`;
    const cached = materials.get(key);
    if (cached) {
      return cached;
    }
    const base = new Color(hex);
    const shade = base
      .clone()
      .multiply(tone === "soft" ? new Color(0.92, 0.89, 0.91) : new Color(0.84, 0.8, 0.84));
    const material = new ShaderMaterial({
      uniforms: {
        lit: { value: base },
        shade: { value: shade },
        light: { value: LIGHT_DIRECTION },
        celShading,
      },
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 lit;
        uniform vec3 shade;
        uniform vec3 light;
        uniform float celShading;
        varying vec3 vNormal;
        void main() {
          float litFactor = step(-0.08, dot(normalize(vNormal), light));
          vec3 color = mix(lit, mix(shade, lit, litFactor), celShading);
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    });
    materials.set(key, material);
    return material;
  }

  const sphere = new SphereGeometry(1, 16, 12);

  function addOval(
    parent: Object3D,
    hex: string,
    at: readonly [number, number, number],
    size: readonly [number, number, number],
    tone: "normal" | "soft" = "normal",
  ) {
    const mesh = new Mesh(sphere, cel(hex, tone));
    mesh.position.set(at[0], at[1], at[2]);
    mesh.scale.set(size[0], size[1], size[2]);
    parent.add(mesh);
    return mesh;
  }

  function addLoft(
    parent: Object3D,
    hex: string,
    rings: readonly Ring[],
    tone: "normal" | "soft" = "normal",
    sides = 16,
  ) {
    const mesh = new Mesh(loftGeometry(rings, sides), cel(hex, tone));
    parent.add(mesh);
    return mesh;
  }

  const whole = pivot(root, 0, 0, 0);
  const body = pivot(whole, 0, 0.16, 0);

  // 圆润毛茸茸躯干：略呈梨形，胸口饱满圆润，底部平稳贴地。
  addLoft(body, FOX_COLORS.fur, [
    [-0.14, 0, -0.02, 0.08, 0.12],
    [-0.1, 0, -0.01, 0.145, 0.195],
    [-0.02, 0, 0.0, 0.155, 0.215],
    [0.07, 0, 0.02, 0.135, 0.185],
    [0.14, 0, 0.04, 0.095, 0.12],
    [0.18, 0, 0.05, 0.055, 0.065],
  ]);
  // 胸口蓬松小毛领，侧面和正面都能看出毛茸茸的轮廓起伏。
  addOval(body, FOX_COLORS.fur, [0, 0.04, 0.15], [0.115, 0.1, 0.095], "soft");

  // 头部：圆润狐狸脸 + 前探的小尖吻部 + 3D 小黑鼻尖 + 极简纯 3D 小豆眼。
  const head = pivot(body, 0, 0.24, 0.14);
  addOval(head, FOX_COLORS.fur, [0, 0.02, 0], [0.168, 0.142, 0.152], "soft");
  // 左右脸颊毛茸茸略微鼓出（参考图标志性的软糯狐狸腮帮）。
  for (const side of [-1, 1] as const) {
    addOval(head, FOX_COLORS.fur, [side * 0.125, -0.02, 0.02], [0.065, 0.068, 0.085], "soft");
  }
  // 小尖吻部与卡准 30° 俯视角 1px 黄金尺寸的柔玫棕小鼻尖（半高 0.024 > 0.0231，稳出 1×1 像素）。
  addOval(head, FOX_COLORS.fur, [0, -0.03, 0.138], [0.072, 0.052, 0.082], "soft");
  addOval(head, FOX_COLORS.nose, [0, -0.012, 0.214], [0.023, 0.024, 0.022], "soft");

  // 极简纯 3D 暖可可棕小豆眼：精巧 1×1 像素比例留出可爱白毛呼吸感，闭眼保持 ~1px 细横线不断线。
  const eyes = ([-1, 1] as const).map((side) => {
    const eye = addOval(
      head,
      FOX_COLORS.eye,
      [side * 0.088, 0.016, 0.136],
      [0.022, 0.024, 0.02],
      "soft",
    );
    eye.rotation.y = side * 0.3;
    return { side, eye };
  });

  // 一对立体尖尖狐狸耳（略放大外张，暖桃粉耳窝稳稳凸出在外耳前表面，64×64 中耳形与粉色清晰可辨）。
  const ears = ([-1, 1] as const).map((side) => {
    const ear = pivot(head, side * 0.118, 0.112, -0.008);
    ear.rotation.z = -side * 0.3;
    ear.rotation.x = 0.08;
    addLoft(
      ear,
      FOX_COLORS.fur,
      [
        [-0.02, 0, 0, 0.074, 0.048],
        [0.05, 0, 0.002, 0.066, 0.04],
        [0.125, side * 0.006, 0.004, 0.042, 0.028],
        [0.184, side * 0.012, 0.006, 0.014, 0.011],
      ],
      "soft",
      12,
    );
    addLoft(
      ear,
      FOX_COLORS.earInner,
      [
        [0.012, 0, 0.032, 0.044, 0.024],
        [0.078, side * 0.004, 0.028, 0.036, 0.02],
        [0.138, side * 0.008, 0.02, 0.016, 0.012],
      ],
      "soft",
      10,
    );
    return { side, ear };
  });

  // 叶丸核心特征：平铺在两耳之间头顶曲面上的翠绿小树叶（叶底完全高于头顶最高点 0.162，杜绝穿模露白）。
  const leafPivot = pivot(head, 0, 0.186, 0.012);
  leafPivot.rotation.set(0.04, 0.18, 0);
  // 水平平铺的微拱叶面：沿本地 +Y 放样后再整体卧倒沿 +Z（从后脑向额头前铺开，左右恰好卡在两耳之间）。
  const leafBlade = pivot(leafPivot, 0, 0, -0.085);
  leafBlade.rotation.x = Math.PI / 2;
  addLoft(
    leafBlade,
    FOX_COLORS.leaf,
    [
      [0.0, 0, 0.012, 0.014, 0.012],
      [0.038, 0, -0.008, 0.05, 0.022],
      [0.088, 0, -0.016, 0.07, 0.024],
      [0.138, 0, -0.008, 0.054, 0.022],
      [0.178, 0, 0.008, 0.026, 0.016],
      [0.2, 0, 0.018, 0.008, 0.01],
    ],
    "normal",
    12,
  );
  // 叶尾后侧的一小段深绿叶柄，顺着头顶微微探出。
  const leafStem = pivot(leafPivot, 0, -0.01, -0.085);
  leafStem.rotation.x = -1.25;
  addLoft(
    leafStem,
    FOX_COLORS.stem,
    [
      [0, 0, 0, 0.012, 0.012],
      [0.042, 0, 0, 0.01, 0.01],
    ],
    "soft",
    8,
  );

  // 四条小短腿与小爪子。
  const frontLegs = ([-1, 1] as const).map((side) => {
    const leg = pivot(body, side * 0.078, -0.04, 0.125);
    addLoft(leg, FOX_COLORS.furWarm, [
      [-0.12, 0, 0.015, 0.036, 0.046],
      [-0.08, 0, 0.005, 0.034, 0.038],
      [0.0, 0, 0, 0.044, 0.044],
    ]);
    return { side, leg };
  });
  const backLegs = ([-1, 1] as const).map((side) => {
    const leg = pivot(body, side * 0.102, -0.04, -0.1);
    addLoft(leg, FOX_COLORS.furWarm, [
      [-0.12, 0, 0.015, 0.038, 0.052],
      [-0.07, 0, 0, 0.046, 0.054],
      [0.02, 0, -0.01, 0.062, 0.072],
    ]);
    return { side, leg };
  });

  // 标志性蓬松 S 形大尾巴（参考《稻荷恋之歌》：比身子更蓬松高翘，尾尖纯白微勾）。
  const tailPivot = pivot(body, 0, -0.02, -0.175);
  addLoft(
    tailPivot,
    FOX_COLORS.fur,
    [
      [-0.02, 0, 0.02, 0.048, 0.048],
      [0.04, 0, -0.04, 0.088, 0.088],
      [0.13, 0, -0.115, 0.135, 0.13],
      [0.25, 0, -0.155, 0.165, 0.155],
      [0.37, 0, -0.135, 0.152, 0.145],
      [0.47, 0, -0.085, 0.11, 0.105],
      [0.545, 0, -0.03, 0.056, 0.054],
      [0.59, 0, 0.015, 0.018, 0.018],
    ],
    "soft",
    16,
  );

  let action: FoxActionName = initialAction;

  function animate(time: number) {
    const blinking = time % 3.6 > 3.45;
    let eyeClosed = blinking;
    let eyeTilt = 0;

    // 默认复位
    whole.position.set(0, 0, 0);
    body.position.set(0, 0.16, 0);
    body.rotation.set(0, 0, 0);
    head.position.set(0, 0.24, 0.14);
    head.rotation.set(0, 0, 0);
    tailPivot.position.set(0, -0.02, -0.175);
    tailPivot.rotation.set(0, 0, 0);
    tailPivot.scale.set(1, 1, 1);
    leafPivot.rotation.set(0.04, 0.18, 0);
    for (const { side, ear } of ears) {
      ear.rotation.z = -side * 0.3;
    }

    if (action === "sit") {
      // 乖巧坐姿：身体、头、耳朵与头顶叶保持完全静止，大尾巴自然偏向右后侧舒展轻摇（正面不挡双耳轮廓）。
      body.position.set(0, 0.16, 0.01);
      body.rotation.x = -0.32;
      head.position.set(0, 0.235, 0.13);
      head.rotation.x = 0.32;
      for (const { side, leg } of frontLegs) {
        leg.position.set(side * 0.068, -0.02, 0.145);
        leg.rotation.set(0.32, 0, 0);
      }
      for (const { side, leg } of backLegs) {
        leg.position.set(side * 0.105, -0.08, -0.055);
        leg.rotation.set(-0.95, 0, 0);
      }
      tailPivot.position.set(0, -0.04, -0.175);
      tailPivot.rotation.set(
        -0.24,
        -0.28 + Math.sin(time * 2.2) * 0.12,
        -0.44 + Math.sin(time * 2.2) * 0.16,
      );
    } else if (action === "idle") {
      // 四脚站立待机：身躯与头部保持静止清晰，大尾巴自然偏向右后侧轻摇（正面完整露出两只尖狐耳）。
      body.position.set(0, 0.17, 0);
      head.position.set(0, 0.23, 0.16);
      for (const { side, leg } of frontLegs) {
        leg.position.set(side * 0.076, -0.05, 0.135);
        leg.rotation.set(0, 0, 0);
      }
      for (const { side, leg } of backLegs) {
        leg.position.set(side * 0.092, -0.05, -0.115);
        leg.rotation.set(0, 0, 0);
      }
      tailPivot.position.set(0, 0.01, -0.175);
      tailPivot.rotation.set(0.06, -0.24, -0.42 + Math.sin(time * 2.1) * 0.16);
    } else if (action === "walk") {
      // 四脚小碎步走：舒适步频 + 温和上下轻颠（不左右歪头防斜闪），配合明显迈腿与轻摆大尾一眼看出在走路。
      const phase = time * 7.2;
      const bounce = Math.abs(Math.sin(phase));
      body.position.set(0, 0.165 + bounce * 0.022, 0);
      head.position.set(0, 0.23, 0.16);
      for (const { side, leg } of frontLegs) {
        const swing = Math.sin(phase + (side > 0 ? 0 : Math.PI));
        leg.position.set(side * 0.076, -0.05 + Math.max(0, swing) * 0.018, 0.135);
        leg.rotation.set(swing * 0.52, 0, 0);
      }
      for (const { side, leg } of backLegs) {
        const swing = Math.sin(phase + (side > 0 ? Math.PI : 0));
        leg.position.set(side * 0.092, -0.05 + Math.max(0, swing) * 0.018, -0.115);
        leg.rotation.set(swing * 0.52, 0, 0);
      }
      tailPivot.position.set(0, 0.015, -0.175);
      tailPivot.rotation.set(0.02 + bounce * 0.06, -0.18, -0.34 + Math.sin(phase) * 0.22);
    } else if (action === "sleep") {
      // 蜷缩打盹：紧凑团成一团暖白糯米团子——四腿收拢藏于身下，大尾巴水平贴地紧绕身侧，全部件 y >= 0.02 不穿小窝。
      eyeClosed = true;
      body.position.set(0, 0.145, 0);
      body.rotation.set(0, 0, 0);
      head.position.set(-0.02, 0.125, 0.14);
      head.rotation.set(0.22, 0.26, 0.08);
      for (const { side, leg } of frontLegs) {
        leg.position.set(side * 0.062, -0.06, 0.105);
        leg.rotation.set(-1.45, 0, 0);
      }
      for (const { side, leg } of backLegs) {
        leg.position.set(side * 0.082, -0.06, -0.055);
        leg.rotation.set(1.45, 0, 0);
      }
      tailPivot.position.set(0.02, -0.02, -0.12);
      tailPivot.scale.set(0.84, 0.8, 0.84);
      tailPivot.rotation.set(0.06, -0.96, -1.42 + Math.sin(time * 1.6) * 0.03);
    } else {
      // 开心蹦跶：轻快小跳 + 弯弯眯眼笑 + 尾巴快速摇摆。
      const hop = Math.abs(Math.sin(time * 6.5));
      eyeClosed = true;
      eyeTilt = 0.22;
      whole.position.y = hop * 0.09;
      body.position.set(0, 0.16, -0.02);
      body.rotation.x = -0.35 - hop * 0.1;
      head.position.set(0, 0.23, 0.12);
      head.rotation.x = 0.32;
      head.rotation.z = Math.sin(time * 6.5) * 0.1;
      for (const { side, leg } of frontLegs) {
        leg.position.set(side * 0.072, 0.02, 0.145);
        leg.rotation.set(-0.35 - hop * 0.4, 0, 0);
      }
      for (const { side, leg } of backLegs) {
        leg.position.set(side * 0.102, -0.075, -0.06);
        leg.rotation.set(-0.65 + hop * 0.3, 0, 0);
      }
      tailPivot.position.set(0, -0.04, -0.175);
      tailPivot.rotation.set(-0.18, Math.sin(time * 11) * 0.28, Math.sin(time * 11) * 0.42);
      leafPivot.rotation.z = Math.sin(time * 11) * 0.1;
    }

    // 极简 3D 眼部：睁眼精致 1×1 小豆眼，闭眼拉宽成 ~1px 高细横线（不断线也不粗黑）。
    for (const { side, eye } of eyes) {
      if (eyeClosed) {
        eye.scale.set(0.034, 0.022, 0.02);
      } else {
        eye.scale.set(0.022, 0.024, 0.02);
      }
      eye.rotation.z = side * eyeTilt;
    }
  }

  return {
    root,
    play(next: FoxActionName) {
      action = next;
    },
    setCelShading(enabled: boolean) {
      celShading.value = enabled ? 1 : 0;
    },
    animate,
    dispose() {
      const geometries = new Set<BufferGeometry>();
      root.traverse((node) => {
        if (node instanceof Mesh) {
          geometries.add(node.geometry);
        }
      });
      for (const geometry of geometries) {
        geometry.dispose();
      }
      for (const material of materials.values()) {
        material.dispose();
      }
    },
  };
}

export type FoxCharacter = ReturnType<typeof createFoxCharacter>;
