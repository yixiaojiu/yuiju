/**
 * 像素店员的造型数据。身体（发型、脸、手脚、贝雷帽、待机手位）各套衣服共用；
 * 每套衣服有自己的颜色和部件，搭建代码在 outfits/ 下各一个文件。
 * /yuura/dev/character 的编辑器实时修改它，调满意后点「复制改动」（只含和这里默认值不同的部分），把 JSON 写回这里的默认值。
 */
export type Vec3 = readonly [number, number, number];

/**
 * 部件的摆放：相对父级的位置、尺寸、旋转（角度）。尺寸对椭球是三个半径，对方块是长宽高，
 * 对一组部件是整体缩放。左右对称的部件按画面右边（角色左手边，+X）那一个填，另一边镜像。
 * 有的部件只用其中一两项，编辑器只显示用得到的。
 */
export type Part = { position: Vec3; size: Vec3; rotation: Vec3 };

export type EyeShape =
  | "open"
  | "closed"
  | "happy"
  | "shy"
  | "surprised"
  | "droop"
  | "sharp"
  | "sleepy"
  | "narrow"
  | "dull"
  | "hollow";
export type MouthShape = "line" | "smile" | "open" | "laugh" | "frown";

/** 身体的颜色：发色、肤色、贝雷帽和发夹、马尾丝带，以及脸部贴图用到的颜色。 */
export type BodyColorName =
  | "hair"
  | "tailHair"
  | "skin"
  | "legSkin"
  | "pearl"
  | "ribbon"
  | "clip"
  | "lash"
  | "pupilDark"
  | "pupil"
  | "pupilLight"
  | "highlight"
  | "blush"
  | "lip"
  | "mouth";

export type BodyPartName =
  | "head"
  | "face"
  | "hairShell"
  | "bangs"
  | "nape"
  | "sideLock"
  | "clip"
  | "hat"
  | "tail"
  | "ribbonBow"
  | "ribbonStrip"
  | "hand"
  | "hip"
  | "leg";

export type OutfitName = "uniform" | "lolita";
export const outfitLabels: Record<OutfitName, string> = { uniform: "制服", lolita: "洛丽塔" };

/** 制服：奶油黄毛衣、V 形水手领、天蓝蝴蝶结、浅蓝百褶裙、乐福鞋。 */
export type UniformDesign = {
  /** 站着时画面右边那只手的位置（上半身空间，脚底为原点，+Z 朝前），另一只手镜像。裙子形状不同，手位各自一份。 */
  restHand: Vec3;
  colors: Record<
    "sweater" | "rib" | "collar" | "knot" | "skirt" | "skirtBand" | "gold" | "shoe",
    string
  >;
  parts: Record<
    "skirt" | "sweater" | "collar" | "chest" | "collarFlap" | "collarTrim" | "shoe",
    Part
  >;
};

/**
 * 洛丽塔：主色比头发深一档，窄直筒上身配腰下立刻张开的蓬蓬裙，裙子上有柔和的竖褶；
 * 胸前的蝴蝶结和丝带是紧贴上身的 3D 部件（chest），任意角度都能自然透视与遮挡。
 */
export type LolitaDesign = {
  restHand: Vec3;
  colors: Record<"dress" | "accent" | "trim" | "shoe", string>;
  parts: Record<
    "dress" | "bodice" | "chest" | "collar" | "collarFlap" | "collarTrim" | "shoe",
    Part
  >;
};

/** 一个五官图章在正面、侧面各一份。侧面按脸朝屏幕右边画。 */
export type FacePattern = { front: string[]; side: string[] };

/**
 * 五官锚点在 3D 脸部上的摆放参数（相对头部中心，单位与头部部件一致）：
 * 眼睛按水平展开角对称挂在脸前弧面上，嘴挂在正前中线；转动到任意角度时随 3D 脸一起转，
 * 并按各自朝向自动选用正面或侧面图章。
 */
export type FaceLayout = {
  /** 眼睛中心在头部空间的高度。 */
  eyeY: number;
  /** 单眼相对脸正中线的水平展开角（度），左右对称。 */
  eyeYaw: number;
  /** 嘴中心在头部空间的高度。 */
  mouthY: number;
};

export type CharacterDesign = {
  colors: Record<BodyColorName, string>;
  face: FaceLayout;
  /** 眼睛和嘴的图案，. 是透明格（露出肤色）。 */
  eyes: Record<EyeShape, FacePattern>;
  mouths: Record<MouthShape, FacePattern>;
  parts: Record<BodyPartName, Part>;
  outfits: { uniform: UniformDesign; lolita: LolitaDesign };
};

/** 五官图章里每个字母对应的颜色（. 为透明格，露出脸部肤色）。 */
export const faceLetters: Record<string, BodyColorName> = {
  ".": "skin",
  k: "lash",
  d: "pupilDark",
  p: "pupil",
  l: "pupilLight",
  w: "highlight",
  b: "blush",
  q: "lip",
  o: "mouth",
};

const still: Vec3 = [0, 0, 0],
  unit: Vec3 = [1, 1, 1];

export const defaultCharacterDesign: CharacterDesign = {
  colors: {
    hair: "#e2b996",
    tailHair: "#cfa27f",
    skin: "#ffe6d5",
    legSkin: "#f6cdb6",
    pearl: "#fffaf3",
    ribbon: "#8cc8ea",
    clip: "#c4e8fb",
    lash: "#45263f",
    pupilDark: "#563076",
    pupil: "#7d4ea8",
    pupilLight: "#c99be2",
    highlight: "#ffffff",
    blush: "#f6aaa6",
    lip: "#e09a90",
    mouth: "#b0606a",
  },
  face: {
    // 按正常平视前方的 Q 版头身比例定在脸中偏下，0° 平视不仰头、30° 俯视自然呈现斜上方观察感。
    eyeY: -0.032,
    eyeYaw: 30,
    mouthY: -0.145,
  },
  // 正面 3×4、侧面 2×4，两只眼睛用同一个图案。不画眼白和高光：最上一行睫毛色，往下两行紫、一行浅紫，
  // 从深到浅的渐变。小五官配大块头发，低分辨率下更精致。
  // 闭眼和开心的线都用睫毛色；害羞是睫毛压下来一行；惊讶是空心的圆圈，上沿睫毛色、其余一圈紫色。
  eyes: {
    open: { front: ["kkk", "ppp", "ppp", "lll"], side: ["kk", "pp", "pp", "ll"] },
    closed: { front: ["...", "...", "kkk", "..."], side: ["..", "..", "kk", ".."] },
    happy: { front: ["...", ".k.", "k.k", "..."], side: ["..", "kk", "k.", ".."] },
    shy: { front: ["...", "kkk", "ppp", "lll"], side: ["..", "kk", "pp", "ll"] },
    surprised: { front: ["kkk", "p.p", "p.p", "ppp"], side: ["kk", "p.", "p.", "ll"] },
    // 下面几种眼睛有方向：正面按画面左边那只眼睛画（外眼角在左），右眼镜像；侧面眼睛朝右，外眼角在左。
    // 下垂：外眼角往下垂，难过。
    droop: { front: ["...", ".kk", "kpp", "lll"], side: ["..", ".k", "kp", "ll"] },
    // 上挑：内眼角往下压，鼓着脸生气。
    sharp: { front: ["...", "kk.", "ppk", "lll"], side: ["..", "k.", "pk", "ll"] },
    // 半睁：上眼皮落到一半，困倦。
    sleepy: { front: ["...", "...", "kkk", "ppp"], side: ["..", "..", "kk", "pp"] },
    // 细眼：上下都收一行，专注做事。
    narrow: { front: ["...", "kkk", "ppp", "..."], side: ["..", "kk", "pp", ".."] },
    // 失神：和睁眼一样大，只是眼底那行浅紫没了。
    dull: { front: ["kkk", "ppp", "ppp", "ppp"], side: ["kk", "pp", "pp", "pp"] },
    // 空洞：上眼皮垂下一行，眼睛只剩深紫，没有深浅变化。
    hollow: { front: ["...", "kkk", "ddd", "ddd"], side: ["..", "kk", "dd", "dd"] },
  },
  mouths: {
    line: { front: ["qq"], side: ["q"] },
    smile: { front: ["q..q", ".qq."], side: ["q"] },
    open: { front: ["oo"], side: ["o"] },
    // 大笑：上面一道浅色嘴线，下面露 2 格嘴里，张开的笑嘴；深色多了脸会显得在大喊。
    laugh: { front: ["qqqq", ".oo."], side: ["q", "o"] },
    // 撇嘴：倒过来的微笑。
    frown: { front: [".qq.", "q..q"], side: ["q"] },
  },
  parts: {
    // 头部整体（头、头发、帽子、马尾）的中心和缩放。
    // 约 1.8 头身：头（含帽子）约占身高的 55%，下巴以下的身体约 16 个像素。
    head: { position: [0, 1.04, 0], size: [1.15, 1.15, 1.15], rotation: still },
    // 脸前后略平（z=0.24 略小于 x=0.29），更贴近二次元粘土人头型，斜角五官余量更舒展且侧面仍圆润。
    face: { position: still, size: [0.29, 0.27, 0.24], rotation: still },
    // 头发外壳前后比左右略扁，侧面看后脑不往后鼓，整个头接近圆的。
    hairShell: { position: [0, 0.05, -0.09], size: [0.33, 0.31, 0.29], rotation: still },
    // 3D 实体刘海：紧贴额头前弧面的多层发束，任意角度都能自然遮挡额头且不触发多余内描边。
    bangs: { position: still, size: unit, rotation: still },
    nape: { position: [0, -0.14, -0.07], size: [0.3, 0.12, 0.2], rotation: still },
    sideLock: { position: still, size: unit, rotation: still },
    // 发夹贴在 3D 刘海外侧表面上，顺着平视比例下的刘海略下移并贴紧弧面。
    clip: { position: [0.118, 0.152, 0.232], size: unit, rotation: [-18, 26, 0] },
    // 贝雷帽平扣在头顶（不后仰），0° 平视与 30° 俯视都不会产生仰头错觉。
    hat: { position: [0, 0.255, -0.05], size: [0.9, 0.555, 0.9], rotation: [0, 0, 0] },
    // 马尾的系结点：往里收拢 3°，前后在头的中线稍后，尺寸 y 是马尾长度，垂到裙子中段。
    tail: { position: [0.27, 0.2, -0.07], size: [1, 1, 1.23], rotation: [0, 0, -3] },
    ribbonBow: { position: [0, -0.03, 0], size: [1, 1, 1.29], rotation: still },
    ribbonStrip: { position: [0.03, 0.045, -0.005], size: [1, 1.27, 1], rotation: [-4, 0, -19] },
    // 纯 3D 圆形小手，360° 任意角度都是圆润轮廓；位置由动作决定。
    hand: { position: still, size: [0.074, 0.068, 0.064], rotation: still },
    hip: { position: [0.08, 0.23, 0], size: unit, rotation: still },
    leg: { position: [0, -0.11, 0], size: [0.05, 0.11, 0.05], rotation: still },
  },
  outfits: {
    uniform: {
      // 双手在毛衣罗纹下摆前轻轻并拢，中间留出约 1 像素衣服缝隙。
      restHand: [0.092, 0.37, 0.215],
      colors: {
        sweater: "#ffebb8",
        rib: "#f3d596",
        collar: "#fffaf3",
        knot: "#8cc8ea",
        skirt: "#9fd1ee",
        skirtBand: "#fffaf3",
        gold: "#e8b65a",
        shoe: "#9c6340",
      },
      parts: {
        skirt: { position: still, size: unit, rotation: still },
        sweater: { position: still, size: unit, rotation: still },
        collar: { position: [0, 0.675, -0.005], size: [0.145, 0.036, 0.125], rotation: still },
        // 胸前两条向下的细丝带（上身空间），紧贴 V 形水手领尖端。
        chest: { position: [0, 0.585, 0.156], size: unit, rotation: still },
        collarFlap: { position: [0, 0.623, -0.148], size: [0.22, 0.115, 0.02], rotation: still },
        collarTrim: { position: [0, 0.6, -0.144], size: [0.22, 0.148, 0.012], rotation: still },
        shoe: { position: [0, -0.2075, 0.03], size: [0.11, 0.045, 0.12], rotation: still },
      },
    },
    lolita: {
      // 双手并在裙盘正面，中间留出约 1 像素深棕缝隙；紧贴裙面，不会被描出深色轮廓。
      restHand: [0.092, 0.3, 0.245],
      colors: {
        // 可可棕比头发深一档，和脸、头发的明暗拉得开；水蓝的蝴蝶结和丝带和马尾丝带、发夹同色，
        // 和肤色的手是冷暖对比，分得开。
        dress: "#6b4a3e",
        accent: "#8cc8ea",
        // 圆翻领和裙摆下露出的衬裙蕾丝边，和帽子同一种奶白。
        trim: "#fffaf3",
        // 焦糖棕小圆头鞋，和制服的乐福鞋同色：比裙子亮一档，看得出是皮鞋。
        // 深色鞋只有 1～2 像素，看起来和描边一样黑；奶白会和蕾丝边混在一起。
        shoe: "#9c6340",
      },
      parts: {
        dress: { position: still, size: unit, rotation: still },
        bodice: { position: still, size: unit, rotation: still },
        // 胸前 3D 蝴蝶结与垂带（上身空间），紧贴胸口领口下方。
        chest: { position: [0, 0.6, 0.155], size: unit, rotation: still },
        // 领口一圈，正面是下巴下面一道奶白边。
        collar: { position: [0, 0.68, 0], size: [0.15, 0.035, 0.14], rotation: still },
        // 背后的方形领片和下沿的水蓝边，和制服的领片同样大小、同样位置。
        collarFlap: { position: [0, 0.623, -0.157], size: [0.24, 0.115, 0.02], rotation: still },
        collarTrim: { position: [0, 0.6, -0.153], size: [0.24, 0.15, 0.012], rotation: still },
        // 小圆头鞋，相对胯，左右镜像。比描边多出一圈，鞋的颜色才露得出来。
        shoe: { position: [0, -0.2, 0.025], size: [0.06, 0.04, 0.075], rotation: still },
      },
    },
  },
};
