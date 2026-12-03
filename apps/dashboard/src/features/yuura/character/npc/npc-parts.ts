import type { NpcKit } from "./npc-character";
import type { NpcBodyBuild, NpcHandPose } from "./npc-presets";

export type BodyMetrics = {
  waistRx: number;
  waistRz: number;
  chestRx: number;
  chestRz: number;
  shoulderRx: number;
  shoulderRz: number;
  hipRx: number;
  hipRz: number;
};

/** 四种体型的腰、胸、肩、胯截面半径，衣服部件按它贴合身形。 */
export const BODY_METRICS: Record<NpcBodyBuild, BodyMetrics> = {
  slim: {
    waistRx: 0.198,
    waistRz: 0.162,
    chestRx: 0.192,
    chestRz: 0.156,
    shoulderRx: 0.175,
    shoulderRz: 0.145,
    hipRx: 0.205,
    hipRz: 0.166,
  },
  feminine: {
    waistRx: 0.204,
    waistRz: 0.166,
    chestRx: 0.2,
    chestRz: 0.164,
    shoulderRx: 0.18,
    shoulderRz: 0.148,
    hipRx: 0.214,
    hipRz: 0.172,
  },
  classic: {
    waistRx: 0.216,
    waistRz: 0.172,
    chestRx: 0.218,
    chestRz: 0.174,
    shoulderRx: 0.198,
    shoulderRz: 0.158,
    hipRx: 0.216,
    hipRz: 0.172,
  },
  broad: {
    waistRx: 0.228,
    waistRz: 0.182,
    chestRx: 0.226,
    chestRz: 0.18,
    shoulderRx: 0.205,
    shoulderRz: 0.164,
    hipRx: 0.226,
    hipRz: 0.18,
  },
};

/** 从腰到脖子的上身（上衣主体）。 */
export function torso(
  { actor, metrics, sculpt }: NpcKit,
  color: string,
  bottomY = 0.34,
  flare = 1,
) {
  sculpt(actor, color, [
    [bottomY, 0, 0, metrics.waistRx * flare, metrics.waistRz * flare],
    [0.44, 0, 0, metrics.waistRx, metrics.waistRz],
    [0.53, 0, 0, metrics.chestRx, metrics.chestRz],
    [0.6, 0, 0, metrics.shoulderRx, metrics.shoulderRz],
    [0.66, 0, 0, metrics.shoulderRx * 0.78, metrics.shoulderRz * 0.8],
    [0.7, 0, 0, 0.095, 0.082],
    [0.72, 0, 0, 0.06, 0.05],
  ]);
}

/** 垂到脚面的带浅竖褶长裙。 */
export function longSkirt(
  { actor, metrics, sculpt }: NpcKit,
  color: string,
  bottomRx = 0.28,
  bottomRz = 0.22,
  foldDepth = 0.014,
) {
  sculpt(
    actor,
    color,
    [
      [0.1, 0, 0, bottomRx, bottomRz],
      [0.23, 0, 0, (bottomRx + metrics.hipRx) / 2, (bottomRz + metrics.hipRz) / 2],
      [0.36, 0, 0, metrics.hipRx, metrics.hipRz],
      [0.41, 0, 0, metrics.waistRx * 0.96, metrics.waistRz * 0.96],
    ],
    undefined,
    { count: 12, depth: foldDepth },
  );
}

/** 及膝百褶裙，可选裙摆上方一道饰条。 */
export function pleatedSkirt({ actor, sculpt }: NpcKit, color: string, stripeColor?: string) {
  const folds = { count: 14, depth: 0.012 };
  sculpt(
    actor,
    color,
    [
      [0.13, 0, 0, 0.278, 0.214],
      [0.245, 0, 0, 0.244, 0.192],
      [0.36, 0, 0, 0.208, 0.168],
      [0.41, 0, 0, 0.194, 0.158],
    ],
    undefined,
    folds,
  );
  if (stripeColor) {
    sculpt(
      actor,
      stripeColor,
      [
        [0.156, 0, 0, 0.274, 0.213],
        [0.184, 0, 0, 0.265, 0.207],
      ],
      undefined,
      folds,
    );
  }
}

/** 裤腰/胯部放样 + 左右两条圆润短裤腿。 */
export function trousers({ actor, metrics, sculpt }: NpcKit, color: string) {
  sculpt(actor, color, [
    [0.23, 0, 0, metrics.hipRx * 0.95, metrics.hipRz * 0.92],
    [0.31, 0, 0, metrics.hipRx, metrics.hipRz],
    [0.39, 0, 0, metrics.waistRx, metrics.waistRz],
  ]);
  for (const side of [-1, 1]) {
    sculpt(actor, color, [
      [0.065, side * 0.084, 0, 0.072, 0.068],
      [0.16, side * 0.084, 0, 0.078, 0.074],
      [0.26, side * 0.082, 0, 0.084, 0.08],
    ]);
  }
}

/** 一双鞋：方头乐福鞋或圆头鞋。 */
export function shoes({ actor, oval, block }: NpcKit, color: string, style: "loafer" | "round") {
  for (const side of [-1, 1]) {
    if (style === "round") {
      oval(actor, color, [0.082, 0.036, 0.025], [0.064, 0.038, 0.078], [0, 0, 0], undefined, side);
    } else {
      block(actor, color, [0.082, 0.034, 0.025], [0.105, 0.05, 0.125], [0, 0, 0], undefined, side);
    }
  }
}

/** 脖子一圈领口。 */
export function collarRing({ actor, oval }: NpcKit, color: string) {
  oval(actor, color, [0, 0.675, -0.005], [0.145, 0.034, 0.122], [0, 0, 0], "soft");
}

/** 外套前襟：贴合胸廓弧面的内搭前襟片 + 可选领带 + 左右微斜翻领（翻领用上衣色）。 */
export function jacketFront(
  { actor, colors, metrics, oval, sculpt }: NpcKit,
  innerColor: string,
  tieColor?: string,
) {
  sculpt(
    actor,
    innerColor,
    [
      [0.37, 0, metrics.waistRz * 0.92, 0.052, 0.024],
      [0.49, 0, metrics.chestRz * 0.92, 0.062, 0.024],
      [0.6, 0, metrics.shoulderRz * 0.92, 0.072, 0.024],
      [0.665, 0, metrics.shoulderRz * 0.72, 0.062, 0.022],
    ],
    "soft",
  );
  if (tieColor) {
    sculpt(
      actor,
      tieColor,
      [
        [0.44, 0, metrics.chestRz * 1.03, 0.022, 0.012],
        [0.54, 0, metrics.chestRz * 1.03, 0.02, 0.012],
        [0.625, 0, metrics.shoulderRz * 1.0, 0.024, 0.014],
      ],
      "soft",
    );
  }
  for (const side of [-1, 1]) {
    oval(
      actor,
      colors.top,
      [0.082, 0.595, metrics.chestRz * 0.85],
      [0.044, 0.095, 0.022],
      [-10, 26, -16],
      "soft",
      side,
    );
  }
}

/** 3D 圆形小手：身前轻拢或自然垂于体侧。 */
export function hands({ actor, colors, metrics, oval }: NpcKit, pose: NpcHandPose) {
  for (const side of [-1, 1]) {
    const handPos: readonly [number, number, number] =
      pose === "front"
        ? [0.09, 0.37, metrics.waistRz + 0.045]
        : [metrics.waistRx + 0.032, 0.38, 0.045];
    oval(actor, colors.skin, handPos, [0.07, 0.065, 0.062], [0, 0, 0], undefined, side);
  }
}
