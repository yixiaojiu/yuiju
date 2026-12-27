import {
  type DataTexture,
  Group,
  type Material,
  Mesh,
  type MeshStandardMaterial,
  PlaneGeometry,
  Vector3,
} from "three";
import type { LitMaterials } from "../../engine/materials";
import type { LitTextures } from "../../engine/textures";
import {
  addCashRegister,
  addEspressoMachine,
  addGrinder,
  addRecordCrate,
  addRecordPlayer,
} from "./props/appliances";
import {
  addBarStool,
  addBookRow,
  addChair,
  addFoxBed,
  addMachiyaStairs,
  addSquareTable,
  addWallBench,
  addWallClock,
} from "./props/furniture";
import { addCandle, addDeskLamp, addPendant, addWallSconce, LAMP_GLOW } from "./props/lamps";
import { addFloorPlant, addKokedama, addSmallPlant, addTrailingPlant } from "./props/plants";
import { createPropKit, type Range } from "./props/prop-shapes";
import {
  addBeanJar,
  addBowlStack,
  addBudVase,
  addCakeStand,
  addCupAndSaucer,
  addGooseneckKettle,
  addMug,
  addPuddingCompote,
  addTeaCanister,
  addTetsubin,
  addWindChime,
} from "./props/vessels";

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };

/** 1 屏幕像素对应的世界宽度（米），约 36 像素/米。 */
export const LIT_PIXEL = 0.028;
/** 铺满表面的贴图一个纹素的边长：2 个屏幕像素宽。 */
const TEXEL = 2 * LIT_PIXEL;

/**
 * 紧缩的京都小喫茶店：6.8 米宽、4.8 米深。墙、门、家具统一按角色比例缩：
 * 角色约 1.8 头身、身高约 1.1 米，墙高 2.4 米，吧台台面 0.4 米，店门 1.75 米高。
 */
export const LIT_ROOM = {
  minX: -3.4,
  maxX: 3.4,
  minZ: -2.4,
  maxZ: 2.4,
  wallHeight: 2.4,
} as const;

const BAR_TOP = 0.4;
/** 吧台主段：3 米宽，略向右移让出左端腰门的宽敞出口。 */
const BAR_MAIN = { minX: -1.15, maxX: 1.85, minZ: -1.12, maxZ: -0.64 } as const;
/** 吧台右端折回后墙的一段，和主段的转角处是复古收银台。 */
const BAR_TURN = { minX: 1.85, maxX: 2.35, minZ: -1.94, maxZ: -0.64 } as const;
/** 后墙操作台，后厨门左右各一段。 */
const WORKTOP_LEFT = { minX: -1.15, maxX: 0.05, minZ: LIT_ROOM.minZ, maxZ: -1.94 } as const;
const WORKTOP_RIGHT = { minX: 1.15, maxX: 2.35, minZ: LIT_ROOM.minZ, maxZ: -1.94 } as const;
/** 后厨推拉门在后墙上的左右范围。 */
const KITCHEN_DOOR: Range = [0.15, 1.05];
/** 腰门：吧台主段左端到后墙操作台之间，吧台内外唯一的通道。 */
const GATE = { x: -1.15, minZ: WORKTOP_LEFT.maxZ, maxZ: BAR_MAIN.minZ } as const;
/** 吧台凳的 x 坐标：3 张客位留足用餐空间，右端空出放收银机。 */
const STOOL_X = [-0.65, 0.15, 0.95] as const;
const STOOL_Z = BAR_MAIN.maxZ + 0.34;

/** 右后角通往二楼私宅的窄版京都町家箱阶段木楼梯（宽 0.70 米，入口带拦绳与请勿入内木牌）。 */
const STAIRS = { minX: 2.68, maxX: 3.38, minZ: -2.38, maxZ: -0.78 } as const;
/** 右墙前半段的双扇木格玻璃推拉门（引き戸），默认正面视角下门、土間、伞架和风铃一并可见。 */
const SHOP_DOOR: Range = [0.44, 1.52];
const DOOR_HEIGHT = 1.75;

/** 町家木格玻璃窗：仅设在左墙两扇（承接斜射窗光），前墙改为素雅实墙。 */
const LEFT_WINDOWS: readonly Range[] = [
  [-0.85, 0.05],
  [0.45, 1.35],
];
const WINDOW_Y: Range = [0.88, 1.82];

/** 左后角矮木书柜，贴着后墙不占腰门外走道。 */
const LEFT_CABINET = {
  minX: -2.85,
  maxX: -1.85,
  minZ: LIT_ROOM.minZ,
  maxZ: -2.06,
  top: 0.78,
} as const;
/** 左墙长椅卡座整体靠前，给后侧腰门出口留出完全无阻挡的通行空间。 */
const BENCH = { minX: LIT_ROOM.minX, maxX: -2.96, minZ: -0.78, maxZ: 1.62 } as const;
const BENCH_TABLE_Z = [-0.25, 1.05] as const;
const BENCH_TABLE = { x: -2.64, width: 0.46, depth: 0.5, top: 0.34 } as const;
const BENCH_CHAIR_X = -2.12;

/** 前墙两张紧凑的临窗双人木桌，中间留出走道。 */
const FRONT_TABLES = [
  { x: -1.85, z: 1.86, width: 0.74, depth: 0.48, top: 0.35, chairs: [-2.42, -1.28] as const },
  { x: 0.45, z: 1.86, width: 0.74, depth: 0.48, top: 0.35, chairs: [-0.12, 1.02] as const },
] as const;

const UMBRELLA_STAND = { x: 3.16, z: -0.08 } as const;
/** 右前店门南侧角落：葉丸的小窝和水碗。 */
const FOX_BED = { x: 2.94, z: 2.04 } as const;
/** 叶丸在咖啡馆小窝软垫上的默认落座点与朝向（稳稳窝在抹茶软垫中央，不与藤编前围边穿插）。 */
export const LIT_FOX_BED = {
  x: FOX_BED.x - 0.03,
  y: 0.115,
  z: FOX_BED.z - 0.01,
  facing: -0.65,
} as const;
const PLANTS = [
  { x: -3.14, z: -2.1, scale: 0.68 },
  { x: 2.02, z: 2.06, scale: 0.68 },
] as const;

export const LIT_WALKABLE = { minX: -3.15, maxX: 3.15, minZ: -2.15, maxZ: 2.15 } as const;
export const LIT_CUSTOMER_RADIUS = 0.24;

/**
 * 走不过去的家具，按外沿算。吧台主段、折回段和后墙操作台围出店员区，后厨门前留空；
 * 腰门不挡：键盘操作的就是店员本人，她可以从腰门顺畅走出客区。吧台凳不挡，人可以从旁边挤过去。
 */
export const LIT_OBSTACLES: readonly Rect[] = [
  BAR_MAIN,
  BAR_TURN,
  WORKTOP_LEFT,
  WORKTOP_RIGHT,
  { minX: STAIRS.minX, maxX: STAIRS.maxX, minZ: STAIRS.minZ, maxZ: STAIRS.maxZ + 0.06 },
  LEFT_CABINET,
  BENCH,
  ...BENCH_TABLE_Z.map((z) => ({
    minX: BENCH_TABLE.x - BENCH_TABLE.width / 2,
    maxX: BENCH_TABLE.x + BENCH_TABLE.width / 2,
    minZ: z - BENCH_TABLE.depth / 2,
    maxZ: z + BENCH_TABLE.depth / 2,
  })),
  ...BENCH_TABLE_Z.map((z) => ({
    minX: BENCH_CHAIR_X - 0.2,
    maxX: BENCH_CHAIR_X + 0.2,
    minZ: z - 0.18,
    maxZ: z + 0.18,
  })),
  ...FRONT_TABLES.flatMap((table) => [
    {
      minX: table.x - table.width / 2,
      maxX: table.x + table.width / 2,
      minZ: table.z - table.depth / 2,
      maxZ: table.z + table.depth / 2,
    },
    ...table.chairs.map((cx) => ({
      minX: cx - 0.2,
      maxX: cx + 0.2,
      minZ: table.z - 0.18,
      maxZ: table.z + 0.18,
    })),
  ]),
  {
    minX: UMBRELLA_STAND.x - 0.12,
    maxX: UMBRELLA_STAND.x + 0.12,
    minZ: UMBRELLA_STAND.z - 0.12,
    maxZ: UMBRELLA_STAND.z + 0.12,
  },
  {
    minX: FOX_BED.x - 0.28,
    maxX: FOX_BED.x + 0.28,
    minZ: FOX_BED.z - 0.24,
    maxZ: FOX_BED.z + 0.24,
  },
  ...PLANTS.map((plant) => ({
    minX: plant.x - 0.28 * plant.scale,
    maxX: plant.x + 0.28 * plant.scale,
    minZ: plant.z - 0.28 * plant.scale,
    maxZ: plant.z + 0.28 * plant.scale,
  })),
].map((rect) => ({
  minX: rect.minX - 0.04,
  maxX: rect.maxX + 0.04,
  minZ: rect.minZ - 0.04,
  maxZ: rect.maxZ + 0.04,
}));

/** 店的四面墙。 */
export type LitWallSide = "back" | "left" | "right" | "front";
const WALL_SIDES: readonly LitWallSide[] = ["back", "left", "right", "front"];

/** 客区可供玩家走近按 F 键触发的交互点（吧台内由 AI 店员触发，不纳入玩家 F 键表）。 */
export type LitGuestInteractable =
  | {
      id: "shop-door";
      kind: "door";
      at: readonly [number, number];
      radius: number;
      faceTo: readonly [number, number];
    }
  | LitSeat;

/** 客区的一个座位。at 是座位旁边的起立点，seatPos 是坐稳后脚底原点的位置，cup 是这位客人的咖啡杯放在桌面的位置。 */
export type LitSeat = {
  id: string;
  kind: "seat";
  label: string;
  at: readonly [number, number];
  radius: number;
  seatPos: readonly [number, number, number];
  seatFacing: number;
  cup: readonly [number, number, number];
};

/** 全部客区座位：3 张吧台凳、2 个窗边长椅位、2 张长椅对面餐椅、4 张前墙餐椅。 */
export const LIT_SEATS: readonly LitSeat[] = [
  ...STOOL_X.map(
    (x, i): LitSeat => ({
      id: `seat-stool-${i}`,
      kind: "seat",
      label: "坐到吧台凳",
      at: [x, STOOL_Z + 0.22],
      radius: 0.62,
      seatPos: [x, 0.16, STOOL_Z],
      seatFacing: Math.PI,
      cup: [x, BAR_TOP, BAR_MAIN.maxZ - 0.15],
    }),
  ),
  ...BENCH_TABLE_Z.flatMap((z, i): LitSeat[] => [
    {
      id: `seat-bench-${i}`,
      kind: "seat",
      label: "坐到窗边长椅",
      at: [-2.82, z],
      radius: 0.88,
      seatPos: [-3.12, 0.08, z],
      seatFacing: Math.PI / 2,
      cup: [BENCH_TABLE.x - 0.09, BENCH_TABLE.top, z + 0.12],
    },
    {
      id: `seat-bench-chair-${i}`,
      kind: "seat",
      label: "坐下",
      at: [BENCH_CHAIR_X + 0.22, z],
      radius: 0.72,
      seatPos: [BENCH_CHAIR_X, 0.08, z],
      seatFacing: -Math.PI / 2,
      cup: [BENCH_TABLE.x + 0.1, BENCH_TABLE.top, z - 0.12],
    },
  ]),
  ...FRONT_TABLES.flatMap((table, ti) =>
    table.chairs.map(
      (x, ci): LitSeat => ({
        id: `seat-front-${ti}-${ci}`,
        kind: "seat",
        label: "坐下",
        at: [x, table.z - 0.34],
        radius: 0.68,
        seatPos: [x, 0.08, table.z],
        seatFacing: ci === 0 ? Math.PI / 2 : -Math.PI / 2,
        cup: [table.x + (ci === 0 ? -0.22 : 0.24), table.top, table.z - 0.12],
      }),
    ),
  ),
];
/** 离开墙面、朝店里的水平方向（x, z）。 */
const WALL_INWARD: Record<LitWallSide, readonly [number, number]> = {
  back: [0, 1],
  front: [0, -1],
  left: [1, 0],
  right: [-1, 0],
};

/**
 * 店里能单独开关的灯：吧台吊灯、收银台灯、杯柜灯带（连同玻璃器皿）、后厨门纸窗、店门（磨砂玻璃和风铃）、楼梯壁灯、
 * 长椅角（两盏吊灯和烛台）、前墙两张双人桌（台灯和烛台）。
 */
export type LitLampId =
  | "bar"
  | "register"
  | "shelves"
  | "kitchen"
  | "door"
  | "stairs"
  | "bench"
  | "frontTables";

export type LitCafeHandles = {
  root: Group;
  /** 玻璃窗的发光背板：随调光参数改颜色和亮度。 */
  windowBackdropMaterial: MeshStandardMaterial;
  /** 左墙两扇木格玻璃窗的洞口，窗光的光柱从这里照进来。 */
  sunWindows: { z: Range; y: Range }[];
  /** 吊灯罩口的位置：吧台两盏、长椅角两盏，灯下的光锥从这里垂下。 */
  pendantPositions: { bar: Vector3[]; bench: Vector3[] };
  steamAnchors: Vector3[];
  /** 会发声的物件在世界里的位置，声音从这里发出。 */
  soundSources: Record<"clock" | "espresso" | "recordPlayer" | "cashRegister" | "door", Vector3>;
  /** 客区可供玩家走近按 F 键触发的交互点（吧台内由 AI 店员触发）。 */
  guestInteractables: readonly LitGuestInteractable[];
  readonly isDoorOpen: boolean;
  readonly isRecordPlaying: boolean;
  triggerEspresso: () => void;
  toggleRecordPlayer: () => boolean;
  triggerCashRegister: () => void;
  toggleShopDoor: () => boolean;
  /** 开关一盏灯的灯罩自发光（蜡烛是火苗）；灯光本身由 lit-lighting 开关。 */
  setLampOn: (id: LitLampId, on: boolean) => void;
  /** 在这些座位（LIT_SEATS 的 id）前摆上咖啡，其余座位的收走。 */
  serveCups: (seatIds: readonly string[]) => void;
  /** 伞架上插着哪几位客人的伞（0~8 号），其余的拿走。 */
  setGuestUmbrellas: (slots: readonly number[]) => void;
  /** 门口石砖的湿润程度（0~1）：越湿颜色越深、越反光。 */
  setDoorwayWetness: (wetness: number) => void;
  /** 把挂钟的时针和分针拨到某个时刻（0~24 时）。 */
  setClock: (hour: number) => void;
  update: (time: number, dt: number, actorX: number, actorZ: number) => void;
  cutAwayWalls: (near: readonly LitWallSide[]) => void;
  /** 只在 0° 平视时显示吧台上方 L 型木吊架，其余俯视角仅保留吊灯。 */
  setOverheadVisible: (visible: boolean) => void;
  dispose: () => void;
};

/**
 * 京都町家风袖珍老喫茶店（薄暮咖啡馆一楼）：
 * 建筑、家具、私宅窄楼梯、门口风铃与器皿全部由 3D 几何体搭成，投射并接收阴影。
 */
export function buildLitCafe(
  textures: LitTextures,
  materials: LitMaterials,
  /** 挂钟钟摆每次摆过正中时调用（约每秒一次），用来发出滴答声。 */
  onPendulumPass: () => void,
): LitCafeHandles {
  const root = new Group();
  const kit = createPropKit(materials);
  const { box } = kit;
  const p = kit.palette;
  // 每盏灯单独一份灯罩材质，熄灯时只关这一盏的自发光。
  const barGlass = materials.material(...LAMP_GLOW.milkGlass);
  const benchGlass = materials.material(...LAMP_GLOW.milkGlass);
  const sconceGlass = materials.material(...LAMP_GLOW.milkGlass);
  const registerShade = materials.material(...LAMP_GLOW.fabric);
  const frontTableShade = materials.material(...LAMP_GLOW.fabric);
  const candleFlame = materials.material(...LAMP_GLOW.flame);
  const unitFloorPlane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  const addFloorPatch = (mat: Material, [x0, x1]: Range, [z0, z1]: Range, y: number) => {
    const mesh = new Mesh(unitFloorPlane, mat);
    mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    mesh.scale.set(x1 - x0, 1, z1 - z0);
    mesh.receiveShadow = true;
    root.add(mesh);
  };

  // --- 建筑材质：铺满表面的按世界坐标贴，图案贴图按物体 UV 贴 ---
  const woodFloor = materials.worldMaterial(textures.woodFloorColor, TEXEL, 0.72);
  const barFloor = materials.worldMaterial(textures.barFloorColor, TEXEL, 0.74);
  const doma = materials.worldMaterial(textures.domaColor, TEXEL, 0.9);
  const woodSlats = materials.worldMaterial(textures.woodSlatsColor, TEXEL, 0.82);
  const honey = materials.worldMaterial(textures.honeyWoodColor, TEXEL, 0.56);
  const wallMat = materials.worldMaterial(textures.plasterWallColor, TEXEL, 0.92);
  const woodMenu = materials.material("#ffffff", {
    map: textures.woodMenuColor,
    roughness: 0.84,
  });
  const privateSign = materials.material("#ffffff", {
    map: textures.privateSignColor,
    roughness: 0.85,
  });
  const painting = materials.material("#ffffff", { map: textures.paintingWarm, roughness: 0.84 });
  const windowBackdropMaterial = materials.material("#ffe6b3", {
    emissive: "#ffe09e",
    emissiveIntensity: 1.25,
    roughness: 0.55,
  });
  const kitchenPaper = materials.material("#f2e8d4", {
    emissive: "#ffa448",
    emissiveIntensity: 0.48,
    roughness: 0.88,
  });
  const frostedGlass = materials.material("#efe2c6", {
    emissive: "#ffc982",
    emissiveIntensity: 0.42,
    roughness: 0.45,
  });
  const wallShadow = materials.shadowOnly();
  const noShadow = { cast: false, receive: false };

  // --- 墙 ---
  const walls = Object.fromEntries(WALL_SIDES.map((side) => [side, new Group()])) as Record<
    LitWallSide,
    Group
  >;
  const wallTrims = Object.fromEntries(WALL_SIDES.map((side) => [side, new Group()])) as Record<
    LitWallSide,
    Group
  >;
  for (const side of WALL_SIDES) {
    wallTrims[side].visible = false;
    root.add(walls[side], wallTrims[side]);
  }

  // 右后角私宅木楼梯独立成组：正面和左侧视角完整展示，右墙或后墙被切掉时隐藏。
  const stairGroup = new Group();
  const stairTrim = new Group();
  stairTrim.visible = false;
  // 吧台上方 L 型悬挂木吊架：只在 0° 平视时显示，其余俯视角隐藏，避免挡住后墙杯柜和菜单。
  const overheadShelf = new Group();
  overheadShelf.visible = false;
  root.add(stairGroup, stairTrim, overheadShelf);

  /** 墙面坐标换成世界坐标：u 沿墙（前后墙是 x，左右墙是 z），d 从墙的内表面往店里量。 */
  const wallPoint = (side: LitWallSide, u: number, d: number): [number, number] => {
    switch (side) {
      case "back":
        return [u, LIT_ROOM.minZ + d];
      case "front":
        return [u, LIT_ROOM.maxZ - d];
      case "left":
        return [LIT_ROOM.minX + d, u];
      case "right":
        return [LIT_ROOM.maxX - d, u];
    }
  };

  /** 在墙面坐标里摆一个方块，放进这面墙的组，跟着墙一起藏。d 为负是墙体里面。 */
  const onWall = (
    side: LitWallSide,
    mat: Material,
    [u0, u1]: Range,
    y: Range,
    [d0, d1]: Range,
    shadow: { cast?: boolean; receive?: boolean } = {},
  ) => {
    const [ax, az] = wallPoint(side, u0, d0);
    const [bx, bz] = wallPoint(side, u1, d1);
    box(
      walls[side],
      mat,
      [Math.min(ax, bx), Math.max(ax, bx)],
      y,
      [Math.min(az, bz), Math.max(az, bz)],
      shadow,
    );
  };

  const wallShell = (side: LitWallSide, mat: Material, u: Range, y: Range, d: Range) => {
    onWall(side, mat, u, y, d, { cast: false, receive: true });
    const [ax, az] = wallPoint(side, u[0], d[0]);
    const [bx, bz] = wallPoint(side, u[1], d[1]);
    box(
      root,
      wallShadow,
      [Math.min(ax, bx), Math.max(ax, bx)],
      y,
      [Math.min(az, bz), Math.max(az, bz)],
      { cast: true, receive: false },
    );
  };

  const WAINSCOT = 0.8;
  const wallPiece = (side: LitWallSide, u: Range, [y0, y1]: Range) => {
    if (y0 < WAINSCOT) {
      wallShell(side, woodSlats, u, [y0, Math.min(y1, WAINSCOT)], [-0.14, 0]);
    }
    if (y1 > WAINSCOT) {
      wallShell(side, wallMat, u, [Math.max(y0, WAINSCOT), y1], [-0.14, 0]);
    }
  };

  const buildWall = (
    side: LitWallSide,
    [uMin, uMax]: Range,
    openings: readonly Range[],
    pillars: readonly number[],
  ) => {
    let u = uMin;
    for (const opening of openings) {
      wallPiece(side, [u, opening[0]], [0, LIT_ROOM.wallHeight]);
      wallPiece(side, opening, [0, WINDOW_Y[0]]);
      wallPiece(side, opening, [WINDOW_Y[1], LIT_ROOM.wallHeight]);
      u = opening[1];
    }
    wallPiece(side, [u, uMax], [0, LIT_ROOM.wallHeight]);
    onWall(side, p.woodDark, [uMin, uMax], [WAINSCOT, WAINSCOT + 0.05], [-0.14, 0.03]);
    onWall(side, p.woodDark, [uMin, uMax], [1.96, 2.02], [-0.14, 0.03]);
    onWall(side, p.woodDark, [uMin, uMax], [0, 0.08], [-0.14, 0.02]);
    onWall(
      side,
      p.woodDark,
      [uMin - 0.14, uMax + 0.14],
      [LIT_ROOM.wallHeight, LIT_ROOM.wallHeight + 0.1],
      [-0.18, 0.04],
    );
    for (const pu of pillars) {
      onWall(side, p.woodDark, [pu - 0.045, pu + 0.045], [0, LIT_ROOM.wallHeight], [-0.14, 0.035]);
    }
    const [ax, az] = wallPoint(side, uMin - 0.14, -0.14);
    const [bx, bz] = wallPoint(side, uMax + 0.14, 0);
    box(
      wallTrims[side],
      p.woodDark,
      [Math.min(ax, bx), Math.max(ax, bx)],
      [-0.16, 0.01],
      [Math.min(az, bz), Math.max(az, bz)],
      { cast: false, receive: true },
    );
  };

  buildWall("back", [LIT_ROOM.minX - 0.14, LIT_ROOM.maxX + 0.14], [], [-3.35, -1.24, 2.42, 3.35]);
  buildWall("front", [LIT_ROOM.minX - 0.14, LIT_ROOM.maxX + 0.14], [], [-3.35, -0.8, 1.5, 3.35]);
  buildWall("left", [LIT_ROOM.minZ, LIT_ROOM.maxZ], LEFT_WINDOWS, [-2.35, -1.05, 0.25, 2.35]);
  buildWall("right", [LIT_ROOM.minZ, LIT_ROOM.maxZ], [], [-2.35, -0.72, 0.3, 2.35]);

  // 挡光顶板：保证窗光只从窗洞斜照进店里。
  box(
    root,
    wallShadow,
    [LIT_ROOM.minX - 0.3, LIT_ROOM.maxX + 0.3],
    [LIT_ROOM.wallHeight, LIT_ROOM.wallHeight + 0.1],
    [LIT_ROOM.minZ - 0.3, LIT_ROOM.maxZ + 0.3],
    { cast: true, receive: false },
  );

  /** 町家木格玻璃窗：较宽的深木外框与疏朗厚实的木窗格，磨砂玻璃面承接外光并响应调光。 */
  const addLatticeWindow = (side: LitWallSide, [u0, u1]: Range) => {
    const [y0, y1] = WINDOW_Y;
    const width = u1 - u0;
    onWall(side, windowBackdropMaterial, [u0, u1], [y0, y1], [-0.1, -0.07], noShadow);
    wallShell(side, p.woodDark, [u0 - 0.07, u1 + 0.07], [y0 - 0.065, y0], [-0.14, 0.1]);
    wallShell(side, p.woodDark, [u0 - 0.06, u1 + 0.06], [y1, y1 + 0.065], [-0.14, 0.045]);
    wallShell(side, p.woodDark, [u0 - 0.065, u0], [y0, y1], [-0.14, 0.045]);
    wallShell(side, p.woodDark, [u1, u1 + 0.065], [y0, y1], [-0.14, 0.045]);
    const columns = width > 1.3 ? 4 : 3;
    for (let i = 1; i < columns; i++) {
      const u = u0 + (width * i) / columns;
      const thick = i === columns / 2 ? 0.03 : 0.022;
      wallShell(side, p.woodDark, [u - thick, u + thick], [y0, y1], [-0.07, -0.015]);
    }
    for (const ratio of [0.38, 0.72]) {
      const y = y0 + (y1 - y0) * ratio;
      wallShell(side, p.woodDark, [u0, u1], [y - 0.022, y + 0.022], [-0.07, -0.015]);
    }
  };
  for (const window of LEFT_WINDOWS) {
    addLatticeWindow("left", window);
  }

  // --- 地面：老木地板、吧台内深一档地板、右前门口石砖土間、左卡座素雅编织长垫 ---
  box(root, woodFloor, [LIT_ROOM.minX, LIT_ROOM.maxX], [-0.16, 0], [LIT_ROOM.minZ, LIT_ROOM.maxZ], {
    cast: false,
    receive: true,
  });
  addFloorPatch(barFloor, [BAR_MAIN.minX, BAR_TURN.maxX], [LIT_ROOM.minZ, BAR_MAIN.maxZ], 0.003);
  addFloorPatch(doma, [2.62, LIT_ROOM.maxX], [0.18, 1.75], 0.003);
  addFloorPatch(
    materials.material("#694a32", { roughness: 0.95 }),
    [2.92, 3.34],
    [0.6, 1.28],
    0.006,
  );
  const rugSize = (texture: DataTexture) => [
    texture.image.width * TEXEL,
    texture.image.height * TEXEL,
  ];
  const [benchRugW, benchRugD] = rugSize(textures.benchRugColor);
  addFloorPatch(
    materials.material("#ffffff", { map: textures.benchRugColor, roughness: 0.95 }),
    [BENCH.maxX, BENCH.maxX + benchRugW],
    [0.4 - benchRugD / 2, 0.4 + benchRugD / 2],
    0.006,
  );

  // ===== 左后角：矮木茶箪笥/书柜、复古挂墙摆钟、克制绿植（不挡腰门出口） =====
  addFloorPlant(kit, root, PLANTS[0].x, PLANTS[0].z, PLANTS[0].scale, 1);
  const lc = LEFT_CABINET;
  const lcZ = (lc.minZ + lc.maxZ) / 2;
  box(root, p.woodDark, [lc.minX, lc.maxX], [0, 0.06], [lc.minZ, lc.maxZ]);
  for (const x of [lc.minX, lc.maxX - 0.035]) {
    box(root, p.wood, [x, x + 0.035], [0.06, lc.top], [lc.minZ, lc.maxZ]);
  }
  box(root, p.wood, [lc.minX, lc.maxX], [0.4, 0.43], [lc.minZ, lc.maxZ]);
  box(root, p.woodDark, [lc.minX, lc.maxX], [0.06, lc.top], [lc.minZ, lc.minZ + 0.025]);
  kit.mesh(
    root,
    kit.roundedBox(lc.maxX - lc.minX + 0.04, 0.035, lc.maxZ - lc.minZ + 0.03, 0.01),
    p.honey,
    { at: [(lc.minX + lc.maxX) / 2, lc.top + 0.017, lcZ] },
  );
  addBookRow(kit, root, "x", lc.minX + 0.05, lcZ, 0.06, 8, 21);
  addBookRow(kit, root, "x", lc.minX + 0.05, lcZ, 0.43, 6, 34);
  kit.mesh(root, kit.roundedBox(0.22, 0.16, 0.2, 0.03), p.kraft, {
    at: [lc.maxX - 0.16, 0.51, lcZ],
  });
  addTetsubin(kit, root, -2.62, lc.top + 0.035, lcZ);
  addBudVase(kit, root, -2.32, lc.top + 0.035, lcZ, p.porcelain, p.violet);
  addBowlStack(kit, root, -2.04, lc.top + 0.035, lcZ);
  const wallClock = addWallClock(kit, walls.back, -2.35, 1.48, LIT_ROOM.minZ);

  // ===== 后墙吧台内：操作台、老喫茶杯柜（カップボード）、后厨格子拉门、唱片机、木札菜单 =====
  const top = BAR_TOP;
  for (const worktop of [WORKTOP_LEFT, WORKTOP_RIGHT]) {
    box(
      root,
      p.woodDark,
      [worktop.minX, worktop.maxX],
      [0, 0.06],
      [worktop.minZ, worktop.maxZ - 0.06],
    );
    box(
      root,
      woodSlats,
      [worktop.minX, worktop.maxX],
      [0.06, top - 0.1],
      [worktop.minZ, worktop.maxZ - 0.03],
    );
    box(
      root,
      p.woodDark,
      [worktop.minX, worktop.maxX],
      [top - 0.1, top - 0.06],
      [worktop.minZ, worktop.maxZ],
    );
    box(
      root,
      honey,
      [worktop.minX, worktop.maxX],
      [top - 0.06, top],
      [worktop.minZ, worktop.maxZ + 0.04],
    );
  }
  const leftZ = (WORKTOP_LEFT.minZ + WORKTOP_LEFT.maxZ) / 2;
  const rightZ = (WORKTOP_RIGHT.minZ + WORKTOP_RIGHT.maxZ) / 2;
  // 左段操作台：复古拉杆式意式咖啡机、磨豆机、细嘴手冲壶（所有冲煮器物收在后操作台）
  const espresso = addEspressoMachine(kit, root, -0.78, top, leftZ - 0.02);
  addGrinder(kit, root, -0.32, top, leftZ);
  addGooseneckKettle(kit, root, -0.08, top, leftZ + 0.04);
  const recordPlayer = addRecordPlayer(kit, root, 1.48, top, rightZ);
  addRecordCrate(kit, root, 2.04, top, rightZ - 0.02);

  // 左段上方老喫茶店杯柜（カップボード）
  const shelfDepth = 0.28;
  const shelfZ = LIT_ROOM.minZ + shelfDepth / 2;
  const shelf = walls.back;
  const addBackShelf = ([x0, x1]: Range, y: number, depth: number) => {
    onWall("back", p.woodDark, [x0, x1], [y - 0.05, y], [0, depth]);
    onWall(
      "back",
      p.shelfStrip,
      [x0 + 0.05, x1 - 0.05],
      [y - 0.064, y - 0.05],
      [0.04, 0.08],
      noShadow,
    );
  };
  for (const y of [1.0, 1.42, 1.84]) {
    addBackShelf([WORKTOP_LEFT.minX, WORKTOP_LEFT.maxX], y, shelfDepth);
  }
  for (const x of [WORKTOP_LEFT.minX + 0.03, -0.55, WORKTOP_LEFT.maxX - 0.03]) {
    onWall("back", p.woodDark, [x - 0.025, x + 0.025], [top, 2.26], [0, shelfDepth]);
  }
  onWall("back", p.woodDark, [WORKTOP_LEFT.minX, WORKTOP_LEFT.maxX], [2.24, 2.3], [0, shelfDepth]);
  // 第一层：成排瓷咖啡杯碟
  addCupAndSaucer(kit, shelf, -0.94, 1.0, shelfZ + 0.01);
  addCupAndSaucer(kit, shelf, -0.71, 1.0, shelfZ + 0.01);
  addCupAndSaucer(kit, shelf, -0.35, 1.0, shelfZ + 0.01);
  addMug(kit, shelf, -0.12, 1.0, shelfZ, p.sage, true);
  // 第二层：玻璃豆罐与茶筒
  addBeanJar(kit, shelf, -0.94, 1.42, shelfZ);
  addBeanJar(kit, shelf, -0.72, 1.42, shelfZ, 0.88);
  addTeaCanister(kit, shelf, -0.36, 1.42, shelfZ, p.matcha, p.cream);
  addTeaCanister(kit, shelf, -0.16, 1.42, shelfZ, p.azuki, p.kraft);
  // 第三层：旧书、小盆栽与垂叶
  addBookRow(kit, shelf, "x", -1.07, shelfZ, 1.84, 5, 3);
  addSmallPlant(kit, shelf, -0.38, 1.84, shelfZ, p.terracotta, 5);
  addTrailingPlant(kit, shelf, -0.14, 1.84, shelfZ, WALL_INWARD.back, 9);

  // 后厨格子推拉门
  const [doorL, doorR] = KITCHEN_DOOR;
  onWall("back", p.woodDark, [doorL - 0.06, doorR + 0.06], [0, DOOR_HEIGHT + 0.06], [0, 0.04]);
  onWall("back", woodSlats, [doorL, doorR], [0.02, 0.7], [0.03, 0.07]);
  onWall(
    "back",
    kitchenPaper,
    [doorL + 0.04, doorR - 0.04],
    [0.74, DOOR_HEIGHT - 0.04],
    [0.04, 0.06],
    noShadow,
  );
  for (const u of [doorL + (doorR - doorL) / 3, doorL + ((doorR - doorL) * 2) / 3]) {
    onWall("back", p.woodDark, [u - 0.016, u + 0.016], [0.72, DOOR_HEIGHT], [0.05, 0.08]);
  }
  for (const y of [1.06, 1.4]) {
    onWall("back", p.woodDark, [doorL, doorR], [y - 0.016, y + 0.016], [0.05, 0.08]);
  }
  onWall("back", p.woodDark, [doorL, doorR], [0.68, 0.74], [0.04, 0.08]);
  onWall("back", p.brass, [doorR - 0.12, doorR - 0.08], [0.9, 1.0], [0.07, 0.09]);

  // 右段上方：京都老店木札菜单、暖壁灯、一层素雅木搁板
  const menuW = textures.woodMenuColor.image.width * LIT_PIXEL;
  const menuH = textures.woodMenuColor.image.height * LIT_PIXEL;
  const menuX = 1.35;
  onWall(
    "back",
    p.woodDark,
    [menuX - 0.035, menuX + menuW + 0.035],
    [0.98, 1.05 + menuH],
    [0, 0.03],
  );
  onWall("back", woodMenu, [menuX, menuX + menuW], [1.015, 1.015 + menuH], [0.02, 0.05], {
    cast: false,
  });
  addBackShelf([WORKTOP_RIGHT.minX, WORKTOP_RIGHT.maxX], 1.94, 0.25);
  const upperZ = LIT_ROOM.minZ + 0.125;
  addBookRow(kit, shelf, "x", 1.22, upperZ, 1.94, 5, 8);
  addBeanJar(kit, shelf, 1.76, 1.94, upperZ);
  addSmallPlant(kit, shelf, 2.02, 1.94, upperZ, p.porcelain, 11);
  addTrailingPlant(kit, shelf, 2.22, 1.94, upperZ, WALL_INWARD.back, 14);

  // ===== 吧台：主段加右端折回段，左端腰门 =====
  for (const part of [BAR_MAIN, BAR_TURN]) {
    box(
      root,
      p.woodDark,
      [part.minX + 0.05, part.maxX - 0.05],
      [0, 0.08],
      [part.minZ + 0.05, part.maxZ - 0.05],
    );
    box(root, woodSlats, [part.minX, part.maxX], [0.08, top - 0.1], [part.minZ, part.maxZ]);
    box(
      root,
      p.woodDark,
      [part.minX - 0.01, part.maxX + 0.01],
      [top - 0.1, top - 0.06],
      [part.minZ - 0.01, part.maxZ + 0.01],
    );
    box(
      root,
      honey,
      [part.minX - 0.04, part.maxX + 0.04],
      [top - 0.06, top],
      [part.minZ - 0.04, part.maxZ + 0.04],
    );
  }
  for (const [x, z] of [
    [BAR_MAIN.minX, BAR_MAIN.maxZ],
    [BAR_TURN.maxX, BAR_TURN.maxZ],
  ] as const) {
    box(root, p.woodDark, [x - 0.06, x + 0.06], [0, top + 0.03], [z - 0.06, z + 0.06]);
  }
  // 腰门：以北侧合页为轴可弹簧推开/回弹；纯色木材质避免旋转时世界坐标贴图错位
  for (const y of [0.1, 0.3]) {
    box(
      root,
      p.brass,
      [GATE.x - 0.05, GATE.x + 0.05],
      [y, y + 0.04],
      [GATE.minZ + 0.02, GATE.minZ + 0.05],
    );
  }
  const gatePivot = new Group();
  gatePivot.position.set(GATE.x, 0, GATE.minZ + 0.035);
  root.add(gatePivot);
  const gateLen = GATE.maxZ - GATE.minZ - 0.035;
  box(gatePivot, p.wood, [-0.04, 0.04], [0.04, 0.22], [0.01, gateLen - 0.04]);
  box(gatePivot, p.woodDark, [-0.044, 0.044], [0.04, 0.075], [0.01, gateLen - 0.04]);
  for (let i = 0; i <= 5; i++) {
    const z = 0.03 + (i * (gateLen - 0.1)) / 5;
    box(gatePivot, p.wood, [-0.02, 0.02], [0.22, top - 0.04], [z - 0.02, z + 0.02]);
  }
  box(gatePivot, p.honey, [-0.05, 0.05], [top - 0.05, top], [-0.01, gateLen - 0.02]);

  // 吧台主段顾客侧保持干净整洁供客人用餐；右端原第四张凳位改为收银区，收银机面向吧台内侧（-z）的悠乃
  const cashRegister = addCashRegister(kit, root, 1.62, top, -0.88, Math.PI);
  // 折回段台面：小台灯照亮收银角，甜点展示（草莓蛋糕、复古布丁）放在折回段不占客位
  addDeskLamp(kit, root, 2.1, top, -1.72, 0.85, registerShade);
  addCakeStand(kit, root, 2.1, top, -1.28);
  addPuddingCompote(kit, root, 2.1, top, -0.9);

  // 3 张皮面吧台凳，留出充裕的用餐间距
  for (const x of STOOL_X) {
    addBarStool(kit, root, x, STOOL_Z, 0.32);
  }

  // ===== 右后角：窄版京都町家箱阶段私宅木楼梯 + 入口拦绳与「请勿入内」木牌 =====
  const stairs = addMachiyaStairs(
    kit,
    stairGroup,
    [STAIRS.minX, STAIRS.maxX],
    [STAIRS.minZ, STAIRS.maxZ],
    1.92,
    LIT_ROOM.wallHeight,
    { tread: honey, riser: woodSlats, privateSign },
  );
  box(
    stairTrim,
    p.woodDark,
    [STAIRS.minX, STAIRS.maxX],
    [-0.16, 0.012],
    [STAIRS.minZ, STAIRS.maxZ + 0.05],
    { cast: false, receive: true },
  );
  // 楼梯间右侧墙面：全店唯一一盏壁灯，柔和照亮木纹踏步与黄铜防滑条；沿坡度挂两幅小木框画
  addWallSconce(
    kit,
    walls.right,
    [LIT_ROOM.maxX - 0.02, 1.78, -1.55],
    WALL_INWARD.right,
    sconceGlass,
  );
  for (const [uz, uy] of [
    [-1.12, 1.24],
    [-1.98, 1.66],
  ] as const) {
    onWall("right", p.woodDark, [uz - 0.13, uz + 0.13], [uy - 0.11, uy + 0.11], [0, 0.028]);
    onWall("right", p.cream, [uz - 0.1, uz + 0.1], [uy - 0.08, uy + 0.08], [0.022, 0.036], {
      cast: false,
    });
    onWall("right", p.woodLight, [uz - 0.07, uz + 0.07], [uy - 0.055, uy + 0.02], [0.032, 0.04], {
      cast: false,
    });
  }

  // ===== 吧台上方 L 型悬挂木吊架（仅 0° 平视显示）：深木吊柱、蜂蜜色厚木板、豆罐/旧书/陶杯/垂吊藤蔓 =====
  const ohMain = { minX: BAR_MAIN.minX, maxX: BAR_TURN.maxX, minZ: -1.08, maxZ: -0.68 } as const;
  const ohTurn = { minX: 1.9, maxX: BAR_TURN.maxX, minZ: -1.94, maxZ: -1.08 } as const;
  const ohY = 2.08;
  for (const part of [ohMain, ohTurn]) {
    // 吊架厚木层板与底边深木收边
    box(
      overheadShelf,
      p.woodDark,
      [part.minX, part.maxX],
      [ohY - 0.1, ohY - 0.075],
      [part.minZ, part.maxZ],
    );
    box(
      overheadShelf,
      honey,
      [part.minX - 0.015, part.maxX + 0.015],
      [ohY - 0.075, ohY],
      [part.minZ - 0.015, part.maxZ + 0.015],
    );
    // 顶部细木框梁，勾勒出悬挂木架轮廓
    box(
      overheadShelf,
      p.woodDark,
      [part.minX, part.maxX],
      [LIT_ROOM.wallHeight - 0.04, LIT_ROOM.wallHeight],
      [part.minZ, part.maxZ],
    );
  }
  // 吊架底面内侧暖色小灯带
  box(
    overheadShelf,
    p.shelfStrip,
    [ohMain.minX + 0.08, ohMain.maxX - 0.12],
    [ohY - 0.112, ohY - 0.1],
    [ohMain.minZ + 0.08, ohMain.minZ + 0.12],
    noShadow,
  );
  // 转角与端点的吊杆立柱（从层板连到屋顶）
  for (const [px, pz] of [
    [ohMain.minX + 0.03, ohMain.minZ + 0.03],
    [ohMain.minX + 0.03, ohMain.maxZ - 0.03],
    [0.35, ohMain.maxZ - 0.03],
    [ohMain.maxX - 0.03, ohMain.maxZ - 0.03],
    [ohTurn.minX + 0.03, ohTurn.minZ + 0.03],
    [ohTurn.maxX - 0.03, ohTurn.minZ + 0.03],
  ] as const) {
    box(
      overheadShelf,
      p.woodDark,
      [px - 0.025, px + 0.025],
      [ohY - 0.08, LIT_ROOM.wallHeight],
      [pz - 0.025, pz + 0.025],
    );
  }
  // 主段架面摆件（豆罐、旧书、陶杯、叠碗、小盆栽和两束垂吊藤蔓）
  const ohMainZ = (ohMain.minZ + ohMain.maxZ) / 2;
  addTrailingPlant(kit, overheadShelf, -1.0, ohY, ohMain.maxZ - 0.08, WALL_INWARD.back, 31);
  addBookRow(kit, overheadShelf, "x", -0.82, ohMainZ, ohY, 5, 41);
  addBeanJar(kit, overheadShelf, -0.28, ohY, ohMainZ, 0.85);
  addBeanJar(kit, overheadShelf, -0.06, ohY, ohMainZ, 0.95);
  addBeanJar(kit, overheadShelf, 0.16, ohY, ohMainZ, 0.85);
  addSmallPlant(kit, overheadShelf, 0.46, ohY, ohMainZ, p.terracotta, 45);
  addMug(kit, overheadShelf, 0.72, ohY, ohMainZ, p.porcelain, true);
  addMug(kit, overheadShelf, 0.92, ohY, ohMainZ, p.matcha, true);
  addBowlStack(kit, overheadShelf, 1.2, ohY, ohMainZ);
  addBookRow(kit, overheadShelf, "x", 1.44, ohMainZ, ohY, 4, 47);
  addTrailingPlant(kit, overheadShelf, 1.96, ohY, ohMain.maxZ - 0.08, WALL_INWARD.back, 53);
  // 折回段架面摆件
  const ohTurnX = (ohTurn.minX + ohTurn.maxX) / 2;
  addTeaCanister(kit, overheadShelf, ohTurnX, ohY, -1.72, p.azuki, p.cream);
  addTeaCanister(kit, overheadShelf, ohTurnX, ohY, -1.5, p.matcha, p.cream);
  addBeanJar(kit, overheadShelf, ohTurnX, ohY, -1.26, 0.88);
  // 吊架不投影子，避免在 0° 平视时挡掉吧台主聚光灯
  overheadShelf.traverse((obj) => {
    obj.castShadow = false;
  });

  // ===== 吊灯：吧台外沿两盏（对称错开角色头顶），左墙长椅两张方桌上方各一盏 =====
  const pendantPositions = {
    bar: [
      new Vector3(-0.65, 1.74, BAR_MAIN.maxZ + 0.1),
      new Vector3(1.15, 1.74, BAR_MAIN.maxZ + 0.1),
    ],
    bench: [
      new Vector3(BENCH_TABLE.x, 1.38, BENCH_TABLE_Z[0]),
      new Vector3(BENCH_TABLE.x, 1.38, BENCH_TABLE_Z[1]),
    ],
  };
  for (const { x, y, z } of pendantPositions.bar) {
    addPendant(kit, root, x, y, z, LIT_ROOM.wallHeight + 0.1, barGlass);
  }
  for (const { x, y, z } of pendantPositions.bench) {
    addPendant(kit, root, x, y, z, LIT_ROOM.wallHeight + 0.1, benchGlass);
  }

  // ===== 左墙：木格玻璃窗下的素雅长椅卡座（前移腾出腰门外空间） =====
  addWallBench(
    kit,
    root,
    [BENCH.minX, BENCH.maxX],
    [BENCH.minZ, BENCH.maxZ],
    [p.sage, p.linen, p.sage, p.linen],
  );
  for (const z of BENCH_TABLE_Z) {
    addSquareTable(
      kit,
      root,
      BENCH_TABLE.x,
      z,
      BENCH_TABLE.width,
      BENCH_TABLE.depth,
      BENCH_TABLE.top,
    );
    addChair(kit, root, BENCH_CHAIR_X, z, -Math.PI / 2, p.sage);
  }
  const [t0, t1] = BENCH_TABLE_Z;
  const benchCandle = addCandle(
    kit,
    root,
    BENCH_TABLE.x - 0.08,
    BENCH_TABLE.top,
    t0 - 0.08,
    candleFlame,
  );
  addBudVase(kit, root, BENCH_TABLE.x - 0.1, BENCH_TABLE.top, t1 - 0.1, p.porcelain, p.azuki);
  addKokedama(kit, root, BENCH_TABLE.x + 0.1, BENCH_TABLE.top, t1 + 0.1);
  // 两扇窗之间挂一幅素雅暮色山水小画
  const paintW = textures.paintingWarm.image.width * LIT_PIXEL;
  const paintH = textures.paintingWarm.image.height * LIT_PIXEL;
  onWall(
    "left",
    p.woodDark,
    [0.25 - paintW / 2 - 0.03, 0.25 + paintW / 2 + 0.03],
    [1.18 - 0.03, 1.18 + paintH + 0.03],
    [0, 0.03],
  );
  onWall(
    "left",
    painting,
    [0.25 - paintW / 2, 0.25 + paintW / 2],
    [1.18, 1.18 + paintH],
    [0.02, 0.045],
    { cast: false },
  );

  // ===== 右墙前半段：双扇京都町家木格玻璃推拉门（引き戸）、门口风铃、挂衣钩、伞架、土間 =====
  const [shopL, shopR] = SHOP_DOOR;
  const shopMid = (shopL + shopR) / 2;
  // 外门框与上下推拉滑轨（鴨居・敷居）
  onWall(
    "right",
    p.woodDark,
    [shopL - 0.07, shopR + 0.07],
    [DOOR_HEIGHT, DOOR_HEIGHT + 0.08],
    [0, 0.11],
  );
  onWall("right", p.woodDark, [shopL - 0.07, shopR + 0.07], [0, 0.045], [0, 0.11]);
  onWall("right", p.woodDark, [shopL - 0.07, shopL], [0, DOOR_HEIGHT], [0, 0.1]);
  onWall("right", p.woodDark, [shopR, shopR + 0.07], [0, DOOR_HEIGHT], [0, 0.1]);
  // 两扇一前一后错开厚度的推拉门扇：北扇固定在后轨，南扇（含营业牌）放进滑移组沿内轨开关
  const shopDoorLeaf = new Group();
  walls.right.add(shopDoorLeaf);
  const addSlidingLeaf = (
    target: Group,
    [u0, u1]: Range,
    dBase: number,
    handleNearStart: boolean,
  ) => {
    const placeLeaf = (
      mat: Material,
      u: Range,
      y: Range,
      d: Range,
      shadow: { cast?: boolean; receive?: boolean } = {},
    ) => {
      const [ax, az] = wallPoint("right", u[0], d[0]);
      const [bx, bz] = wallPoint("right", u[1], d[1]);
      box(
        target,
        mat,
        [Math.min(ax, bx), Math.max(ax, bx)],
        y,
        [Math.min(az, bz), Math.max(az, bz)],
        shadow,
      );
    };
    const d0 = dBase;
    const d1 = dBase + 0.038;
    const paneW = u1 - u0;
    placeLeaf(p.woodDark, [u0, u0 + 0.05], [0.045, DOOR_HEIGHT], [d0, d1]);
    placeLeaf(p.woodDark, [u1 - 0.05, u1], [0.045, DOOR_HEIGHT], [d0, d1]);
    placeLeaf(p.woodDark, [u0, u1], [0.045, 0.11], [d0, d1]);
    placeLeaf(p.woodDark, [u0, u1], [0.74, 0.81], [d0, d1]);
    placeLeaf(p.woodDark, [u0, u1], [DOOR_HEIGHT - 0.06, DOOR_HEIGHT], [d0, d1]);
    placeLeaf(p.wood, [u0 + 0.05, u1 - 0.05], [0.11, 0.74], [d0 + 0.008, d1 - 0.004]);
    placeLeaf(
      frostedGlass,
      [u0 + 0.05, u1 - 0.05],
      [0.81, DOOR_HEIGHT - 0.06],
      [d0 + 0.01, d0 + 0.022],
      noShadow,
    );
    for (let i = 1; i <= 2; i++) {
      const mu = u0 + 0.05 + ((paneW - 0.1) * i) / 3;
      placeLeaf(
        p.woodDark,
        [mu - 0.012, mu + 0.012],
        [0.81, DOOR_HEIGHT - 0.06],
        [d0 + 0.018, d1 + 0.005],
      );
    }
    for (const y of [1.1, 1.4]) {
      placeLeaf(
        p.woodDark,
        [u0 + 0.05, u1 - 0.05],
        [y - 0.012, y + 0.012],
        [d0 + 0.018, d1 + 0.005],
      );
    }
    const hu = handleNearStart ? u0 + 0.075 : u1 - 0.075;
    placeLeaf(p.brass, [hu - 0.018, hu + 0.018], [0.84, 0.98], [d1 - 0.004, d1 + 0.014]);
  };
  addSlidingLeaf(walls.right, [shopL, shopMid + 0.03], 0.018, true);
  addSlidingLeaf(shopDoorLeaf, [shopMid - 0.03, shopR], 0.06, false);
  // 南扇玻璃下方挂一块小木牌营业牌，跟着南扇一起滑动
  const signU = (shopMid + shopR) / 2;
  const [saX, saZ] = wallPoint("right", signU - 0.12, 0.105);
  const [sbX, sbZ] = wallPoint("right", signU + 0.12, 0.122);
  box(
    shopDoorLeaf,
    p.cream,
    [Math.min(saX, sbX), Math.max(saX, sbX)],
    [0.98, 1.11],
    [Math.min(saZ, sbZ), Math.max(saZ, sbZ)],
  );
  const [taX, taZ] = wallPoint("right", signU - 0.075, 0.122);
  const [tbX, tbZ] = wallPoint("right", signU + 0.075, 0.126);
  box(
    shopDoorLeaf,
    p.azuki,
    [Math.min(taX, tbX), Math.max(taX, tbX)],
    [1.025, 1.065],
    [Math.min(taZ, tbZ), Math.max(taZ, tbZ)],
    noShadow,
  );
  // 门楣挑出细木横臂，悬着一年四季都挂着的门口玻璃风铃
  onWall("right", p.woodDark, [shopMid - 0.025, shopMid + 0.025], [1.72, 1.76], [0.04, 0.28]);
  const windChime = addWindChime(kit, walls.right, LIT_ROOM.maxX - 0.25, 1.72, shopMid);

  // 门北侧挂衣钩和伞架
  onWall("right", p.woodDark, [-0.55, 0.14], [1.38, 1.44], [0, 0.04]);
  for (const u of [-0.42, -0.2, 0.02]) {
    const [hx, hz] = wallPoint("right", u, 0.04);
    kit.rod(walls.right, p.brass, [hx, 1.4, hz], [hx - 0.08, 1.36, hz], 0.01);
  }
  onWall("right", p.azuki, [-0.27, -0.13], [0.95, 1.36], [0.06, 0.12]);
  onWall("right", p.kraft, [-0.06, 0.1], [1.18, 1.36], [0.06, 0.15]);
  kit.mesh(
    root,
    kit.lathe([
      [0, 0],
      [0.1, 0],
      [0.12, 0.36],
      [0.115, 0.38],
      [0, 0.37],
    ]),
    p.woodDark,
    { at: [UMBRELLA_STAND.x, 0, UMBRELLA_STAND.z] },
  );
  const addUmbrella = (parent: Group, dx: number, dz: number, mat: Material) => {
    const ux = UMBRELLA_STAND.x + dx;
    const uz = UMBRELLA_STAND.z + dz;
    kit.rod(parent, mat, [ux, 0.3, uz], [ux, 0.66, uz], 0.025);
    kit.mesh(parent, kit.torus(0.04, 0.012, Math.PI), p.woodDark, { at: [ux - 0.04, 0.68, uz] });
  };
  addUmbrella(root, -0.03, -0.03, p.matcha);
  addUmbrella(root, 0.03, 0.03, p.azuki);
  // 雨天客人带来的伞，绕着架子插一圈，每位客人固定一把，平时不在。
  const guestUmbrellas = [
    "#4f6f94",
    "#c9b25a",
    "#8c3f46",
    "#e0ddd2",
    "#5d7f5e",
    "#2f3b57",
    "#b9774f",
    "#8d7fa8",
    "#3d3a3c",
  ].map((color, i, colors) => {
    const umbrella = new Group();
    umbrella.visible = false;
    const angle = (i / colors.length) * Math.PI * 2;
    addUmbrella(
      umbrella,
      Math.cos(angle) * 0.085,
      Math.sin(angle) * 0.085,
      materials.material(color, { roughness: 0.6 }),
    );
    root.add(umbrella);
    return umbrella;
  });
  // 店门南侧暖和角落：葉丸的小窝和水碗；绿植移到前窗旁留出空间
  addFoxBed(kit, root, FOX_BED.x, FOX_BED.z);
  addFloorPlant(kit, root, PLANTS[1].x, PLANTS[1].z, PLANTS[1].scale, 7);

  // ===== 前墙（素雅町家实墙）：两张双人木桌 + 墙面挂画、简朴书搁板与两盏暖壁灯 =====
  const [ft0, ft1] = FRONT_TABLES;
  for (const [idx, table] of FRONT_TABLES.entries()) {
    addSquareTable(kit, root, table.x, table.z, table.width, table.depth, table.top);
    addChair(kit, root, table.chairs[0], table.z, Math.PI / 2, idx === 0 ? p.linen : p.sage);
    addChair(kit, root, table.chairs[1], table.z, -Math.PI / 2, idx === 0 ? p.azuki : p.linen);
  }
  // 左侧桌上方：素雅山水挂画（靠桌灯照明，不再叠壁灯）
  onWall(
    "front",
    p.woodDark,
    [ft0.x - paintW / 2 - 0.03, ft0.x + paintW / 2 + 0.03],
    [1.14 - 0.03, 1.14 + paintH + 0.03],
    [0, 0.03],
  );
  onWall(
    "front",
    painting,
    [ft0.x - paintW / 2, ft0.x + paintW / 2],
    [1.14, 1.14 + paintH],
    [0.02, 0.045],
    { cast: false },
  );
  // 右侧桌上方：一层町家木搁板（旧书、小盆栽、叠碗）
  onWall("front", p.woodDark, [-0.15, 1.05], [1.34, 1.38], [0, 0.22]);
  const frontShelfZ = LIT_ROOM.maxZ - 0.11;
  addBookRow(kit, walls.front, "x", -0.05, frontShelfZ, 1.38, 6, 91);
  addSmallPlant(kit, walls.front, 0.56, 1.38, frontShelfZ, p.terracotta, 33);
  addBowlStack(kit, walls.front, 0.86, 1.38, frontShelfZ);
  // 左侧双人桌：小台灯、摊开的小书（空桌不放咖啡）
  addDeskLamp(kit, root, ft0.x - 0.18, ft0.top, ft0.z + 0.08, 0.58, frontTableShade);
  kit.mesh(root, kit.roundedBox(0.18, 0.02, 0.13, 0.004), p.kraft, {
    at: [ft0.x + 0.08, ft0.top + 0.01, ft0.z - 0.04],
    rotation: [0, 0.18, 0],
  });
  kit.mesh(root, kit.roundedBox(0.16, 0.016, 0.115, 0.003), p.cream, {
    at: [ft0.x + 0.08, ft0.top + 0.022, ft0.z - 0.04],
    rotation: [0, 0.18, 0],
  });
  // 右侧双人桌：烛台、苔玉、一轮插
  const frontCandle = addCandle(kit, root, ft1.x - 0.16, ft1.top, ft1.z + 0.06, candleFlame);
  const candleFlames = [benchCandle, frontCandle];
  addKokedama(kit, root, ft1.x + 0.18, ft1.top, ft1.z + 0.02);
  addBudVase(kit, root, ft1.x + 0.02, ft1.top, ft1.z - 0.08, p.porcelain, p.azuki);

  const steamAnchors = [
    new Vector3(-0.92, top + 0.14, leftZ + 0.18),
    new Vector3(-0.08, top + 0.18, leftZ + 0.04),
  ];

  // 客区玩家 F 键交互点：门口双扇推拉门 + 全部客区座位（3 张吧台凳、2 个窗边长椅、2 张长椅对面餐椅、4 张前墙餐椅）
  const guestInteractables: LitGuestInteractable[] = [
    {
      id: "shop-door",
      kind: "door",
      at: [LIT_ROOM.maxX - 0.55, shopMid],
      radius: 0.95,
      faceTo: [LIT_ROOM.maxX, shopMid],
    },
    ...LIT_SEATS,
  ];

  const seatCups = LIT_SEATS.map((seat) => {
    const cup = new Group();
    cup.visible = false;
    addCupAndSaucer(kit, cup, ...seat.cup, true);
    root.add(cup);
    return { seatId: seat.id, cup };
  });

  wallClock.hourHand.rotation.z = -(4.65 / 12) * Math.PI * 2;
  wallClock.minuteHand.rotation.z = -0.65 * Math.PI * 2;

  // --- 动画状态（常驻环境微动画 + 腰门弹簧 + 吧台 AI 联动 + 门口推拉门） ---
  let recordPlaying = true;
  let platterSpeed = 1.4;
  let tonearmRest = 0; // 0 落在黑胶上播放，1 抬起外摆暂停
  let espressoTimer = 0;
  let registerTimer = 0;
  let doorOpen = false;
  let doorSlide = 0; // 0 关闭，1 滑开
  let chimeEnergy = 0;
  let gateAngle = 0;
  let gateVel = 0;
  let gatePushDir = 0;
  let pendulumSwing = 0;

  /** 灯罩材质亮着时的自发光强度，熄灯时归零。 */
  const glowSwitch = (material: MeshStandardMaterial) => {
    const lit = material.emissiveIntensity;
    return (on: boolean) => {
      material.emissiveIntensity = on ? lit : 0;
    };
  };
  const benchGlassSwitch = glowSwitch(benchGlass);
  const frontTableShadeSwitch = glowSwitch(frontTableShade);
  // 玻璃器皿和门口风铃带一点自发光让轮廓清楚，分别跟着杯柜灯带和店门的灯熄灭，否则熄灯后它们在暗处发亮。
  const shelfSwitches = [glowSwitch(p.shelfStrip), glowSwitch(p.glass)];
  const doorSwitches = [glowSwitch(frostedGlass), glowSwitch(p.chimeGlass), glowSwitch(p.tanzaku)];
  const lampSwitches: Record<LitLampId, (on: boolean) => void> = {
    bar: glowSwitch(barGlass),
    register: glowSwitch(registerShade),
    shelves: (on) => {
      for (const glow of shelfSwitches) {
        glow(on);
      }
    },
    kitchen: glowSwitch(kitchenPaper),
    door: (on) => {
      for (const glow of doorSwitches) {
        glow(on);
      }
    },
    stairs: glowSwitch(sconceGlass),
    bench: (on) => {
      benchGlassSwitch(on);
      benchCandle.visible = on;
    },
    frontTables: (on) => {
      frontTableShadeSwitch(on);
      frontCandle.visible = on;
    },
  };

  return {
    root,
    windowBackdropMaterial,
    sunWindows: LEFT_WINDOWS.map((z) => ({ z, y: WINDOW_Y })),
    pendantPositions,
    steamAnchors,
    soundSources: {
      clock: new Vector3(-2.35, 1.3, LIT_ROOM.minZ),
      espresso: new Vector3(-0.78, top + 0.2, leftZ),
      recordPlayer: new Vector3(1.48, top + 0.1, rightZ),
      cashRegister: new Vector3(1.62, top + 0.1, -0.88),
      door: new Vector3(LIT_ROOM.maxX, 1.4, shopMid),
    },
    guestInteractables,
    get isDoorOpen() {
      return doorOpen;
    },
    get isRecordPlaying() {
      return recordPlaying;
    },
    /** AI 店员冲煮咖啡：拉杆下压后回弹（约 2.4 秒）。 */
    triggerEspresso() {
      espressoTimer = 2.4;
    },
    /** AI 店员切换黑胶唱片机播放/暂停，返回切换后的播放状态。 */
    toggleRecordPlayer() {
      recordPlaying = !recordPlaying;
      return recordPlaying;
    },
    /** AI 店员打开复古收银机钱箱，弹出停顿后自动推回（约 1.8 秒）。 */
    triggerCashRegister() {
      registerTimer = 1.8;
    },
    /** 玩家推开/关上门口双扇推拉门，并联动头顶玻璃风铃大幅摆动。 */
    toggleShopDoor() {
      doorOpen = !doorOpen;
      chimeEnergy = 1;
      return doorOpen;
    },
    setLampOn(id, on) {
      lampSwitches[id](on);
    },
    setGuestUmbrellas(slots) {
      for (const [index, umbrella] of guestUmbrellas.entries()) {
        umbrella.visible = slots.includes(index);
      }
    },
    setDoorwayWetness(wetness) {
      doma.color.setScalar(1 - 0.3 * wetness);
      doma.roughness = 0.9 - 0.65 * wetness;
    },
    setClock(hour) {
      wallClock.hourHand.rotation.z = -(hour / 12) * Math.PI * 2;
      wallClock.minuteHand.rotation.z = -(hour % 1) * Math.PI * 2;
    },
    serveCups(seatIds) {
      for (const { seatId, cup } of seatCups) {
        cup.visible = seatIds.includes(seatId);
      }
    },
    /** 每帧驱动全部环境微动画、腰门弹簧与交互物件过渡。 */
    update(time: number, dt: number, actorX: number, actorZ: number) {
      // 1. 复古挂钟钟摆规律左右轻摆
      const swing = Math.sin(time * 3.1);
      wallClock.pendulum.rotation.z = swing * 0.18;
      if (swing * pendulumSwing < 0) {
        onPendulumPass();
      }
      pendulumSwing = swing;

      // 2. 二楼楼梯三幅布暖帘错相微风轻摆
      for (const [i, panel] of stairs.norenPanels.entries()) {
        panel.rotation.x = 0.035 + Math.sin(time * 1.45 + i * 1.15) * 0.035;
      }

      // 3. 桌边蜡烛火苗轻微颤动
      for (const [i, flame] of candleFlames.entries()) {
        const s = Math.sin(time * 8.5 + i * 2.4) * 0.08 + Math.sin(time * 14.3 + i) * 0.05;
        flame.scale.set(0.016 * (1 - s * 0.4), 0.03 * (1 + s), 0.016 * (1 - s * 0.4));
        flame.rotation.z = Math.sin(time * 6.2 + i * 1.7) * 0.12;
      }

      // 4. 黑胶唱片机转盘旋转与唱臂抬落
      const targetSpeed = recordPlaying ? 1.4 : 0;
      platterSpeed += (targetSpeed - platterSpeed) * Math.min(1, dt * 4.5);
      recordPlayer.platter.rotation.y -= platterSpeed * dt;
      const targetRest = recordPlaying ? 0 : 1;
      tonearmRest += (targetRest - tonearmRest) * Math.min(1, dt * 6);
      recordPlayer.tonearm.rotation.y = -0.34 * tonearmRest;
      recordPlayer.tonearm.rotation.z = -0.14 * tonearmRest;

      // 5. 意式拉杆咖啡机双拉杆下压回弹
      if (espressoTimer > 0) {
        espressoTimer = Math.max(0, espressoTimer - dt);
      }
      const pullPhase = espressoTimer > 0 ? Math.sin((1 - espressoTimer / 2.4) * Math.PI) : 0;
      const pullCurve = pullPhase * pullPhase * (3 - 2 * pullPhase);
      for (const [i, lever] of espresso.levers.entries()) {
        lever.rotation.x = pullCurve * (i === 0 ? 0.92 : 0.72);
      }

      // 6. 收银机钱箱滑出停顿后推回
      if (registerTimer > 0) {
        registerTimer = Math.max(0, registerTimer - dt);
      }
      let drawerOpen = 0;
      if (registerTimer > 0) {
        const elapsed = 1.8 - registerTimer;
        if (elapsed < 0.28) {
          drawerOpen = elapsed / 0.28;
        } else if (elapsed < 1.35) {
          drawerOpen = 1;
        } else {
          drawerOpen = Math.max(0, (1.8 - elapsed) / 0.45);
        }
      }
      cashRegister.drawer.position.z = drawerOpen * 0.13;

      // 7. 门口双扇推拉门南扇平滑滑开/合上 + 玻璃风铃微风与推门阻尼摆动
      const targetDoor = doorOpen ? 1 : 0;
      doorSlide += (targetDoor - doorSlide) * Math.min(1, dt * 6.5);
      shopDoorLeaf.position.z = -doorSlide * 0.44;
      chimeEnergy *= Math.exp(-1.05 * dt);
      const breeze = Math.sin(time * 1.85) * 0.035;
      windChime.chime.rotation.z = breeze + Math.sin(time * 7.2) * 0.22 * chimeEnergy;
      windChime.stripPivot.rotation.z =
        Math.sin(time * 2.2 - 0.5) * 0.06 + Math.sin(time * 7.2 - 0.7) * 0.38 * chimeEnergy;

      // 8. 吧台腰门：角色穿过时沿行进方向自动弹簧推开，离开后带轻微过冲弹回合拢
      const nearGate =
        actorZ >= GATE.minZ - 0.22 &&
        actorZ <= GATE.maxZ + 0.22 &&
        Math.abs(actorX - GATE.x) < 0.52;
      if (nearGate) {
        if (gatePushDir === 0) {
          gatePushDir = actorX >= GATE.x ? -1 : 1;
        }
      } else {
        gatePushDir = 0;
      }
      const gateTarget = gatePushDir * 1.32;
      const springK = nearGate ? 48 : 34;
      const damping = nearGate ? 12 : 7.2;
      gateVel += ((gateTarget - gateAngle) * springK - gateVel * damping) * dt;
      gateAngle += gateVel * dt;
      gatePivot.rotation.y = gateAngle;
    },
    /** 把挡在镜头前面的墙（斜视角下可能有两面）换成贴地收边，其余墙照常显示。 */
    cutAwayWalls(near: readonly LitWallSide[]) {
      for (const side of WALL_SIDES) {
        walls[side].visible = !near.includes(side);
        wallTrims[side].visible = near.includes(side);
      }
      const hideStairs = near.includes("right") || near.includes("back");
      stairGroup.visible = !hideStairs;
      stairTrim.visible = hideStairs;
    },
    setOverheadVisible(visible: boolean) {
      overheadShelf.visible = visible;
    },
    dispose() {
      kit.dispose();
      unitFloorPlane.dispose();
    },
  };
}
