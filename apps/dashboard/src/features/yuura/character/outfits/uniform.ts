import type { UniformDesign } from "../character-design";
import type { OutfitBuild, OutfitKit } from "../pixel-character";

/** 制服：奶油黄针织毛衣、V 形白色水手领、天蓝细丝带、浅蓝百褶裙、棕色乐福鞋。 */
export function buildUniform(kit: OutfitKit, { colors, parts }: UniformDesign): OutfitBuild {
  const { attach, oval, block, place, sculpt, fixed } = kit;

  // 浅蓝百褶裙：裙长保持到鞋面上方，30° 俯视时裙摆前缘盖住双腿、走路露出乐福鞋；
  // 严格线性直斜的 A 字圆台配合极浅细褶，避免中段外鼓成蓬蓬裙感。
  const skirtFolds = { count: 14, depth: 0.012 };
  const skirt = place(attach(kit.skirt), parts.skirt);
  sculpt(
    skirt,
    colors.skirt,
    [
      [0.13, 0, 0, 0.28, 0.215],
      [0.245, 0, 0, 0.245, 0.193],
      [0.36, 0, 0, 0.21, 0.17],
      [0.41, 0, 0, 0.195, 0.16],
    ],
    undefined,
    skirtFolds,
  );
  // 白边离裙摆约一个像素、贴合直斜裙面与细褶，下面留一行浅蓝裙边。
  sculpt(
    skirt,
    colors.skirtBand,
    [
      [0.156, 0, 0, 0.276, 0.214],
      [0.188, 0, 0, 0.266, 0.208],
    ],
    undefined,
    skirtFolds,
  );

  // 奶油黄毛衣：收成清爽贴合的微直筒轮廓，不再在腰腹外鼓；下端伸进裙腰内避免鞠躬露缝。
  const sweater = place(attach(kit.upper), parts.sweater);
  sculpt(sweater, colors.sweater, [
    [0.32, 0, 0, 0.195, 0.16],
    [0.375, 0, 0, 0.208, 0.17],
    [0.45, 0, 0, 0.205, 0.168],
    [0.53, 0, 0, 0.198, 0.162],
    [0.6, 0, 0, 0.182, 0.15],
    [0.655, 0, 0, 0.148, 0.128],
    [0.695, 0, 0, 0.105, 0.09],
    [0.72, 0, 0, 0.06, 0.05],
  ]);
  // 下摆罗纹薄贴在毛衣下沿并微微收口，靠色差区分层次而不向外鼓胀。
  sculpt(sweater, colors.rib, [
    [0.356, 0, 0, 0.204, 0.167],
    [0.375, 0, 0, 0.212, 0.174],
    [0.394, 0, 0, 0.211, 0.173],
  ]);

  // 白色水手领：颈部一圈柔和领边 + 正面左右向胸口斜收的 V 形翻领 + 背后带金边的方形领片。
  const collar = attach(kit.upper);
  oval(collar, colors.collar, parts.collar, "soft");
  for (const side of [-1, 1]) {
    oval(
      collar,
      colors.collar,
      { position: [0.062, 0.628, 0.125], size: [0.084, 0.032, 0.025], rotation: [-20, 28, 30] },
      "soft",
      side,
    );
  }
  block(collar, colors.gold, parts.collarTrim);
  block(collar, colors.collar, parts.collarFlap);

  // 胸前两条向下的细丝带：去掉横向结耳弱化存在感，只在 V 领尖端留极小中心结并自然垂下两条浅蓝细带。
  const chest = place(attach(kit.upper), parts.chest);
  oval(chest, colors.knot, fixed([0, 0, 0.006], [0.026, 0.022, 0.016]), "soft");
  for (const side of [-1, 1]) {
    sculpt(
      chest,
      colors.knot,
      [
        [-0.118, side * 0.044, 0.012, 0.014, 0.011],
        [-0.065, side * 0.032, 0.009, 0.016, 0.012],
        [-0.01, side * 0.016, 0.004, 0.016, 0.012],
      ],
      "soft",
    );
  }

  // 矮矮的长方形棕色乐福鞋。
  for (const [index, side] of [-1, 1].entries()) {
    block(attach(kit.legs[index]), colors.shoe, parts.shoe, side);
  }

  // 裙子只到鞋面上方，腿和鞋在走路时露出来。
  return { showLegs: true };
}
