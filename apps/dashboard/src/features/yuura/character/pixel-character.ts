import {
  BoxGeometry,
  BufferGeometry,
  type Camera,
  Color,
  DataTexture,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  NearestFilter,
  type Object3D,
  OrthographicCamera,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from "three";
import {
  type CharacterDesign,
  defaultCharacterDesign,
  type EyeShape,
  faceLetters,
  type MouthShape,
  type OutfitName,
  type Part,
  type Vec3,
} from "./character-design";
import { buildLolita } from "./outfits/lolita";
import { buildUniform } from "./outfits/uniform";
import {
  defaultGaze,
  type Gaze,
  gazePose,
  type PixelActionName,
  pixelActions,
} from "./pixel-actions";

/** 一个屏幕像素对应的世界尺寸。角色总高约 1.6，渲染出来大约 36 个像素。 */
export const PIXEL = 0.04;
/**
 * 默认的相机俯角，和光影喫茶店场景的 30° 俯视一致，角色放进场景时透视不会对不上。
 * 脸部贴图沿相机视线投影到头上，贴图格子和屏幕像素一一对应。
 * 场景可以临时换俯角（调光面板的「俯视角」），角色相机跟着换，像素对齐按相机实际的俯角算。
 */
export const ELEVATION = (30 * Math.PI) / 180;
/** 俯角为 elevation 时，身体整体上下移动 1 个屏幕像素需要的世界高度。上下起伏按它取整，脸部像素才不会错位。 */
function pixelRise(elevation: number) {
  return PIXEL / Math.cos(elevation);
}
/**
 * 情绪符号这类贴片所在的渲染层。角色相机默认能看到这一层；
 * 渲染法线这类只需要身体网格的场合，关掉这一层就能把贴片排除在外。
 */
export const OVERLAY_LAYER = 1;
/** 五官小图章贴图的固定边长（格），足够容纳编辑器扩展后的眼睛、腮红或嘴巴，切换表情时原地重写不重新分配纹理。 */
export const STAMP_GRID = 16;
/** 上半身绕着转的腰部高度，鞠躬时上半身绕这里前倾。 */
const WAIST_Y = 0.375;
/**
 * 情绪符号中心相对头部中心投影位置的屏幕偏移（像素），在帽子右上方外面。
 * 按屏幕偏移而不是挂在头上，角色转到任何朝向时符号都在画面里同一个位置。
 */
const EMOTE_OFFSET = { right: 11, up: 15 };
/**
 * 自选色描边（sel-out）：描边不用一种固定的深色，而是把它包住的那个部件的颜色压暗、略偏紫，
 * 头发外是深棕、裙子外是深蓝；部件之间的内描边把靠后那一侧自己压暗（INNER_SHADE）。
 * 渲染目标里存的是线性颜色，乘这个系数约等于屏幕上压到原色的四成多。
 */
export const OUTLINE_SHADE = new Color(0.17, 0.12, 0.16);
/**
 * 部件之间的内描边：靠后那一侧自己的颜色压暗一档，屏幕上约为原色的六成，
 * 比外轮廓浅得多，头和衣服、手和裙子之间是同色系的过渡，不是一道黑线。
 */
export const INNER_SHADE = new Color(0.36, 0.3, 0.34);
/** 一次性情绪符号显示的秒数。 */
const EMOTE_SECONDS = 1.8;

/** 动作每帧给出的姿势。坐标在上半身空间，脚底为原点，+Z 朝前。 */
export type PixelPose = {
  /** 身体整体上下移动的像素数，负数下沉。按整像素移动，脸部像素不会错位。 */
  rise: number;
  /** 头相对身体下沉的像素数，用来表现点头。 */
  headDrop: number;
  /** 头上扬的角度（弧度），仰头看镜头。 */
  headPitch: number;
  /** 上半身绕腰前倾的角度（弧度）。 */
  lean: number;
  /** 屏幕左侧、右侧两只手的位置。 */
  hands: readonly [Vec3, Vec3];
  /** 走路的步伐相位（每 2π 走两步），站着时为 null。 */
  step: number | null;
  /** 坐着时两腿向前抬平；坐的高度由摆放角色的一方决定。 */
  seated: boolean;
  /** 动作要求的眼睛和嘴，为 null 时用当前表情的。 */
  eyes: EyeShape | null;
  mouth: MouthShape | null;
  /** 手里拿的道具、它的位置和绕前后轴的倾斜（弧度，扫帚左右扫），为 null 时手里没东西。 */
  prop: { kind: PropName; at: Vec3; tilt: number } | null;
  /** 头左右平移的像素数（歪头）。头不倾斜，否则按屏幕贴的脸部像素画会和 3D 头发错开。 */
  headShift: number;
  /** 整个人在外面给的朝向上再多转的角度（弧度），转身看一眼。 */
  turn: number;
  /** 整个人连腿一起离地的像素数（跳起来）；rise 只抬身体，脚不离地。 */
  jump: number;
  /** 动作自带的情绪符号，比如思考时的「…」。 */
  emote: EmoteName | null;
  /** 马尾往后飘的程度：0 是站着、走路时的轻晃，1 是跑步时往后扬、随落脚颤动。 */
  tailFlow: number;
};

/** 动作里用到的道具：杯子、手机、小面包。 */
export type PropName = "cup" | "phone" | "bun" | "broom" | "notepad";

/** 画面中心：x、z 是地面位置，up 是画面中心比该位置上的头部中心高出的像素数。 */
export type PixelFocus = { x: number; z: number; up: number };

/**
 * 角色专用的正交相机。脸部贴图按这里的像素尺寸和俯角逐格设计，所以相机由角色模块给出。
 * width、height 是渲染目标的像素数，都应为偶数。
 */
export function createPixelCamera(
  width: number,
  height: number,
  focus: PixelFocus = { x: 0, z: 0, up: -10 },
) {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  aimPixelCamera(camera, width, height, focus, ELEVATION);
  return camera;
}

/**
 * 按画面大小调整相机的取景范围，并把画面中心对到 focus。focus 会对齐像素网格，
 * 站在对齐过的位置上的角色（见 snapToPixelGrid），脸部贴图格子都和屏幕像素重合。
 */
export function aimPixelCamera(
  camera: OrthographicCamera,
  width: number,
  height: number,
  focus: PixelFocus,
  elevation: number,
) {
  camera.left = (-width * PIXEL) / 2;
  camera.right = (width * PIXEL) / 2;
  camera.top = (height * PIXEL) / 2;
  camera.bottom = (-height * PIXEL) / 2;
  camera.updateProjectionMatrix();
  // 取景按默认设计的头部高度对准，编辑器改头的位置时画面不跟着跳。
  const center = snapToPixelGrid(
    new Vector3(
      focus.x,
      defaultCharacterDesign.parts.head.position[1] + focus.up * pixelRise(elevation),
      focus.z,
    ),
    elevation,
  );
  camera.position.set(
    center.x,
    center.y + 15 * Math.sin(elevation),
    center.z + 15 * Math.cos(elevation),
  );
  camera.lookAt(center);
  camera.layers.enable(OVERLAY_LAYER);
  // 角色每帧按相机矩阵对齐情绪符号的位置，渲染前就需要它。
  camera.updateMatrixWorld();
}

/**
 * 把角色的摆放位置对齐到像素网格：左右移动整像素，高度和前后各自在屏幕上移动整像素。
 * 0° 平视时前后移动不影响画面，前后不对齐。角色只在渲染时用对齐后的位置，逻辑位置可以连续变化。
 */
export function snapToPixelGrid(position: Vector3, elevation: number) {
  const depthStep = PIXEL / Math.sin(elevation);
  const rise = pixelRise(elevation);
  return new Vector3(
    Math.round(position.x / PIXEL) * PIXEL,
    Math.round(position.y / rise) * rise,
    elevation > 0 ? Math.round(position.z / depthStep) * depthStep : position.z,
  );
}

export type ExpressionName =
  | "normal"
  | "smile"
  | "happy"
  | "laugh"
  | "shy"
  | "surprised"
  | "sad"
  | "pout"
  | "sleepy"
  | "focused"
  | "wink";
/**
 * 一个表情：眼睛、嘴和腮红格数。rightEyes 只有眨眼这类左右眼不一样的表情才写，指画面右边那只眼睛；
 * 不写时两只眼睛相同（右眼是左眼的镜像）。动作可以临时指定眼睛和嘴，比如点头时闭眼。
 */
type Expression = {
  label: string;
  eyes: EyeShape;
  rightEyes?: EyeShape;
  mouth: MouthShape;
  blush: number;
};
export const expressions: Record<ExpressionName, Expression> = {
  normal: { label: "普通", eyes: "open", mouth: "line", blush: 2 },
  // 迎客、服务时的笑脸。
  smile: { label: "微笑", eyes: "open", mouth: "smile", blush: 2 },
  happy: { label: "开心", eyes: "happy", mouth: "smile", blush: 2 },
  laugh: { label: "大笑", eyes: "happy", mouth: "laugh", blush: 3 },
  shy: { label: "害羞", eyes: "shy", mouth: "line", blush: 3 },
  surprised: { label: "惊讶", eyes: "surprised", mouth: "open", blush: 2 },
  sad: { label: "难过", eyes: "droop", mouth: "frown", blush: 0 },
  // Q 版的生气：内眼角压下来，鼓着脸，腮红拉满。
  pout: { label: "生气", eyes: "sharp", mouth: "line", blush: 3 },
  sleepy: { label: "困倦", eyes: "sleepy", mouth: "line", blush: 1 },
  // 做饮品、擦杯子时。
  focused: { label: "专注", eyes: "narrow", mouth: "line", blush: 1 },
  wink: { label: "眨眼", eyes: "open", rightEyes: "closed", mouth: "smile", blush: 2 },
};

/**
 * 头顶的情绪符号，一个符号可以有几帧轮流显示。r/R 爱心，w/g 气泡和点（w 也是问号），y 感叹号和怒筋，
 * s/S 汗滴，n 音符和睡觉的 Z。
 * 符号外圈的深色描边由后处理统一画。
 */
export const emotes = {
  heart: {
    label: "爱心",
    frames: [[".rr.rr.", "rRrrrrr", "rrrrrrr", ".rrrrr.", "..rrr..", "...r..."]],
  },
  dots: {
    label: "…",
    frames: [
      [".wwwwwww.", "wwwwwwwww", "wwgwwwwww", "wwwwwwwww", ".wwwwwww.", "..ww....."],
      [".wwwwwww.", "wwwwwwwww", "wwgwgwwww", "wwwwwwwww", ".wwwwwww.", "..ww....."],
      [".wwwwwww.", "wwwwwwwww", "wwgwgwgww", "wwwwwwwww", ".wwwwwww.", "..ww....."],
    ],
  },
  exclaim: { label: "!", frames: [["yy", "yy", "yy", "yy", "..", "yy"]] },
  sweat: { label: "汗滴", frames: [["..s", ".ss", "sSs", "sss", ".s."]] },
  note: { label: "音符", frames: [[".nn.", ".n.n", ".n..", "nn..", "nn.."]] },
  // 白色问号，外圈的深色描边把它勾出来。
  question: { label: "？", frames: [[".ww.", "w..w", "...w", "..w.", "....", "..w."]] },
  // 四个拐角都朝着中心，拼成十字怒筋。
  anger: { label: "怒筋", frames: [[".y.y.", "yy.yy", ".....", "yy.yy", ".y.y."]] },
  // 一个 5 格的大 Z：再高会超出 64×64 画面的上沿，3 格的小 z 斜线会被描边吃掉。
  sleep: { label: "Z", frames: [["nnnnn", "...n.", "..n..", ".n...", "nnnnn"]] },
} satisfies Record<string, { label: string; frames: string[][] }>;
export type EmoteName = keyof typeof emotes;
/** 情绪符号的颜色。 */
const emotePalette: Record<string, string> = {
  r: "#ff6f96",
  R: "#ffc4d6",
  w: "#ffffff",
  g: "#6b5a66",
  y: "#ff5d4a",
  s: "#69bdf0",
  S: "#d6f1ff",
  n: "#8a63c9",
};
const degree = Math.PI / 180;
const still: Vec3 = [0, 0, 0];
/** 不开放编辑的小部件（帽顶的小球、丝带结、发夹、杯子、围裙结）用固定的位置和尺寸。 */
function fixed(position: Vec3, size: Vec3): Part {
  return { position, size, rotation: still };
}
/** 按部件数据摆好 object；side 为 -1 时左右镜像：位置 x、绕 y 和 z 的旋转取反。 */
function arrange<T extends Object3D>(object: T, part: Part, side = 1) {
  object.position.set(part.position[0] * side, part.position[1], part.position[2]);
  object.rotation.set(
    part.rotation[0] * degree,
    part.rotation[1] * degree * side,
    part.rotation[2] * degree * side,
  );
  object.scale.set(...part.size);
  return object;
}

/** 一圈截面：高度、中心 x、中心 z、左右和前后两个半径。一个形状的截面从下往上排。 */
export type Ring = [number, number, number, number, number];

/** 裙子上一圈竖向的褶：count 道，半径起伏 depth（相对半径的比例）。 */
export type Folds = { count: number; depth: number };

/**
 * 按一圈圈截面连成的闭合形状，上下封口。folds 让每圈半径按角度起伏出竖向的褶，
 * 褶的朝向各不相同，受光后自然分出亮面和暗面的褶痕。正前方落在褶沟里：
 * 落在褶峰上时，正前方最凸，裙摆底边正中会多顶出一个像素。
 */
function volume(rings: Ring[], folds: Folds) {
  const positions: number[] = [],
    indices: number[] = [];
  const segments = 40;
  for (const [row, [y, x, z, rx, rz]] of rings.entries()) {
    for (let i = 0; i <= segments; i++) {
      const angle = ((i / segments) * 2 - 1) * Math.PI;
      const fold = 1 - folds.depth * Math.cos(angle * folds.count);
      positions.push(x + Math.sin(angle) * rx * fold, y, z + Math.cos(angle) * rz * fold);
      if (row > 0 && i < segments) {
        const a = (row - 1) * (segments + 1) + i,
          b = a + segments + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  for (let i = 1; i < segments - 1; i++) {
    const top = (rings.length - 1) * (segments + 1);
    indices.push(0, i + 1, i, top, top + i, top + i + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // Wrap the lighting across the duplicated seam at the back.
  const normals = geometry.getAttribute("normal");
  const startNormal = new Vector3(),
    endNormal = new Vector3();
  for (let row = 0; row < rings.length; row++) {
    const first = row * (segments + 1),
      last = first + segments;
    startNormal
      .fromBufferAttribute(normals, first)
      .add(endNormal.fromBufferAttribute(normals, last))
      .normalize();
    normals.setXYZ(first, startNormal.x, startNormal.y, startNormal.z);
    normals.setXYZ(last, startNormal.x, startNormal.y, startNormal.z);
  }
  return geometry;
}

function pivot(parent: Group, x: number, y: number, z: number) {
  const group = new Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

/**
 * 衣服搭建时能用的挂载点和建模函数。衣服的部件都挂在 attach 出来的组上，切换衣服时这些组整体显隐。
 * upper 是上半身（随鞠躬前倾），skirt 是裙子的转轴（走路时左右扭），
 * legs 是两条腿的胯部转轴（挂鞋），按画面左、右（side 为 -1、1）排。
 * 坐标都以脚底为原点，+Z 朝前；左右对称的部件按画面右边那一个摆，side 为 -1 时镜像。
 */
export type OutfitKit = {
  attach: (parent: Group) => Group;
  upper: Group;
  skirt: Group;
  legs: Group[];
  oval: (parent: Group, color: string, part: Part, variant?: "soft", side?: number) => Mesh;
  block: (parent: Group, color: string, part: Part, side?: number) => Mesh;
  place: (parent: Group, part: Part, side?: number) => Group;
  sculpt: (parent: Group, color: string, rings: Ring[], variant?: "soft", folds?: Folds) => Mesh;
  fixed: (position: Vec3, size: Vec3) => Part;
};
/**
 * 衣服搭好后交给角色的东西。
 * showLegs 为 false 时整条腿不画：长到地面的裙子在走路起伏时会被抬起来，腿留在地上会从裙摆下露出来。
 */
export type OutfitBuild = { showLegs: boolean };

/** 脸部「麻薯」形截面（单位高度 y → 单位水平半径），同时用于搭建脸网格与把五官锚点、3D 刘海紧贴在脸表面。 */
export const FACE_PROFILE: readonly (readonly [number, number])[] = [
  [-1, 0.02],
  [-0.97, 0.38],
  [-0.9, 0.66],
  [-0.75, 0.88],
  [-0.5, 0.99],
  [-0.2, 1.02],
  [0.1, 1],
  [0.4, 0.92],
  [0.7, 0.71],
  [0.9, 0.44],
  [1, 0.02],
];

/** 按单位高度 yNorm（-1~1）插值脸部截面半径。 */
export function faceProfileRadius(yNorm: number) {
  const clamped = Math.min(Math.max(yNorm, -1), 1);
  for (let i = 1; i < FACE_PROFILE.length; i++) {
    const [y0, r0] = FACE_PROFILE[i - 1];
    const [y1, r1] = FACE_PROFILE[i];
    if (clamped <= y1) {
      const t = (clamped - y0) / (y1 - y0);
      return r0 + (r1 - r0) * t;
    }
  }
  return 0.02;
}

/**
 * 按 design 搭建约 1.8 头身的像素角色，脚底在原点，正面朝 +Z。
 * 身体、头发、刘海、手与服装部件均为 3D 几何体，五官按 3D 脸表面锚点随头旋转并以像素网格绘制，支持 360° 任意角度。
 * 造型改了就重新创建一个。camera 是 createPixelCamera 给出的相机，每帧用它把情绪符号对齐到像素网格。
 */
export function createPixelCharacter(
  camera: OrthographicCamera,
  design: CharacterDesign,
  outfit: OutfitName,
) {
  const { colors, parts } = design;
  const root = new Group();
  // 整个人（身体和腿）的转轴：跳起来时整体离地，转身看时整体多转一个角度；朝向由外面设在 root 上。
  const whole = pivot(root, 0, 0, 0);
  // 身体（含头）整体按像素起伏；腿留在 whole 上，起伏时脚不离地。
  const body = pivot(whole, 0, 0, 0);
  // 上半身绕腰前倾：waist 在腰部高度转动，upper 再移回原点，上半身的部件仍按脚底为原点摆放。
  const waist = pivot(body, 0, WAIST_Y, 0);
  const upper = pivot(waist, 0, -WAIST_Y, 0);
  const head = arrange(new Group(), parts.head);
  upper.add(head);

  /** 这个角色建的所有像素画贴图，dispose 时一起释放。 */
  const artTextures: DataTexture[] = [];
  /**
   * 把一张字符画写进贴图：palette 里有的字母画成对应颜色，没有的（比如 .）是透明格。
   * DataTexture 的第一行在贴图底部，所以倒着写入。贴图已有时原地重写（脸随表情重画）。
   */
  function paintTexture(
    rows: readonly string[],
    palette: Record<string, string>,
    existing?: DataTexture,
  ) {
    const width = rows[0].length,
      height = rows.length;
    const texture = existing ?? new DataTexture(new Uint8Array(width * height * 4), width, height);
    if (!existing) {
      texture.colorSpace = SRGBColorSpace;
      texture.magFilter = texture.minFilter = NearestFilter;
      artTextures.push(texture);
    }
    const data = texture.image.data as Uint8Array;
    for (const [row, line] of rows.entries()) {
      for (const [column, cell] of [...line].entries()) {
        const color = palette[cell];
        const rgb = color ? parseInt(color.slice(1), 16) : 0;
        data.set(
          [rgb >> 16, (rgb >> 8) & 255, rgb & 255, color ? 255 : 0],
          ((height - 1 - row) * width + column) * 4,
        );
      }
    }
    texture.needsUpdate = true;
    return texture;
  }
  // 五官图章（左眼正/侧、右眼正/侧、嘴正/侧），切换表情时原地重写固定 16×16 贴图，不重新分配纹理。
  const facePalette = Object.fromEntries(
    Object.entries(faceLetters)
      .filter(([letter]) => letter !== ".")
      .map(([letter, name]) => [letter, colors[name]]),
  );
  type StampSlot = { texture: DataTexture; size: Vector2; origin: Vector2 };
  function createStampSlot(): StampSlot {
    const texture = new DataTexture(
      new Uint8Array(STAMP_GRID * STAMP_GRID * 4),
      STAMP_GRID,
      STAMP_GRID,
    );
    texture.colorSpace = SRGBColorSpace;
    texture.magFilter = texture.minFilter = NearestFilter;
    artTextures.push(texture);
    return { texture, size: new Vector2(), origin: new Vector2() };
  }
  function writeStamp(slot: StampSlot, rows: readonly string[], originX: number, originY: number) {
    const width = rows[0].length;
    const height = rows.length;
    const data = slot.texture.image.data as Uint8Array;
    data.fill(0);
    for (let row = 0; row < height; row++) {
      const line = rows[row];
      for (let col = 0; col < width; col++) {
        const color = facePalette[line[col]];
        if (!color) {
          continue;
        }
        const rgb = parseInt(color.slice(1), 16);
        data.set(
          [rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255],
          ((STAMP_GRID - 1 - row) * STAMP_GRID + col) * 4,
        );
      }
    }
    slot.texture.needsUpdate = true;
    slot.size.set(width, height);
    slot.origin.set(originX, originY);
  }
  /** 给正面眼睛底部紧挨着拼上一行腮红，左右各留 1 格边界让外眼角外侧的腮红放得下；原点仍对齐眼睛中心。 */
  function composeFrontEye(pattern: readonly string[], blush: number, mirrorX: boolean) {
    const w = pattern[0].length;
    const h = pattern.length;
    const paddedW = w + 2;
    const grid = Array.from({ length: h + 1 }, () => Array.from({ length: paddedW }, () => "."));
    for (let r = 0; r < h; r++) {
      const line = pattern[r];
      for (let c = 0; c < w; c++) {
        grid[r][1 + (mirrorX ? w - 1 - c : c)] = line[c];
      }
    }
    for (let k = 0; k < blush; k++) {
      const col = mirrorX ? paddedW - 1 - k : k;
      if (col >= 0 && col < paddedW) {
        grid[h][col] = "b";
      }
    }
    return {
      rows: grid.map((cells) => cells.join("")),
      originX: paddedW / 2,
      originY: h / 2,
    };
  }
  /** 给侧面眼睛（朝屏幕右）底部拼上一行腮红，从眼睛前缘往后铺 blush 格；原点对齐眼睛中心。 */
  function composeSideEye(pattern: readonly string[], blush: number) {
    const w = pattern[0].length;
    const h = pattern.length;
    const paddedW = w + 2;
    const grid = Array.from({ length: h + 1 }, () => Array.from({ length: paddedW }, () => "."));
    for (let r = 0; r < h; r++) {
      const line = pattern[r];
      for (let c = 0; c < w; c++) {
        grid[r][1 + c] = line[c];
      }
    }
    for (let k = 0; k < blush; k++) {
      const col = w - k;
      if (col >= 0 && col < paddedW) {
        grid[h][col] = "b";
      }
    }
    return {
      rows: grid.map((cells) => cells.join("")),
      originX: paddedW / 2,
      originY: h / 2,
    };
  }

  const eyeLeftFront = createStampSlot();
  const eyeLeftSide = createStampSlot();
  const eyeRightFront = createStampSlot();
  const eyeRightSide = createStampSlot();
  const mouthFront = createStampSlot();
  const mouthSide = createStampSlot();

  /** 按当前表情重画左眼、右眼和嘴的正面/侧面小图章。 */
  function paintFace(eyes: EyeShape, rightEyes: EyeShape, mouth: MouthShape, blush: number) {
    const leftF = composeFrontEye(design.eyes[eyes].front, blush, false);
    writeStamp(eyeLeftFront, leftF.rows, leftF.originX, leftF.originY);
    const leftS = composeSideEye(design.eyes[eyes].side, blush);
    writeStamp(eyeLeftSide, leftS.rows, leftS.originX, leftS.originY);

    const rightF = composeFrontEye(design.eyes[rightEyes].front, blush, true);
    writeStamp(eyeRightFront, rightF.rows, rightF.originX, rightF.originY);
    const rightS = composeSideEye(design.eyes[rightEyes].side, blush);
    writeStamp(eyeRightSide, rightS.rows, rightS.originX, rightS.originY);

    const mFront = design.mouths[mouth].front;
    writeStamp(mouthFront, mFront, mFront[0].length / 2, mFront.length / 2);
    const mSide = design.mouths[mouth].side;
    writeStamp(mouthSide, mSide, mSide[0].length / 2, mSide.length / 2);
  }

  const materials = new Map<string, ShaderMaterial>();
  /** 自带的两档明暗：1 打开，0 只输出底色（放进有真实灯光的场景时，由场景光照决定明暗）。所有材质共用。 */
  const celShading = { value: 1 };
  /** 两档明暗共用的光照方向（相机空间，亮面始终在画面左上）和暗面颜色倍率。 */
  const celLight = `
    float d=dot(normalize(vNormal),normalize(vec3(-.45,.75,.5)));
    vec3 shadow=vec3(.84,.74,.8);`;
  /**
   * 两档明暗的卡通材质。光照方向固定在相机空间，角色转身时亮面始终在画面左上。
   * variant 为 soft 时只在背光很重的边缘画暗色，头发、袖子基本是一整块纯色。
   */
  function cel(color: string, variant?: "soft") {
    const key = variant ? variant + color : color;
    const existing = materials.get(key);
    if (existing) {
      return existing;
    }
    const material = new ShaderMaterial({
      uniforms: { pigment: { value: new Color(color) }, celShading },
      defines: variant === "soft" ? { SOFT_SHADOW: 1 } : {},
      vertexShader: `
        varying vec3 vNormal;
        void main(){
          vNormal=normalMatrix*normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        uniform vec3 pigment; uniform float celShading;
        varying vec3 vNormal;
        void main(){
          ${celLight}
          float edge=.08;
          #ifdef SOFT_SHADOW
          edge=-.35;
          #endif
          gl_FragColor=vec4(d < edge ? mix(pigment,pigment*shadow,celShading) : pigment,1.);
          #include <colorspace_fragment>
        }`,
    });
    materials.set(key, material);
    return material;
  }

  /**
   * 3D 锚点像素图章脸部材质：左眼、右眼、嘴各自绑定在脸前弧面的真实 3D 锚点上，
   * 每次渲染前按当前相机（兼容 64×64 正交相机与编辑器透视相机）计算各自屏幕位置和朝向，
   * 在前半球片元内按屏幕整像素绘制图章，天然参与 Z-buffer 被 3D 刘海、鬓发和手遮挡。
   */
  const faceUniforms = {
    pigment: { value: new Color(colors.skin) },
    celShading,
    pixel: { value: PIXEL },
    isPerspective: { value: 0 },
    leftEyeMap: { value: eyeLeftFront.texture },
    rightEyeMap: { value: eyeRightFront.texture },
    mouthMap: { value: mouthFront.texture },
    // xy 是相机视图空间的锚点中心，z 是锚点视图深度（透视相机用于消除深度视差）。
    stampCenter: { value: [new Vector3(), new Vector3(), new Vector3()] },
    // xy 是当前生效图章的宽高（格），width <= 0 表示该五官背离镜头隐藏。
    stampSize: { value: [new Vector2(), new Vector2(), new Vector2()] },
    // xy 是图章原点（格），z 是水平翻转系数（1 或 -1）。
    stampOriginFlip: { value: [new Vector3(), new Vector3(), new Vector3()] },
  };
  const faceMaterial = new ShaderMaterial({
    uniforms: faceUniforms,
    vertexShader: `
      varying vec3 vNormal; varying vec3 vViewPos; varying vec3 vLocalPos;
      void main(){
        vNormal=normalMatrix*normal;
        vLocalPos=position;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vViewPos=mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform vec3 pigment; uniform float celShading; uniform float pixel; uniform float isPerspective;
      uniform sampler2D leftEyeMap; uniform sampler2D rightEyeMap; uniform sampler2D mouthMap;
      uniform vec3 stampCenter[3]; uniform vec2 stampSize[3]; uniform vec3 stampOriginFlip[3];
      varying vec3 vNormal; varying vec3 vViewPos; varying vec3 vLocalPos;

      vec4 sampleStamp(sampler2D map, vec3 center, vec2 size, vec3 originFlip){
        if(size.x<=0.5){return vec4(0.);}
        vec2 viewXY=isPerspective>0.5 ? vViewPos.xy*(center.z/vViewPos.z) : vViewPos.xy;
        vec2 delta=viewXY-center.xy;
        vec2 cell=originFlip.xy+vec2(delta.x*originFlip.z,-delta.y)/pixel;
        if(cell.x<0. || cell.x>=size.x || cell.y<0. || cell.y>=size.y){return vec4(0.);}
        vec2 uv=vec2(cell.x,${STAMP_GRID}.0-cell.y)/${STAMP_GRID}.0;
        return texture2D(map,uv);
      }

      void main(){
        vec3 base=pigment;
        if(vLocalPos.z>-0.04){
          vec4 s=sampleStamp(leftEyeMap,stampCenter[0],stampSize[0],stampOriginFlip[0]);
          if(s.a>0.5){base=s.rgb;}
          else{
            s=sampleStamp(rightEyeMap,stampCenter[1],stampSize[1],stampOriginFlip[1]);
            if(s.a>0.5){base=s.rgb;}
            else{
              s=sampleStamp(mouthMap,stampCenter[2],stampSize[2],stampOriginFlip[2]);
              if(s.a>0.5){base=s.rgb;}
            }
          }
        }
        ${celLight}
        gl_FragColor=vec4(d < -0.4 ? mix(base,base*shadow,celShading) : base,1.);
        #include <colorspace_fragment>
      }`,
  });
  materials.set("faceStamps", faceMaterial);

  const sphere = new SphereGeometry(1, 24, 16),
    box = new BoxGeometry(1, 1, 1);
  function oval(parent: Group, color: string, part: Part, variant?: "soft", side = 1) {
    const mesh = arrange(new Mesh(sphere, cel(color, variant)), part, side);
    parent.add(mesh);
    return mesh;
  }
  /** 方块部件：领片、领结、发夹、鞋子。 */
  function block(parent: Group, color: string, part: Part, side = 1) {
    const mesh = arrange(new Mesh(box, cel(color)), part, side);
    parent.add(mesh);
    return mesh;
  }
  /** 一组部件的转轴，按部件数据整体移动、旋转、缩放。 */
  function place(parent: Group, part: Part, side = 1) {
    const group = arrange(new Group(), part, side);
    parent.add(group);
    return group;
  }
  function sculpt(
    parent: Group,
    color: string,
    rings: Ring[],
    variant?: "soft",
    folds: Folds = { count: 0, depth: 0 },
  ) {
    const mesh = new Mesh(volume(rings, folds), cel(color, variant));
    parent.add(mesh);
    return mesh;
  }

  // 头和脸：脸是「麻薯」形 3D 网格，五官锚点贴在脸前表面并随头 360° 转动。
  const faceMesh = arrange(
    new Mesh(
      volume(
        FACE_PROFILE.map(([y, radius]): Ring => [y, 0, 0, radius, radius]),
        { count: 0, depth: 0 },
      ),
      faceMaterial,
    ),
    parts.face,
  );
  head.add(faceMesh);

  // 计算左眼、右眼、嘴三个 3D 表面锚点（头部局部空间）。
  const [faceRx, faceRy, faceRz] = parts.face.size;
  const [faceOx, faceOy, faceOz] = parts.face.position;
  const eyeYawRad = design.face.eyeYaw * degree;
  const eyeSlice = faceProfileRadius((design.face.eyeY - faceOy) / faceRy);
  const mouthSlice = faceProfileRadius((design.face.mouthY - faceOy) / faceRy);
  const faceAnchors = [
    {
      position: new Vector3(
        faceOx - faceRx * eyeSlice * Math.sin(eyeYawRad),
        design.face.eyeY,
        faceOz + faceRz * eyeSlice * Math.cos(eyeYawRad),
      ),
      kind: "leftEye" as const,
    },
    {
      position: new Vector3(
        faceOx + faceRx * eyeSlice * Math.sin(eyeYawRad),
        design.face.eyeY,
        faceOz + faceRz * eyeSlice * Math.cos(eyeYawRad),
      ),
      kind: "rightEye" as const,
    },
    {
      position: new Vector3(faceOx, design.face.mouthY, faceOz + faceRz * mouthSlice),
      kind: "mouth" as const,
    },
  ];
  const headToView = new Matrix4();
  const headCenterLocal = new Vector3(faceOx, design.face.eyeY, faceOz);
  const eyeCenterAnchor = new Vector3(
    faceOx,
    design.face.eyeY,
    faceOz + faceRz * eyeSlice * Math.cos(eyeYawRad),
  );
  const tempPos = new Vector3();
  const tempHeadCenter = new Vector3();
  const tempEyeCenter = new Vector3();
  const tempForward = new Vector3();
  const tempRight = new Vector3();
  const snapToPixelCenter = (value: number, base: number, origin: number) => {
    const frac = origin - Math.floor(origin);
    return base + (Math.round((value - base) / PIXEL - frac) + frac) * PIXEL;
  };
  faceMesh.onBeforeRender = (_renderer, _scene, activeCamera: Camera) => {
    headToView.multiplyMatrices(activeCamera.matrixWorldInverse, head.matrixWorld);
    const ortho = activeCamera instanceof OrthographicCamera ? activeCamera : null;
    faceUniforms.isPerspective.value = ortho ? 0 : 1;

    // 头部在视图空间的水平偏角 absYawDeg（0° 正面，90° 正侧，180° 背面）与左右转向符号。
    tempForward.set(0, 0, 1).transformDirection(headToView);
    tempRight.set(1, 0, 0).transformDirection(headToView);
    const absYawDeg = Math.abs(Math.atan2(tempForward.x, tempForward.z)) / degree;
    const turnSign = tempForward.x < 0 ? -1 : 1;
    // 当前视角下脸部在屏幕横向投影的半宽，用来保证侧眼始终留在脸颊皮肤内、不碰轮廓线。
    const headScaleX =
      head.matrixWorld.elements[0] ** 2 +
      head.matrixWorld.elements[1] ** 2 +
      head.matrixWorld.elements[2] ** 2;
    const headScale = Math.sqrt(headScaleX);
    const faceHalfW =
      Math.hypot(faceRx * tempRight.x, faceRz * tempForward.x) * eyeSlice * headScale;
    tempHeadCenter.copy(headCenterLocal).applyMatrix4(headToView);
    // 双眼锁齐同一条眼线高度，避免 30° 俯视斜角时远眼上漂撞到刘海或出现高低眼。
    tempEyeCenter.copy(eyeCenterAnchor).applyMatrix4(headToView);

    for (let i = 0; i < faceAnchors.length; i++) {
      const anchor = faceAnchors[i];
      tempPos.copy(anchor.position).applyMatrix4(headToView);

      let slot: StampSlot | null = null;
      let flip = 1;
      if (anchor.kind === "mouth") {
        // 错峰切换阈值：嘴 52° 切侧面，98° 隐藏。
        if (absYawDeg <= 52) {
          slot = mouthFront;
        } else if (absYawDeg <= 98) {
          slot = mouthSide;
          flip = turnSign;
          tempPos.x -= turnSign * 1.15 * PIXEL;
        }
      } else {
        tempPos.y = tempEyeCenter.y;
        const isLeft = anchor.kind === "leftEye";
        const isFarEye = (anchor.kind === "rightEye" && turnSign > 0) || (isLeft && turnSign < 0);
        if (isFarEye) {
          // 远眼：0~22° 正眼；22~40° 侧眼并轻度内收避免碰轮廓线被裁切；>40° 干净隐藏。
          if (absYawDeg <= 22) {
            slot = isLeft ? eyeLeftFront : eyeRightFront;
          } else if (absYawDeg <= 40) {
            slot = isLeft ? eyeLeftSide : eyeRightSide;
            flip = turnSign;
            tempPos.x -= turnSign * 0.7 * PIXEL;
          }
        } else {
          // 近眼：0~48° 正眼；48~98° 侧眼且距脸前缘留安全边距；>98° 隐藏。
          if (absYawDeg <= 48) {
            slot = isLeft ? eyeLeftFront : eyeRightFront;
          } else if (absYawDeg <= 98) {
            slot = isLeft ? eyeLeftSide : eyeRightSide;
            flip = turnSign;
            const maxOffset = Math.max(0, faceHalfW - 1.45 * PIXEL);
            const offset = tempPos.x - tempHeadCenter.x;
            if (Math.abs(offset) > maxOffset) {
              tempPos.x = tempHeadCenter.x + Math.sign(offset) * maxOffset;
            }
          }
        }
      }

      if (!slot) {
        faceUniforms.stampSize.value[i].set(0, 0);
        continue;
      }
      if (i === 0) {
        faceUniforms.leftEyeMap.value = slot.texture;
      } else if (i === 1) {
        faceUniforms.rightEyeMap.value = slot.texture;
      } else {
        faceUniforms.mouthMap.value = slot.texture;
      }
      const cx = ortho ? snapToPixelCenter(tempPos.x, ortho.left, slot.origin.x) : tempPos.x;
      const cy = ortho ? snapToPixelCenter(tempPos.y, ortho.bottom, slot.origin.y) : tempPos.y;
      faceUniforms.stampCenter.value[i].set(cx, cy, tempPos.z);
      faceUniforms.stampSize.value[i].copy(slot.size);
      faceUniforms.stampOriginFlip.value[i].set(slot.origin.x, slot.origin.y, flip);
    }
  };

  // 头发外壳包裹后脑和头顶，3D 刘海紧贴额头前弧面并与头发外壳、鬓发衔接。
  oval(head, colors.hair, parts.hairShell, "soft");
  const bangs = place(head, parts.bangs);
  // 额顶发盖：贴紧微平后的脸球上半弧面并收在贝雷帽前檐后方，无额头横线且保留帽檐下柔和阴影。
  sculpt(
    bangs,
    colors.hair,
    [
      [0.12, 0, -0.01, 0.21, 0.175],
      [0.168, 0, 0, 0.252, 0.21],
      [0.215, 0, -0.01, 0.236, 0.196],
      [0.26, 0, -0.025, 0.198, 0.172],
      [0.3, 0, -0.04, 0.11, 0.095],
    ],
    "soft",
  );
  // 6 束非对称错落、收窄留缝的空气刘海：顺着平视比例下的眼线同步下垂约 0.032，0° 平视与 30° 俯视都贴近睫毛上沿。
  const bangStrands: readonly { yaw: number; tipY: number; width: number; thick: number }[] = [
    { yaw: -58, tipY: -0.012, width: 0.056, thick: 0.024 },
    { yaw: -35, tipY: 0.072, width: 0.052, thick: 0.022 },
    { yaw: -12, tipY: 0.036, width: 0.042, thick: 0.022 },
    { yaw: 10, tipY: 0.024, width: 0.046, thick: 0.022 },
    { yaw: 34, tipY: 0.06, width: 0.058, thick: 0.022 },
    { yaw: 58, tipY: -0.012, width: 0.056, thick: 0.024 },
  ];
  const buildBangStrand = (
    color: string,
    yawDeg: number,
    tipY: number,
    width: number,
    thick: number,
    radialBias: number,
  ) => {
    const yawRad = yawDeg * degree;
    const strand = new Group();
    strand.rotation.y = yawRad;
    bangs.add(strand);
    const levels: readonly [number, number][] = [
      [tipY, 0.28],
      [tipY + (0.21 - tipY) * 0.3, 0.68],
      [tipY + (0.21 - tipY) * 0.65, 0.96],
      [0.215, 1.0],
      [0.26, 0.62],
    ];
    const rings: Ring[] = levels.map(([y, taper]) => {
      const rNorm = faceProfileRadius((y - faceOy) / faceRy);
      const surfR = Math.hypot(
        faceRx * rNorm * Math.sin(yawRad),
        faceRz * rNorm * Math.cos(yawRad),
      );
      return [y, 0, surfR + radialBias, width * taper, thick * (0.7 + 0.3 * taper)];
    });
    sculpt(strand, color, rings, "soft");
  };
  for (const s of bangStrands) {
    buildBangStrand(colors.hair, s.yaw, s.tipY, s.width, s.thick, 0.011);
  }
  // 发束之间 4 道约 1 像素宽的深色发缝同步下延，在 64×64 下稳定呈现柔和发缕层次。
  for (const [yaw, tipY] of [
    [-46, 0.095],
    [-23, 0.085],
    [-1, 0.075],
    [22, 0.092],
  ] as const) {
    buildBangStrand(colors.tailHair, yaw, tipY, 0.027, 0.02, 0.017);
  }
  // 后脑的短发薄薄一层，下沿收在领口上方，背面不压住衣服，露出完整的领口和水手领；两侧在脸颊旁鼓出一点，头的轮廓是圆的。
  oval(head, colors.hair, parts.nape, "soft");
  // 鬓发贴在脸颊前缘外侧垂下：正面内缘精确落在眼睛外沿外侧 1 像素处（留出 1 格皮肤与外侧腮红），侧面紧挨眼睛后缘。
  for (const side of [-1, 1]) {
    sculpt(
      place(head, parts.sideLock, side),
      colors.hair,
      [
        [-0.31, side * 0.278, 0.095, 0.008, 0.01],
        [-0.25, side * 0.278, 0.115, 0.028, 0.034],
        [-0.12, side * 0.278, 0.138, 0.036, 0.04],
        [0.02, side * 0.278, 0.138, 0.036, 0.04],
        [0.14, side * 0.27, 0.12, 0.038, 0.04],
        [0.21, side * 0.245, 0.07, 0.024, 0.024],
      ],
      "soft",
    );
  }
  // 方形发夹别在屏幕右侧、右眼上方的刘海上：2×2 像素的浅蓝方块，外侧伸出 2 像素的白色夹子。
  // 整体按俯角转向镜头，再顺着头的弧度往外侧转，贴住头的表面：白夹子悬空时和后面的头发前后差得远，
  // 会被描上一圈深色内描边。侧面看只剩一条细线。
  const clip = place(head, parts.clip);
  block(clip, colors.clip, fixed(still, [0.07, 0.07, 0.02]));
  block(clip, colors.pearl, fixed([0.07, 0.017, 0], [0.07, 0.035, 0.015]));

  // 贝雷帽：蓬起来的圆顶，比头窄一点，平扣在头顶、稍微偏后，不压住额头和两侧，头的轮廓保持圆的。
  const hat = place(head, parts.hat);
  sculpt(hat, colors.pearl, [
    [-0.02, 0, 0, 0.27, 0.26],
    [0.03, 0, 0, 0.33, 0.32],
    [0.08, 0, 0, 0.34, 0.33],
    [0.14, 0, 0, 0.3, 0.29],
    [0.19, 0, 0, 0.2, 0.19],
    [0.22, 0, 0, 0.06, 0.06],
  ]);
  oval(hat, colors.pearl, fixed([0, 0.22, 0], [0.025, 0.025, 0.025]));

  const tails = [-1, 1].map((side) => {
    // 马尾系在头顶两侧偏后、帽檐下面，先往外张开再垂下，到裙子中段；颜色比头发深一档。
    // 系结点决定位置和收拢角度，马尾本身按尺寸缩放（y 是长度）。马尾笔直下垂、不往后弯，侧面看挂在身体后半边。
    const tie = arrange(new Group(), { ...parts.tail, size: [1, 1, 1] }, side);
    head.add(tie);
    const tail = pivot(tie, 0, 0, 0);
    tail.scale.set(...parts.tail.size);
    sculpt(
      tail,
      colors.tailHair,
      [
        [-0.95, side * 0.15, -0.05, 0.015, 0.015],
        [-0.86, side * 0.17, -0.05, 0.045, 0.04],
        [-0.6, side * 0.19, -0.05, 0.065, 0.055],
        [-0.32, side * 0.17, -0.05, 0.07, 0.06],
        [-0.08, side * 0.08, -0.03, 0.07, 0.06],
        [0.04, side * 0.02, 0, 0.05, 0.045],
        [0.08, 0, 0, 0.02, 0.02],
      ],
      "soft",
    );
    // 马尾根部的蓝丝带：上下两个小圈比马尾根部稍粗，正面、侧面、背面都把根部盖住。
    const bow = place(tie, parts.ribbonBow, side);
    for (const lobe of [-1, 1]) {
      oval(bow, colors.ribbon, fixed([side * 0.035, lobe * 0.045, -0.01], [0.06, 0.05, 0.065]));
    }
    // 结下垂着前后两条 1 像素宽的丝带，顺着马尾的中线贴在前后表面上，背面也看得到；
    // 后面那条短一点，两条不对齐。挂在马尾上跟着一起摆。
    const strips = place(tail, parts.ribbonStrip, side);
    sculpt(strips, colors.ribbon, [
      [-0.22, side * 0.16, 0.04, 0.018, 0.012],
      [-0.126, side * 0.11, 0.05, 0.018, 0.012],
      [-0.031, side * 0.045, 0.065, 0.018, 0.012],
    ]);
    sculpt(strips, colors.ribbon, [
      [-0.19, side * 0.145, -0.135, 0.018, 0.012],
      [-0.126, side * 0.11, -0.125, 0.018, 0.012],
      [-0.031, side * 0.045, -0.09, 0.018, 0.012],
    ]);
    return { side, tail };
  });

  // 裙子的转轴：走路时左右扭，各套衣服的裙子挂在它下面。
  const skirt = pivot(body, 0, 0, 0);

  // 不画手臂，手是两个纯 3D 肤色小圆球，任意角度轮廓圆润且参与真实受光，每帧直接放到动作给出的位置。
  const hands = [-1, 1].map((side) => {
    const hand = oval(upper, colors.skin, fixed(still, parts.hand.size));
    return { side, hand };
  });

  // 腿从裙子里的胯部开始，平时藏在裙子下面，走路、坐下抬腿时才露出来；
  // 比脸深一档的肤色像是在裙子的阴影里。鞋由衣服提供。
  const legs = [-1, 1].map((side) => {
    const leg = place(whole, parts.hip, side);
    const skin = oval(leg, colors.legSkin, parts.leg, undefined, side);
    return { side, leg, skin };
  });

  /** 搭一套衣服，记下它挂出来的组（切换时整体显隐）和它的袖子。 */
  function wear(build: (kit: OutfitKit) => OutfitBuild) {
    const groups: Group[] = [];
    const { showLegs } = build({
      attach(parent) {
        const group = pivot(parent, 0, 0, 0);
        groups.push(group);
        return group;
      },
      upper,
      skirt,
      legs: legs.map(({ leg }) => leg),
      oval,
      block,
      place,
      sculpt,
      fixed,
    });
    return { groups, showLegs };
  }
  const outfits: Record<OutfitName, ReturnType<typeof wear>> = {
    uniform: wear((kit) => buildUniform(kit, design.outfits.uniform)),
    lolita: wear((kit) => buildLolita(kit, design.outfits.lolita)),
  };
  /** 当前穿的衣服：决定显示哪一组部件、腿要不要画，以及站着时手放在哪。 */
  let wearing = outfit;
  /** 只显示 name 这一套衣服。 */
  function setOutfit(name: OutfitName) {
    wearing = name;
    for (const [key, { groups }] of Object.entries(outfits)) {
      for (const group of groups) {
        group.visible = key === name;
      }
    }
    for (const { skin } of legs) {
      skin.visible = outfits[name].showLegs;
    }
  }
  setOutfit(outfit);

  // 道具都挂在上半身上，跟着前倾；动作每帧决定显示哪一个、放在哪。
  // 杯子：白色杯身加咖啡色的液面。
  const cup = pivot(upper, 0, 0, 0);
  // 和咖啡馆台面上的杯子一样大：杯身高 0.16、半径 0.1，原点在杯底往上 0.05。
  sculpt(cup, colors.pearl, [
    [-0.05, 0, 0, 0.085, 0.085],
    [0.11, 0, 0, 0.1, 0.1],
  ]);
  oval(cup, "#7a4a32", fixed([0, 0.11, 0], [0.085, 0.008, 0.085]));
  // 手机：竖着的小方块，屏幕朝着她自己，镜头看到的是粉色手机壳；上沿往她那边倾。约 2×3 像素。
  const phone = pivot(upper, 0, 0, 0);
  phone.rotation.x = -0.5;
  block(phone, "#f4a6c0", fixed(still, [0.08, 0.12, 0.015]));
  // 小圆面包：焦糖色的扁圆，约 2×2 像素。
  const bun = pivot(upper, 0, 0, 0);
  oval(bun, "#d9944f", fixed(still, [0.05, 0.035, 0.05]));
  // 扫帚：原点在两只手之间，细木杆往下伸到脚边，末端是浅色的扫帚头；绕原点左右倾斜就是在扫地。
  const broom = pivot(upper, 0, 0, 0);
  // 下端往前斜：扫帚头落在裙摆前面，不被蓬蓬裙盖住。
  broom.rotation.x = -0.35;
  block(broom, "#9c6b45", fixed([0, -0.17, 0], [0.025, 0.5, 0.025]));
  block(broom, "#d8b878", fixed([0, -0.43, 0.01], [0.13, 0.07, 0.05]));
  // 小本子：奶白色的小方块，和手机一样往她那边倾，约 2×3 像素。
  const notepad = pivot(upper, 0, 0, 0);
  notepad.rotation.x = -0.5;
  block(notepad, colors.pearl, fixed(still, [0.1, 0.11, 0.015]));
  const props: Record<PropName, Group> = { cup, phone, bun, broom, notepad };

  // 情绪符号是对齐像素的贴片，画在最上层，不被帽子挡住。
  const emoteTextures = Object.fromEntries(
    Object.entries(emotes).map(([name, { frames }]) => [
      name,
      frames.map((frame) => paintTexture(frame, emotePalette)),
    ]),
  ) as Record<EmoteName, DataTexture[]>;
  const emoteSprite = new Sprite(
    new SpriteMaterial({ alphaTest: 0.5, depthTest: false, depthWrite: false }),
  );
  emoteSprite.renderOrder = 1;
  emoteSprite.layers.set(OVERLAY_LAYER);
  root.add(emoteSprite);

  /**
   * 把情绪符号放到头部中心投影后的位置，再在屏幕上右移 right、上移 up 个像素，中心对齐像素网格。
   * width、height 是贴片的像素数。
   */
  function placeEmote(width: number, height: number, right: number, up: number) {
    const view = head.localToWorld(new Vector3()).applyMatrix4(camera.matrixWorldInverse);
    view.x = camera.left + Math.round((view.x - (width * PIXEL) / 2 - camera.left) / PIXEL) * PIXEL;
    view.x += (width * PIXEL) / 2 + right * PIXEL;
    view.y =
      camera.bottom + Math.round((view.y - (height * PIXEL) / 2 - camera.bottom) / PIXEL) * PIXEL;
    view.y += (height * PIXEL) / 2 + up * PIXEL;
    emoteSprite.position.copy(root.worldToLocal(view.applyMatrix4(camera.matrixWorld)));
    emoteSprite.scale.set(width * PIXEL, height * PIXEL, 1);
  }

  let expression: ExpressionName = "normal";
  /** 当前循环的动作，以及正在播放的一次性动作；一次性动作播完回到循环动作。 */
  let looping: PixelActionName = "idle";
  let loopStart = 0;
  let oneShot: { name: PixelActionName; start: number } | null = null;
  let emote: { name: EmoteName; start: number } | null = null;
  /** 「仰望」动作此刻望向哪里、眼睛什么样。 */
  let gaze = defaultGaze;
  /** 最近一帧的时间，play、showEmote 用它作为开始时间，也用来算坐姿腿部过渡步长。 */
  let now = 0;
  /** 坐姿腿部抬起进度（0 站立/走路，1 坐姿屈腿），切换坐姿时平滑过渡约 0.14 秒。 */
  let seatedBlend = 0;
  /** 脸部贴图上次画的眼睛、嘴和腮红，变了才重画。 */
  let painted = "";

  function applyPose(pose: PixelPose, time: number, dt: number) {
    // 俯角按相机的实际朝向算：场景临时换俯角时，起伏仍是整像素。
    const rise = pixelRise(Math.asin(-camera.getWorldDirection(new Vector3()).y));
    body.position.y = pose.rise * rise;
    waist.rotation.x = pose.lean;
    // 头跟着上身移到前面，但自己保持竖直：脸部像素画按屏幕贴在头上，不跟着头转，
    // 头一倾斜，3D 的头发、鬓毛和脸部像素画就会错开半格，五官缺行少列。只有仰望动作会让头上扬。
    head.rotation.x = -pose.lean - pose.headPitch;
    head.position.y = parts.head.position[1] - pose.headDrop * rise;
    head.position.x = parts.head.position[0] + pose.headShift * PIXEL;
    whole.position.y = pose.jump * rise;
    whole.rotation.y = pose.turn;

    const walk = pose.step === null ? 0 : 1;
    const beat = Math.sin(pose.step ?? 0);
    const targetSeated = pose.seated ? 1 : 0;
    const stepBlend = dt * 7.2;
    if (seatedBlend < targetSeated) {
      seatedBlend = Math.min(targetSeated, seatedBlend + stepBlend);
    } else if (seatedBlend > targetSeated) {
      seatedBlend = Math.max(targetSeated, seatedBlend - stepBlend);
    }
    const sitEase = seatedBlend * seatedBlend * (3 - 2 * seatedBlend);
    // 小碎步：腿前后摆得小、脚抬得低，裙子跟着轻轻扭；坐下/起身时腿部在约 0.14 秒内平滑折起或放下。
    skirt.rotation.y = 0.05 * beat * walk * (1 - sitEase);
    for (const { side, leg } of legs) {
      const walkAngle = side * 0.3 * beat * walk;
      leg.rotation.x = walkAngle * (1 - sitEase) - 1.45 * sitEase;
      leg.position.y =
        parts.hip.position[1] +
        0.025 * Math.max(0, side * Math.cos(pose.step ?? 0)) * walk * (1 - sitEase);
    }
    const step = pose.step ?? 0;
    const flow = pose.tailFlow;
    for (const { side, tail } of tails) {
      // 站着时马尾轻轻晃；走路时只往后仰一点、跟着步子晃，不往后甩；
      // 跑步时往后扬，每落一次脚（步伐相位的两倍）上下颤一下，左右两条错开一点。
      const stood = 0.05 * Math.sin(time * 1.6 - side);
      const walked = 0.06 + 0.04 * Math.sin(2 * step - 1.2);
      const ran = 0.3 + 0.08 * Math.sin(2 * step - 1.2 + side * 0.4);
      tail.rotation.x = stood * (1 - walk) + (walked * (1 - flow) + ran * flow) * walk;
      tail.rotation.z = side * (0.06 + 0.03 * flow) * Math.sin(step - 0.8) * walk;
    }

    // 手直接放到动作给出的位置；走路时也不摆。
    for (const [index, { hand }] of hands.entries()) {
      hand.position.set(...pose.hands[index]);
    }

    for (const [name, prop] of Object.entries(props)) {
      prop.visible = pose.prop?.kind === name;
    }
    if (pose.prop) {
      props[pose.prop.kind].position.set(...pose.prop.at);
      props[pose.prop.kind].rotation.z = pose.prop.tilt;
    }

    const look = expressions[expression];
    const mouth = pose.mouth ?? look.mouth;
    // 表情睁着眼时每 3.85 秒眨一次；动作指定了眼睛时两只眼睛都用它，眨不眨也由动作决定。
    const blinking = time % 3.85 > 3.68;
    const blink = (wanted: EyeShape) => (wanted === "open" && blinking ? "closed" : wanted);
    const eyes = pose.eyes ?? blink(look.eyes);
    const rightEyes = pose.eyes ?? blink(look.rightEyes ?? look.eyes);
    const key = [eyes, rightEyes, mouth, look.blush].join();
    if (painted !== key) {
      painted = key;
      paintFace(eyes, rightEyes, mouth, look.blush);
    }
  }

  return {
    root,
    /** 播放动作：循环动作替换当前的循环；一次性动作立即播放，播完回到当前的循环。 */
    play(name: PixelActionName) {
      if (pixelActions[name].loop) {
        looping = name;
        loopStart = now;
        oneShot = null;
      } else {
        oneShot = { name, start: now };
      }
    },
    setOutfit,
    /** 打开或关闭自带的两档明暗。 */
    setCelShading(enabled: boolean) {
      celShading.value = enabled ? 1 : 0;
    },
    setExpression(name: ExpressionName) {
      expression = name;
    },
    setGaze(next: Gaze) {
      gaze = next;
    },
    /** 在头顶冒一个情绪符号，EMOTE_SECONDS 秒后消失。 */
    showEmote(name: EmoteName) {
      emote = { name, start: now };
    },
    animate(time: number) {
      const dt = Math.min(0.06, Math.max(0, time - now));
      now = time;
      if (oneShot && time - oneShot.start > pixelActions[oneShot.name].duration) {
        oneShot = null;
      }
      const rest = design.outfits[wearing].restHand;
      const pose = oneShot
        ? pixelActions[oneShot.name].pose(time - oneShot.start, rest)
        : looping === "gaze"
          ? gazePose(time - loopStart, rest, gaze)
          : pixelActions[looping].pose(time - loopStart, rest);
      applyPose(pose, time, dt);

      // 一次性的情绪符号优先，冒出来后 0.5 秒内往上飘 3 像素；动作自带的符号原地显示。
      if (emote && time - emote.start > EMOTE_SECONDS) {
        emote = null;
      }
      const shown = emote
        ? { name: emote.name, age: time - emote.start }
        : pose.emote && { name: pose.emote, age: 0 };
      emoteSprite.visible = Boolean(shown);
      if (shown) {
        root.updateMatrixWorld(true);
        const frames = emoteTextures[shown.name];
        const texture = frames[Math.floor(time / 0.4) % frames.length];
        emoteSprite.material.map = texture;
        const { width, height } = texture.image;
        const rise = Math.floor(Math.min(shown.age, 0.5) * 6);
        placeEmote(width, height, EMOTE_OFFSET.right, EMOTE_OFFSET.up + rise);
      }
    },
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
      for (const texture of artTextures) {
        texture.dispose();
      }
      emoteSprite.material.dispose();
    },
  };
}
