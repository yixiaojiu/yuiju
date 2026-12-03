import { SOFT_BLUSH, SOFT_MOUTH, WARM_SKIN } from "../npc-face";
import { shortFluffy } from "../npc-hair";
import { collarRing, jacketFront, shoes, torso, trousers } from "../npc-parts";
import type { NpcPreset } from "../npc-presets";

export const travelerHoodie: NpcPreset = {
  id: "traveler_hoodie",
  category: "traveler",
  name: "海岸旅人 · 铁锈红背包客",
  shortLabel: "夹克背包客",
  tagline: "深棕蓬松短发 + 铁锈红连帽工装夹克 + 复古棕色双肩背包，背影辨识度拉满。",
  scale: 1.04,
  bodyBuild: "classic",
  handPose: "side",
  eyes: "dot",
  mouth: "tiny",
  blush: 0,
  colors: {
    skin: WARM_SKIN,
    hair: "#50392e",
    hairShade: "#3c2a21",
    eyeDark: "#362721",
    eyeMid: "#5d443a",
    blush: SOFT_BLUSH,
    mouth: SOFT_MOUTH,
    top: "#a85c44",
    inner: "#efe6d8",
    bottom: "#445263",
    accent: "#78533b",
    headgear: "#8c4a36",
    shoe: "#4f3a2e",
  },
  build(kit) {
    const { actor, colors, oval, sculpt } = kit;
    shortFluffy(kit);

    // 复古连帽工装夹克 + 长裤
    trousers(kit, colors.bottom);
    torso(kit, colors.top, 0.32, 1.05);
    collarRing(kit, colors.inner);
    jacketFront(kit, colors.inner);
    // 背后垂下的立体兜帽领
    oval(actor, colors.headgear, [0, 0.62, -0.155], [0.155, 0.068, 0.065], [14, 0, 0], "soft");
    // 复古双肩背包：紧贴后背的圆角包身 + 翻盖 + 两侧肩带
    sculpt(actor, colors.accent, [
      [0.34, 0, -0.23, 0.155, 0.088],
      [0.45, 0, -0.235, 0.165, 0.095],
      [0.56, 0, -0.22, 0.145, 0.085],
      [0.61, 0, -0.2, 0.105, 0.065],
    ]);
    oval(actor, colors.inner, [0, 0.43, -0.31], [0.09, 0.05, 0.022], [0, 0, 0], "soft");
    for (const side of [-1, 1]) {
      sculpt(
        actor,
        colors.accent,
        [
          [0.42, side * 0.155, 0.11, 0.022, 0.018],
          [0.54, side * 0.148, 0.115, 0.022, 0.018],
          [0.635, side * 0.12, 0.01, 0.024, 0.11],
        ],
        "soft",
      );
    }
    shoes(kit, colors.shoe, "round");
  },
};
