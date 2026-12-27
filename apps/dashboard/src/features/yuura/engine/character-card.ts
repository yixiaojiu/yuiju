import {
  Color,
  DepthTexture,
  Mesh,
  MeshNormalMaterial,
  NearestFilter,
  type Object3D,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { defaultCharacterDesign, type OutfitName } from "../character/character-design";
import { createFoxCharacter, type FoxActionName } from "../character/fox-character";
import { createNpcCharacter } from "../character/npc/npc-character";
import type { NpcPresetId } from "../character/npc/npc-presets";
import type { Gaze, PixelActionName } from "../character/pixel-actions";
import {
  aimPixelCamera,
  createPixelCamera,
  createPixelCharacter,
  ELEVATION,
  type EmoteName,
  type ExpressionName,
  INNER_SHADE,
  OUTLINE_SHADE,
  OVERLAY_LAYER,
  PIXEL,
  type PixelFocus,
} from "../character/pixel-character";

export const CARD_PIXELS = 64;
/** 角色在 64×64 画面里的取景：画面中心比头部中心低 10 个像素。 */
const CARD_FOCUS: PixelFocus = { x: 0, z: 0, up: -10 };

type PixelCardActor = {
  root: Object3D;
  animate(time: number): void;
  setCelShading(enabled: boolean): void;
  dispose(): void;
};

/**
 * 通用 64×64 离屏像素立牌管线（悠乃、叶丸、客人共用）：
 * 按专用正交相机产出描边纹理、像素深度贴图与相机空间法线贴图，交给场景立牌统一受光、遮挡与投射阴影。
 */
function createPixelCardBase(actor: PixelCardActor, camera: OrthographicCamera) {
  const scene = new Scene();
  // 明暗由场景灯光决定（见 stage 的立牌着色器），角色自带的固定两档明暗关掉。
  actor.setCelShading(false);
  scene.add(actor.root);

  const rawTarget = new WebGLRenderTarget(CARD_PIXELS, CARD_PIXELS, {
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthTexture: new DepthTexture(CARD_PIXELS, CARD_PIXELS),
  });
  rawTarget.texture.generateMipmaps = false;

  // 每个像素的法线（相机空间），立牌着色器按它计算场景灯光的明暗和方向。
  const normalTarget = new WebGLRenderTarget(CARD_PIXELS, CARD_PIXELS, {
    minFilter: NearestFilter,
    magFilter: NearestFilter,
  });
  normalTarget.texture.generateMipmaps = false;
  const normalMaterial = new MeshNormalMaterial();

  const outlinedTarget = new WebGLRenderTarget(CARD_PIXELS, CARD_PIXELS, {
    minFilter: NearestFilter,
    magFilter: NearestFilter,
  });
  outlinedTarget.texture.generateMipmaps = false;

  const outlineMaterial = new ShaderMaterial({
    uniforms: {
      source: { value: rawTarget.texture },
      depth: { value: rawTarget.depthTexture },
      texel: { value: new Vector2(1 / CARD_PIXELS, 1 / CARD_PIXELS) },
      shade: { value: OUTLINE_SHADE },
      innerShade: { value: INNER_SHADE },
      depthGap: { value: 0.1 / (camera.far - camera.near) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D source;
      uniform sampler2D depth;
      uniform vec2 texel;
      uniform vec3 shade;
      uniform vec3 innerShade;
      uniform float depthGap;
      varying vec2 vUv;
      bool crease(vec2 uv, vec2 offset, float d) {
        float a = texture2D(depth, uv + offset).r;
        float b = texture2D(depth, uv - offset).r;
        if (texture2D(source, a > b ? uv + offset : uv - offset).a < 0.5) {
          return false;
        }
        return d - min(a, b) - max(max(a, b) - d, 0.0) > depthGap;
      }
      void closer(vec2 uv, inout vec4 picked, inout float pickedDepth) {
        vec4 c = texture2D(source, uv);
        float d = texture2D(depth, uv).r;
        if (c.a > 0.5 && d < pickedDepth) {
          picked = c;
          pickedDepth = d;
        }
      }
      void main() {
        vec4 c = texture2D(source, vUv);
        vec2 dx = vec2(texel.x, 0.0);
        vec2 dy = vec2(0.0, texel.y);
        if (c.a < 0.5) {
          vec4 picked = vec4(0.0);
          float pickedDepth = 2.0;
          closer(vUv + dx, picked, pickedDepth);
          closer(vUv - dx, picked, pickedDepth);
          closer(vUv + dy, picked, pickedDepth);
          closer(vUv - dy, picked, pickedDepth);
          if (picked.a > 0.5) {
            gl_FragColor = vec4(picked.rgb * shade, 1.0);
          } else {
            gl_FragColor = vec4(0.0);
          }
        } else {
          float d = texture2D(depth, vUv).r;
          if (crease(vUv, dx, d) || crease(vUv, dy, d)) {
            c.rgb *= innerShade;
          }
          gl_FragColor = c;
        }
      }
    `,
  });

  const quadGeo = new PlaneGeometry(2, 2);
  const quadMesh = new Mesh(quadGeo, outlineMaterial);
  quadMesh.frustumCulled = false;
  const quadScene = new Scene();
  quadScene.add(quadMesh);
  const quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);

  let elevation = ELEVATION;
  // 脚底在画面里的行（从下往数）。脚底外侧还有 1px 轮廓描边，向下多扣 1 格让描边底沿正好落在地面或软垫平面。
  const groundRow = () => ((new Vector3(0, 0, 0).project(camera).y + 1) / 2) * CARD_PIXELS - 1;
  const rootDistance = () =>
    new Vector3(0, 0, 0).sub(camera.position).dot(camera.getWorldDirection(new Vector3()));

  const savedClearColor = new Color();

  return {
    texture: outlinedTarget.texture,
    get groundRowFromBottom() {
      return groundRow();
    },
    depthTexture: rawTarget.depthTexture!,
    normalTexture: normalTarget.texture,
    get depthReconstruction() {
      return {
        near: camera.near,
        far: camera.far,
        rootDistance: rootDistance(),
        pixel: PIXEL,
        tanElevation: Math.tan(elevation),
      };
    },
    setElevation(next: number) {
      elevation = next;
      aimPixelCamera(camera, CARD_PIXELS, CARD_PIXELS, CARD_FOCUS, next);
    },
    setFacing(facing: number, cameraYaw: number) {
      actor.root.rotation.y = facing - cameraYaw;
    },
    render(renderer: WebGLRenderer, time: number) {
      actor.animate(time);

      const previousTarget = renderer.getRenderTarget();
      const previousClearAlpha = renderer.getClearAlpha();
      renderer.getClearColor(savedClearColor);

      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(rawTarget);
      renderer.clear();
      renderer.render(scene, camera);

      scene.overrideMaterial = normalMaterial;
      camera.layers.disable(OVERLAY_LAYER);
      renderer.setRenderTarget(normalTarget);
      renderer.clear();
      renderer.render(scene, camera);
      camera.layers.enable(OVERLAY_LAYER);
      scene.overrideMaterial = null;

      renderer.setRenderTarget(outlinedTarget);
      renderer.clear();
      renderer.render(quadScene, quadCamera);

      renderer.setRenderTarget(previousTarget);
      renderer.setClearColor(savedClearColor, previousClearAlpha);
    },
    dispose() {
      actor.dispose();
      quadGeo.dispose();
      outlineMaterial.dispose();
      rawTarget.dispose();
      normalTarget.dispose();
      normalMaterial.dispose();
      outlinedTarget.dispose();
    },
  };
}

export type LitPixelCard = ReturnType<typeof createPixelCardBase>;

/** 悠乃 64×64 离屏受光立牌。 */
export function createLitCharacterCard(outfit: OutfitName) {
  const camera = createPixelCamera(CARD_PIXELS, CARD_PIXELS, CARD_FOCUS);
  const character = createPixelCharacter(camera, defaultCharacterDesign, outfit);
  const base = createPixelCardBase(character, camera);
  let currentLoop: PixelActionName = "idle";

  return {
    ...base,
    setLoop(action: PixelActionName) {
      if (currentLoop === action) {
        return;
      }
      currentLoop = action;
      character.play(action);
    },
    playAction(action: PixelActionName) {
      character.play(action);
    },
    setExpression(expression: ExpressionName) {
      character.setExpression(expression);
    },
    setGaze(gaze: Gaze) {
      character.setGaze(gaze);
    },
    showEmote(emote: EmoteName) {
      character.showEmote(emote);
    },
    setOutfit(outfit: OutfitName) {
      character.setOutfit(outfit);
    },
  };
}

export type LitCharacterCard = ReturnType<typeof createLitCharacterCard>;

/** 叶丸（小狐狸）64×64 离屏受光立牌，与悠乃共用同一套像素描边与场景打光管线。 */
export function createLitFoxCard(initialAction: FoxActionName = "sit") {
  const camera = createPixelCamera(CARD_PIXELS, CARD_PIXELS, CARD_FOCUS);
  const fox = createFoxCharacter(initialAction);
  const base = createPixelCardBase(fox, camera);

  return {
    ...base,
    playAction(action: FoxActionName) {
      fox.play(action);
    },
  };
}

export type LitFoxCard = ReturnType<typeof createLitFoxCard>;

/** 客人（NPC）64×64 离屏受光立牌，姿势由外面逐帧摆。 */
export function createLitNpcCard(presetId: NpcPresetId) {
  const camera = createPixelCamera(CARD_PIXELS, CARD_PIXELS, CARD_FOCUS);
  const npc = createNpcCharacter(presetId);
  return { ...createPixelCardBase(npc, camera), setPose: npc.setPose };
}

export type LitNpcCard = ReturnType<typeof createLitNpcCard>;
