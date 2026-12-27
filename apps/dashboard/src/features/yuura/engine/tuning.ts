import { Color } from "three";

/**
 * 光影喫茶店的调光参数：灯光、画面后处理、渲染方式、角色受光。
 * 一天里几个时刻各有一套参数（LIT_TIMELINE），中间的时刻按前后两套平滑过渡。
 * 调光面板在当前时刻的参数上实时修改，调满意后把数值写回对应的时刻。
 */

/** 色调映射：neutral 几乎不改变浅色，角色的奶黄、浅蓝不会发灰；aces 对比更强但会压暗、去饱和。 */
export type ToneMappingName = "neutral" | "aces" | "agx";

/** full：整个画面按屏幕分辨率渲染；pixel：场景和光影按像素网格渲染再放大，泛光和调色仍是全分辨率。 */
export type RenderMode = "full" | "pixel";

export type LitTuning = {
  /** 店外空白处的颜色，就是当时的天色。 */
  background: string;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  windowLightColor: string;
  windowLightIntensity: number;
  /** 窗光离地平线的高度角（度）：越低光柱越长、照得越深。 */
  sunElevation: number;
  /** 窗光的水平偏转（度）：0 是垂直照进左墙的窗，正数偏向店门前方（+Z）。 */
  sunAzimuth: number;
  windowBackdropColor: string;
  windowBackdropIntensity: number;
  shaftColor: string;
  shaftStrength: number;
  /** 吧台主光、小桌吊灯和各处暖色补光共用的强度。 */
  pendantIntensity: number;
  coneStrength: number;
  /** 阴影边缘的模糊半径，0 是硬边。 */
  shadowSoftness: number;
  /** 空中浮尘的亮度，0 关掉。 */
  dustStrength: number;
  exposure: number;
  toneMapping: ToneMappingName;
  bloomStrength: number;
  bloomRadius: number;
  /** 亮度超过它的像素才发光晕。 */
  bloomThreshold: number;
  saturation: number;
  vignette: number;
  renderMode: RenderMode;
  /** 角色受到场景灯光的整体倍率，1 和家具受光一致。 */
  characterLightStrength: number;
  /** 店里亮着灯时角色受光的下限，防止在暗处黑成一团。 */
  characterMinLight: number;
  /** 灯全灭时角色受光的下限：均匀的夜色底光，五官和轮廓在黑暗里仍然完整。灯逐盏熄灭时从上面的下限过渡到它。 */
  characterNightLight: string;
  /** 角色受光的上限，防止浅色衣服在灯旁被照得发白、发光晕。 */
  characterMaxLight: number;
  /** 角色明暗分几档：0 平滑过渡，2–4 是分档的卡通明暗。 */
  characterBands: number;
  /** 角色脚下落地阴影的浓度，0 关掉。 */
  characterContactShadow: number;
};

const common = {
  shadowSoftness: 2.4,
  dustStrength: 0.18,
  toneMapping: "neutral",
  bloomStrength: 0.2,
  bloomRadius: 0.42,
  bloomThreshold: 1.2,
  saturation: 1.06,
  vignette: 0.36,
  renderMode: "pixel",
  characterLightStrength: 1,
  characterMinLight: 0.35,
  characterNightLight: "#414b70",
  characterMaxLight: 1.15,
  characterBands: 3,
  characterContactShadow: 0.6,
} as const;

/** 打烊后到拂晓前：灯灭了，月光照着，看得清店里的轮廓。 */
const moonlit: LitTuning = {
  ...common,
  background: "#0d1326",
  hemiSky: "#4a5c94",
  hemiGround: "#1e1c2a",
  hemiIntensity: 2.6,
  ambientColor: "#2c3658",
  ambientIntensity: 2,
  windowLightColor: "#7f98d8",
  windowLightIntensity: 2.4,
  sunElevation: 40,
  sunAzimuth: 0,
  windowBackdropColor: "#27314f",
  windowBackdropIntensity: 0.45,
  shaftColor: "#6a80bd",
  shaftStrength: 0.03,
  pendantIntensity: 1.6,
  coneStrength: 0.09,
  exposure: 1.02,
};

/** 一天里的关键时刻（按 hour 升序，0~24 时），每个时刻一套完整的调光参数。 */
export const LIT_TIMELINE: readonly { hour: number; label: string; tuning: LitTuning }[] = [
  {
    hour: 0,
    label: "深夜",
    tuning: moonlit,
  },
  {
    hour: 5.5,
    label: "拂晓",
    tuning: {
      ...common,
      background: "#1a2130",
      hemiSky: "#3e4c7a",
      hemiGround: "#2a1d16",
      hemiIntensity: 1.7,
      ambientColor: "#22263c",
      ambientIntensity: 1.3,
      windowLightColor: "#8a9fd8",
      windowLightIntensity: 0.8,
      sunElevation: 30,
      sunAzimuth: -30,
      windowBackdropColor: "#5a6c9e",
      windowBackdropIntensity: 0.7,
      shaftColor: "#93a8de",
      shaftStrength: 0.04,
      pendantIntensity: 1.5,
      coneStrength: 0.08,
      exposure: 1.0,
    },
  },
  {
    hour: 8,
    label: "清晨",
    tuning: {
      ...common,
      background: "#475461",
      hemiSky: "#6a7aa6",
      hemiGround: "#33251b",
      hemiIntensity: 0.62,
      ambientColor: "#30364e",
      ambientIntensity: 0.4,
      windowLightColor: "#d4e2ff",
      windowLightIntensity: 2.6,
      sunElevation: 50,
      sunAzimuth: -40,
      windowBackdropColor: "#e4ecf8",
      windowBackdropIntensity: 1.15,
      shaftColor: "#dce8ff",
      shaftStrength: 0.1,
      pendantIntensity: 0.9,
      coneStrength: 0.06,
      exposure: 0.96,
    },
  },
  {
    hour: 12,
    label: "正午",
    tuning: {
      ...common,
      background: "#58697a",
      hemiSky: "#62729c",
      hemiGround: "#38271b",
      hemiIntensity: 0.72,
      ambientColor: "#33384f",
      ambientIntensity: 0.46,
      windowLightColor: "#fff0d2",
      windowLightIntensity: 5.2,
      sunElevation: 62,
      sunAzimuth: -20,
      windowBackdropColor: "#fff4de",
      windowBackdropIntensity: 1.4,
      shaftColor: "#ffe6b8",
      shaftStrength: 0.18,
      pendantIntensity: 0.8,
      coneStrength: 0.05,
      exposure: 0.98,
    },
  },
  {
    hour: 15,
    label: "午后",
    tuning: {
      ...common,
      background: "#625f62",
      hemiSky: "#52628a",
      hemiGround: "#332219",
      hemiIntensity: 0.36,
      ambientColor: "#2e3348",
      ambientIntensity: 0.24,
      windowLightColor: "#ffcb7d",
      windowLightIntensity: 3.2,
      sunElevation: 37,
      sunAzimuth: -3,
      windowBackdropColor: "#ffe2a6",
      windowBackdropIntensity: 1.25,
      shaftColor: "#ffd48c",
      shaftStrength: 0.14,
      pendantIntensity: 1.15,
      coneStrength: 0.06,
      exposure: 0.96,
    },
  },
  {
    hour: 17,
    label: "夕阳",
    tuning: {
      ...common,
      background: "#6b4b3f",
      hemiSky: "#5c5880",
      hemiGround: "#3a2216",
      hemiIntensity: 0.32,
      ambientColor: "#2e2a42",
      ambientIntensity: 0.22,
      windowLightColor: "#ff9a52",
      windowLightIntensity: 3.8,
      sunElevation: 20,
      sunAzimuth: 12,
      windowBackdropColor: "#ffbf78",
      windowBackdropIntensity: 1.45,
      shaftColor: "#ffa45c",
      shaftStrength: 0.2,
      pendantIntensity: 1.3,
      coneStrength: 0.07,
      exposure: 0.98,
    },
  },
  {
    hour: 18.5,
    label: "暮色",
    tuning: {
      ...common,
      background: "#2f3246",
      hemiSky: "#4d619c",
      hemiGround: "#3b2214",
      hemiIntensity: 0.3,
      ambientColor: "#25263d",
      ambientIntensity: 0.2,
      windowLightColor: "#86abff",
      windowLightIntensity: 2.2,
      sunElevation: 37,
      sunAzimuth: -3,
      windowBackdropColor: "#9cbcff",
      windowBackdropIntensity: 1.35,
      shaftColor: "#8ab0ff",
      shaftStrength: 0.12,
      pendantIntensity: 1.55,
      coneStrength: 0.08,
      exposure: 1.0,
    },
  },
  {
    hour: 21,
    label: "夜晚",
    tuning: {
      ...common,
      background: "#0b0e1e",
      hemiSky: "#323d64",
      hemiGround: "#2c1a12",
      hemiIntensity: 0.16,
      ambientColor: "#1f2236",
      ambientIntensity: 0.12,
      windowLightColor: "#6377b0",
      windowLightIntensity: 0.6,
      sunElevation: 40,
      sunAzimuth: 0,
      windowBackdropColor: "#303c62",
      windowBackdropIntensity: 0.6,
      shaftColor: "#7489c4",
      shaftStrength: 0.04,
      pendantIntensity: 1.6,
      coneStrength: 0.09,
      exposure: 1.0,
    },
  },
  { hour: 22, label: "入夜", tuning: moonlit },
];

/**
 * 某一时刻（0~24 时）的调光参数：在前后两个关键时刻之间平滑过渡，深夜之后接回 0 时。
 * 数值和颜色按比例混合；色调映射、渲染方式这类选项取前一个时刻的。
 */
export function tuningAtHour(hour: number): LitTuning {
  const nextIndex = LIT_TIMELINE.findIndex((key) => key.hour > hour);
  const from = LIT_TIMELINE[(nextIndex === -1 ? LIT_TIMELINE.length : nextIndex) - 1];
  const to = nextIndex === -1 ? LIT_TIMELINE[0] : LIT_TIMELINE[nextIndex];
  const span = (to.hour - from.hour + 24) % 24;
  const k = (hour - from.hour) / span;
  const t = k * k * (3 - 2 * k);
  const mixed: Record<string, unknown> = { ...from.tuning };
  for (const key of Object.keys(from.tuning) as (keyof LitTuning)[]) {
    const a = from.tuning[key];
    const b = to.tuning[key];
    if (typeof a === "number" && typeof b === "number") {
      mixed[key] = a + (b - a) * t;
    } else if (typeof a === "string" && typeof b === "string" && a.startsWith("#")) {
      mixed[key] = `#${new Color(a).lerp(new Color(b), t).getHexString()}`;
    }
  }
  return mixed as LitTuning;
}

/** 天气：云量和雨量，都是 0~1。 */
export type LitWeather = { cloud: number; rain: number };

/** 阴天的颜色：保留原来的明暗，色相换成冷灰，amount 是换掉多少。 */
function overcast(color: string, amount: number, brightness = 1) {
  const source = new Color(color);
  const luminance = source.r * 0.2126 + source.g * 0.7152 + source.b * 0.0722;
  const grey = new Color(0.9, 1, 1.18).multiplyScalar(luminance);
  return `#${source.lerp(grey, amount).multiplyScalar(brightness).getHexString()}`;
}

/** 在某一时刻的晴天参数上叠加天气：云挡住直射的窗光和光柱、天色变灰；下雨时更暗、更灰。灯具不受影响。 */
export function withWeather(tuning: LitTuning, { cloud, rain }: LitWeather): LitTuning {
  return {
    ...tuning,
    background: overcast(tuning.background, cloud * 0.9, 1 - 0.15 * cloud - 0.3 * rain),
    hemiSky: overcast(tuning.hemiSky, cloud * 0.6),
    hemiIntensity: tuning.hemiIntensity * (1 + 0.15 * cloud - 0.35 * rain),
    ambientIntensity: tuning.ambientIntensity * (1 + 0.25 * cloud - 0.3 * rain),
    windowLightColor: overcast(tuning.windowLightColor, cloud * 0.9),
    windowLightIntensity: tuning.windowLightIntensity * (1 - 0.88 * cloud),
    windowBackdropColor: overcast(tuning.windowBackdropColor, cloud * 0.9),
    windowBackdropIntensity: tuning.windowBackdropIntensity * (1 - 0.3 * cloud - 0.2 * rain),
    shaftStrength: tuning.shaftStrength * (1 - cloud),
    dustStrength: tuning.dustStrength * (1 - 0.7 * cloud),
    exposure: tuning.exposure * (1 - 0.04 * cloud - 0.06 * rain),
    saturation: tuning.saturation * (1 - 0.12 * cloud - 0.06 * rain),
  };
}
