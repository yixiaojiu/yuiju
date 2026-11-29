import { Group, type Object3D } from "three";
import { type PropKit, seeded } from "./prop-shapes";

/**
 * 吧台里的老式器具：复古拉杆式意式咖啡机、磨豆机、复古收银机、唱片机和唱片箱。
 * 都放在台面上，坐标是底面中心；除支持旋转的收银机外，默认正面朝 +z（朝着店里）。
 */

/**
 * 复古拉杆式意式咖啡机（紧凑小店尺寸）：奶油色机身、黄铜包边和铭牌，顶上温杯架摆着倒扣的杯子；
 * 正面两组冲煮头各带一根上扬的拉杆和黑柄手柄，下面是接水盘，侧面一根蒸汽棒，正面一只压力表。
 */
export function addEspressoMachine(
  kit: PropKit,
  parent: Object3D,
  x: number,
  y: number,
  z: number,
) {
  const { cream, brass, steel, black, porcelain, iron } = kit.palette;
  const w = 0.62;
  const d = 0.34;
  const front = z + d / 2;
  kit.box(parent, steel, [x - w / 2, x + w / 2], [y, y + 0.045], [z - d / 2, front + 0.05]);
  for (let i = 0; i < 5; i++) {
    const gx = x - 0.22 + i * 0.11;
    kit.box(
      parent,
      iron,
      [gx - 0.018, gx + 0.018],
      [y + 0.045, y + 0.049],
      [front - 0.06, front + 0.042],
      { cast: false },
    );
  }
  kit.mesh(parent, kit.roundedBox(w, 0.32, d, 0.036), cream, { at: [x, y + 0.045 + 0.16, z] });
  kit.box(
    parent,
    brass,
    [x - w / 2 - 0.005, x + w / 2 + 0.005],
    [y + 0.34, y + 0.365],
    [z - d / 2 - 0.005, front + 0.005],
  );
  kit.box(parent, brass, [x - 0.11, x + 0.11], [y + 0.245, y + 0.28], [front, front + 0.008], {
    cast: false,
  });
  // 压力表
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0],
      [0.042, 0],
      [0.042, 0.014],
      [0, 0.014],
    ]),
    brass,
    { at: [x, y + 0.16, front], rotation: [Math.PI / 2, 0, 0] },
  );
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0],
      [0.033, 0],
      [0, 0.004],
    ]),
    porcelain,
    { at: [x, y + 0.16, front + 0.014], rotation: [Math.PI / 2, 0, 0], cast: false },
  );
  // 温杯架与三只倒扣的杯子
  kit.box(
    parent,
    steel,
    [x - w / 2 + 0.035, x + w / 2 - 0.035],
    [y + 0.365, y + 0.375],
    [z - d / 2 + 0.035, front - 0.035],
  );
  for (const [i, cx] of [-0.17, 0, 0.17].entries()) {
    kit.mesh(
      parent,
      kit.lathe([
        [0, 0],
        [0.05, 0],
        [0.045, 0.064],
        [0.035, 0.074],
        [0, 0.074],
      ]),
      i % 2 === 0 ? porcelain : cream,
      { at: [x + cx, y + 0.375, z + (i % 2 === 0 ? -0.04 : 0.045)] },
    );
  }
  // 两组冲煮头、可下压的拉杆枢轴、手柄与接咖啡的小杯
  const levers: Group[] = [];
  for (const gx of [x - 0.145, x + 0.145]) {
    kit.cylinder(parent, steel, gx, front + 0.042, [y + 0.14, y + 0.205], 0.044);
    kit.cylinder(parent, steel, gx, front + 0.042, [y + 0.115, y + 0.14], 0.036);
    const lever = new Group();
    lever.position.set(gx, y + 0.205, front + 0.042);
    parent.add(lever);
    kit.rod(lever, steel, [0, 0, 0], [0, 0.315, 0.098], 0.013);
    kit.blob(lever, black, [0, 0.335, 0.103], [0.026, 0.036, 0.026]);
    levers.push(lever);
    kit.rod(
      parent,
      black,
      [gx, y + 0.12, front + 0.065],
      [gx + 0.018, y + 0.11, front + 0.18],
      0.014,
    );
    kit.mesh(
      parent,
      kit.lathe([
        [0, 0],
        [0.032, 0],
        [0.038, 0.055],
        [0.032, 0.055],
        [0, 0.008],
      ]),
      porcelain,
      { at: [gx, y + 0.049, front + 0.022] },
    );
  }
  // 蒸汽棒
  kit.rod(
    parent,
    steel,
    [x + w / 2 - 0.02, y + 0.26, front - 0.02],
    [x + w / 2 + 0.045, y + 0.095, front + 0.065],
    0.009,
  );
  kit.blob(parent, black, [x + w / 2 - 0.02, y + 0.28, front - 0.02], [0.022, 0.022, 0.022]);
  return { levers };
}

/** 磨豆机：铸铁机座，奶油色机身，顶上装着咖啡豆的锥形豆仓，正面出粉口。 */
export function addGrinder(kit: PropKit, parent: Object3D, x: number, y: number, z: number) {
  const { iron, cream, beans, glass, black, steel } = kit.palette;
  kit.mesh(parent, kit.roundedBox(0.2, 0.05, 0.24, 0.015), iron, { at: [x, y + 0.025, z + 0.02] });
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0.05],
      [0.075, 0.05],
      [0.08, 0.1],
      [0.07, 0.28],
      [0.08, 0.3],
      [0, 0.3],
    ]),
    cream,
    { at: [x, y, z - 0.02] },
  );
  kit.mesh(
    parent,
    kit.lathe([
      [0.03, 0.3],
      [0.1, 0.44],
      [0, 0.44],
    ]),
    beans,
    { at: [x, y, z - 0.02] },
  );
  kit.mesh(
    parent,
    kit.lathe([
      [0.1, 0.44],
      [0.11, 0.48],
      [0.1, 0.5],
      [0, 0.5],
    ]),
    glass,
    { at: [x, y, z - 0.02] },
  );
  kit.blob(parent, black, [x, y + 0.51, z - 0.02], [0.03, 0.02, 0.03]);
  kit.box(parent, steel, [x - 0.03, x + 0.03], [y + 0.14, y + 0.2], [z + 0.06, z + 0.1]);
  kit.box(parent, black, [x - 0.06, x + 0.06], [y + 0.08, y + 0.1], [z + 0.05, z + 0.12]);
}

/**
 * 复古收银机：木质底柜和钱箱，斜面上两排按键，顶上双面数字牌（店员和顾客都能看到金额）。
 * facing 是操作面（按键与钱箱）朝向的水平角（弧度，0 朝 +z，Math.PI 朝 -z 面向吧台内的店员）。
 */
export function addCashRegister(
  kit: PropKit,
  parent: Object3D,
  x: number,
  y: number,
  z: number,
  facing = 0,
) {
  const { woodDark, brass, cream, azuki, black } = kit.palette;
  const group = new Group();
  group.position.set(x, y, z);
  group.rotation.y = facing;
  parent.add(group);

  kit.mesh(group, kit.roundedBox(0.4, 0.12, 0.34, 0.015), woodDark, { at: [0, 0.06, 0] });
  // 可滑出的钱箱抽屉（沿操作面 +z 弹出，内有分格与硬币色块）
  const drawer = new Group();
  group.add(drawer);
  kit.box(drawer, kit.palette.woodLight, [-0.155, 0.155], [0.018, 0.095], [0.02, 0.165]);
  kit.box(drawer, woodDark, [-0.17, 0.17], [0.015, 0.1], [0.155, 0.175]);
  kit.box(drawer, brass, [-0.04, 0.04], [0.05, 0.07], [0.175, 0.188], { cast: false });
  const deck = kit.mesh(group, kit.roundedBox(0.38, 0.05, 0.22, 0.015), brass, {
    at: [0, 0.16, 0.03],
  });
  deck.rotation.x = 0.45;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 5; col++) {
      const kx = -0.13 + col * 0.065;
      const kz = 0.08 - row * 0.075;
      kit.cylinder(
        group,
        row === 0 && col === 4 ? azuki : cream,
        kx,
        kz,
        [0.17 + row * 0.04, 0.2 + row * 0.04],
        0.02,
      );
    }
  }
  // 顶部复古金额牌（店员侧和顾客侧双面显示）
  kit.mesh(group, kit.roundedBox(0.3, 0.13, 0.1, 0.015), woodDark, { at: [0, 0.295, -0.1] });
  for (const [panelZ0, panelZ1, digitZ0, digitZ1] of [
    [-0.05, -0.045, -0.045, -0.042],
    [-0.155, -0.15, -0.158, -0.155],
  ] as const) {
    kit.box(group, cream, [-0.11, 0.11], [0.255, 0.335], [panelZ0, panelZ1], { cast: false });
    kit.box(group, black, [-0.08, 0.08], [0.285, 0.305], [digitZ0, digitZ1], { cast: false });
  }
  return { drawer };
}

/** 唱片机：木质机座，可旋转黑胶转盘与偏心反光标记，可抬落的黄铜唱臂，正面两个旋钮。正面朝 +z。 */
export function addRecordPlayer(kit: PropKit, parent: Object3D, x: number, y: number, z: number) {
  const { woodLight, steel, black, azuki, brass, cream } = kit.palette;
  kit.mesh(parent, kit.roundedBox(0.5, 0.09, 0.38, 0.02), woodLight, { at: [x, y + 0.045, z] });
  kit.cylinder(parent, steel, x - 0.05, z, [y + 0.09, y + 0.105], 0.16);
  // 黑胶转盘组（带细小偏心反光弧点，像素化下也能清楚看出黑胶在缓慢旋转）
  const platter = new Group();
  platter.position.set(x - 0.05, y + 0.105, z);
  parent.add(platter);
  kit.cylinder(platter, black, 0, 0, [0, 0.008], 0.15);
  kit.cylinder(platter, azuki, 0, 0, [0.008, 0.012], 0.052, { cast: false });
  kit.box(platter, cream, [0.012, 0.04], [0.011, 0.014], [-0.01, 0.01], { cast: false });
  kit.box(platter, steel, [0.085, 0.125], [0.007, 0.01], [-0.014, 0.014], { cast: false });
  kit.cylinder(platter, cream, 0, 0, [0.008, 0.02], 0.006);
  // 唱臂座与可抬落的唱臂枢轴
  kit.cylinder(parent, brass, x + 0.17, z - 0.11, [y + 0.09, y + 0.15], 0.025);
  const tonearm = new Group();
  tonearm.position.set(x + 0.17, y + 0.145, z - 0.11);
  parent.add(tonearm);
  kit.rod(tonearm, brass, [0, 0, 0], [-0.11, -0.015, 0.17], 0.007);
  kit.box(tonearm, black, [-0.13, -0.09], [-0.025, -0.01], [0.16, 0.2]);
  for (const kx of [x + 0.12, x + 0.19]) {
    kit.mesh(
      parent,
      kit.lathe([
        [0, 0],
        [0.018, 0],
        [0.018, 0.02],
        [0, 0.02],
      ]),
      black,
      {
        at: [kx, y + 0.04, z + 0.19],
        rotation: [Math.PI / 2, 0, 0],
      },
    );
  }
  return { platter, tonearm };
}

/** 唱片箱：浅木箱里竖着一排唱片，封套颜色各不相同，探出箱沿。 */
export function addRecordCrate(kit: PropKit, parent: Object3D, x: number, y: number, z: number) {
  const { wood, woodDark } = kit.palette;
  const w = 0.46;
  const d = 0.34;
  kit.box(parent, wood, [x - w / 2, x + w / 2], [y, y + 0.02], [z - d / 2, z + d / 2]);
  for (const side of [-1, 1]) {
    kit.box(
      parent,
      wood,
      [x - w / 2, x + w / 2],
      [y, y + 0.2],
      [z + (side * d) / 2 - 0.02, z + (side * d) / 2],
    );
    kit.box(
      parent,
      woodDark,
      [x + (side * w) / 2 - 0.02, x + (side * w) / 2],
      [y, y + 0.22],
      [z - d / 2, z + d / 2],
    );
  }
  const sleeves = ["azuki", "cream", "matcha", "kraft", "sage", "terracotta", "woodLight"] as const;
  for (let i = 0; i < 8; i++) {
    const sx = x - w / 2 + 0.05 + i * 0.048;
    const tilt = (seeded(i + 40) - 0.5) * 0.2;
    const sleeve = kit.mesh(
      parent,
      kit.roundedBox(0.012, 0.3, 0.29, 0.004),
      kit.palette[sleeves[i % sleeves.length]],
      {
        at: [sx, y + 0.16, z],
      },
    );
    sleeve.rotation.z = tilt;
  }
}
