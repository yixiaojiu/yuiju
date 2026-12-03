import { Group } from "three";
import { faceProfileRadius, type Ring } from "../pixel-character";
import type { NpcKit } from "./npc-character";
import { FACE_RX, FACE_RY, FACE_RZ } from "./npc-face";

const DEG = Math.PI / 180;

/** 通用后脑发壳与额顶发盖（底面收入头内部，消除额头折线阴影），每种发型都先铺这一层。 */
export function hairShell({ head, colors, oval, sculpt }: NpcKit) {
  oval(head, colors.hair, [0, 0.055, -0.082], [0.322, 0.302, 0.285], [0, 0, 0], "soft");
  sculpt(
    head,
    colors.hair,
    [
      [0.125, 0, -0.015, 0.205, 0.172],
      [0.17, 0, -0.005, 0.246, 0.206],
      [0.218, 0, -0.012, 0.232, 0.194],
      [0.26, 0, -0.025, 0.194, 0.168],
      [0.296, 0, -0.04, 0.105, 0.09],
    ],
    "soft",
  );
}

/** 一束刘海：yaw 为绕头朝向（度），tipY 为发梢高度，w 为宽度。 */
export type BangStrand = { yaw: number; tipY: number; w: number };

/** 一排紧贴脸表面的 3D 刘海发束，thick 为发束厚度。 */
export function bangs(
  { head, colors, sculpt }: NpcKit,
  strands: readonly BangStrand[],
  thick: number,
) {
  for (const { yaw, tipY, w } of strands) {
    const yawRad = yaw * DEG;
    const strand = new Group();
    strand.rotation.y = yawRad;
    head.add(strand);
    const levels: readonly [number, number][] = [
      [tipY, 0.28],
      [tipY + (0.215 - tipY) * 0.32, 0.72],
      [tipY + (0.215 - tipY) * 0.68, 0.96],
      [0.22, 1.0],
      [0.265, 0.58],
    ];
    const rings: Ring[] = levels.map(([y, taper]) => {
      const rNorm = faceProfileRadius(y / FACE_RY);
      const surfR = Math.hypot(
        FACE_RX * rNorm * Math.sin(yawRad),
        FACE_RZ * rNorm * Math.cos(yawRad),
      );
      return [y, 0, surfR + 0.012, w * taper, thick * (0.7 + 0.3 * taper)];
    });
    sculpt(strand, colors.hair, rings, "soft");
  }
}

/** 脸颊两侧垂下的鬓发，bottomY 为发梢高度，flare 让发梢向外翘。 */
export function sideLocks({ head, colors, sculpt }: NpcKit, bottomY: number, flare = 0) {
  const topY = 0.18;
  const midLow = bottomY + (topY - bottomY) * 0.22;
  const mid = bottomY + (topY - bottomY) * 0.52;
  const midHigh = bottomY + (topY - bottomY) * 0.78;
  for (const side of [-1, 1]) {
    sculpt(
      head,
      colors.hair,
      [
        [bottomY, side * (0.272 + flare), 0.088, 0.015, 0.015],
        [midLow, side * (0.276 + flare * 0.6), 0.115, 0.032, 0.036],
        [mid, side * 0.276, 0.132, 0.038, 0.042],
        [midHigh, side * 0.272, 0.122, 0.038, 0.04],
        [topY, side * 0.25, 0.08, 0.032, 0.032],
      ],
      "soft",
    );
  }
}

/** 后脑垂到 bottomY 的一片后发。 */
export function nape(
  { head, colors, sculpt }: NpcKit,
  bottomY: number,
  width: number,
  depth: number,
) {
  sculpt(
    head,
    colors.hair,
    [
      [bottomY, 0, -0.08, width * 0.92, depth * 0.85],
      [(bottomY - 0.06) / 2, 0, -0.085, width, depth],
      [-0.06, 0, -0.08, width * 0.98, depth * 0.95],
      [0.06, 0, -0.08, width * 0.9, depth * 0.9],
    ],
    "soft",
  );
}

/** 柔顺齐肩内扣长波波头（店长、燕麦大衣女白领）。 */
export function longBob(kit: NpcKit) {
  hairShell(kit);
  bangs(
    kit,
    [
      { yaw: -54, tipY: 0.03, w: 0.058 },
      { yaw: -28, tipY: 0.065, w: 0.058 },
      { yaw: 0, tipY: 0.05, w: 0.052 },
      { yaw: 28, tipY: 0.065, w: 0.058 },
      { yaw: 54, tipY: 0.03, w: 0.058 },
    ],
    0.022,
  );
  sideLocks(kit, -0.34, 0.015);
  nape(kit, -0.32, 0.315, 0.22);
}

/** 自然蓬松短发（银发老爷爷、两位海岸旅人）。 */
export function shortFluffy(kit: NpcKit) {
  const { head, colors, oval } = kit;
  hairShell(kit);
  bangs(
    kit,
    [
      { yaw: -56, tipY: 0.04, w: 0.06 },
      { yaw: -30, tipY: 0.075, w: 0.062 },
      { yaw: -2, tipY: 0.06, w: 0.058 },
      { yaw: 26, tipY: 0.072, w: 0.062 },
      { yaw: 54, tipY: 0.035, w: 0.06 },
    ],
    0.024,
  );
  oval(head, colors.hair, [0, 0.12, -0.06], [0.335, 0.25, 0.29], [0, 0, 0], "soft");
  sideLocks(kit, -0.11);
  oval(head, colors.hair, [0, -0.11, -0.08], [0.285, 0.115, 0.2], [0, 0, 0], "soft");
}

/** 慈祥银白小八字胡（两位老爷爷）：用提亮的奶银色拉出与肤色的清晰对比，贴在嘴上方。 */
export function mustache({ head, oval }: NpcKit) {
  for (const side of [-1, 1]) {
    oval(head, "#f2f0ec", [0.048, -0.13, 0.238], [0.06, 0.026, 0.026], [0, 14, -12], "soft", side);
  }
}
