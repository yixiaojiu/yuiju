import { SOFT_BLUSH, SOFT_MOUTH, WARM_SKIN } from "../npc-face";
import { bangs, hairShell } from "../npc-hair";
import { collarRing, jacketFront, shoes, trousers } from "../npc-parts";
import type { NpcPreset } from "../npc-presets";

export const workerTrench: NpcPreset = {
  id: "worker_trench",
  category: "worker",
  name: "上班族 · 驼色风衣男",
  shortLabel: "驼色风衣",
  tagline: "炭黑偏分短发 + 经典浅驼中长风衣与蓝领带，傍晚来喝黑咖啡的都市客。",
  scale: 1.06,
  bodyBuild: "classic",
  handPose: "side",
  eyes: "calm",
  mouth: "none",
  blush: 0,
  colors: {
    skin: WARM_SKIN,
    hair: "#343235",
    hairShade: "#242226",
    eyeDark: "#2b292e",
    eyeMid: "#4d4a52",
    blush: SOFT_BLUSH,
    mouth: SOFT_MOUTH,
    top: "#c4a882",
    inner: "#f5f2eb",
    bottom: "#4b4d52",
    accent: "#495b73",
    headgear: "#a38764",
    shoe: "#37312e",
  },
  build(kit) {
    const { head, actor, colors, metrics, oval, sculpt } = kit;

    // 利落偏分短发
    hairShell(kit);
    bangs(
      kit,
      [
        { yaw: -46, tipY: 0.06, w: 0.055 },
        { yaw: -20, tipY: 0.085, w: 0.062 },
        { yaw: 14, tipY: 0.115, w: 0.056 },
        { yaw: 42, tipY: 0.075, w: 0.056 },
      ],
      0.02,
    );
    oval(head, colors.hair, [0, -0.1, -0.08], [0.275, 0.115, 0.195], [0, 0, 0], "soft");

    // 驼色风衣过臀中长下摆 + 上身
    trousers(kit, colors.bottom);
    sculpt(actor, colors.top, [
      [0.22, 0, 0, metrics.hipRx * 1.12, metrics.hipRz * 1.08],
      [0.35, 0, 0, metrics.waistRx * 1.02, metrics.waistRz * 1.02],
      [0.48, 0, 0, metrics.chestRx * 1.03, metrics.chestRz * 1.03],
      [0.59, 0, 0, metrics.shoulderRx * 1.03, metrics.shoulderRz * 1.03],
      [0.665, 0, 0, metrics.shoulderRx * 0.8, metrics.shoulderRz * 0.82],
      [0.72, 0, 0, 0.06, 0.05],
    ]);
    collarRing(kit, colors.inner);
    jacketFront(kit, colors.inner, colors.accent);
    // 风衣腰带
    sculpt(
      actor,
      colors.headgear,
      [
        [0.365, 0, 0, metrics.waistRx * 1.045, metrics.waistRz * 1.045],
        [0.405, 0, 0, metrics.waistRx * 1.045, metrics.waistRz * 1.045],
      ],
      "soft",
    );
    shoes(kit, colors.shoe, "loafer");
  },
};
