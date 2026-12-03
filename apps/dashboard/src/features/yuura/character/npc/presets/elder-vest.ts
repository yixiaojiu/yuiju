import { ELDER_SKIN, SOFT_BLUSH, SOFT_MOUTH } from "../npc-face";
import { mustache, shortFluffy } from "../npc-hair";
import { collarRing, shoes, torso, trousers } from "../npc-parts";
import type { NpcPreset } from "../npc-presets";

export const elderVest: NpcPreset = {
  id: "elder_vest",
  category: "elder",
  name: "老爷爷 · 银发红马甲",
  shortLabel: "银发红马甲",
  tagline: "银白短发 + 小白胡 + 复古酒红针织马甲，坐在吧台听黑胶的老常客。",
  scale: 1.03,
  bodyBuild: "broad",
  handPose: "side",
  eyes: "smile",
  mouth: "none",
  blush: 0,
  colors: {
    skin: ELDER_SKIN,
    hair: "#dcdad5",
    hairShade: "#bebbb4",
    eyeDark: "#4c433e",
    eyeMid: "#70655f",
    blush: SOFT_BLUSH,
    mouth: SOFT_MOUTH,
    top: "#8a484c",
    inner: "#f2eadc",
    bottom: "#52504d",
    accent: "#6e383c",
    headgear: "#8a484c",
    shoe: "#43342c",
  },
  build(kit) {
    const { actor, colors, metrics, sculpt } = kit;
    shortFluffy(kit);
    mustache(kit);

    // 针织马甲：裤子 + 马甲 + 露出衬衫翻领与一小块 V 形白领口
    trousers(kit, colors.bottom);
    torso(kit, colors.top);
    collarRing(kit, colors.inner);
    sculpt(
      actor,
      colors.inner,
      [
        [0.545, 0, metrics.chestRz * 0.96, 0.038, 0.018],
        [0.61, 0, metrics.shoulderRz * 0.96, 0.068, 0.022],
        [0.665, 0, metrics.shoulderRz * 0.78, 0.072, 0.022],
      ],
      "soft",
    );
    // 针织下摆微暗罗纹
    sculpt(
      actor,
      colors.accent,
      [
        [0.355, 0, 0, metrics.waistRx + 0.004, metrics.waistRz + 0.004],
        [0.39, 0, 0, metrics.waistRx + 0.004, metrics.waistRz + 0.004],
      ],
      "soft",
    );
    shoes(kit, colors.shoe, "loafer");
  },
};
