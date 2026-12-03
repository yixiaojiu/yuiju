import { BASE_SKIN, SOFT_BLUSH, SOFT_MOUTH } from "../npc-face";
import { bangs, hairShell, sideLocks } from "../npc-hair";
import { collarRing, jacketFront, pleatedSkirt, shoes, torso } from "../npc-parts";
import type { NpcPreset } from "../npc-presets";

export const studentBun: NpcPreset = {
  id: "student_bun",
  category: "student",
  name: "高校女生 · 丸子头校服",
  shortLabel: "丸子头校服",
  tagline: "暖栗高丸子头 + 浅灰蓝学院小西装与酒红百褶裙，放学来吃布丁的轻快身影。",
  scale: 0.99,
  bodyBuild: "slim",
  handPose: "side",
  eyes: "smile",
  mouth: "smile",
  blush: 1,
  colors: {
    skin: BASE_SKIN,
    hair: "#7c5244",
    hairShade: "#633f34",
    eyeDark: "#4a2e27",
    eyeMid: "#784f44",
    blush: SOFT_BLUSH,
    mouth: SOFT_MOUTH,
    top: "#6b7785",
    inner: "#f8f4ec",
    bottom: "#7e4850",
    accent: "#53606e",
    headgear: "#c98b88",
    shoe: "#613e2f",
  },
  build(kit) {
    const { head, colors, oval } = kit;

    // 活力高丸子头 + 发圈
    hairShell(kit);
    bangs(
      kit,
      [
        { yaw: -52, tipY: 0.04, w: 0.056 },
        { yaw: -24, tipY: 0.068, w: 0.056 },
        { yaw: 2, tipY: 0.05, w: 0.052 },
        { yaw: 28, tipY: 0.068, w: 0.056 },
        { yaw: 52, tipY: 0.04, w: 0.056 },
      ],
      0.022,
    );
    sideLocks(kit, -0.2);
    oval(head, colors.hair, [0, -0.13, -0.08], [0.285, 0.11, 0.195], [0, 0, 0], "soft");
    // 头顶偏后圆润高丸子（控制在 64×64 上沿余量内）
    oval(head, colors.hairShade, [0, 0.34, -0.14], [0.13, 0.12, 0.12], [0, 0, 0], "soft");
    oval(head, colors.headgear, [0, 0.275, -0.12], [0.125, 0.038, 0.115], [0, 0, 0], "soft");

    // 学院小西装 + 酒红百褶裙
    pleatedSkirt(kit, colors.bottom);
    torso(kit, colors.top, 0.35, 1.03);
    collarRing(kit, colors.inner);
    jacketFront(kit, colors.inner, colors.bottom);
    shoes(kit, colors.shoe, "loafer");
  },
};
