import { Group } from "three";
import { BASE_SKIN, SOFT_BLUSH, SOFT_MOUTH } from "../npc-face";
import { bangs, hairShell, sideLocks } from "../npc-hair";
import { jacketFront, longSkirt, shoes, torso } from "../npc-parts";
import type { NpcPreset } from "../npc-presets";

const DEG = Math.PI / 180;

export const travelerBeret: NpcPreset = {
  id: "traveler_beret",
  category: "traveler",
  name: "海岸旅人 · 画家贝雷围巾",
  shortLabel: "画家贝雷围巾",
  tagline: "栗棕中长微卷发 + 砖红小贝雷帽 + 米黄粗针织围巾，去月汐海岸写生的画师。",
  scale: 1.02,
  bodyBuild: "feminine",
  handPose: "front",
  eyes: "soft",
  mouth: "smile",
  blush: 1,
  colors: {
    skin: BASE_SKIN,
    hair: "#79523f",
    hairShade: "#5f3e2f",
    eyeDark: "#473026",
    eyeMid: "#704d3e",
    blush: SOFT_BLUSH,
    mouth: SOFT_MOUTH,
    top: "#8a7e6e",
    inner: "#f3eadb",
    bottom: "#485566",
    accent: "#d9bd8a",
    headgear: "#9e4d4b",
    shoe: "#5c3f32",
  },
  build(kit) {
    const { head, actor, colors, metrics, oval, sculpt } = kit;

    // 栗棕中长微卷发（底部略微外翘层次）
    hairShell(kit);
    bangs(
      kit,
      [
        { yaw: -54, tipY: 0.02, w: 0.06 },
        { yaw: -26, tipY: 0.065, w: 0.058 },
        { yaw: 6, tipY: 0.055, w: 0.054 },
        { yaw: 32, tipY: 0.068, w: 0.058 },
        { yaw: 56, tipY: 0.015, w: 0.06 },
      ],
      0.022,
    );
    sideLocks(kit, -0.36, 0.032);
    sculpt(
      head,
      colors.hairShade,
      [
        [-0.38, 0, -0.08, 0.34, 0.23],
        [-0.24, 0, -0.09, 0.32, 0.22],
        [-0.08, 0, -0.085, 0.31, 0.215],
        [0.06, 0, -0.08, 0.29, 0.2],
      ],
      "soft",
      { count: 6, depth: 0.045 },
    );

    // 画家小贝雷帽：微微侧倾的柔和圆顶 + 帽蒂
    const hat = new Group();
    hat.position.set(0.03, 0.24, -0.045);
    hat.rotation.z = -10 * DEG;
    head.add(hat);
    sculpt(hat, colors.headgear, [
      [-0.02, 0, 0, 0.255, 0.245],
      [0.035, 0, 0, 0.325, 0.315],
      [0.09, 0, 0, 0.33, 0.32],
      [0.145, 0, 0, 0.275, 0.265],
      [0.185, 0, 0, 0.14, 0.135],
    ]);
    oval(hat, colors.headgear, [0, 0.195, 0], [0.024, 0.03, 0.024]);

    // 短外套 + 长裙
    longSkirt(kit, colors.bottom, 0.275, 0.215);
    torso(kit, colors.top, 0.35, 1.03);
    jacketFront(kit, colors.inner);
    // 3D 绕颈粗针织围巾（柔软厚圆环 + 垂在胸前一侧的围巾尾）
    sculpt(
      actor,
      colors.accent,
      [
        [0.615, 0, 0.005, 0.205, 0.175],
        [0.66, 0, 0.005, 0.215, 0.185],
        [0.7, 0, 0, 0.185, 0.16],
      ],
      "soft",
    );
    sculpt(
      actor,
      colors.accent,
      [
        [0.44, -0.075, metrics.chestRz * 1.05, 0.045, 0.022],
        [0.53, -0.07, metrics.chestRz * 1.05, 0.048, 0.024],
        [0.62, -0.065, metrics.shoulderRz * 1.02, 0.05, 0.026],
      ],
      "soft",
    );
    shoes(kit, colors.shoe, "round");
  },
};
