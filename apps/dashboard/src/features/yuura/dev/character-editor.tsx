import { Copy, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import {
  type CharacterDesign,
  defaultCharacterDesign,
  type EyeShape,
  type FaceLayout,
  faceLetters,
  type MouthShape,
  type OutfitName,
  outfitLabels,
  type Part,
  type Vec3,
} from "../character/character-design";
import { STAMP_GRID } from "../character/pixel-character";
import { type GridEdge, PixelGridEditor } from "./pixel-grid-editor";

/** 编辑器的每次修改都基于最新的造型算出新造型，连续拖动画格子时不会丢掉中间的修改。 */
export type DesignChange = (change: (design: CharacterDesign) => CharacterDesign) => void;

const tabs = ["颜色", "像素画", "部件", "姿势"] as const;
type Tab = (typeof tabs)[number];

const bodyColorLabels: Record<string, string> = {
  hair: "头发",
  tailHair: "马尾、发缝",
  skin: "皮肤",
  legSkin: "腿",
  pearl: "白（帽子、发夹）",
  ribbon: "马尾丝带",
  clip: "发夹",
  lash: "睫毛",
  pupilDark: "瞳孔深",
  pupil: "瞳孔",
  pupilLight: "瞳孔亮",
  highlight: "高光",
  blush: "腮红",
  lip: "嘴线",
  mouth: "嘴里",
};
const outfitColorLabels: Record<OutfitName, Record<string, string>> = {
  uniform: {
    sweater: "毛衣",
    rib: "罗纹",
    collar: "领口和领片",
    knot: "胸前丝带",
    skirt: "裙子",
    skirtBand: "裙子白边",
    gold: "领片金边",
    shoe: "鞋",
  },
  lolita: {
    dress: "裙子和上身",
    accent: "蝴蝶结、丝带和领片边",
    trim: "翻领和蕾丝边",
    shoe: "鞋",
  },
};

/**
 * 编辑器按名字读写颜色和部件：身体一张表，当前这套衣服一张表。
 * 各套衣服的字段不同，这里统一当成按名字索引的表来读写。
 */
type Scope = "body" | "outfit";
type Table = { colors: Record<string, string>; parts: Record<string, Part> };
function tableOf(design: CharacterDesign, scope: Scope, outfit: OutfitName): Table {
  return scope === "body" ? design : design.outfits[outfit];
}
function withTable(
  design: CharacterDesign,
  scope: Scope,
  outfit: OutfitName,
  table: Table,
): CharacterDesign {
  if (scope === "body") {
    return { ...design, colors: table.colors, parts: table.parts } as CharacterDesign;
  }
  return { ...design, outfits: { ...design.outfits, [outfit]: table } } as CharacterDesign;
}

const brushLabels: Record<string, string> = {
  ".": "透明",
  k: "睫毛",
  d: "瞳孔深",
  p: "瞳孔",
  l: "瞳孔亮",
  w: "高光",
  b: "腮红",
  q: "嘴线",
  o: "嘴里",
};

type View = "front" | "side";
/** 像素画分页只维护五官小图章（眼睛和嘴的正面/侧面），刘海、手和胸前蝴蝶结均为 3D 部件。 */
type ArtTarget =
  | { kind: "eyes"; shape: EyeShape; view: View }
  | { kind: "mouths"; shape: MouthShape; view: View };
const viewLabels: Record<View, string> = { front: "正面", side: "侧面" };
const eyeLabels: Record<EyeShape, string> = {
  open: "睁眼",
  closed: "闭眼",
  happy: "开心",
  shy: "害羞",
  surprised: "惊讶",
  droop: "下垂",
  sharp: "上挑",
  sleepy: "半睁",
  narrow: "细眼",
  dull: "失神",
  hollow: "空洞",
};
const mouthLabels: Record<MouthShape, string> = {
  line: "平嘴",
  smile: "微笑",
  open: "张嘴",
  laugh: "大笑",
  frown: "撇嘴",
};
const views: View[] = ["front", "side"];
const artTargets: { group: string; label: string; target: ArtTarget }[] = [
  ...(Object.keys(eyeLabels) as EyeShape[]).flatMap((shape) =>
    views.map((view) => ({
      group: "眼睛",
      label: `${eyeLabels[shape]} · ${viewLabels[view]}`,
      target: { kind: "eyes", shape, view } as const,
    })),
  ),
  ...(Object.keys(mouthLabels) as MouthShape[]).flatMap((shape) =>
    views.map((view) => ({
      group: "嘴",
      label: `${mouthLabels[shape]} · ${viewLabels[view]}`,
      target: { kind: "mouths", shape, view } as const,
    })),
  ),
];
const artGroups = ["眼睛", "嘴"];

function rowsOf(design: CharacterDesign, target: ArtTarget) {
  return target.kind === "eyes"
    ? design.eyes[target.shape][target.view]
    : design.mouths[target.shape][target.view];
}

function withRows(design: CharacterDesign, target: ArtTarget, rows: string[]): CharacterDesign {
  if (target.kind === "eyes") {
    const eye = { ...design.eyes[target.shape], [target.view]: rows };
    return { ...design, eyes: { ...design.eyes, [target.shape]: eye } };
  }
  const mouth = { ...design.mouths[target.shape], [target.view]: rows };
  return { ...design, mouths: { ...design.mouths, [target.shape]: mouth } };
}

/** 眼睛图章留出左右 1 格和底部 1 行给腮红，画布最多扩到不超过 STAMP_GRID。 */
const MAX_EYE_WIDTH = STAMP_GRID - 2;
const MAX_EYE_HEIGHT = STAMP_GRID - 1;

/** 在画布的一边加（delta 为 1，补透明格）或删（delta 为 -1）一行或一列。 */
function resizeRows(rows: string[], edge: GridEdge, delta: 1 | -1) {
  const width = rows[0].length;
  if (edge === "top") {
    return delta > 0 ? [".".repeat(width), ...rows] : rows.slice(1);
  }
  if (edge === "bottom") {
    return delta > 0 ? [...rows, ".".repeat(width)] : rows.slice(0, -1);
  }
  if (edge === "left") {
    return rows.map((line) => (delta > 0 ? `.${line}` : line.slice(1)));
  }
  return rows.map((line) => (delta > 0 ? `${line}.` : line.slice(0, -1)));
}

/** 这张图能不能在这一边加减一行（列）：至少留 1 格，且不超过五官图章贴图上限。 */
function canResize(design: CharacterDesign, target: ArtTarget, edge: GridEdge, delta: 1 | -1) {
  const rows = rowsOf(design, target);
  const vertical = edge === "top" || edge === "bottom";
  const length = vertical ? rows.length : rows[0].length;
  const max = target.kind === "eyes" ? (vertical ? MAX_EYE_HEIGHT : MAX_EYE_WIDTH) : STAMP_GRID;
  return length + delta >= 1 && length + delta <= max;
}

/** 五官图章可用的笔刷：. 是透明格（露出脸部肤色）。 */
function brushesOf(design: CharacterDesign) {
  return Object.entries(faceLetters).map(([letter, name]) => ({
    letter,
    label: brushLabels[letter],
    color: letter === "." ? "transparent" : design.colors[name],
  }));
}

/** 每张图下面的说明。 */
const artNotes: Record<ArtTarget["kind"], string> = {
  eyes: "眼睛按 3D 表面锚点随头 360° 转动，按朝向自动在正面/侧面图章间切换；腮红自动画在眼睛下方。透明格露出脸部肤色。",
  mouths: "嘴按 3D 表面锚点随头 360° 转动，按朝向自动在正面/侧面图章间切换；透明格露出脸部肤色。",
};

/** 3D 脸表面五官锚点摆放滑杆。 */
const faceLayoutSliders: {
  key: keyof FaceLayout;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}[] = [
  { key: "eyeY", label: "眼睛高度", min: -0.1, max: 0.14, step: 0.004, unit: "" },
  { key: "eyeYaw", label: "眼距展开角", min: 18, max: 46, step: 1, unit: "°" },
  { key: "mouthY", label: "嘴高度", min: -0.22, max: 0.02, step: 0.004, unit: "" },
];

type PartField = keyof Part;
const allFields: PartField[] = ["position", "size", "rotation"];
type PartInfo = { key: string; label: string; fields: PartField[]; size: string; note?: string };
/** 部件分页的清单。fields 是这个部件用得到的几项，size 是尺寸那一项在这个部件上的含义。 */
const bodyPartGroups: { title: string; parts: PartInfo[] }[] = [
  {
    title: "头",
    parts: [
      {
        key: "head",
        label: "头部整体",
        fields: allFields,
        size: "缩放",
        note: "头、头发、帽子、马尾一起移动和缩放。",
      },
      { key: "face", label: "脸（头部椭球）", fields: ["position", "size"], size: "半径" },
      { key: "hairShell", label: "头发外壳", fields: allFields, size: "半径" },
      { key: "bangs", label: "3D 刘海", fields: allFields, size: "缩放" },
      { key: "nape", label: "后脑短发", fields: allFields, size: "半径" },
      { key: "sideLock", label: "鬓发", fields: allFields, size: "缩放", note: "左右镜像。" },
      { key: "clip", label: "发夹", fields: allFields, size: "缩放" },
      { key: "hat", label: "贝雷帽", fields: allFields, size: "缩放" },
    ],
  },
  {
    title: "马尾",
    parts: [
      {
        key: "tail",
        label: "马尾",
        fields: allFields,
        size: "缩放（y 是长度）",
        note: "位置是系结点，旋转 z 是往里收拢的角度。左右镜像。",
      },
      { key: "ribbonBow", label: "丝带结", fields: allFields, size: "缩放", note: "左右镜像。" },
      {
        key: "ribbonStrip",
        label: "丝带垂条",
        fields: allFields,
        size: "缩放",
        note: "左右镜像。",
      },
    ],
  },
  {
    title: "手脚",
    parts: [
      {
        key: "hand",
        label: "手",
        fields: ["size"],
        size: "半径",
        note: "手是一个小球，位置由动作决定，待机位置在「姿势」分页。",
      },
      {
        key: "hip",
        label: "胯（腿的转轴）",
        fields: ["position"],
        size: "",
        note: "左右镜像，平时藏在裙子里。",
      },
      { key: "leg", label: "腿", fields: allFields, size: "半径", note: "相对胯。" },
    ],
  },
];
const outfitParts: Record<OutfitName, PartInfo[]> = {
  uniform: [
    { key: "skirt", label: "百褶裙（含白边）", fields: allFields, size: "缩放" },
    { key: "sweater", label: "毛衣（含罗纹）", fields: allFields, size: "缩放" },
    { key: "collar", label: "领口", fields: allFields, size: "半径" },
    {
      key: "chest",
      label: "胸前丝带",
      fields: allFields,
      size: "缩放",
      note: "紧贴 V 领尖端垂下的两条细丝带（上身空间）。",
    },
    { key: "collarFlap", label: "背后领片", fields: allFields, size: "长宽高" },
    { key: "collarTrim", label: "领片金边", fields: allFields, size: "长宽高" },
    { key: "shoe", label: "鞋", fields: allFields, size: "长宽高", note: "相对胯，左右镜像。" },
  ],
  lolita: [
    {
      key: "dress",
      label: "蓬蓬裙",
      fields: allFields,
      size: "缩放",
      note: "裙子上的竖褶是建模时加的，换主色时褶皱阴影跟着变。",
    },
    { key: "bodice", label: "上身", fields: allFields, size: "缩放" },
    {
      key: "chest",
      label: "胸前蝴蝶结",
      fields: allFields,
      size: "缩放",
      note: "紧贴胸口的 3D 蝴蝶结与垂带（上身空间）。",
    },
    { key: "collar", label: "领口", fields: allFields, size: "半径" },
    { key: "collarFlap", label: "背后领片", fields: allFields, size: "长宽高" },
    { key: "collarTrim", label: "领片水蓝边", fields: allFields, size: "长宽高" },
    { key: "shoe", label: "鞋", fields: allFields, size: "半径", note: "相对胯，左右镜像。" },
  ],
};
const fieldLabels: Record<PartField, string> = {
  position: "位置",
  size: "尺寸",
  rotation: "旋转（度）",
};

/** 去掉滑杆和输入框带来的浮点尾数，复制出来的 JSON 干净。 */
function tidy(value: number) {
  return Math.round(value * 10000) / 10000;
}

/**
 * 一组 x、y、z 数值：滑杆在默认值附近粗调，输入框精确输入（可以超出滑杆范围）。
 * initial 是代码里的默认值，滑杆范围围绕它，编辑过程中范围不会跟着漂移。
 */
function VectorField({
  label,
  value,
  initial,
  kind,
  onChange,
}: {
  label: string;
  value: Vec3;
  initial: Vec3;
  kind: PartField;
  onChange: (value: Vec3) => void;
}) {
  const step = kind === "rotation" ? 1 : 0.005;
  return (
    <fieldset className="grid gap-1">
      <legend className="mb-1 text-xs text-[#786c60]">{label}</legend>
      {(["x", "y", "z"] as const).map((axis, index) => {
        const base = initial[index];
        const [min, max] =
          kind === "position"
            ? [base - 0.3, base + 0.3]
            : kind === "rotation"
              ? [base - 45, base + 45]
              : [0, Math.max(base * 2, base + 0.1)];
        const set = (next: number) => {
          const updated: [number, number, number] = [...value];
          updated[index] = tidy(next);
          onChange(updated);
        };
        return (
          <div key={axis} className="grid grid-cols-[1rem_1fr_4.5rem] items-center gap-2">
            <span className="font-mono text-xs text-[#786c60]">{axis}</span>
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={value[index]}
              className="h-4 w-full cursor-pointer accent-[#876950]"
              onChange={(event) => set(event.target.valueAsNumber)}
            />
            <input
              type="number"
              step={step}
              value={value[index]}
              className="rounded border border-[#d6cebf] bg-white px-1 py-0.5 text-right font-mono text-xs tabular-nums"
              onChange={(event) => {
                // 输入框清空或只输入了负号时还不是数字，等输入完整再更新。
                if (!Number.isNaN(event.target.valueAsNumber)) {
                  set(event.target.valueAsNumber);
                }
              }}
            />
          </div>
        );
      })}
    </fieldset>
  );
}

/**
 * 草稿和代码里默认造型不同的部分，层级结构不变，没有不同时为 undefined。
 * 对象逐个字段往下比；数组（像素画的一张图、位置、尺寸）只要有一处不同就整个保留，写回时看得到全貌。
 */
function changesFrom(draft: unknown, base: unknown): unknown {
  const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);
  if (isObject(draft) && isObject(base)) {
    const changed = Object.entries(draft)
      .map(([key, value]) => [key, changesFrom(value, base[key])] as const)
      .filter(([, value]) => value !== undefined);
    return changed.length > 0 ? Object.fromEntries(changed) : undefined;
  }
  return JSON.stringify(draft) === JSON.stringify(base) ? undefined : draft;
}

/**
 * 像素店员的造型编辑面板：颜色、脸部像素、部件摆放、待机手位。
 * 改动实时作用到预览里的角色；调满意后点「复制改动」，只复制和代码默认值不同的部分，发给开发者写回 character-design.ts。
 */
export function CharacterEditor({
  design,
  outfit,
  onChange,
  onOutfitChange,
  onReset,
}: {
  design: CharacterDesign;
  outfit: OutfitName;
  onChange: DesignChange;
  onOutfitChange: (outfit: OutfitName) => void;
  onReset: () => void;
}) {
  const [tab, setTab] = useState<Tab>("颜色");
  const [artTarget, setArtTarget] = useState(0);
  const [brush, setBrush] = useState("k");
  // 选中的部件写成「范围:名字」，比如 body:head、outfit:skirt。
  const [partId, setPartId] = useState("body:head");
  const [copied, setCopied] = useState(false);
  const changes = changesFrom(design, defaultCharacterDesign);
  const edited = changes !== undefined;

  const { target } = artTargets[artTarget];
  const brushes = brushesOf(design);
  const [partScope, partKey] = partId.split(":") as [Scope, string];
  const partInfo = (
    partScope === "body" ? bodyPartGroups.flatMap((group) => group.parts) : outfitParts[outfit]
  ).find(({ key }) => key === partKey)!;
  const colorSections: [Scope, string, Record<string, string>][] = [
    ["body", "身体", bodyColorLabels],
    ["outfit", outfitLabels[outfit], outfitColorLabels[outfit]],
  ];

  return (
    <section className="grid content-start gap-4 rounded-2xl border border-[#d6cebf] bg-[#fcf9f2] p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <SlidersHorizontal size={17} />
          造型
          <span className="text-xs font-normal text-[#94877a]">
            {edited ? "草稿未写回" : "与代码一致"}
          </span>
        </h2>
        <div className="flex gap-3 text-xs text-[#78685b]">
          <button
            type="button"
            disabled={!edited}
            className="flex items-center gap-1 hover:text-[#44342d] disabled:opacity-40 disabled:hover:text-[#78685b]"
            onClick={async () => {
              await navigator.clipboard.writeText(JSON.stringify(changes, null, 2));
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            }}
          >
            <Copy size={13} />
            {copied ? "已复制" : edited ? "复制改动" : "无改动"}
          </button>
          <button
            type="button"
            className="flex items-center gap-1 hover:text-[#44342d]"
            onClick={() => {
              if (window.confirm("放弃草稿，回到代码里的默认造型？")) {
                onReset();
              }
            }}
          >
            <RotateCcw size={13} />
            重置
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 text-sm">
        <span className="text-xs text-[#786c60]">衣服</span>
        {(Object.keys(outfitLabels) as OutfitName[]).map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={outfit === name}
            className={`rounded-md px-2.5 py-1 ${outfit === name ? "bg-[#51453f] text-[#fff9ee]" : "text-[#645a4e] hover:bg-[#e9e1d4]"}`}
            onClick={() => {
              onOutfitChange(name);
              // 两套衣服的部件不同，换衣服时部件分页回到身体的第一个部件。
              if (partScope === "outfit") {
                setPartId("body:head");
              }
            }}
          >
            {outfitLabels[name]}
          </button>
        ))}
      </div>

      <div className="flex gap-1 rounded-lg bg-[#efe8dc] p-1 text-sm">
        {tabs.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={tab === name}
            className={`flex-1 rounded-md py-1 ${tab === name ? "bg-[#51453f] text-[#fff9ee]" : "text-[#645a4e] hover:bg-[#e2d9ca]"}`}
            onClick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </div>

      {tab === "颜色" &&
        colorSections.map(([scope, title, labels]) => (
          <div key={scope} className="grid gap-2 text-sm">
            <h3 className="text-xs text-[#786c60]">{title}</h3>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              {Object.entries(labels).map(([name, label]) => (
                <label key={name} className="flex items-center gap-2">
                  <input
                    type="color"
                    value={tableOf(design, scope, outfit).colors[name]}
                    className="h-6 w-7 shrink-0 cursor-pointer rounded border border-[#cfc6b8] bg-transparent"
                    onChange={(event) => {
                      const color = event.target.value;
                      onChange((current) => {
                        const table = tableOf(current, scope, outfit);
                        return withTable(current, scope, outfit, {
                          ...table,
                          colors: { ...table.colors, [name]: color },
                        });
                      });
                    }}
                  />
                  <span className="text-xs">{label}</span>
                </label>
              ))}
            </div>
          </div>
        ))}

      {tab === "像素画" && (
        <div className="grid gap-3 text-sm">
          <select
            value={artTarget}
            className="rounded-md border border-[#d6cebf] bg-white px-2 py-1"
            onChange={(event) => {
              setArtTarget(Number(event.target.value));
            }}
          >
            {artGroups.map((group) => (
              <optgroup key={group} label={group}>
                {artTargets.map((item, index) =>
                  item.group === group ? (
                    <option key={item.label} value={index}>
                      {item.label}
                    </option>
                  ) : null,
                )}
              </optgroup>
            ))}
          </select>
          <div className="flex flex-wrap gap-1">
            {brushes.map(({ letter, label, color }) => (
              <button
                key={letter}
                type="button"
                aria-pressed={brush === letter}
                className={`flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs ${brush === letter ? "border-[#51453f] bg-[#efe8dc]" : "border-transparent hover:bg-[#efe8dc]"}`}
                onClick={() => setBrush(letter)}
              >
                <span
                  className="size-3 rounded-sm border border-black/10"
                  style={{ background: color }}
                />
                {label}
              </button>
            ))}
          </div>
          <PixelGridEditor
            rows={rowsOf(design, target)}
            colorOf={(letter) => brushes.find((item) => item.letter === letter)!.color}
            transparent={true}
            resize={{
              can: (edge, delta) => canResize(design, target, edge, delta),
              apply: (edge, delta) =>
                onChange((current) =>
                  withRows(current, target, resizeRows([...rowsOf(current, target)], edge, delta)),
                ),
            }}
            onPaint={(row, column) =>
              onChange((current) => {
                const rows = rowsOf(current, target);
                if (rows[row][column] === brush) {
                  return current;
                }
                const line = rows[row];
                const next = rows.map((text, index) =>
                  index === row ? line.slice(0, column) + brush + line.slice(column + 1) : text,
                );
                return withRows(current, target, next);
              })
            }
          />
          <p className="text-xs text-[#94877a]">{artNotes[target.kind]}</p>
          <div className="grid gap-2 border-t border-[#e4dccf] pt-3">
            {faceLayoutSliders.map(({ key, label, min, max, step, unit }) => (
              <label key={key} className="grid grid-cols-[5.5rem_1fr_3rem] items-center gap-2">
                <span className="text-xs">{label}</span>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={design.face[key]}
                  className="h-4 w-full cursor-pointer accent-[#876950]"
                  onChange={(event) => {
                    const value = tidy(event.target.valueAsNumber);
                    onChange((current) => ({
                      ...current,
                      face: { ...current.face, [key]: value },
                    }));
                  }}
                />
                <output className="text-right font-mono text-xs tabular-nums text-[#786c60]">
                  {design.face[key]}
                  {unit}
                </output>
              </label>
            ))}
          </div>
        </div>
      )}

      {tab === "部件" && (
        <div className="grid gap-3 text-sm">
          <select
            value={partId}
            className="rounded-md border border-[#d6cebf] bg-white px-2 py-1"
            onChange={(event) => setPartId(event.target.value)}
          >
            {bodyPartGroups.map((group) => (
              <optgroup key={group.title} label={`身体 · ${group.title}`}>
                {group.parts.map(({ key, label }) => (
                  <option key={key} value={`body:${key}`}>
                    {label}
                  </option>
                ))}
              </optgroup>
            ))}
            <optgroup label={outfitLabels[outfit]}>
              {outfitParts[outfit].map(({ key, label }) => (
                <option key={key} value={`outfit:${key}`}>
                  {label}
                </option>
              ))}
            </optgroup>
          </select>
          {partInfo.note && <p className="text-xs text-[#94877a]">{partInfo.note}</p>}
          {partInfo.fields.map((field) => (
            <VectorField
              key={`${partId}-${field}`}
              label={
                field === "size" ? `${fieldLabels.size}：${partInfo.size}` : fieldLabels[field]
              }
              value={tableOf(design, partScope, outfit).parts[partKey][field]}
              initial={tableOf(defaultCharacterDesign, partScope, outfit).parts[partKey][field]}
              kind={field}
              onChange={(value) =>
                onChange((current) => {
                  const table = tableOf(current, partScope, outfit);
                  return withTable(current, partScope, outfit, {
                    ...table,
                    parts: {
                      ...table.parts,
                      [partKey]: { ...table.parts[partKey], [field]: value },
                    },
                  });
                })
              }
            />
          ))}
          <p className="text-xs text-[#94877a]">
            位置相对上一级（头上的部件相对头部中心，身体的部件以脚底为原点），+X 是画面右边，+Z
            朝前。左右对称的部件填画面右边那一个。
          </p>
        </div>
      )}

      {tab === "姿势" && (
        <div className="grid gap-3 text-sm">
          <VectorField
            label={`待机手位（${outfitLabels[outfit]}）`}
            value={design.outfits[outfit].restHand}
            initial={defaultCharacterDesign.outfits[outfit].restHand}
            kind="position"
            onChange={(value) =>
              onChange((current) => ({
                ...current,
                outfits: {
                  ...current.outfits,
                  [outfit]: { ...current.outfits[outfit], restHand: value },
                },
              }))
            }
          />
          <p className="text-xs text-[#94877a]">
            当前这套衣服站着时画面右边那只手的位置，另一只镜像；两套裙子形状不同，各自一份。挥手、说话、上饮品等动作都从这里出发，做完回到这里。
          </p>
        </div>
      )}
    </section>
  );
}
