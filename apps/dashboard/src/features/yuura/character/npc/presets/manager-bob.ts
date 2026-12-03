import { Mesh, TorusGeometry } from "three";
import { BASE_SKIN, SOFT_BLUSH, SOFT_MOUTH } from "../npc-face";
import { longBob } from "../npc-hair";
import { collarRing, longSkirt, shoes, torso } from "../npc-parts";
import type { NpcPreset } from "../npc-presets";

const DEG = Math.PI / 180;

export const managerBob: NpcPreset = {
  id: "manager_bob",
  category: "manager",
  name: "店长 · 长波波背带裙",
  shortLabel: "长波波背带",
  tagline: "暖可可齐肩波波头 + 奶白发箍 + 奶油衬衫 + 深咖背带围裙与酒红领结。",
  scale: 1.03,
  bodyBuild: "feminine",
  handPose: "front",
  eyes: "smile",
  mouth: "smile",
  blush: 1,
  colors: {
    skin: BASE_SKIN,
    hair: "#7a5442",
    hairShade: "#634132",
    eyeDark: "#4b3028",
    eyeMid: "#775243",
    blush: SOFT_BLUSH,
    mouth: SOFT_MOUTH,
    top: "#faf3e8",
    inner: "#9c4d52",
    bottom: "#5c4036",
    accent: "#5c4036",
    headgear: "#e6d8c4",
    shoe: "#4f342b",
  },
  build(kit) {
    const { head, actor, colors, metrics, cel, oval, sculpt } = kit;
    longBob(kit);

    // 温柔发箍：使用半环托在头顶上方并收进耳侧，正面、斜侧、背面都连贯不断点
    const band = new Mesh(
      new TorusGeometry(0.295, 0.026, 8, 24, Math.PI),
      cel(colors.headgear, "soft"),
    );
    band.position.set(0, 0.065, 0.01);
    band.rotation.x = -12 * DEG;
    head.add(band);

    // 背带围裙裙：长裙 + 奶油衬衫 + 高腰胸片 + 双肩背带 + 复古小领结
    longSkirt(kit, colors.bottom, 0.295, 0.23, 0.018);
    torso(kit, colors.top);
    collarRing(kit, colors.top);
    sculpt(
      actor,
      colors.accent,
      [
        [0.37, 0, 0, metrics.waistRx + 0.008, metrics.waistRz + 0.008],
        [0.455, 0, 0, metrics.waistRx + 0.006, metrics.waistRz + 0.006],
      ],
      "soft",
    );
    for (const side of [-1, 1]) {
      sculpt(
        actor,
        colors.accent,
        [
          [0.44, side * 0.095, metrics.chestRz * 0.9, 0.026, 0.018],
          [0.55, side * 0.09, metrics.chestRz * 0.88, 0.025, 0.018],
          [0.64, side * 0.08, 0.03, 0.024, 0.11],
        ],
        "soft",
      );
      sculpt(
        actor,
        colors.accent,
        [
          [0.44, side * 0.09, -metrics.chestRz * 0.88, 0.025, 0.018],
          [0.56, side * 0.085, -metrics.chestRz * 0.85, 0.025, 0.018],
        ],
        "soft",
      );
    }
    // 胸口酒红复古小领结
    oval(
      actor,
      colors.inner,
      [0, 0.605, metrics.shoulderRz * 1.05],
      [0.028, 0.024, 0.018],
      [0, 0, 0],
      "soft",
    );
    for (const side of [-1, 1]) {
      oval(
        actor,
        colors.inner,
        [0.046, 0.605, metrics.shoulderRz * 1.0],
        [0.038, 0.026, 0.016],
        [0, -12, 8],
        "soft",
        side,
      );
    }
    shoes(kit, colors.shoe, "round");
  },
};
