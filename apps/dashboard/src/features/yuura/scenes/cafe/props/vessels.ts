import { Group, type Material, type Object3D } from "three";
import type { PropKit } from "./prop-shapes";

/**
 * 器皿与小物：杯碟、马克杯、豆罐、茶筒、一轮插、花盆、碗、铁壶、手冲壶、蛋糕、复古布丁杯、玻璃风铃。
 * 都比真实尺寸放大约 1.3 倍，像素化后口沿、把手、收腰还能分辨。坐标是底面中心（风铃是挂点中心）。
 */

/** 咖啡杯和杯碟；默认为空杯（用于货架收纳陈列），filled 为 true 时绘制咖啡液面。 */
export function addCupAndSaucer(
  kit: PropKit,
  parent: Object3D,
  x: number,
  y: number,
  z: number,
  filled = false,
) {
  const { porcelain, coffee } = kit.palette;
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0],
      [0.1, 0],
      [0.125, 0.014],
      [0.118, 0.02],
      [0, 0.012],
    ]),
    porcelain,
    { at: [x, y, z] },
  );
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0.012],
      [0.045, 0.012],
      [0.062, 0.03],
      [0.07, 0.09],
      [0.074, 0.104],
      [0.066, 0.104],
      [0.06, 0.036],
      [0, 0.03],
    ]),
    porcelain,
    { at: [x, y, z] },
  );
  if (filled) {
    kit.cylinder(parent, coffee, x, z, [y + 0.08, y + 0.088], 0.063, { cast: false });
  }
  kit.mesh(parent, kit.torus(0.026, 0.008, Math.PI), porcelain, {
    at: [x + 0.072, y + 0.065, z],
    rotation: [0, 0, -Math.PI / 2],
  });
}

/** 马克杯或汤吞杯：直筒略收口，带把手（汤吞杯没有把手）。 */
export function addMug(
  kit: PropKit,
  parent: Object3D,
  x: number,
  y: number,
  z: number,
  material: Material,
  handle: boolean,
) {
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0],
      [0.05, 0],
      [0.06, 0.008],
      [0.062, 0.11],
      [0.065, 0.125],
      [0.056, 0.125],
      [0.054, 0.014],
      [0, 0.014],
    ]),
    material,
    { at: [x, y, z] },
  );
  if (handle) {
    kit.mesh(parent, kit.torus(0.032, 0.01, Math.PI), material, {
      at: [x + 0.062, y + 0.065, z],
      rotation: [0, 0, -Math.PI / 2],
    });
  }
}

/** 咖啡豆玻璃罐：豆子装到肩部，玻璃肩和木盖。 */
export function addBeanJar(
  kit: PropKit,
  parent: Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1,
) {
  const { beans, glass, wood } = kit.palette;
  const s = scale;
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0],
      [0.07 * s, 0],
      [0.08 * s, 0.012 * s],
      [0.082 * s, 0.17 * s],
      [0, 0.17 * s],
    ]),
    beans,
    { at: [x, y, z] },
  );
  kit.mesh(
    parent,
    kit.lathe([
      [0.082 * s, 0.17 * s],
      [0.08 * s, 0.2 * s],
      [0.058 * s, 0.225 * s],
      [0.056 * s, 0.24 * s],
      [0, 0.24 * s],
    ]),
    glass,
    { at: [x, y, z] },
  );
  kit.cylinder(parent, wood, x, z, [y + 0.24 * s, y + 0.27 * s], 0.064 * s);
  kit.blob(parent, wood, [x, y + 0.28 * s, z], [0.022 * s, 0.016 * s, 0.022 * s]);
  // 玻璃底和侧边的一道反光
  kit.cylinder(parent, glass, x, z, [y, y + 0.012 * s], 0.074 * s);
  kit.box(
    parent,
    glass,
    [x - 0.06 * s, x - 0.04 * s],
    [y + 0.04 * s, y + 0.15 * s],
    [z + 0.07 * s, z + 0.084 * s],
    {
      cast: false,
    },
  );
}

/** 茶筒：圆筒、贴一圈和纸标签、盖子略宽。 */
export function addTeaCanister(
  kit: PropKit,
  parent: Object3D,
  x: number,
  y: number,
  z: number,
  body: Material,
  label: Material,
) {
  kit.cylinder(parent, body, x, z, [y, y + 0.17], 0.068);
  kit.cylinder(parent, label, x, z, [y + 0.06, y + 0.12], 0.07);
  kit.cylinder(parent, body, x, z, [y + 0.17, y + 0.21], 0.072);
  kit.blob(parent, kit.palette.woodDark, [x, y + 0.215, z], [0.02, 0.012, 0.02]);
}

/** 一轮插：细颈花瓶插一枝花。 */
export function addBudVase(
  kit: PropKit,
  parent: Object3D,
  x: number,
  y: number,
  z: number,
  vase: Material,
  bloom: Material,
) {
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0],
      [0.035, 0],
      [0.05, 0.035],
      [0.045, 0.09],
      [0.018, 0.14],
      [0.022, 0.165],
      [0.014, 0.165],
      [0, 0.15],
    ]),
    vase,
    { at: [x, y, z] },
  );
  kit.rod(parent, kit.palette.leafMid, [x, y + 0.15, z], [x + 0.03, y + 0.32, z], 0.006);
  kit.mesh(parent, kit.leaf(0.07, 0.03), kit.palette.leafMid, {
    at: [x + 0.012, y + 0.21, z],
    rotation: [0, 0.6, -0.9],
    cast: false,
  });
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    kit.blob(
      parent,
      bloom,
      [x + 0.03 + Math.cos(angle) * 0.025, y + 0.33, z + Math.sin(angle) * 0.025],
      [0.022, 0.014, 0.022],
    );
  }
  kit.blob(parent, kit.palette.cream, [x + 0.03, y + 0.336, z], [0.012, 0.01, 0.012]);
}

/** 花盆：外翻的口沿、往下收窄，里面一层土。radius 是口沿半径。 */
export function addPot(
  kit: PropKit,
  parent: Object3D,
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  material: Material,
) {
  const r = radius;
  const h = height;
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0],
      [r * 0.72, 0],
      [r * 0.92, h * 0.82],
      [r * 1.06, h * 0.84],
      [r * 1.06, h],
      [r * 0.94, h],
      [r * 0.9, h * 0.88],
      [0, h * 0.88],
    ]),
    material,
    { at: [x, y, z] },
  );
  kit.cylinder(parent, kit.palette.soil, x, z, [y + h * 0.88, y + h * 0.92], r * 0.9, {
    cast: false,
  });
}

/** 一摞碗：三只碗叠起来，中间一只换颜色。 */
export function addBowlStack(kit: PropKit, parent: Object3D, x: number, y: number, z: number) {
  const bowl = kit.lathe([
    [0, 0],
    [0.05, 0],
    [0.095, 0.045],
    [0.105, 0.058],
    [0.096, 0.058],
    [0.048, 0.012],
    [0, 0.012],
  ]);
  for (const [i, material] of [
    kit.palette.porcelain,
    kit.palette.sage,
    kit.palette.porcelain,
  ].entries()) {
    kit.mesh(parent, bowl, material, { at: [x, y + i * 0.028, z] });
  }
}

/** 南部铁壶：扁圆壶身、短壶嘴、提梁。 */
export function addTetsubin(kit: PropKit, parent: Object3D, x: number, y: number, z: number) {
  const { iron, black } = kit.palette;
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0],
      [0.08, 0],
      [0.115, 0.035],
      [0.12, 0.075],
      [0.085, 0.12],
      [0.05, 0.13],
      [0.05, 0.14],
      [0, 0.14],
    ]),
    iron,
    { at: [x, y, z] },
  );
  kit.blob(parent, black, [x, y + 0.15, z], [0.022, 0.018, 0.022]);
  kit.rod(parent, iron, [x + 0.1, y + 0.06, z], [x + 0.17, y + 0.12, z], 0.017);
  kit.mesh(parent, kit.torus(0.1, 0.009, Math.PI), black, { at: [x, y + 0.13, z] });
}

/** 细嘴手冲壶：不锈钢壶身、鹅颈壶嘴、木把手。 */
export function addGooseneckKettle(
  kit: PropKit,
  parent: Object3D,
  x: number,
  y: number,
  z: number,
) {
  const { steel, woodDark } = kit.palette;
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0],
      [0.08, 0],
      [0.085, 0.1],
      [0.06, 0.135],
      [0.03, 0.14],
      [0, 0.14],
    ]),
    steel,
    { at: [x, y, z] },
  );
  kit.mesh(
    parent,
    kit.tube(
      [
        [x + 0.07, y + 0.02, z],
        [x + 0.13, y + 0.05, z],
        [x + 0.15, y + 0.15, z],
        [x + 0.2, y + 0.19, z],
      ],
      0.009,
    ),
    steel,
    { at: [0, 0, 0] },
  );
  kit.mesh(parent, kit.torus(0.05, 0.012, Math.PI), woodDark, {
    at: [x - 0.08, y + 0.08, z],
    rotation: [0, 0, Math.PI / 2],
  });
}

/** 草莓蛋糕：高脚蛋糕盘、奶油蛋糕、顶上一圈草莓。 */
export function addCakeStand(kit: PropKit, parent: Object3D, x: number, y: number, z: number) {
  const { porcelain, cream, azuki, blush } = kit.palette;
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0],
      [0.07, 0],
      [0.03, 0.02],
      [0.025, 0.07],
      [0.16, 0.08],
      [0.16, 0.09],
      [0, 0.09],
    ]),
    porcelain,
    { at: [x, y, z] },
  );
  kit.cylinder(parent, cream, x, z, [y + 0.09, y + 0.2], 0.12);
  kit.cylinder(parent, blush, x, z, [y + 0.135, y + 0.15], 0.122, { cast: false });
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    kit.blob(
      parent,
      azuki,
      [x + Math.cos(angle) * 0.08, y + 0.22, z + Math.sin(angle) * 0.08],
      [0.026, 0.03, 0.026],
    );
  }
}

/** 昭和纯喫茶焦糖布丁高脚杯（プリン）：银色高脚甜点皿、金黄布丁、焦糖顶、奶油花与樱桃。 */
export function addPuddingCompote(kit: PropKit, parent: Object3D, x: number, y: number, z: number) {
  const { steel, custard, caramel, cream, azuki } = kit.palette;
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0],
      [0.065, 0],
      [0.026, 0.025],
      [0.022, 0.075],
      [0.11, 0.095],
      [0.125, 0.115],
      [0.115, 0.118],
      [0, 0.095],
    ]),
    steel,
    { at: [x, y, z] },
  );
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0.096],
      [0.072, 0.096],
      [0.062, 0.16],
      [0.056, 0.178],
      [0, 0.178],
    ]),
    custard,
    { at: [x, y, z] },
  );
  kit.mesh(
    parent,
    kit.lathe([
      [0.06, 0.165],
      [0.056, 0.184],
      [0.048, 0.192],
      [0, 0.192],
    ]),
    caramel,
    { at: [x, y, z] },
  );
  kit.blob(parent, cream, [x, y + 0.205, z], [0.028, 0.022, 0.028]);
  kit.blob(parent, azuki, [x + 0.008, y + 0.232, z], [0.018, 0.018, 0.018]);
}

/**
 * 门口玻璃风铃（風鈴）：挂在门楣内侧，细绳吊着玻璃铃身、舌珠和微微斜飘的短册纸条。
 * (x, y, z) 是顶部挂点坐标，整体向下垂约 0.4 米。
 */
export function addWindChime(kit: PropKit, parent: Object3D, x: number, y: number, z: number) {
  const { woodDark, brass, chimeGlass, tanzaku } = kit.palette;
  // 门楣挂钩固定不动，整个风铃以挂点为轴轻晃，下方短册纸条二级摆动
  kit.blob(parent, woodDark, [x, y, z], [0.016, 0.016, 0.016], { cast: false });
  const chime = new Group();
  chime.position.set(x, y, z);
  parent.add(chime);
  kit.rod(chime, brass, [0, 0, 0], [0, -0.08, 0], 0.006);
  // 玻璃风铃罩（圆鼓顶、略收口）
  kit.mesh(
    chime,
    kit.lathe([
      [0.058, -0.175],
      [0.068, -0.14],
      [0.062, -0.105],
      [0.036, -0.082],
      [0, -0.078],
    ]),
    chimeGlass,
    { at: [0, 0, 0], cast: false },
  );
  // 舌珠与短册纸条挂在铃内二级摆轴上
  const stripPivot = new Group();
  stripPivot.position.set(0, -0.14, 0);
  chime.add(stripPivot);
  kit.rod(stripPivot, brass, [0, 0, 0], [0, -0.08, 0], 0.005);
  kit.blob(stripPivot, chimeGlass, [0, -0.055, 0], [0.018, 0.018, 0.018], { cast: false });
  const strip = kit.mesh(stripPivot, kit.roundedBox(0.012, 0.18, 0.056, 0.004), tanzaku, {
    at: [-0.008, -0.17, 0.008],
    cast: false,
  });
  strip.rotation.set(0.08, 0.25, -0.06);
  return { chime, stripPivot };
}
