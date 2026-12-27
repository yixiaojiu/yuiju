import { Group, type Material, type Object3D } from "three";
import { type PropKit, type Range, seeded } from "./prop-shapes";

/**
 * 家具：吧台凳、葉丸小窝、木椅、单柱方桌、靠墙长椅、町家箱阶段木楼梯、复古摆钟、书。
 * 按角色比例做矮（坐面约 0.24~0.32 米），有腿、有横撑、坐垫鼓起来、台面有包边，像素化后轮廓清晰。
 */

/** 吧台凳：皮面圆坐垫、木圈、四条外撇的腿和一圈脚踏。 */
export function addBarStool(
  kit: PropKit,
  parent: Object3D,
  x: number,
  z: number,
  seatHeight: number,
) {
  const { leather, woodDark, wood, brass } = kit.palette;
  const h = seatHeight;
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0],
      [0.17, 0],
      [0.19, 0.02],
      [0.19, 0.035],
      [0.16, 0.055],
      [0, 0.06],
    ]),
    leather,
    { at: [x, h - 0.04, z] },
  );
  kit.cylinder(parent, wood, x, z, [h - 0.07, h - 0.04], 0.15);
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + (i * Math.PI) / 2;
    kit.rod(
      parent,
      woodDark,
      [x + Math.cos(angle) * 0.09, h - 0.07, z + Math.sin(angle) * 0.09],
      [x + Math.cos(angle) * 0.16, 0, z + Math.sin(angle) * 0.16],
      0.018,
    );
  }
  kit.mesh(parent, kit.torus(0.135, 0.01), brass, {
    at: [x, h * 0.35, z],
    rotation: [Math.PI / 2, 0, 0],
  });
}

/**
 * 葉丸的小窝：放在店门旁的暖和角落，藤编浅篮、蓬松抹茶软垫、搭着一角亚麻小毯子。
 */
export function addFoxBed(kit: PropKit, parent: Object3D, x: number, z: number) {
  const { kraft, woodDark, matcha, linen, cream } = kit.palette;
  const w = 0.54;
  const d = 0.44;
  // 浅藤编木筐底与三面围边（朝店内 -z 一侧留低入口，方便小狐狸钻进去）
  kit.mesh(parent, kit.roundedBox(w, 0.04, d, 0.015), woodDark, { at: [x, 0.02, z] });
  kit.mesh(parent, kit.roundedBox(w, 0.12, 0.055, 0.02), kraft, {
    at: [x, 0.075, z + d / 2 - 0.028],
  });
  for (const side of [-1, 1] as const) {
    kit.mesh(parent, kit.roundedBox(0.055, 0.12, d, 0.02), kraft, {
      at: [x + side * (w / 2 - 0.028), 0.075, z],
    });
  }
  kit.mesh(parent, kit.roundedBox(w - 0.06, 0.055, 0.05, 0.018), kraft, {
    at: [x, 0.045, z - d / 2 + 0.025],
  });
  // 蓬松软垫与搭在一角的小毯子
  kit.mesh(parent, kit.roundedBox(w - 0.11, 0.08, d - 0.1, 0.036), matcha, {
    at: [x, 0.08, z + 0.01],
  });
  kit.blob(parent, cream, [x, 0.122, z + 0.01], [0.02, 0.008, 0.02], { cast: false });
  const blanket = kit.mesh(parent, kit.roundedBox(0.22, 0.035, 0.24, 0.014), linen, {
    at: [x + 0.1, 0.115, z + 0.06],
  });
  blanket.rotation.set(0.12, -0.25, -0.08);
}

/**
 * 木椅：坐面加一块座布团，四条腿和横撑，靠背是两根立柱、一根顶梁和三根竖条。
 * facing 是坐着的人面朝的水平方向（弧度，0 朝 +z）。
 */
export function addChair(
  kit: PropKit,
  parent: Object3D,
  x: number,
  z: number,
  facing: number,
  cushion: Material,
) {
  const { wood, woodDark } = kit.palette;
  const seat = 0.24;
  const forward = (d: number, side: number, y: number): [number, number, number] => [
    x + Math.sin(facing) * d + Math.cos(facing) * side,
    y,
    z + Math.cos(facing) * d - Math.sin(facing) * side,
  ];
  const seatMesh = kit.mesh(parent, kit.roundedBox(0.36, 0.04, 0.34, 0.015), wood, {
    at: [x, seat - 0.02, z],
  });
  seatMesh.rotation.y = facing;
  const cushionMesh = kit.mesh(parent, kit.roundedBox(0.3, 0.035, 0.28, 0.016), cushion, {
    at: [x, seat + 0.016, z],
  });
  cushionMesh.rotation.y = facing;
  for (const d of [-0.14, 0.14]) {
    for (const side of [-0.15, 0.15]) {
      kit.rod(
        parent,
        woodDark,
        forward(d, side, seat - 0.04),
        forward(d * 1.08, side * 1.08, 0),
        0.016,
      );
    }
  }
  for (const side of [-0.15, 0.15]) {
    kit.rod(parent, woodDark, forward(-0.14, side, 0.08), forward(0.14, side, 0.08), 0.01);
  }
  // 靠背：在椅子后沿
  for (const side of [-0.15, 0.15]) {
    kit.rod(parent, wood, forward(-0.16, side, seat), forward(-0.19, side, seat + 0.36), 0.018);
  }
  const rail = kit.mesh(parent, kit.roundedBox(0.36, 0.06, 0.03, 0.012), wood, {
    at: forward(-0.19, 0, seat + 0.34),
  });
  rail.rotation.y = facing;
  for (const side of [-0.07, 0, 0.07]) {
    kit.rod(
      parent,
      woodDark,
      forward(-0.17, side, seat + 0.02),
      forward(-0.19, side, seat + 0.31),
      0.009,
    );
  }
}

/** 单柱方桌：台面包边，车削的立柱，十字脚。 */
export function addSquareTable(
  kit: PropKit,
  parent: Object3D,
  x: number,
  z: number,
  width: number,
  depth: number,
  top: number,
) {
  const { honey, wood, woodDark } = kit.palette;
  kit.mesh(parent, kit.roundedBox(width, 0.035, depth, 0.012), honey, { at: [x, top - 0.018, z] });
  kit.box(
    parent,
    wood,
    [x - width / 2 + 0.03, x + width / 2 - 0.03],
    [top - 0.07, top - 0.035],
    [z - depth / 2 + 0.03, z + depth / 2 - 0.03],
  );
  addTurnedPedestal(kit, parent, x, z, top - 0.07);
  for (const angle of [0, Math.PI / 2]) {
    const cross = kit.mesh(parent, kit.roundedBox(0.4, 0.035, 0.05, 0.012), woodDark, {
      at: [x, 0.018, z],
    });
    cross.rotation.y = angle;
  }
}

/** 桌子的车削立柱：中间鼓、两头收。 */
function addTurnedPedestal(kit: PropKit, parent: Object3D, x: number, z: number, height: number) {
  kit.mesh(
    parent,
    kit.lathe([
      [0.05, 0],
      [0.03, 0.05],
      [0.025, height * 0.4],
      [0.04, height * 0.55],
      [0.025, height * 0.7],
      [0.03, height],
      [0, height],
    ]),
    kit.palette.woodDark,
    { at: [x, 0, z] },
  );
}

/**
 * 长椅：靠墙的木长椅，前面一块挡板，座面上一排座布团，靠墙一排亚麻靠垫。
 * 长椅沿 z 方向放在左墙边，范围 x0..x1（x0 贴墙）、z0..z1。
 */
export function addWallBench(
  kit: PropKit,
  parent: Object3D,
  [x0, x1]: Range,
  [z0, z1]: Range,
  cushions: readonly Material[],
) {
  const { wood, woodDark, honey, linen, cream } = kit.palette;
  const seat = 0.22;
  kit.box(parent, wood, [x0, x1 - 0.04], [0.04, seat - 0.035], [z0, z1]);
  kit.box(parent, woodDark, [x1 - 0.05, x1 - 0.02], [0.02, seat - 0.035], [z0, z1]);
  kit.box(parent, woodDark, [x0, x1 - 0.06], [0, 0.04], [z0 + 0.02, z1 - 0.02]);
  kit.mesh(parent, kit.roundedBox(x1 - x0, 0.035, z1 - z0, 0.012), honey, {
    at: [(x0 + x1) / 2, seat - 0.018, (z0 + z1) / 2],
  });
  const count = cushions.length;
  const span = (z1 - z0) / count;
  for (const [i, material] of cushions.entries()) {
    const zc = z0 + span * (i + 0.5);
    kit.mesh(parent, kit.roundedBox(x1 - x0 - 0.14, 0.05, span - 0.06, 0.022), material, {
      at: [(x0 + x1) / 2 + 0.05, seat + 0.025, zc],
    });
    kit.blob(parent, cream, [(x0 + x1) / 2 + 0.05, seat + 0.052, zc], [0.016, 0.006, 0.016], {
      cast: false,
    });
    const pillow = kit.mesh(parent, kit.roundedBox(0.09, 0.26, span - 0.12, 0.04), linen, {
      at: [x0 + 0.07, seat + 0.15, zc],
    });
    pillow.rotation.z = -0.18;
  }
}

/**
 * 京都町家窄版箱阶段木楼梯：贴着右墙、从 z1 往后墙 z0 方向拾级而上通往二楼私宅。
 * 踏步用木纹材质配黄铜防滑压条、踢面用竖条杉木、两侧带斜向深木梯帮，顶部挂三幅素雅布暖帘，
 * 入口处设拦绳和「请勿入内」小木牌。
 */
export function addMachiyaStairs(
  kit: PropKit,
  parent: Object3D,
  [x0, x1]: Range,
  [z0, z1]: Range,
  topY: number,
  wallHeight: number,
  materials: {
    tread: Material;
    riser: Material;
    privateSign: Material;
  },
) {
  const { wood, woodDark, woodLight, honey, brass, kraft, sage, matcha, shelfStrip } = kit.palette;
  const stepCount = 7;
  const landingDepth = 0.22;
  const runLength = z1 - z0 - landingDepth;
  const stepDepth = runLength / stepCount;
  const stepHeight = topY / stepCount;
  const centerX = (x0 + x1) / 2;

  // 逐级踏步（世界坐标木纹）、竖条木踢面、踏步前缘黄铜防滑条与两侧阶梯梯帮
  for (let i = 0; i < stepCount; i++) {
    const sz1 = z1 - i * stepDepth;
    const sz0 = sz1 - stepDepth;
    const yBottom = i * stepHeight;
    const yTop = (i + 1) * stepHeight;
    // 竖条木踢面与踏步下方阴角暗槽
    kit.box(
      parent,
      materials.riser,
      [x0 + 0.045, x1 - 0.045],
      [yBottom, yTop - 0.04],
      [sz1 - 0.042, sz1 - 0.008],
    );
    kit.box(
      parent,
      woodDark,
      [x0 + 0.045, x1 - 0.045],
      [yTop - 0.054, yTop - 0.038],
      [sz1 - 0.025, sz1 + 0.004],
    );
    // 带木纹的实木踏步板（前缘略挑出）
    kit.box(
      parent,
      materials.tread,
      [x0 + 0.04, x1 - 0.04],
      [yTop - 0.038, yTop],
      [sz0, sz1 + 0.018],
    );
    // 踏步前缘细黄铜防滑压条（ノンスリップ）
    kit.box(
      parent,
      brass,
      [x0 + 0.075, x1 - 0.075],
      [yTop - 0.004, yTop + 0.006],
      [sz1 - 0.006, sz1 + 0.014],
      { cast: false },
    );
    // 左右两侧阶梯状深木梯帮（ささら桁），把每一级踏步镶进结构木框里
    kit.box(parent, woodDark, [x0 + 0.01, x0 + 0.052], [yBottom, yTop + 0.055], [sz0, sz1 + 0.016]);
    kit.box(parent, woodDark, [x1 - 0.052, x1 - 0.01], [yBottom, yTop + 0.055], [sz0, sz1 + 0.016]);
    if (i >= 1) {
      kit.box(parent, wood, [x0 + 0.04, x1], [0, yBottom], [sz0, sz1 - 0.04]);
    }
  }

  // 顶层平台与后墙二楼门洞：深木内腔 + 顶部柔和微光 + 木杆三幅素雅布暖帘（のれん）
  kit.box(parent, wood, [x0 + 0.04, x1], [0, topY - 0.04], [z0, z0 + landingDepth]);
  kit.box(
    parent,
    materials.tread,
    [x0 + 0.03, x1 - 0.03],
    [topY - 0.04, topY],
    [z0, z0 + landingDepth + 0.015],
  );
  kit.box(parent, woodDark, [x0, x0 + 0.065], [topY, wallHeight], [z0, z0 + 0.095]);
  kit.box(parent, woodDark, [x1 - 0.065, x1], [topY, wallHeight], [z0, z0 + 0.095]);
  kit.box(parent, woodDark, [x0, x1], [wallHeight - 0.06, wallHeight], [z0, z0 + 0.1]);
  // 门洞深处暗木背板与门楣内侧的一缕柔和暖光（不再整块刺眼发白）
  kit.box(parent, woodDark, [x0 + 0.065, x1 - 0.065], [topY, wallHeight - 0.06], [z0, z0 + 0.03]);
  kit.box(
    parent,
    shelfStrip,
    [x0 + 0.09, x1 - 0.09],
    [wallHeight - 0.12, wallHeight - 0.075],
    [z0 + 0.03, z0 + 0.05],
    { cast: false, receive: false },
  );
  // 门帘木横杆与三片式苔绿/抹茶暖帘（留出两道清晰帘缝）
  const rodY = wallHeight - 0.09;
  const rodZ = z0 + 0.088;
  kit.rod(parent, woodDark, [x0 + 0.04, rodY, rodZ], [x1 - 0.04, rodY, rodZ], 0.013);
  const innerStart = x0 + 0.075;
  const innerEnd = x1 - 0.075;
  const gap = 0.026;
  const panelW = (innerEnd - innerStart - gap * 2) / 3;
  const norenPanels: Group[] = [];
  for (let i = 0; i < 3; i++) {
    const px0 = innerStart + i * (panelW + gap);
    const px1 = px0 + panelW;
    const pMidX = (px0 + px1) / 2;
    const fabric = i === 1 ? matcha : sage;
    // 顶部挂环深木色小折边留在横杆上，下垂布幅以横杆为上轴挂入枢轴组供微风轻摆
    kit.box(
      parent,
      woodDark,
      [px0 + 0.01, px1 - 0.01],
      [rodY - 0.018, rodY + 0.015],
      [rodZ - 0.012, rodZ + 0.014],
    );
    const panelPivot = new Group();
    panelPivot.position.set(pMidX, rodY - 0.014, rodZ);
    parent.add(panelPivot);
    const panelH = rodY - 0.014 - (wallHeight - 0.34);
    kit.box(panelPivot, fabric, [-panelW / 2, panelW / 2], [-panelH, 0], [-0.008, 0.012]);
    norenPanels.push(panelPivot);
  }

  // 箱阶段侧面（朝 -x）的紧凑收纳格子：两层旧书格、前下抽屉、上后小门
  const faceX = x0 + 0.04;
  kit.box(parent, woodDark, [x0, faceX], [0, 0.06], [z0, z1 - stepDepth]);
  for (const zPost of [z0 + 0.04, z0 + 0.62, z0 + 1.06]) {
    const hPost = Math.min(topY - 0.06, ((z1 - zPost) / runLength) * topY);
    kit.box(parent, woodDark, [x0, faceX + 0.02], [0.06, hPost], [zPost - 0.022, zPost + 0.022]);
  }
  kit.box(parent, woodDark, [x0 + 0.01, x0 + 0.2], [0.46, 0.5], [z0 + 0.04, z0 + 1.06]);
  kit.box(parent, woodDark, [x0 + 0.01, x0 + 0.2], [0.92, 0.96], [z0 + 0.04, z0 + 0.62]);
  addBookRow(kit, parent, "z", z0 + 0.08, x0 + 0.1, 0.06, 6, 52);
  addBookRow(kit, parent, "z", z0 + 0.08, x0 + 0.1, 0.5, 5, 63);
  kit.mesh(parent, kit.roundedBox(0.18, 0.18, 0.3, 0.025), kraft, {
    at: [x0 + 0.1, 0.16, z0 + 0.84],
  });
  kit.mesh(parent, kit.roundedBox(0.028, 0.34, 0.36, 0.008), woodLight, {
    at: [x0 + 0.025, 0.25, z1 - 0.4],
  });
  kit.box(parent, brass, [x0 - 0.008, x0 + 0.012], [0.24, 0.27], [z1 - 0.45, z1 - 0.35]);
  kit.mesh(parent, kit.roundedBox(0.028, 0.4, 0.48, 0.008), woodLight, {
    at: [x0 + 0.025, 1.18, z0 + 0.33],
  });
  kit.blob(parent, brass, [x0, 1.18, z0 + 0.48], [0.016, 0.016, 0.016]);

  // 开放侧木扶手、平行副横档和竖栏杆
  const railX = x0 + 0.036;
  const startZ = z1 - 0.04;
  const endZ = z0 + landingDepth;
  const startRailY = 0.72;
  const endRailY = topY + 0.4;
  kit.box(
    parent,
    woodDark,
    [railX - 0.028, railX + 0.028],
    [0, startRailY + 0.04],
    [startZ - 0.028, startZ + 0.028],
  );
  kit.blob(parent, honey, [railX, startRailY + 0.055, startZ], [0.036, 0.026, 0.036]);
  kit.box(
    parent,
    woodDark,
    [railX - 0.028, railX + 0.028],
    [topY - 0.04, endRailY + 0.03],
    [endZ - 0.028, endZ + 0.028],
  );
  kit.rod(parent, honey, [railX, startRailY, startZ], [railX, endRailY, endZ], 0.023);
  kit.rod(
    parent,
    woodDark,
    [railX, startRailY - 0.14, startZ],
    [railX, endRailY - 0.14, endZ],
    0.011,
  );
  for (let i = 1; i < stepCount; i++) {
    const t = i / stepCount;
    const bz = startZ + (endZ - startZ) * t;
    const byBottom = i * stepHeight;
    const byTop = startRailY + (endRailY - startRailY) * t;
    kit.rod(parent, woodDark, [railX, byBottom, bz], [railX, byTop, bz], 0.011);
  }

  // 入口「私宅请勿入内」拦绳与小木牌：右侧配一根低木短柱，横拉麻绳并居中悬挂朱红字告示牌
  const rightPostX = x1 - 0.046;
  const barrierZ = z1 + 0.02;
  kit.box(
    parent,
    woodDark,
    [rightPostX - 0.026, rightPostX + 0.026],
    [0, 0.64],
    [startZ - 0.026, startZ + 0.026],
  );
  kit.blob(parent, honey, [rightPostX, 0.655, startZ], [0.032, 0.022, 0.032]);
  kit.mesh(
    parent,
    kit.tube(
      [
        [railX, 0.56, barrierZ],
        [centerX - 0.14, 0.51, barrierZ + 0.015],
        [centerX + 0.14, 0.51, barrierZ + 0.015],
        [rightPostX, 0.56, barrierZ],
      ],
      0.011,
    ),
    kraft,
    { at: [0, 0, 0] },
  );
  kit.box(
    parent,
    woodDark,
    [centerX - 0.2, centerX + 0.2],
    [0.3, 0.53],
    [barrierZ - 0.01, barrierZ + 0.015],
  );
  kit.box(
    parent,
    materials.privateSign,
    [centerX - 0.185, centerX + 0.185],
    [0.315, 0.515],
    [barrierZ + 0.012, barrierZ + 0.02],
    { cast: false },
  );
  return { norenPanels };
}

/**
 * 复古挂墙摆钟（振り子時計）：装在后墙面（朝 +z），木框表盘、黄铜表圈和下方的黄铜钟摆。
 * 表针停在 16:40 左右（薄暮时刻）。
 */
export function addWallClock(kit: PropKit, parent: Object3D, x: number, y: number, z: number) {
  const { woodDark, wood, brass, cream, black } = kit.palette;
  // 上部表盘木箱与圆润顶盖
  kit.mesh(parent, kit.roundedBox(0.32, 0.32, 0.08, 0.035), woodDark, {
    at: [x, y + 0.16, z + 0.04],
  });
  kit.mesh(parent, kit.roundedBox(0.26, 0.26, 0.03, 0.02), wood, {
    at: [x, y + 0.16, z + 0.075],
  });
  // 表盘与黄铜表圈
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0],
      [0.105, 0],
      [0.105, 0.012],
      [0, 0.012],
    ]),
    cream,
    { at: [x, y + 0.16, z + 0.085], rotation: [Math.PI / 2, 0, 0], cast: false },
  );
  kit.mesh(parent, kit.torus(0.108, 0.011), brass, {
    at: [x, y + 0.16, z + 0.095],
    cast: false,
  });
  // 时针和分针：不转时都指向 12 点，由场景按时刻转
  const [hourHand, minuteHand] = [
    { length: 0.057, radius: 0.008 },
    { length: 0.079, radius: 0.006 },
  ].map(({ length, radius }) => {
    const hand = new Group();
    hand.position.set(x, y + 0.16, z + 0.1);
    kit.rod(hand, black, [0, 0, 0], [0, length, 0], radius);
    parent.add(hand);
    return hand;
  });
  kit.blob(parent, brass, [x, y + 0.16, z + 0.104], [0.012, 0.012, 0.01], { cast: false });

  // 下部钟摆箱：木框、暗色内腔和以表盘下沿为枢轴的黄铜圆摆
  kit.box(parent, woodDark, [x - 0.12, x + 0.12], [y - 0.34, y + 0.02], [z, z + 0.075]);
  kit.box(parent, black, [x - 0.085, x + 0.085], [y - 0.3, y - 0.01], [z + 0.055, z + 0.078], {
    cast: false,
  });
  const pendulum = new Group();
  pendulum.position.set(x, y - 0.02, z + 0.084);
  parent.add(pendulum);
  kit.rod(pendulum, brass, [0, 0, 0], [0, -0.22, 0], 0.006);
  kit.mesh(
    pendulum,
    kit.lathe([
      [0, 0],
      [0.036, 0],
      [0.036, 0.012],
      [0, 0.012],
    ]),
    brass,
    { at: [0, -0.22, -0.002], rotation: [Math.PI / 2, 0, 0], cast: false },
  );
  // 底部木饰托
  kit.mesh(parent, kit.roundedBox(0.28, 0.04, 0.09, 0.012), woodDark, {
    at: [x, y - 0.35, z + 0.045],
  });
  return { pendulum, hourHand, minuteHand };
}

const BOOK_COLORS = [
  "azuki",
  "cream",
  "sage",
  "kraft",
  "matcha",
  "woodLight",
  "terracotta",
] as const;

/**
 * 一排书：沿 along 方向（x 或 z）从 start 往正方向排 count 本，高矮、厚薄、颜色按序号变化，最后一本斜靠。
 * cross 是书在另一个水平方向上的中心坐标。返回这排书占的长度。
 */
export function addBookRow(
  kit: PropKit,
  parent: Object3D,
  along: "x" | "z",
  start: number,
  cross: number,
  y: number,
  count: number,
  seed: number,
) {
  let u = start;
  for (let i = 0; i < count; i++) {
    const thickness = 0.045 + seeded(seed + i) * 0.03;
    const height = 0.2 + seeded(seed * 7 + i) * 0.1;
    const depth = 0.17;
    const material =
      kit.palette[BOOK_COLORS[Math.floor(seeded(seed * 13 + i) * BOOK_COLORS.length)]];
    const leaning = i === count - 1;
    const center = u + thickness / 2 + (leaning ? 0.05 : 0);
    const book = kit.mesh(parent, kit.roundedBox(thickness, height, depth, 0.006), material, {
      at: along === "x" ? [center, y + height / 2, cross] : [cross, y + height / 2, center],
    });
    if (along === "z") {
      book.rotation.y = Math.PI / 2;
    }
    if (leaning) {
      book.rotation.z = along === "x" ? -0.35 : 0;
      book.rotation.x = along === "z" ? 0.35 : 0;
    }
    u += thickness + 0.004;
  }
  return u - start + 0.05;
}
