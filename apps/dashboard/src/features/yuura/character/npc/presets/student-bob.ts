import { BASE_SKIN, SOFT_BLUSH, SOFT_MOUTH } from "../npc-face";
import { bangs, hairShell, nape, sideLocks } from "../npc-hair";
import { collarRing, pleatedSkirt, shoes, torso } from "../npc-parts";
import type { NpcPreset } from "../npc-presets";

export const studentBob: NpcPreset = {
  id: "student_bob",
  category: "student",
  name: "高校女生 · 短发水手服",
  shortLabel: "短发水手服",
  tagline: "黑茶齐耳短发 + 藏青水手服与酒红领带，沉静的文艺优等生。",
  scale: 1.0,
  bodyBuild: "slim",
  handPose: "front",
  eyes: "dot",
  mouth: "tiny",
  blush: 1,
  colors: {
    skin: BASE_SKIN,
    hair: "#363136",
    hairShade: "#262228",
    eyeDark: "#2d2830",
    eyeMid: "#534b59",
    blush: SOFT_BLUSH,
    mouth: SOFT_MOUTH,
    top: "#3e4b64",
    inner: "#f5f1e8",
    bottom: "#354158",
    accent: "#9a4a54",
    headgear: "#9a4a54",
    shoe: "#3b2c2a",
  },
  build(kit) {
    const { actor, colors, metrics, oval, block, sculpt } = kit;

    // 齐耳直短发波波头
    hairShell(kit);
    bangs(
      kit,
      [
        { yaw: -54, tipY: 0.045, w: 0.058 },
        { yaw: -28, tipY: 0.052, w: 0.058 },
        { yaw: 0, tipY: 0.045, w: 0.056 },
        { yaw: 28, tipY: 0.052, w: 0.058 },
        { yaw: 54, tipY: 0.045, w: 0.058 },
      ],
      0.022,
    );
    sideLocks(kit, -0.24, 0.01);
    nape(kit, -0.22, 0.305, 0.215);

    // 水手服：带饰条的百褶裙 + 上衣 + 白色 V 形水手领
    pleatedSkirt(kit, colors.bottom, colors.inner);
    torso(kit, colors.top);
    collarRing(kit, colors.inner);
    for (const side of [-1, 1]) {
      oval(
        actor,
        colors.inner,
        [0.06, 0.628, metrics.shoulderRz * 0.84],
        [0.082, 0.03, 0.024],
        [-20, 28, 30],
        "soft",
        side,
      );
    }
    // 背后水手领片
    block(actor, colors.inner, [0, 0.62, -0.145], [0.215, 0.11, 0.02]);
    // 胸前酒红细丝带
    oval(actor, colors.accent, [0, 0.585, 0.156], [0.024, 0.02, 0.016], [0, 0, 0], "soft");
    for (const side of [-1, 1]) {
      sculpt(
        actor,
        colors.accent,
        [
          [0.47, side * 0.042, 0.166, 0.014, 0.011],
          [0.525, side * 0.03, 0.162, 0.015, 0.011],
          [0.575, side * 0.015, 0.158, 0.015, 0.011],
        ],
        "soft",
      );
    }
    shoes(kit, colors.shoe, "loafer");
  },
};
