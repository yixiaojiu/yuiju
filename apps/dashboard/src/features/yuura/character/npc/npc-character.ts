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
import type { Folds, Ring } from "../pixel-character";
import { buildNpcFace, buildVolume, CEL_LIGHT } from "./npc-face";
import { BODY_METRICS, type BodyMetrics, hands } from "./npc-parts";
import { type NpcEyeStyle, type NpcPreset, type NpcPresetId, npcPresetMap } from "./npc-presets";

const DEG = Math.PI / 180;

type Vec3 = readonly [number, number, number];

/** 每个 NPC 的 build 搭造型时拿到的工具：头和身体两个挂点、配色、体型尺寸，以及三种带两档明暗的几何体。 */
export type NpcKit = {
  head: Group;
  actor: Group;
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
  animate(time: number): void;
  dispose(): void;
};

/**
 * 构建薄暮咖啡 NPC 的纯 3D 三渲二像素候选模型（静态展示 + 自动眨眼）：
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
  // 3. 3D 圆形小手（静态待机手位）
  hands(kit, preset.handPose);

  // 极轻静态生命感：仅自动眨眼（眯眯眼不眨）
  let lastEyeState: NpcEyeStyle | "closed" = preset.eyes;

  return {
    preset,
    root,
    setCelShading(enabled: boolean) {
      celShading.value = enabled ? 1 : 0;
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
