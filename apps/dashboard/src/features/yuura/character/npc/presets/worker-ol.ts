import { BASE_SKIN, SOFT_BLUSH, SOFT_MOUTH } from "../npc-face";
import { longBob } from "../npc-hair";
import { longSkirt, shoes } from "../npc-parts";
import type { NpcPreset } from "../npc-presets";

export const workerOl: NpcPreset = {
  id: "worker_ol",
  category: "worker",
  name: "上班族 · 燕麦大衣女白领",
  shortLabel: "燕麦大衣OL",
  tagline: "深黑茶锁骨波波头 + 燕麦灰中长翻领大衣与高领毛衣，安静放松的职场女性。",
  scale: 1.03,
  bodyBuild: "feminine",
  handPose: "front",
  eyes: "soft",
  mouth: "tiny",
  blush: 1,
  colors: {
    skin: BASE_SKIN,
    hair: "#3c3436",
    hairShade: "#2b2527",
    eyeDark: "#322a2e",
    eyeMid: "#584c52",
    blush: SOFT_BLUSH,
    mouth: SOFT_MOUTH,
    top: "#b7a699",
    inner: "#f5efe6",
    bottom: "#544743",
    accent: "#8f7d72",
    headgear: "#b7a699",
    shoe: "#66493d",
  },
  build(kit) {
    const { actor, colors, metrics, oval, sculpt } = kit;
    longBob(kit);

    longSkirt(kit, colors.bottom, 0.255, 0.2, 0.008);
    // 燕麦中长翻领大衣（下摆垂到小腿中部，露出底部深咖长裙）
    sculpt(actor, colors.top, [
      [0.2, 0, 0, 0.248, 0.195],
      [0.36, 0, 0, metrics.waistRx * 1.02, metrics.waistRz * 1.02],
      [0.5, 0, 0, metrics.chestRx * 1.02, metrics.chestRz * 1.02],
      [0.6, 0, 0, metrics.shoulderRx * 1.02, metrics.shoulderRz * 1.02],
      [0.67, 0, 0, metrics.shoulderRx * 0.78, metrics.shoulderRz * 0.8],
      [0.72, 0, 0, 0.06, 0.05],
    ]);
    // 奶油白高领毛衣内搭
    sculpt(
      actor,
      colors.inner,
      [
        [0.35, 0, metrics.waistRz * 0.94, 0.056, 0.024],
        [0.52, 0, metrics.chestRz * 0.94, 0.064, 0.024],
        [0.64, 0, metrics.shoulderRz * 0.85, 0.072, 0.028],
      ],
      "soft",
    );
    oval(actor, colors.inner, [0, 0.68, 0], [0.135, 0.048, 0.118], [0, 0, 0], "soft");
    // 大衣翻领
    for (const side of [-1, 1]) {
      oval(
        actor,
        colors.accent,
        [0.088, 0.59, metrics.chestRz * 0.88],
        [0.045, 0.1, 0.022],
        [-10, 26, -15],
        "soft",
        side,
      );
    }
    shoes(kit, colors.shoe, "round");
  },
};
