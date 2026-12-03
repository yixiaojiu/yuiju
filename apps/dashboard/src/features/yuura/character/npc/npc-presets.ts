/**
 * 薄暮咖啡 NPC 造型配方（定稿 10 位）：
 * 1 位常驻大姐姐店长 + 9 位覆盖不同时段与羽浦小镇生态的客人。
 * 整体延续 1.8 头身比例与低饱和复古喫茶店色系，五官降噪以突出主角悠乃。
 * 每位 NPC 一个文件（presets/），在 build 里从头到脚搭出自己的发型、头饰与服装。
 */

import type { NpcKit } from "./npc-character";
import { elderCap } from "./presets/elder-cap";
import { elderVest } from "./presets/elder-vest";
import { managerBob } from "./presets/manager-bob";
import { studentBob } from "./presets/student-bob";
import { studentBun } from "./presets/student-bun";
import { travelerBeret } from "./presets/traveler-beret";
import { travelerBucket } from "./presets/traveler-bucket";
import { travelerHoodie } from "./presets/traveler-hoodie";
import { workerOl } from "./presets/worker-ol";
import { workerTrench } from "./presets/worker-trench";

export type NpcCategoryId = "manager" | "student" | "elder" | "worker" | "traveler";

export type NpcCategory = {
  id: NpcCategoryId;
  label: string;
  summary: string;
};

export const npcCategories: readonly NpcCategory[] = [
  {
    id: "manager",
    label: "大姐姐店长",
    summary: "悠乃不在时常驻营业的薄暮咖啡店主，温柔知性、复古喫茶店气质。",
  },
  {
    id: "student",
    label: "高校女生",
    summary: "星见丘高校同龄常客，深色/素雅学院风，与悠乃的明快暖色形成对比。",
  },
  {
    id: "elder",
    label: "町镇老爷爷",
    summary: "羽浦街坊退休老常客，银白发辨识度高，衬托老喫茶店的温情氛围。",
  },
  {
    id: "worker",
    label: "上班族",
    summary: "商业区午休或傍晚来放松的安静工作客，沉稳利落的职场中性剪影。",
  },
  {
    id: "traveler",
    label: "海岸旅人",
    summary: "乘羽浦站小列车前往月汐海岸的访客与写生画师，带帽/围巾/背包等旅行标志物。",
  },
];

export type NpcBodyBuild = "feminine" | "slim" | "classic" | "broad";
export type NpcEyeStyle = "dot" | "soft" | "smile" | "calm";
export type NpcMouthStyle = "none" | "tiny" | "smile";
export type NpcHandPose = "front" | "side";

export type NpcPresetId =
  | "manager_bob"
  | "student_bob"
  | "student_bun"
  | "elder_vest"
  | "elder_cap"
  | "worker_trench"
  | "worker_ol"
  | "traveler_bucket"
  | "traveler_beret"
  | "traveler_hoodie";

export type NpcPreset = {
  id: NpcPresetId;
  category: NpcCategoryId;
  name: string;
  shortLabel: string;
  tagline: string;
  /** 相对悠乃（1.0）的微幅整体缩放，用于表达轻微的成年身高差。 */
  scale: number;
  bodyBuild: NpcBodyBuild;
  handPose: NpcHandPose;
  eyes: NpcEyeStyle;
  mouth: NpcMouthStyle;
  blush: number;
  colors: {
    skin: string;
    hair: string;
    hairShade: string;
    eyeDark: string;
    eyeMid: string;
    blush: string;
    mouth: string;
    top: string;
    inner: string;
    bottom: string;
    accent: string;
    headgear: string;
    shoe: string;
  };
  /** 搭这个 NPC 的发型、胡子、眼镜、头饰与服装（脸和手由 createNpcCharacter 统一搭）。 */
  build(kit: NpcKit): void;
};

export const npcPresets: readonly NpcPreset[] = [
  // 1. 温柔知性的大姐姐店长
  managerBob,
  // 2. 星见丘高校女生（2 位）
  studentBob,
  studentBun,
  // 3. 町镇老爷爷（2 位）
  elderVest,
  elderCap,
  // 4. 上班族 / 自由职业者（2 位）
  workerTrench,
  workerOl,
  // 5. 月汐海岸旅人 / 写生画师（3 位）
  travelerBucket,
  travelerBeret,
  travelerHoodie,
];

export const npcPresetMap: Record<NpcPresetId, NpcPreset> = Object.fromEntries(
  npcPresets.map((preset) => [preset.id, preset]),
) as Record<NpcPresetId, NpcPreset>;
