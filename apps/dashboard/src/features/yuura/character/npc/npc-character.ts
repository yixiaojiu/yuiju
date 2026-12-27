import {
  BoxGeometry,
  type BufferGeometry,
  Color,
  Group,
  Mesh,
  type Object3D,
  ShaderMaterial,
  SphereGeometry,
} from "three";
import type { Vec3 } from "../character-design";
import { type PixelActionName, pixelActions } from "../pixel-actions";
import { type Folds, PIXEL, type Ring } from "../pixel-character";
import { buildNpcFace, buildVolume, CEL_LIGHT } from "./npc-face";
import { BODY_METRICS, type BodyMetrics, restHand } from "./npc-parts";
import { type NpcEyeStyle, type NpcPreset, type NpcPresetId, npcPresetMap } from "./npc-presets";

const DEG = Math.PI / 180;

/** 大腿根的高度和左右间距：走路和坐下时腿绕这里转。 */
const HIP = { x: 0.082, y: 0.24 } as const;

/** 每个 NPC 的 build 搭造型时拿到的工具：头、身体和两条腿的挂点、配色、体型尺寸，以及三种带两档明暗的几何体。 */
export type NpcKit = {
  head: Group;
  actor: Group;
  /** 左右两条腿（side 为 -1、1），裤腿和鞋挂在上面；坐标和 actor 一致，不用换算到大腿根。 */
  legs: readonly { side: number; leg: Group }[];
  colors: NpcPreset["colors"];
  metrics: BodyMetrics;
  cel(color: string, variant?: "soft"): ShaderMaterial;
  oval(
    parent: Object3D,
    color: string,
    position: Vec3,
    size: Vec3,
    rotation?: Vec3,
    variant?: "soft",
    side?: number,
  ): Mesh;
  block(
    parent: Object3D,
    color: string,
    position: Vec3,
    size: Vec3,
    rotation?: Vec3,
    variant?: "soft",
    side?: number,
  ): Mesh;
  sculpt(
    parent: Object3D,
    color: string,
    rings: readonly Ring[],
    variant?: "soft",
    folds?: Folds,
  ): Mesh;
};

export type NpcCharacter = {
  preset: NpcPreset;
  root: Group;
  setCelShading(enabled: boolean): void;
  /**
   * 摆成某个动作第 t 秒的姿势，动作和悠乃共用。seated 为 true 时两腿向前抬平，坐的高度由摆放角色的一方决定。
   * 五官固定，不跟动作变；手里的道具不画。
   */
  setPose(action: PixelActionName, t: number, seated: boolean): void;
  animate(time: number): void;
  dispose(): void;
};

/**
 * 构建薄暮咖啡 NPC 的纯 3D 三渲二像素模型（自动眨眼，姿势由 setPose 摆）：
 * 复用与悠乃一致的 1.8 头身比例、PIXEL = 0.04 比例尺、3D 表面锚点五官图章与两档明暗。
 * 发型、头饰与服装由每个 NPC 自己的 build 搭建。
 */
export function createNpcCharacter(presetId: NpcPresetId): NpcCharacter {
  const preset = npcPresetMap[presetId];

  const root = new Group();
  const actor = new Group();
  actor.scale.setScalar(preset.scale);
  root.add(actor);

  const head = new Group();
  head.position.set(0, 1.03, 0);
  head.scale.setScalar(1.12);
  actor.add(head);

  const hips = [-1, 1].map((side) => {
    const hip = new Group();
    hip.position.set(side * HIP.x, HIP.y, 0);
    const leg = new Group();
    leg.position.set(-side * HIP.x, -HIP.y, 0);
    hip.add(leg);
    actor.add(hip);
    return { side, hip, leg };
  });

  const materials = new Map<string, ShaderMaterial>();
  const celShading = { value: 1 };

  function cel(color: string, variant?: "soft") {
    const key = variant ? `${variant}:${color}` : color;
    const existing = materials.get(key);
    if (existing) {
      return existing;
    }
    const material = new ShaderMaterial({
      uniforms: { pigment: { value: new Color(color) }, celShading },
      defines: variant === "soft" ? { SOFT_SHADOW: 1 } : {},
      vertexShader: `
        varying vec3 vNormal;
        void main(){
          vNormal=normalMatrix*normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        uniform vec3 pigment; uniform float celShading;
        varying vec3 vNormal;
        void main(){
          ${CEL_LIGHT}
          float edge=.08;
          #ifdef SOFT_SHADOW
          edge=-.35;
          #endif
          gl_FragColor=vec4(d < edge ? mix(pigment,pigment*shadow,celShading) : pigment,1.);
          #include <colorspace_fragment>
        }`,
    });
    materials.set(key, material);
    return material;
  }

  const sphere = new SphereGeometry(1, 20, 14);
  const box = new BoxGeometry(1, 1, 1);

  const kit: NpcKit = {
    head,
    actor,
    legs: hips,
    colors: preset.colors,
    metrics: BODY_METRICS[preset.bodyBuild],
    cel,
    oval(parent, color, position, size, rotation = [0, 0, 0], variant, side = 1) {
      const mesh = new Mesh(sphere, cel(color, variant));
      mesh.position.set(position[0] * side, position[1], position[2]);
      mesh.rotation.set(rotation[0] * DEG, rotation[1] * DEG * side, rotation[2] * DEG * side);
      mesh.scale.set(size[0], size[1], size[2]);
      parent.add(mesh);
      return mesh;
    },
    block(parent, color, position, size, rotation = [0, 0, 0], variant, side = 1) {
      const mesh = new Mesh(box, cel(color, variant));
      mesh.position.set(position[0] * side, position[1], position[2]);
      mesh.rotation.set(rotation[0] * DEG, rotation[1] * DEG * side, rotation[2] * DEG * side);
      mesh.scale.set(size[0], size[1], size[2]);
      parent.add(mesh);
      return mesh;
    },
    sculpt(parent, color, rings, variant, folds = { count: 0, depth: 0 }) {
      const mesh = new Mesh(buildVolume(rings, folds), cel(color, variant));
      parent.add(mesh);
      return mesh;
    },
  };

  // 1. 3D 脸部与表面锚点像素五官
  const face = buildNpcFace(head, preset, celShading);
  // 2. 这个 NPC 自己的发型、头饰与服装
  preset.build(kit);
  // 3. 3D 圆形小手，左右各一只
  const rest = restHand(kit.metrics, preset.handPose);
  const hands = [-1, 1].map((side) =>
    kit.oval(actor, preset.colors.skin, rest, [0.07, 0.065, 0.062], [0, 0, 0], undefined, side),
  );

  // 极轻静态生命感：仅自动眨眼（眯眯眼不眨）
  let lastEyeState: NpcEyeStyle | "closed" = preset.eyes;

  return {
    preset,
    root,
    setCelShading(enabled: boolean) {
      celShading.value = enabled ? 1 : 0;
    },
    setPose(action: PixelActionName, t: number, seated: boolean) {
      const pose = pixelActions[action].pose(t, rest);
      const beat = pose.step === null ? 0 : Math.sin(pose.step);
      actor.position.y = pose.rise * PIXEL;
      actor.rotation.x = pose.lean;
      head.position.y = 1.03 - pose.headDrop * PIXEL;
      for (const { side, hip } of hips) {
        hip.rotation.x = seated ? -1.45 : side * 0.3 * beat;
      }
      for (const [index, hand] of hands.entries()) {
        hand.position.set(...pose.hands[index]);
      }
    },
    animate(time: number) {
      if (preset.eyes === "smile") {
        return;
      }
      const blinking = time % 4.1 > 3.94;
      const wanted: NpcEyeStyle | "closed" = blinking ? "closed" : preset.eyes;
      if (wanted !== lastEyeState) {
        lastEyeState = wanted;
        face.paint(wanted);
      }
    },
    dispose() {
      const geometries = new Set<BufferGeometry>();
      root.traverse((node) => {
        if (node instanceof Mesh) {
          geometries.add(node.geometry);
        }
      });
      for (const geometry of geometries) {
        geometry.dispose();
      }
      for (const material of materials.values()) {
        material.dispose();
      }
      face.dispose();
    },
  };
}
