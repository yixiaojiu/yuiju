import { Group } from "three";
import { SOFT_BLUSH, SOFT_MOUTH, WARM_SKIN } from "../npc-face";
import { shortFluffy } from "../npc-hair";
import { collarRing, shoes, torso, trousers } from "../npc-parts";
import type { NpcPreset } from "../npc-presets";

export const travelerBucket: NpcPreset = {
  id: "traveler_bucket",
  category: "traveler",
  name: "海岸旅人 · 抹茶渔夫帽",
  shortLabel: "渔夫帽旅人",
  tagline: "橄榄绿渔夫帽 + 米白宽松毛衣 + 棕色斜挎相机包，悠闲逛小镇的海岸游客。",
  scale: 1.02,
  bodyBuild: "classic",
  handPose: "side",
  eyes: "dot",
  mouth: "smile",
  blush: 0,
  colors: {
    skin: WARM_SKIN,
    hair: "#6e4e3b",
    hairShade: "#553b2c",
    eyeDark: "#402d24",
    eyeMid: "#694c3d",
    blush: SOFT_BLUSH,
    mouth: SOFT_MOUTH,
    top: "#ede3d2",
    inner: "#d8cbb6",
    bottom: "#7b6c58",
    accent: "#6e4835",
    headgear: "#697e5c",
    shoe: "#5e4131",
  },
  build(kit) {
    const { head, actor, colors, metrics, block, sculpt } = kit;
    shortFluffy(kit);

    // 抹茶绿渔夫帽：圆筒帽冠 + 向下微斜的一圈帽檐
    const hat = new Group();
    hat.position.set(0, 0.2, -0.025);
    head.add(hat);
    sculpt(hat, colors.headgear, [
      [0.02, 0, 0, 0.285, 0.265],
      [0.11, 0, 0, 0.268, 0.25],
      [0.18, 0, 0, 0.235, 0.22],
      [0.2, 0, 0, 0.08, 0.08],
    ]);
    // 向下微斜的宽帽檐
    sculpt(hat, colors.headgear, [
      [-0.035, 0, 0.01, 0.39, 0.365],
      [-0.01, 0, 0.008, 0.38, 0.355],
      [0.045, 0, 0, 0.285, 0.265],
    ]);
    // 帽带细节
    sculpt(
      hat,
      colors.accent,
      [
        [0.042, 0, 0, 0.292, 0.272],
        [0.072, 0, 0, 0.284, 0.264],
      ],
      "soft",
    );

    // 米白宽松毛衣 + 长裤
    trousers(kit, colors.bottom);
    torso(kit, colors.top, 0.33, 1.04);
    collarRing(kit, colors.inner);
    // 毛衣下摆罗纹
    sculpt(
      actor,
      colors.inner,
      [
        [0.335, 0, 0, metrics.waistRx * 1.045, metrics.waistRz * 1.045],
        [0.37, 0, 0, metrics.waistRx * 1.045, metrics.waistRz * 1.045],
      ],
      "soft",
    );
    // 3D 斜挎相机包：从左肩斜跨胸背到右髋的细背带 + 右髋侧小方包
    sculpt(
      actor,
      colors.accent,
      [
        [0.36, 0.16, 0.12, 0.024, 0.016],
        [0.49, 0.04, metrics.chestRz * 1.02, 0.024, 0.016],
        [0.62, -0.09, metrics.shoulderRz * 0.88, 0.024, 0.016],
      ],
      "soft",
    );
    sculpt(
      actor,
      colors.accent,
      [
        [0.36, 0.16, -0.135, 0.025, 0.018],
        [0.5, 0.03, -(metrics.chestRz * 1.08), 0.025, 0.018],
        [0.62, -0.09, -(metrics.shoulderRz * 0.96), 0.025, 0.018],
      ],
      "soft",
    );
    block(actor, colors.accent, [0.22, 0.31, 0.04], [0.09, 0.125, 0.12], [0, 8, -8]);
    shoes(kit, colors.shoe, "round");
  },
};
