import { Group, Mesh, TorusGeometry } from "three";
import {
  ELDER_SKIN,
  EYE_SLICE,
  EYE_Y,
  EYE_YAW,
  FACE_RX,
  FACE_RZ,
  SOFT_BLUSH,
  SOFT_MOUTH,
} from "../npc-face";
import { bangs, hairShell, mustache } from "../npc-hair";
import { collarRing, jacketFront, shoes, torso, trousers } from "../npc-parts";
import type { NpcPreset } from "../npc-presets";

const DEG = Math.PI / 180;

export const elderCap: NpcPreset = {
  id: "elder_cap",
  category: "elder",
  name: "老爷爷 · 报童帽绅士",
  shortLabel: "报童帽绅士",
  tagline: "深棕报童鸭舌帽 + 金丝圆镜 + 小白胡 + 粗呢驼色外套，优雅的京都老绅士。",
  scale: 1.04,
  bodyBuild: "broad",
  handPose: "side",
  eyes: "dot",
  mouth: "none",
  blush: 0,
  colors: {
    skin: ELDER_SKIN,
    hair: "#d2cfc9",
    hairShade: "#b3afa8",
    eyeDark: "#443c37",
    eyeMid: "#695e57",
    blush: SOFT_BLUSH,
    mouth: SOFT_MOUTH,
    top: "#a68a68",
    inner: "#f2eadb",
    bottom: "#584b42",
    accent: "#705944",
    headgear: "#695240",
    shoe: "#4a372c",
  },
  build(kit) {
    const { head, colors, cel, oval, block, sculpt } = kit;

    // 规整短发
    hairShell(kit);
    bangs(
      kit,
      [
        { yaw: -46, tipY: 0.065, w: 0.054 },
        { yaw: -18, tipY: 0.095, w: 0.058 },
        { yaw: 12, tipY: 0.09, w: 0.056 },
        { yaw: 42, tipY: 0.075, w: 0.054 },
      ],
      0.02,
    );
    oval(head, colors.hair, [0, -0.1, -0.08], [0.27, 0.11, 0.19], [0, 0, 0], "soft");
    mustache(kit);

    // 金丝圆框眼镜：两只镜圈对准眼睛
    const frameColor = "#c9a365";
    const frameMat = cel(frameColor, "soft");
    const lensX = FACE_RX * EYE_SLICE * Math.sin(EYE_YAW) + 0.006;
    const lensZ = FACE_RZ * EYE_SLICE * Math.cos(EYE_YAW) + 0.024;
    const ringGeo = new TorusGeometry(0.068, 0.008, 8, 20);
    for (const side of [-1, 1]) {
      const ring = new Mesh(ringGeo, frameMat);
      ring.position.set(lensX * side, EYE_Y, lensZ);
      ring.rotation.y = 16 * DEG * side;
      head.add(ring);
    }
    // 鼻梁横桥 + 收进发际的细镜腿
    block(
      head,
      frameColor,
      [0, EYE_Y + 0.006, lensZ + 0.014],
      [0.066, 0.011, 0.011],
      [0, 0, 0],
      "soft",
    );
    for (const side of [-1, 1]) {
      block(
        head,
        frameColor,
        [0.215, EYE_Y + 0.006, 0.075],
        [0.011, 0.011, 0.19],
        [0, -14, 0],
        "soft",
        side,
      );
    }

    // 复古报童鸭舌帽：扁圆帽顶 + 向前微探的鸭舌帽檐（略微抬高留出精神银发刘海）
    const cap = new Group();
    cap.position.set(0, 0.23, -0.03);
    head.add(cap);
    sculpt(cap, colors.headgear, [
      [-0.02, 0, 0, 0.305, 0.285],
      [0.04, 0, 0.02, 0.33, 0.32],
      [0.11, 0, 0.01, 0.305, 0.3],
      [0.16, 0, -0.01, 0.21, 0.205],
      [0.185, 0, -0.02, 0.06, 0.06],
    ]);
    // 前探鸭舌帽檐
    oval(cap, colors.headgear, [0, 0.005, 0.21], [0.22, 0.026, 0.16], [10, 0, 0]);
    oval(cap, colors.headgear, [0, 0.185, -0.02], [0.024, 0.018, 0.024]);

    // 粗呢驼色西装外套 + 西裤
    trousers(kit, colors.bottom);
    torso(kit, colors.top, 0.31, 1.04);
    collarRing(kit, colors.inner);
    jacketFront(kit, colors.inner, colors.accent);
    shoes(kit, colors.shoe, "loafer");
  },
};
