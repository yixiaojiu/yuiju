import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  AgXToneMapping,
  type Blending,
  CircleGeometry,
  Color,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  MeshDistanceMaterial,
  NeutralToneMapping,
  NoBlending,
  OrthographicCamera,
  PCFShadowMap,
  PlaneGeometry,
  RGBADepthPacking,
  Scene,
  ShaderMaterial,
  type Texture,
  type ToneMapping,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import type { OutfitName } from "../character/character-design";
import type { NpcPresetId } from "../character/npc/npc-presets";
import type { Gaze, PixelActionName } from "../character/pixel-actions";
import type { EmoteName, ExpressionName } from "../character/pixel-character";
import { createLitLighting } from "../scenes/cafe/cafe-lighting";
import { createCafeRain } from "../scenes/cafe/cafe-rain";
import {
  buildLitCafe,
  LIT_CUSTOMER_RADIUS,
  LIT_FOX_BED,
  LIT_OBSTACLES,
  LIT_PIXEL,
  LIT_ROOM,
  LIT_WALKABLE,
  type LitGuestInteractable,
  type LitWallSide,
} from "../scenes/cafe/cafe-scene";
import { type CafeAudio, createCafeAudio } from "./cafe-audio";
import {
  CARD_PIXELS,
  createLitCharacterCard,
  createLitFoxCard,
  createLitNpcCard,
  type LitCharacterCard,
  type LitFoxCard,
  type LitNpcCard,
  type LitPixelCard,
} from "./character-card";
import { createLitMaterials } from "./materials";
import { PixelRenderPass } from "./pixel-pass";
import { createLitTextures } from "./textures";
import {
  type LitTuning,
  type LitWeather,
  type ToneMappingName,
  tuningAtHour,
  withWeather,
} from "./tuning";

const VIEW_GRID = { width: 268, height: 158, minScale: 3 };
const TONE_MAPPINGS: Record<ToneMappingName, ToneMapping> = {
  neutral: NeutralToneMapping,
  aces: ACESFilmicToneMapping,
  agx: AgXToneMapping,
};
/** 走路、跑步（按住 Shift）的移动速度，米每秒。都是小碎步，速度和步频对得上，脚下不打滑。 */
const WALK_SPEED = 1.15;
const RUN_SPEED = 2.4;

/** 相机状态：水平视角（0°~359° 整数，0° 为正面）和俯视角（0° 到页面给的上限，整数）。 */
export type LitCameraState = { yaw: number; elevation: number };
/** 当前客区可供玩家按 F 键触发的交互提示（类似原神右侧交互胶囊）。 */
export type LitInteractPrompt = { id: string; label: string };
/** 长按 Q/E 或旋转按钮时，相机水平转动角速度（弧度/秒，约 120°/s）。 */
const TURN_SPEED = (120 * Math.PI) / 180;
/** 右键横向拖拽旋转灵敏度（弧度/像素）。 */
const DRAG_TURN_RAD_PER_PX = 0.008;
/** 右键纵向拖拽俯视角灵敏度（度/像素，约 190px 扫过 0°~30°）。 */
const DRAG_TILT_DEG_PER_PX = 0.16;
const QUARTER_TURN = Math.PI / 2;
/** Q/E 短按与长按分界时长（秒）：小于此值松开则步进到下一个 90° 整倍数，大于等于此值进入连续自由旋转。 */
const TURN_HOLD_THRESHOLD = 0.18;
/** 自由旋转松手后的 90° 磁吸半宽（弧度，12°）：落入 90°×k ± 12° 内自动柔和对齐像素网格。 */
const SNAP_90_THRESHOLD = (12 * Math.PI) / 180;
/** 90° 步进、磁吸及一键回正的平滑趋近速度系数。 */
const YAW_SNAP_SPEED = 14;
/** 8 向移动时角色朝向平滑转向速度系数。 */
const TURN_FACING_SPEED = 16;
/** 四面墙朝店外的方向（x, z）：镜头在墙外侧时，这面墙挡在镜头前面，要藏起来。 */
const WALL_OUTWARD: Record<LitWallSide, readonly [number, number]> = {
  back: [0, -1],
  left: [-1, 0],
  right: [1, 0],
  front: [0, 1],
};
/**
 * 开局和回正时的俯视角（度）：0° 是平视，像横版游戏只看到立面；贴图和家具按 30° 设计。
 * 上限由页面通过 maxElevation 给出，再高的话，脸部像素画始终按屏幕方向投影，角色会像在仰头看镜头。
 */
const DEFAULT_ELEVATION = 30;
/** 按住 Z/C 时俯视角每秒变化的度数：从 0° 调到 30° 大约 1.2 秒。 */
const ELEVATION_SPEED = 25;
/** 镜头跟着玩家走，画面中心对准角色的半身高（米）。 */
const FOLLOW_HEIGHT = 0.55;
const MAX_RENDER_WIDTH = 2200;
/** 坐下过渡总时长（秒）：前半段碎步靠向座沿，后半段轻跳转身落座。 */
const SEAT_ENTER_SECONDS = 0.42;
/** 起身过渡总时长（秒）：轻跳离座并平滑转向落地方向。 */
const SEAT_EXIT_SECONDS = 0.28;
/** 坐下动画里“走近座沿”占用的进度比例，其余比例用于轻跳上座。 */
const SEAT_APPROACH_SPLIT = 0.42;
/** 走近座沿时，从起立点向座位中心推进的比例。 */
const SEAT_APPROACH_RATIO = 0.35;

function smoothstep(t: number): number {
  const clamped = Math.min(Math.max(t, 0), 1);
  return clamped * clamped * (3 - 2 * clamped);
}

/** 按最短弧在两个水平朝向角（弧度）之间线性插值，避免跨越 ±π 时绕远圈。 */
function lerpAngle(from: number, to: number, t: number): number {
  const tau = Math.PI * 2;
  const diff = ((((to - from + Math.PI) % tau) + tau) % tau) - Math.PI;
  return from + diff * t;
}

/** 坐椅三阶段连续过渡状态：entering（靠近+轻跳上座）、seated（坐稳）、exiting（轻跳离座）。 */
type SeatTransition = {
  id: string;
  phase: "entering" | "seated" | "exiting";
  progress: number;
  fromX: number;
  fromZ: number;
  fromFacing: number;
  approachFacing: number;
  seatX: number;
  seatZ: number;
  seatY: number;
  seatFacing: number;
  returnX: number;
  returnZ: number;
  exitStartY: number;
  exitFacing: number;
};

/** 屏幕上的四个基础方向键，支持同时按下组合出相机空间 8 向移动。 */
type ScreenDirection = "up" | "down" | "left" | "right";

const KEY_TO_DIRECTION: Partial<Record<string, ScreenDirection>> = {
  KeyW: "up",
  ArrowUp: "up",
  KeyS: "down",
  ArrowDown: "down",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
};

function createGradingPass() {
  return new ShaderPass(
    new ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        saturation: { value: 1.08 },
        vignette: { value: 0.32 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float saturation;
        uniform float vignette;
        varying vec2 vUv;
        void main() {
          vec4 tex = texture2D(tDiffuse, vUv);
          float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
          vec3 color = mix(vec3(luma), tex.rgb, saturation);
          vec3 shadowLift = vec3(0.012, 0.008, 0.015) * (1.0 - smoothstep(0.0, 0.32, luma));
          color += shadowLift;
          float edge = smoothstep(0.38, 0.98, length(vUv - 0.5));
          gl_FragColor = vec4(color * (1.0 - edge * vignette), tex.a);
        }
      `,
    }),
  );
}

/** 长曝光合成：把多次渲染的画面按相同权重叠加到一张浮点画面上，再输出到画布。 */
function createExposureBlend() {
  const createMaterial = (blending: Blending) =>
    new ShaderMaterial({
      uniforms: { source: { value: null }, weight: { value: 1 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D source;
        uniform float weight;
        varying vec2 vUv;
        void main() {
          gl_FragColor = vec4(texture2D(source, vUv).rgb * weight, 1.0);
        }
      `,
      blending,
      depthTest: false,
      depthWrite: false,
    });
  const add = createMaterial(AdditiveBlending);
  const copy = createMaterial(NoBlending);
  const quad = new FullScreenQuad(add);
  const sum = new WebGLRenderTarget(2, 2, { type: HalfFloatType });
  copy.uniforms.source.value = sum.texture;

  return {
    setSize(width: number, height: number) {
      sum.setSize(width, height);
    },
    /** 第 index 次（从 0 起，共 count 次）渲染的画面叠加进来；第 0 次先清空。 */
    add(renderer: WebGLRenderer, texture: Texture, index: number, count: number) {
      add.uniforms.source.value = texture;
      add.uniforms.weight.value = 1 / count;
      quad.material = add;
      renderer.setRenderTarget(sum);
      renderer.autoClear = index === 0;
      quad.render(renderer);
      renderer.autoClear = true;
    },
    output(renderer: WebGLRenderer) {
      quad.material = copy;
      renderer.setRenderTarget(null);
      quad.render(renderer);
    },
    dispose() {
      add.dispose();
      copy.dispose();
      quad.dispose();
      sum.dispose();
    },
  };
}

/** 一位客人在某一刻的位置和姿势。 */
export type LitCustomer = {
  preset: NpcPresetId;
  position: readonly [number, number, number];
  facing: number;
  action: PixelActionName;
  /** 动作进行到第几秒。 */
  actionTime: number;
  /** 坐着时是座位 id（LIT_SEATS），这个座位前会摆上咖啡；没坐时为 null。 */
  seatId: string | null;
};

/** 悠乃的状态：凝望的方向和眼睛，以及褪色的程度（0 原色，1 全灰）。 */
export type YuunoMood = { gaze: Gaze; fade: number };

type CharacterEntity<TCard extends LitPixelCard = LitPixelCard> = {
  card: TCard;
  mesh: Mesh;
  material: ShaderMaterial;
  shadowMaterials: [MeshDepthMaterial, MeshDistanceMaterial];
  /** 脚下的落地阴影。 */
  footShadow: Mesh<CircleGeometry, MeshBasicMaterial>;
};

/** 羽浦舞台构造选项：线上页与调试页共用同一套舞台内核，按选项控制角色操控权限与开发快捷键。 */
export type YuuraStageOptions = {
  outfit: OutfitName;
  /** 是否允许 WASD/F 操控角色。正式页目前尚未制作玩家角色，设为 false 让悠乃安静待在吧台。 */
  controllable?: boolean;
  /** 俯视角上限（度）：正式页 30°，调试页放开到 60° 试延时摄影的机位。 */
  maxElevation: number;
  /** 画面固定分成这么多像素格，铺满容器（逐帧录制的固定取景）；不给时按窗口大小取整数倍。 */
  pixelGrid?: { width: number; height: number };
  /** 为 true 时舞台不自己逐帧刷新，由页面调用 renderFrame 按固定步长推进（逐帧离线录制）。 */
  manualFrames?: boolean;
  /** 会来店里的客人造型，每种造型同一时刻只能有一位在店里。 */
  customerPresets?: readonly NpcPresetId[];
  /** 开启数字键 1~5 等测试动作快捷键，仅在 `/yuura/dev/game` 调试页开启。 */
  enableDevShortcuts?: boolean;
  onStationaryLoopChange?: (action: PixelActionName) => void;
  onCameraChange?: (camera: LitCameraState) => void;
  onInteractChange?: (prompt: LitInteractPrompt | null) => void;
};

/**
 * 羽浦像素光影舞台：3D 场景按像素网格渲染，支持 90° 步进/磁吸与 360° 自由环顾；
 * 角色复用 3D 三渲二像素小人离屏渲染至 64×64 立牌，操控模式支持相机空间 8 向移动。
 */
export class YuuraStage {
  private readonly container: HTMLElement;
  private readonly renderer: WebGLRenderer;
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 35);
  private readonly scene = new Scene();
  private readonly textures = createLitTextures();
  private readonly materials = createLitMaterials();
  private readonly cafe: ReturnType<typeof buildLitCafe>;
  private readonly lighting: ReturnType<typeof createLitLighting>;
  private readonly rain: ReturnType<typeof createCafeRain>;
  private readonly audio: CafeAudio;

  private readonly composer: EffectComposer;
  private readonly renderPass: RenderPass;
  private readonly pixelPass: PixelRenderPass;
  private readonly bloomPass: UnrealBloomPass;
  private readonly outputPass: OutputPass;
  private readonly gradingPass: ShaderPass;
  private readonly exposureBlend = createExposureBlend();

  private readonly characterGeo: PlaneGeometry;
  private readonly yuuno: CharacterEntity<LitCharacterCard>;
  private readonly yamaru: CharacterEntity<LitFoxCard>;
  private readonly customers: ReadonlyMap<NpcPresetId, CharacterEntity<LitNpcCard>>;
  /** 当前按住的方向键集合，每帧合成为相机空间 8 向移动方向。 */
  private readonly heldMoveKeys = new Set<string>();
  /** 按住 Shift 时跑步。 */
  private running = false;
  // 开局站在吧台里、后厨门前，面朝顾客。facing 是世界里的朝向角度。
  private readonly self = { x: 0.6, z: -1.52, facing: 0 };
  /** 相机环绕和对准的中心，每帧重新算（可操控时跟角色，观景模式绕场景中心）。 */
  private readonly viewCenter = new Vector3();
  /** 听声位置：角色耳朵高度，远近按角色与声源的距离算。 */
  private readonly earPosition = new Vector3();
  /** 相机当前绕竖直轴转过的角度（弧度，自由无级 360°，支持 90° 步进与 ±12° 磁吸）。 */
  private viewYaw = 0;
  /** 90° 步进、磁吸或一键回正时的目标角度（弧度）；为 null 时不自动补间。 */
  private yawTarget: number | null = null;
  /** 按下 Q（-1）或 E（1）或旋转按钮时的状态：短按松开步进 90°，长按超过阈值进入连续旋转。 */
  private turnPress: { dir: 1 | -1; elapsed: number; continuous: boolean } | null = null;
  /** 右键拖拽轨道视角状态：正在拖拽时记录 pointerId 和上一次鼠标坐标。 */
  private dragTurn: { pointerId: number; lastX: number; lastY: number } | null = null;
  /** 上次上报给 UI 的角度状态，整数度数变化时才触发 React 状态更新。 */
  private reportedCamera: LitCameraState = { yaw: 0, elevation: DEFAULT_ELEVATION };
  /** 当前俯视角（度）。 */
  private elevationDegrees = DEFAULT_ELEVATION;
  /** 俯视角上限（度）。 */
  private readonly maxElevation: number;
  /** 按住 C（1）或 Z（-1）时俯视角持续抬高或压低；松开为 0。 */
  private heldTilt: 1 | -1 | 0 = 0;
  private readonly onCameraChange?: (camera: LitCameraState) => void;
  private readonly onInteractChange?: (prompt: LitInteractPrompt | null) => void;
  private readonly controllable: boolean;
  private readonly enableDevShortcuts: boolean;
  /** 当前坐椅过渡/坐稳状态：管理靠近座沿、轻跳落座、坐稳与离座起身全过程。 */
  private seat: SeatTransition | null = null;
  /** 上次上报给 UI 的客区交互提示，变化时才通知 React。 */
  private reportedPrompt: LitInteractPrompt | null = null;
  /** 冲煮咖啡动作倒计时（秒），结束时自动回到待机和普通表情。 */
  private brewTimer = 0;
  /** 走路时累计的步数（小数），每跨过一个整数落一步、响一声脚步。 */
  private stepCount = 0;
  private stationaryLoop: PixelActionName = "idle";
  /**
   * 晴天时的调光参数，实际生效的 tuning 是它叠加天气之后的结果。
   * 开局是午后 15 时的光线，页面可以用 applyTuning 换成别的时刻。
   */
  private clearTuning: LitTuning = tuningAtHour(15);
  private weather: LitWeather = { cloud: 0, rain: 0 };
  private tuning: LitTuning = this.clearTuning;
  private readonly onStationaryLoopChange?: (action: PixelActionName) => void;

  private time = 0;
  private lastFrame = performance.now();
  private frameId = 0;
  private readonly pixelGrid?: { width: number; height: number };
  private readonly resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, options: YuuraStageOptions) {
    this.container = container;
    this.controllable = options.controllable ?? false;
    this.enableDevShortcuts = options.enableDevShortcuts ?? false;
    this.maxElevation = options.maxElevation;
    this.pixelGrid = options.pixelGrid;
    this.onStationaryLoopChange = options.onStationaryLoopChange;
    this.onCameraChange = options.onCameraChange;
    this.onInteractChange = options.onInteractChange;
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    // PCF 阴影才能按 shadow.radius 调软硬。
    this.renderer.shadowMap.type = PCFShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.position = "absolute";
    canvas.style.display = "block";
    container.appendChild(canvas);

    this.cafe = buildLitCafe(this.textures, this.materials, () => this.audio.clockTick());
    this.lighting = createLitLighting(this.cafe);
    this.rain = createCafeRain(this.cafe.sunWindows);
    this.scene.add(this.cafe.root, this.lighting.lightGroup, this.rain.root);
    this.audio = createCafeAudio(this.scene, this.cafe.soundSources, this.cafe.isRecordPlaying);
    this.scene.background = this.lighting.background;

    this.characterGeo = new PlaneGeometry(1, 1);
    this.characterGeo.translate(0, 0.5, 0);
    this.yuuno = this.createCharacterEntity(createLitCharacterCard(options.outfit), 9 * LIT_PIXEL);
    // 叶丸默认蜷缩在右下角小窝软垫上打盹，软垫内部不需要地面接触影。
    this.yamaru = this.createCharacterEntity(createLitFoxCard("sleep"), 5 * LIT_PIXEL);
    this.yamaru.footShadow.visible = false;
    this.customers = new Map(
      (options.customerPresets ?? []).map((preset) => [
        preset,
        this.createCharacterEntity(createLitNpcCard(preset), 9 * LIT_PIXEL),
      ]),
    );
    this.placeCustomers([]);

    const composerTarget = new WebGLRenderTarget(2, 2, { type: HalfFloatType });
    this.composer = new EffectComposer(this.renderer, composerTarget);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.pixelPass = new PixelRenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(new Vector2(2, 2), 0.34, 0.56, 1.2);
    this.outputPass = new OutputPass();
    this.gradingPass = createGradingPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.pixelPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
    this.composer.addPass(this.gradingPass);

    this.applyTuning(this.clearTuning);
    this.resize();
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(container);
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleBlur);
    // 浏览器要求先有一次用户操作才能出声：页面上第一次点击或按键时开始播放。
    window.addEventListener("pointerdown", this.unlockAudio);
    window.addEventListener("keydown", this.unlockAudio);
    canvas.addEventListener("pointerdown", this.handlePointerDown);
    canvas.addEventListener("pointermove", this.handlePointerMove);
    canvas.addEventListener("pointerup", this.handlePointerUp);
    canvas.addEventListener("pointercancel", this.handlePointerUp);
    canvas.addEventListener("contextmenu", this.handleContextMenu);
    if (!options.manualFrames) {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  /**
   * 手动推进 dt 秒并渲染一帧，返回画布：调用方要在同一个任务里读取画面（toDataURL），之后画布内容不保证保留。
   * exposures 是这一帧曝光期间客人先后所在的位置，每组渲染一次再平均成一张：移动的客人变成半透明的拖影，
   * 悠乃和店面在这几次渲染里不动，保持清晰。
   */
  renderFrame(dt: number, exposures: readonly (readonly LitCustomer[])[]): HTMLCanvasElement {
    this.composer.renderToScreen = false;
    for (const [index, customers] of exposures.entries()) {
      this.placeCustomers(customers);
      this.advance(index === 0 ? dt : 0);
      this.exposureBlend.add(
        this.renderer,
        this.composer.readBuffer.texture,
        index,
        exposures.length,
      );
    }
    this.exposureBlend.output(this.renderer);
    return this.renderer.domElement;
  }

  setShopDoorOpen(open: boolean) {
    if (this.cafe.isDoorOpen !== open) {
      this.cafe.toggleShopDoor();
    }
  }

  /** 把客人摆到给定的位置和姿势，没列出的造型不在店里。 */
  private placeCustomers(customers: readonly LitCustomer[]) {
    for (const entity of this.customers.values()) {
      entity.mesh.visible = false;
      entity.footShadow.visible = false;
    }
    for (const { preset, position, facing, action, actionTime, seatId } of customers) {
      const entity = this.customers.get(preset)!;
      entity.mesh.visible = true;
      entity.footShadow.visible = seatId === null;
      entity.card.setPose(action, actionTime, seatId !== null);
      entity.card.setFacing(facing, this.cameraYaw);
      this.placeCharacter(entity, position[0], position[2], position[1]);
    }
    this.cafe.serveCups(customers.flatMap(({ seatId }) => seatId ?? []));
    const present = customers.map(({ preset }) => preset);
    this.cafe.setGuestUmbrellas(
      this.weather.rain > 0
        ? [...this.customers.keys()].flatMap((preset, slot) =>
            present.includes(preset) ? slot : [],
          )
        : [],
    );
  }

  /** 应用一整套调光参数：灯光、色调映射和曝光、泛光、调色、渲染方式；角色受光在每帧按位置采样。 */
  applyTuning(clearTuning: LitTuning) {
    this.clearTuning = clearTuning;
    const tuning = withWeather(clearTuning, this.weather);
    this.tuning = tuning;
    this.lighting.apply(tuning);
    this.renderer.toneMapping = TONE_MAPPINGS[tuning.toneMapping];
    this.renderer.toneMappingExposure = tuning.exposure;
    this.bloomPass.strength = tuning.bloomStrength;
    this.bloomPass.radius = tuning.bloomRadius;
    this.bloomPass.threshold = tuning.bloomThreshold;
    this.gradingPass.uniforms.saturation.value = tuning.saturation;
    this.gradingPass.uniforms.vignette.value = tuning.vignette;
    this.renderPass.enabled = tuning.renderMode === "full";
    this.pixelPass.enabled = tuning.renderMode === "pixel";
    // 像素网格下一个画面像素放大了好几倍，浮尘和蒸汽按 1 个像素格左右的大小画。
    this.lighting.setPointScale(tuning.renderMode === "pixel" ? 0.4 : 1);
    this.yuuno.footShadow.material.opacity = tuning.characterContactShadow;
    this.updateCharacterLighting();
    this.rain.set(
      this.weather.rain,
      this.lighting.background,
      this.cafe.windowBackdropMaterial.color,
      tuning.windowBackdropIntensity,
    );
  }

  /** 换天气：云量和雨量都是 0~1，逐渐改变数值就是逐渐转阴、下雨、放晴。 */
  setWeather(weather: LitWeather) {
    this.weather = weather;
    this.applyTuning(this.clearTuning);
    this.cafe.setDoorwayWetness(weather.rain);
    this.audio.setRain(weather.rain);
  }

  /** 把挂钟拨到某个时刻（0~24 时）。 */
  setClock(hour: number) {
    this.cafe.setClock(hour);
  }

  /** 店里亮着的灯：0 全灭，1 全亮，中间按顺序一盏盏亮起（打烊时倒过来一盏盏熄灭）。 */
  setLamps(level: number) {
    this.lighting.setLamps(level);
    this.updateCharacterLighting();
  }

  playOneShot(action: PixelActionName) {
    this.yuuno.card.playAction(action);
  }

  toggleStationaryLoop(action: PixelActionName): PixelActionName {
    this.stationaryLoop = this.stationaryLoop === action ? "idle" : action;
    if (this.heldMoveKeys.size === 0) {
      this.yuuno.card.setLoop(this.stationaryLoop);
    }
    this.onStationaryLoopChange?.(this.stationaryLoop);
    return this.stationaryLoop;
  }

  setExpression(expression: ExpressionName) {
    this.yuuno.card.setExpression(expression);
  }

  /** 悠乃做「仰望」动作时望向哪里、眼睛什么样，以及她褪色的程度（0 原色，1 全灰）。 */
  setYuunoMood({ gaze, fade }: YuunoMood) {
    this.yuuno.card.setGaze(gaze);
    this.yuuno.material.uniforms.fade.value = fade;
  }

  showEmote(emote: EmoteName) {
    this.yuuno.card.showEmote(emote);
  }

  setOutfit(outfit: OutfitName) {
    this.yuuno.card.setOutfit(outfit);
  }

  /** 吧台 AI 动作：冲煮咖啡（意式机双拉杆下压、蒸汽加浓、角色播放制作饮品 2.4 秒）。 */
  brewCoffee() {
    if (this.seat) {
      this.self.x = this.seat.returnX;
      this.self.z = this.seat.returnZ;
      this.seat = null;
      this.updateInteractPrompt();
    }
    this.cafe.triggerEspresso();
    this.audio.espresso();
    this.lighting.boostSteam();
    this.brewTimer = 2.4;
    this.stationaryLoop = "brew";
    this.yuuno.card.setExpression("focused");
    this.yuuno.card.setLoop("brew");
    this.onStationaryLoopChange?.("brew");
  }

  /** 静音或恢复全部声音（环境声、音效与唱片机音乐）。 */
  setMuted(muted: boolean) {
    this.audio.setMuted(muted);
  }

  /** 吧台 AI 动作：切换黑胶唱片机播放/暂停，返回切换后的播放状态。 */
  toggleRecordPlayer(): boolean {
    const playing = this.cafe.toggleRecordPlayer();
    this.audio.setRecordPlaying(playing);
    if (playing) {
      this.yuuno.card.showEmote("note");
    }
    return playing;
  }

  /** 吧台 AI 动作：打开复古收银机钱箱并点头确认。 */
  openCashRegister() {
    this.cafe.triggerCashRegister();
    this.audio.cashRegister();
    this.yuuno.card.playAction("nod");
  }

  /** 客区 F 键交互（也可点击右侧交互浮标触发）：推拉店门或连续动画坐下/起身。 */
  triggerInteract() {
    if (this.seat) {
      if (this.seat.phase !== "exiting") {
        this.beginStandUp();
      }
      return;
    }
    const target = this.findNearestGuestInteractable();
    if (!target) {
      return;
    }
    if (target.kind === "door") {
      this.self.facing = Math.atan2(target.faceTo[0] - this.self.x, target.faceTo[1] - this.self.z);
      this.audio.door(this.cafe.toggleShopDoor());
      this.updateInteractPrompt();
      return;
    }
    this.brewTimer = 0;
    this.yuuno.card.setExpression("normal");
    const dx = target.seatPos[0] - this.self.x;
    const dz = target.seatPos[2] - this.self.z;
    const approachFacing = Math.hypot(dx, dz) > 0.04 ? Math.atan2(dx, dz) : target.seatFacing;
    this.seat = {
      id: target.id,
      phase: "entering",
      progress: 0,
      fromX: this.self.x,
      fromZ: this.self.z,
      fromFacing: this.self.facing,
      approachFacing,
      seatX: target.seatPos[0],
      seatZ: target.seatPos[2],
      seatY: target.seatPos[1],
      seatFacing: target.seatFacing,
      returnX: this.self.x,
      returnZ: this.self.z,
      exitStartY: target.seatPos[1],
      exitFacing: target.seatFacing,
    };
    this.updateInteractPrompt();
  }

  /** 从坐稳或入座中途平滑过渡回地面起立位，可指定目标朝向（如按住的方向键）。 */
  private beginStandUp(preferredFacing?: number) {
    if (!this.seat || this.seat.phase === "exiting") {
      return;
    }
    const currentLift = this.getSeatLift();
    const dx = this.seat.returnX - this.self.x;
    const dz = this.seat.returnZ - this.self.z;
    const naturalFacing = Math.hypot(dx, dz) > 0.04 ? Math.atan2(dx, dz) : this.self.facing;
    this.seat.phase = "exiting";
    this.seat.progress = 0;
    this.seat.fromX = this.self.x;
    this.seat.fromZ = this.self.z;
    this.seat.fromFacing = this.self.facing;
    this.seat.exitStartY = currentLift;
    this.seat.exitFacing = preferredFacing ?? naturalFacing;
    this.audio.chairCreak(new Vector3(this.self.x, 0.3, this.self.z));
    this.updateInteractPrompt();
  }

  /** 当前角色因坐椅或上下座轻跳产生的竖直抬升高度（米）。 */
  private getSeatLift(): number {
    if (!this.seat) {
      return 0;
    }
    if (this.seat.phase === "seated") {
      return this.seat.seatY;
    }
    if (this.seat.phase === "entering") {
      if (this.seat.progress <= SEAT_APPROACH_SPLIT) {
        return 0;
      }
      const p = (this.seat.progress - SEAT_APPROACH_SPLIT) / (1 - SEAT_APPROACH_SPLIT);
      return this.seat.seatY * smoothstep(p) + 0.06 * Math.sin(Math.PI * p);
    }
    const p = this.seat.progress;
    return this.seat.exitStartY * (1 - smoothstep(p)) + 0.05 * Math.sin(Math.PI * p);
  }

  /** 推进坐椅连续动画；若当前由坐椅状态主导角色动作则返回目标循环动作，否则返回 null。 */
  private updateSeatTransition(dt: number): PixelActionName | null {
    const moveFacing = this.getMoveFacing();
    if (moveFacing !== null && this.seat) {
      if (this.seat.phase === "exiting") {
        this.seat.exitFacing = moveFacing;
      } else {
        this.beginStandUp(moveFacing);
      }
    }
    if (!this.seat) {
      return null;
    }
    if (this.seat.phase === "entering") {
      this.seat.progress = Math.min(1, this.seat.progress + dt / SEAT_ENTER_SECONDS);
      const edgeX = this.seat.fromX + (this.seat.seatX - this.seat.fromX) * SEAT_APPROACH_RATIO;
      const edgeZ = this.seat.fromZ + (this.seat.seatZ - this.seat.fromZ) * SEAT_APPROACH_RATIO;
      if (this.seat.progress <= SEAT_APPROACH_SPLIT) {
        const t = smoothstep(this.seat.progress / SEAT_APPROACH_SPLIT);
        this.self.x = this.seat.fromX + (edgeX - this.seat.fromX) * t;
        this.self.z = this.seat.fromZ + (edgeZ - this.seat.fromZ) * t;
        this.self.facing = lerpAngle(this.seat.fromFacing, this.seat.approachFacing, t);
        return "walk";
      }
      const p = (this.seat.progress - SEAT_APPROACH_SPLIT) / (1 - SEAT_APPROACH_SPLIT);
      const s = smoothstep(p);
      this.self.x = edgeX + (this.seat.seatX - edgeX) * s;
      this.self.z = edgeZ + (this.seat.seatZ - edgeZ) * s;
      this.self.facing = lerpAngle(this.seat.approachFacing, this.seat.seatFacing, s);
      if (this.seat.progress >= 1) {
        this.seat.phase = "seated";
        this.self.x = this.seat.seatX;
        this.self.z = this.seat.seatZ;
        this.self.facing = this.seat.seatFacing;
        this.audio.chairCreak(new Vector3(this.self.x, 0.3, this.self.z));
        this.stationaryLoop = "sit";
        this.onStationaryLoopChange?.("sit");
        this.updateInteractPrompt();
        return "sit";
      }
      return p >= 0.25 ? "sit" : "walk";
    }
    if (this.seat.phase === "seated") {
      return this.stationaryLoop;
    }
    this.seat.progress = Math.min(1, this.seat.progress + dt / SEAT_EXIT_SECONDS);
    const s = smoothstep(this.seat.progress);
    this.self.x = this.seat.fromX + (this.seat.returnX - this.seat.fromX) * s;
    this.self.z = this.seat.fromZ + (this.seat.returnZ - this.seat.fromZ) * s;
    this.self.facing = lerpAngle(this.seat.fromFacing, this.seat.exitFacing, s);
    if (this.seat.progress >= 1) {
      this.self.x = this.seat.returnX;
      this.self.z = this.seat.returnZ;
      this.self.facing = this.seat.exitFacing;
      this.seat = null;
      if (this.stationaryLoop === "sit") {
        this.stationaryLoop = "idle";
        this.onStationaryLoopChange?.("idle");
      }
      this.updateInteractPrompt();
      return null;
    }
    return moveFacing !== null ? (this.running ? "run" : "walk") : "idle";
  }

  private findNearestGuestInteractable(): LitGuestInteractable | null {
    let best: LitGuestInteractable | null = null;
    let bestDist = Infinity;
    for (const item of this.cafe.guestInteractables) {
      const dist = Math.hypot(this.self.x - item.at[0], this.self.z - item.at[1]);
      if (dist <= item.radius && dist < bestDist) {
        best = item;
        bestDist = dist;
      }
    }
    return best;
  }

  private updateInteractPrompt() {
    if (!this.controllable) {
      return;
    }
    let next: LitInteractPrompt | null = null;
    if (this.seat) {
      if (this.seat.phase === "seated") {
        next = { id: this.seat.id, label: "起身" };
      }
    } else {
      const target = this.findNearestGuestInteractable();
      if (target) {
        next =
          target.kind === "door"
            ? { id: target.id, label: this.cafe.isDoorOpen ? "关上店门" : "推开店门" }
            : { id: target.id, label: target.label };
      }
    }
    if (next?.id === this.reportedPrompt?.id && next?.label === this.reportedPrompt?.label) {
      return;
    }
    this.reportedPrompt = next;
    this.onInteractChange?.(next);
  }

  /** 按下左/右旋转控制：短按松开步进到下一个 90° 整倍数，长按进入连续 360° 旋转。 */
  pressTurn(direction: 1 | -1) {
    this.turnPress = { dir: direction, elapsed: 0, continuous: false };
  }

  /** 松开左/右旋转控制：短按触发 90° 步进，长按结束时若靠近 90°±12° 则柔和磁吸对齐。 */
  releaseTurn(direction?: 1 | -1) {
    if (!this.turnPress) {
      return;
    }
    if (direction !== undefined && this.turnPress.dir !== direction) {
      return;
    }
    const { dir, continuous } = this.turnPress;
    this.turnPress = null;
    if (!continuous) {
      this.stepYaw90(dir);
    } else {
      this.snapYawIfNear90();
    }
  }

  /** 平滑旋转到指定方向上的下一个 90° 整倍数，连续点按时顺延目标角。 */
  stepYaw90(direction: 1 | -1) {
    const base = this.yawTarget ?? this.viewYaw;
    const eps = 0.02;
    const nextIndex =
      direction > 0
        ? Math.floor(base / QUARTER_TURN + eps) + 1
        : Math.ceil(base / QUARTER_TURN - eps) - 1;
    this.yawTarget = nextIndex * QUARTER_TURN;
  }

  /** 若当前角度落在 90°×k ± 12° 磁吸区内，平滑吸附到精确 90° 像素对齐角；否则停在当前角。 */
  private snapYawIfNear90() {
    const nearest = Math.round(this.viewYaw / QUARTER_TURN) * QUARTER_TURN;
    if (Math.abs(nearest - this.viewYaw) <= SNAP_90_THRESHOLD) {
      this.yawTarget = nearest;
    }
  }

  /** 直接设置水平视角角度（度，0° 为正面），用于调试滑条精确预览。 */
  setYawDegrees(degrees: number) {
    this.turnPress = null;
    this.yawTarget = null;
    this.viewYaw = (degrees * Math.PI) / 180;
    this.reportCamera();
  }

  /** 将水平视角按最短弧平滑回正到正面 0°。 */
  resetYaw() {
    this.turnPress = null;
    const turns = Math.round(this.viewYaw / (Math.PI * 2));
    this.yawTarget = turns * Math.PI * 2;
  }

  /** 一键平滑回正默认视角（水平正面 0°、俯视角 30°）。 */
  resetCamera() {
    this.resetYaw();
    this.setElevationDegrees(DEFAULT_ELEVATION);
  }

  /** 开始或停止调俯视角：1 抬高（更俯瞰），-1 压低（更平视），0 停在当前角度。 */
  holdTilt(direction: 1 | -1 | 0) {
    this.heldTilt = direction;
  }

  /** 直接设定俯视角（度），限制在 0° 到上限之间。 */
  setElevationDegrees(next: number) {
    const clamped = Math.min(Math.max(next, 0), this.maxElevation);
    if (clamped === this.elevationDegrees) {
      return;
    }
    this.elevationDegrees = clamped;
    for (const entity of this.characters) {
      const { card, material } = entity;
      card.setElevation(this.elevation);
      const { rootDistance, tanElevation } = card.depthReconstruction;
      material.uniforms.groundRow.value = card.groundRowFromBottom;
      material.uniforms.cameraRange.value.z = rootDistance;
      material.uniforms.tanElevation.value = tanElevation;
    }
    this.reportCamera();
  }

  /**
   * 按住时俯视角匀速变化，到 0° 或上限停住。
   * 场景相机和角色专用相机一起换，角色立牌按新角度换算脚底位置和深度。
   */
  private tiltCamera(dt: number) {
    if (this.heldTilt === 0) {
      return;
    }
    this.setElevationDegrees(this.elevationDegrees + this.heldTilt * ELEVATION_SPEED * dt);
  }

  dispose() {
    cancelAnimationFrame(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleBlur);
    window.removeEventListener("pointerdown", this.unlockAudio);
    window.removeEventListener("keydown", this.unlockAudio);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("pointerdown", this.handlePointerDown);
    canvas.removeEventListener("pointermove", this.handlePointerMove);
    canvas.removeEventListener("pointerup", this.handlePointerUp);
    canvas.removeEventListener("pointercancel", this.handlePointerUp);
    canvas.removeEventListener("contextmenu", this.handleContextMenu);
    for (const entity of this.characters) {
      entity.card.dispose();
      entity.material.dispose();
      for (const material of entity.shadowMaterials) {
        material.dispose();
      }
      entity.footShadow.geometry.dispose();
      entity.footShadow.material.dispose();
    }
    this.characterGeo.dispose();
    this.pixelPass.dispose();
    this.bloomPass.dispose();
    this.gradingPass.dispose();
    this.outputPass.dispose();
    this.exposureBlend.dispose();
    this.composer.dispose();
    this.audio.dispose();
    this.lighting.dispose();
    this.rain.dispose();
    this.cafe.dispose();
    this.materials.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private get characters(): readonly CharacterEntity[] {
    return [this.yuuno, this.yamaru, ...this.customers.values()];
  }

  /**
   * 角色立牌，三件事都在这块平面上完成：
   * - 受光：按角色每个像素的法线，用和场景材质相同的公式计算环境光、天光、窗光、各盏点光源和聚光灯，
   *   朝灯的一侧亮、背光的一侧暗，冷暖色跟着灯走；角色自带的固定明暗已关掉。
   * - 遮挡：按角色那一层的深度逐像素写入场景深度，手伸到台面上方、端着的杯子、被吧台挡住的下半身都按像素遮挡。
   * - 阴影：渲染阴影时立牌临时转过去正对那盏灯，每盏灯投出的都是完整的剪影，不会被侧光拉扯变形。
   */
  private createCharacterEntity<TCard extends LitPixelCard>(
    card: TCard,
    shadowScaleX: number,
  ): CharacterEntity<TCard> {
    const { near, far, rootDistance, pixel, tanElevation } = card.depthReconstruction;
    const { points, spots } = this.lighting.characterLights;
    const vectors = (count: number) => Array.from({ length: count }, () => new Vector3());
    const pairs = (count: number) => Array.from({ length: count }, () => new Vector2());
    const material = new ShaderMaterial({
      uniforms: {
        map: { value: card.texture },
        characterDepth: { value: card.depthTexture },
        normalMap: { value: card.normalTexture },
        texel: { value: 1 / CARD_PIXELS },
        groundRow: { value: card.groundRowFromBottom },
        cameraRange: { value: new Vector3(near, far, rootDistance) },
        characterPixel: { value: pixel },
        tanElevation: { value: tanElevation },
        sceneScale: { value: LIT_PIXEL / pixel },
        sceneDepthRange: { value: this.camera.far - this.camera.near },
        cameraForward: { value: new Vector3() },
        ambientColor: { value: new Color() },
        hemiSky: { value: new Color() },
        hemiGround: { value: new Color() },
        sunColor: { value: new Color() },
        sunDirection: { value: new Vector3() },
        pointPositions: { value: vectors(points.length) },
        pointColors: { value: vectors(points.length) },
        pointRanges: { value: pairs(points.length) },
        spotPositions: { value: vectors(spots.length) },
        spotColors: { value: vectors(spots.length) },
        spotRanges: { value: pairs(spots.length) },
        spotDirections: { value: vectors(spots.length) },
        spotCones: { value: pairs(spots.length) },
        lightStrength: { value: 1 },
        minLight: { value: 0 },
        nightLight: { value: new Color() },
        lampShare: { value: 1 },
        fade: { value: 0 },
        sunWallX: { value: LIT_ROOM.minX },
        sunWindows: {
          value: this.cafe.sunWindows.map(({ y, z }) => new Vector4(y[0], y[1], z[0], z[1])),
        },
        maxLight: { value: 0 },
        bands: { value: 0 },
      },
      defines: {
        POINT_COUNT: points.length,
        SPOT_COUNT: spots.length,
        WINDOW_COUNT: this.cafe.sunWindows.length,
      },
      vertexShader: `
        varying vec2 vUv; varying vec3 vWorld;
        void main(){
          vUv=uv;
          vec4 world=modelMatrix*vec4(position,1.);
          vWorld=world.xyz;
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader: `
        uniform sampler2D map; uniform sampler2D characterDepth; uniform sampler2D normalMap; uniform float texel;
        uniform float groundRow; uniform vec3 cameraRange; uniform float characterPixel;
        uniform float tanElevation; uniform float sceneScale; uniform float sceneDepthRange; uniform vec3 cameraForward;
        uniform vec3 ambientColor; uniform vec3 hemiSky; uniform vec3 hemiGround;
        uniform vec3 sunColor; uniform vec3 sunDirection;
        uniform vec3 pointPositions[POINT_COUNT]; uniform vec3 pointColors[POINT_COUNT]; uniform vec2 pointRanges[POINT_COUNT];
        uniform vec3 spotPositions[SPOT_COUNT]; uniform vec3 spotColors[SPOT_COUNT]; uniform vec2 spotRanges[SPOT_COUNT];
        uniform vec3 spotDirections[SPOT_COUNT]; uniform vec2 spotCones[SPOT_COUNT];
        uniform float lightStrength; uniform float minLight; uniform float maxLight; uniform float bands;
        uniform vec3 nightLight; uniform float lampShare; uniform float fade;
        uniform float sunWallX; uniform vec4 sunWindows[WINDOW_COUNT];
        varying vec2 vUv; varying vec3 vWorld;

        // 和 three.js 点光源、聚光灯的物理衰减一致：range.x 是照射距离，range.y 是衰减指数。
        float falloff(float distance, vec2 range){
          float cutoff=range.x>0. ? pow(clamp(1.-pow(distance/range.x,4.),0.,1.),2.) : 1.;
          return cutoff/max(pow(distance,range.y),.01);
        }

        // 窗光只从左墙的窗洞进来：从 p 朝太阳反推到左墙，落在某扇窗的范围内才照得到。sunWindows 是 (y下, y上, z前, z后)。
        float sunReach(vec3 p){
          vec3 hit=p+sunDirection*((sunWallX-p.x)/sunDirection.x);
          float reach=0.;
          for(int i=0;i<WINDOW_COUNT;i++){
            vec4 w=sunWindows[i];
            reach=max(reach,step(w.x,hit.y)*step(hit.y,w.y)*step(w.z,hit.z)*step(hit.z,w.w));
          }
          return reach;
        }

        // 限定下限、分档、限定上限。分档向上取整；比第一档还暗时把第一档再细分，暗处同样是硬边明暗，又不会被抬亮。
        vec3 toneLevel(vec3 light, vec3 lowest){
          vec3 level=max(light,lowest);
          float luminance=dot(level,vec3(.2126,.7152,.0722));
          if(bands>.5){
            float steps=luminance*bands>1. ? bands : bands*4.;
            level*=(ceil(luminance*steps)/steps)/max(luminance,1e-4);
          }
          // 浅色衣服离灯很近时会被照得发白并触发泛光，超过上限按亮度整体缩回，保留灯光的颜色。
          // 放在分档之后，向上取整不会再把亮度推过上限。
          luminance=dot(level,vec3(.2126,.7152,.0722));
          return level*min(1.,maxLight/max(luminance,1e-4));
        }

        void main(){
          vec4 color=texture2D(map,vUv);
          if(color.a<.5)discard;
          // 描边像素没有深度，取相邻像素里最近的；头顶的情绪符号四周都没有深度，就当作在立牌平面上。
          float depth=texture2D(characterDepth,vUv).r;
          if(depth>=1.){
            depth=min(
              min(texture2D(characterDepth,vUv+vec2(texel,0.)).r,texture2D(characterDepth,vUv-vec2(texel,0.)).r),
              min(texture2D(characterDepth,vUv+vec2(0.,texel)).r,texture2D(characterDepth,vUv-vec2(0.,texel)).r));
          }
          float offset=0.;
          if(depth<1.){
            // 这个像素沿视线比脚底平面靠后多少，再扣掉立牌平面在这一行本身的前后位置：竖直平面越往上越靠近相机。
            float along=cameraRange.x+depth*(cameraRange.y-cameraRange.x)-cameraRange.z;
            float rise=(vUv.y/texel-groundRow)*characterPixel;
            offset=(along+rise*tanElevation)*sceneScale;
          }
          // 正交相机的深度和距离成正比，直接按距离差换算。
          gl_FragDepth=gl_FragCoord.z+offset/sceneDepthRange;

          // 身体按法线受光。描边像素自己没有法线，借相邻像素的法线一起受光，暗处变暗、灯下变暖；
          // 头顶的情绪符号四周都没有法线，保持原色。
          vec3 shaded=color.rgb;
          vec4 packed=texture2D(normalMap,vUv);
          if(packed.a<.5){packed=texture2D(normalMap,vUv+vec2(texel,0.));}
          if(packed.a<.5){packed=texture2D(normalMap,vUv-vec2(texel,0.));}
          if(packed.a<.5){packed=texture2D(normalMap,vUv+vec2(0.,texel));}
          if(packed.a<.5){packed=texture2D(normalMap,vUv-vec2(0.,texel));}
          if(packed.a>.5){
            vec3 n=normalize(transpose(mat3(viewMatrix))*(packed.xyz*2.-1.));
            vec3 p=vWorld+cameraForward*offset;
            vec3 irradiance=ambientColor+mix(hemiGround,hemiSky,.5*n.y+.5)+sunColor*max(dot(n,sunDirection),0.)*sunReach(p);
            for(int i=0;i<POINT_COUNT;i++){
              vec3 l=pointPositions[i]-p;
              float d=length(l);
              irradiance+=pointColors[i]*falloff(d,pointRanges[i])*max(dot(n,l/d),0.);
            }
            for(int i=0;i<SPOT_COUNT;i++){
              vec3 l=spotPositions[i]-p;
              float d=length(l);
              float cone=smoothstep(spotCones[i].x,spotCones[i].y,dot(l/d,spotDirections[i]));
              irradiance+=spotColors[i]*falloff(d,spotRanges[i])*cone*max(dot(n,l/d),0.);
            }
            // 漫反射按 Lambert（除以 π），和场景材质一致；再按面板设置放大。
            vec3 light=irradiance*.3183099*lightStrength;
            // 亮灯和熄灯各有一个下限，按亮着的灯的比例过渡。
            shaded=color.rgb*mix(toneLevel(light,nightLight),toneLevel(light,vec3(minLight)),lampShare);
          }
          // 褪色：换成同样亮度的灰。
          gl_FragColor=vec4(mix(shaded,vec3(dot(shaded,vec3(.2126,.7152,.0722))),fade),1.);
          #include <colorspace_fragment>
        }`,
    });

    // 渲染阴影时立牌转过去正对阴影相机，也就是那盏灯：按立牌中心到灯的水平方向重新摆放四个顶点。
    const faceLight = (shader: { vertexShader: string }) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <project_vertex>",
        `vec4 cardCenter=modelMatrix*vec4(0.,0.,0.,1.);
        vec2 toLight=normalize(cameraPosition.xz-cardCenter.xz);
        vec3 across=vec3(toLight.y,0.,-toLight.x);
        vec3 cardWorld=cardCenter.xyz+across*transformed.x*length(modelMatrix[0].xyz)+vec3(0.,transformed.y*length(modelMatrix[1].xyz),0.);
        vec4 mvPosition=viewMatrix*vec4(cardWorld,1.);
        gl_Position=projectionMatrix*mvPosition;`,
      );
    };
    const depthMaterial = new MeshDepthMaterial({
      depthPacking: RGBADepthPacking,
      map: card.texture,
      alphaTest: 0.5,
    });
    depthMaterial.onBeforeCompile = faceLight;
    // 点光源的阴影按到灯的距离记录，世界坐标也要换成转过去之后的位置。
    const distanceMaterial = new MeshDistanceMaterial({ map: card.texture, alphaTest: 0.5 });
    distanceMaterial.onBeforeCompile = (shader) => {
      faceLight(shader);
      shader.vertexShader = shader.vertexShader.replace(
        "#include <worldpos_vertex>",
        "vec4 worldPosition=vec4(cardWorld,1.);",
      );
    };

    const mesh = new Mesh(this.characterGeo, material);
    mesh.scale.x = CARD_PIXELS * LIT_PIXEL;
    mesh.castShadow = true;
    mesh.customDepthMaterial = depthMaterial;
    mesh.customDistanceMaterial = distanceMaterial;
    this.scene.add(mesh);

    // 落地阴影：贴在地板和地毯上方一点的半透明暗色椭圆，跟着角色走，角色才像站在地上。
    // 灯光投下的剪影在多灯的地方会被冲淡，这块阴影不受灯光影响，始终压在脚下。
    // 大小和角色预览页一致：屏幕上左右 9 像素、上下 3.5 像素；地面的前后方向在 30° 俯视下缩成 sin30。
    const footShadow = new Mesh(
      new CircleGeometry(1, 24).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: "#000000", transparent: true, depthWrite: false }),
    );
    footShadow.scale.x = shadowScaleX;
    footShadow.position.y = 0.012;
    this.scene.add(footShadow);
    return {
      card,
      mesh,
      material,
      shadowMaterials: [depthMaterial, distanceMaterial],
      footShadow,
    };
  }

  /** 把当前各盏灯的位置、颜色、强度、照射范围写进所有角色立牌的受光参数。调光参数改变后调用。 */
  private updateCharacterLighting() {
    const { ambient, hemi, sun, points, spots } = this.lighting.characterLights;
    for (const entity of this.characters) {
      const uniforms = entity.material.uniforms;
      uniforms.ambientColor.value.copy(ambient.color).multiplyScalar(ambient.intensity);
      uniforms.hemiSky.value.copy(hemi.color).multiplyScalar(hemi.intensity);
      uniforms.hemiGround.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity);
      uniforms.sunColor.value.copy(sun.color).multiplyScalar(sun.intensity);
      uniforms.sunDirection.value.subVectors(sun.position, sun.target.position).normalize();
      for (const [index, light] of points.entries()) {
        uniforms.pointPositions.value[index].copy(light.position);
        uniforms.pointColors.value[index]
          .set(light.color.r, light.color.g, light.color.b)
          .multiplyScalar(light.intensity);
        uniforms.pointRanges.value[index].set(light.distance, light.decay);
      }
      for (const [index, light] of spots.entries()) {
        uniforms.spotPositions.value[index].copy(light.position);
        uniforms.spotColors.value[index]
          .set(light.color.r, light.color.g, light.color.b)
          .multiplyScalar(light.intensity);
        uniforms.spotRanges.value[index].set(light.distance, light.decay);
        uniforms.spotDirections.value[index]
          .subVectors(light.position, light.target.position)
          .normalize();
        uniforms.spotCones.value[index].set(
          Math.cos(light.angle),
          Math.cos(light.angle * (1 - light.penumbra)),
        );
      }
      uniforms.lightStrength.value = this.tuning.characterLightStrength;
      uniforms.minLight.value = this.tuning.characterMinLight;
      uniforms.nightLight.value.set(this.tuning.characterNightLight);
      uniforms.lampShare.value = this.lighting.litFraction;
      uniforms.maxLight.value = this.tuning.characterMaxLight;
      uniforms.bands.value = this.tuning.characterBands;
    }
  }

  /** 当前俯视角（弧度）。 */
  private get elevation() {
    return (this.elevationDegrees * Math.PI) / 180;
  }

  private reportCamera() {
    const yaw = ((Math.round((this.viewYaw * 180) / Math.PI) % 360) + 360) % 360;
    const elevation = Math.round(this.elevationDegrees);
    if (yaw === this.reportedCamera.yaw && elevation === this.reportedCamera.elevation) {
      return;
    }
    this.reportedCamera = { yaw, elevation };
    this.onCameraChange?.(this.reportedCamera);
  }

  /** 相机绕竖直轴转过的角度：正面为 0。 */
  private get cameraYaw() {
    return this.viewYaw;
  }

  /** 处理长按 Q/E 连续自由旋转，以及 90° 步进/磁吸/回正时的平滑缓动。 */
  private turnCamera(dt: number) {
    if (this.turnPress) {
      this.turnPress.elapsed += dt;
      if (!this.turnPress.continuous && this.turnPress.elapsed >= TURN_HOLD_THRESHOLD) {
        this.turnPress.continuous = true;
        this.yawTarget = null;
      }
      if (this.turnPress.continuous) {
        this.viewYaw += this.turnPress.dir * TURN_SPEED * dt;
        this.reportCamera();
        return;
      }
    }
    if (this.yawTarget !== null) {
      const diff = this.yawTarget - this.viewYaw;
      if (Math.abs(diff) < 0.0015) {
        this.viewYaw = this.yawTarget;
        this.yawTarget = null;
      } else {
        this.viewYaw += diff * (1 - Math.exp(-YAW_SNAP_SPEED * dt));
      }
      this.reportCamera();
    }
  }

  /**
   * 落点对齐屏幕像素，像素网格从世界原点量起，和相机中心对齐的是同一套：
   * 沿屏幕左右方向对齐 1 个像素；前后方向不取整（低俯视角下一个屏幕像素对应很长一段地面，
   * 取整会把角色挪出去很远、遮挡错位），而是把立牌上下挪不到 1 个像素，让脚底落在屏幕像素行上：
   * 立牌竖直挪 h，屏幕上挪 h·cos(俯角)。
   */
  private placeCharacter(entity: CharacterEntity, x: number, z: number, liftY: number) {
    const sin = Math.sin(this.cameraYaw);
    const cos = Math.cos(this.cameraYaw);
    const across = Math.round((x * cos - z * sin) / LIT_PIXEL) * LIT_PIXEL;
    const toward = x * sin + z * cos;
    const drop = toward * Math.sin(this.elevation);
    const lift = (drop - Math.round(drop / LIT_PIXEL) * LIT_PIXEL) / Math.cos(this.elevation);
    const placedX = across * cos + toward * sin;
    const placedZ = -across * sin + toward * cos;
    entity.mesh.position.set(
      placedX,
      liftY + lift - (entity.card.groundRowFromBottom * LIT_PIXEL) / Math.cos(this.elevation),
      placedZ,
    );
    entity.footShadow.position.x = placedX;
    entity.footShadow.position.z = placedZ;
  }

  /**
   * 相机对准玩家，转到当前视角和俯角；角色立牌和脚下阴影转向镜头并按俯角缩放，挡在镜头前的墙藏起来。
   *
   * 屏幕坐标用 across（向右）和 rise（向上）：一个世界点的 rise = 高度·cos(俯角) − 朝镜头的距离·sin(俯角)。
   * - 跟随：中心的 across、rise 取角色的位置和半身高。
   * - 不出店：店在某个方向比画面大时，中心限制在画面边缘不超出店外沿的范围里；比画面小时，店在画面里居中。
   *   画面最高处是远端的墙顶，最低处是近端的地面（近端的墙藏起来了）。
   * - 不闪：中心的 across、rise 都取整到 1 个像素，镜头移动时整幅画面按整像素平移。
   * 中心取在角色那一层进深上，高度按 rise 反推；正交相机沿视线前后挪中心，画面不变。
   */
  private aimCamera() {
    const yaw = this.cameraYaw;
    const sinYaw = Math.sin(yaw);
    const cosYaw = Math.cos(yaw);
    const cos = Math.cos(this.elevation);
    const sin = Math.sin(this.elevation);
    const across = (x: number, z: number) => x * cosYaw - z * sinYaw;
    const toward = (x: number, z: number) => x * sinYaw + z * cosYaw;
    const corners = [
      [LIT_ROOM.minX, LIT_ROOM.minZ],
      [LIT_ROOM.maxX, LIT_ROOM.minZ],
      [LIT_ROOM.minX, LIT_ROOM.maxZ],
      [LIT_ROOM.maxX, LIT_ROOM.maxZ],
    ] as const;
    const roomAcross = corners.map(([x, z]) => across(x, z));
    const roomToward = corners.map(([x, z]) => toward(x, z));
    const fit = (value: number, min: number, max: number, half: number) =>
      max - min <= 2 * half ? (min + max) / 2 : Math.min(Math.max(value, min + half), max - half);
    const focusX = this.controllable ? this.self.x : 0;
    const focusZ = this.controllable ? this.self.z : 0;
    const focusToward = toward(focusX, focusZ);
    const centerAcross =
      Math.round(
        fit(
          across(focusX, focusZ),
          Math.min(...roomAcross),
          Math.max(...roomAcross),
          this.camera.right,
        ) / LIT_PIXEL,
      ) * LIT_PIXEL;
    const centerRise =
      Math.round(
        fit(
          FOLLOW_HEIGHT * cos - focusToward * sin,
          Math.min(...roomToward.map((t) => -t * sin)),
          Math.max(...roomToward.map((t) => LIT_ROOM.wallHeight * cos - t * sin)),
          this.camera.top,
        ) / LIT_PIXEL,
      ) * LIT_PIXEL;
    this.viewCenter.set(
      centerAcross * cosYaw + focusToward * sinYaw,
      (centerRise + focusToward * sin) / cos,
      -centerAcross * sinYaw + focusToward * cosYaw,
    );

    this.camera.position.set(
      this.viewCenter.x + 16 * cos * sinYaw,
      this.viewCenter.y + 16 * sin,
      this.viewCenter.z + 16 * cos * cosYaw,
    );
    this.camera.lookAt(this.viewCenter);
    this.camera.updateMatrixWorld();
    for (const entity of this.characters) {
      this.camera.getWorldDirection(entity.material.uniforms.cameraForward.value);
      entity.mesh.rotation.y = yaw;
      // 立牌是竖直的平面，俯视下高度缩成 cos，放大回来正好一格对一个屏幕像素；脚下阴影同理按 sin。
      entity.mesh.scale.y = (CARD_PIXELS * LIT_PIXEL) / cos;
      entity.footShadow.rotation.y = yaw;
      // 15° 以下按 sin 放大会在地面上拉成很长一条，保持 15° 时的地面大小，屏幕上随俯视角压扁。
      entity.footShadow.scale.z = (3.5 * LIT_PIXEL) / Math.max(sin, Math.sin(Math.PI / 12));
    }
    // 0° 平视时地面是一条线，离地上座时脚悬在座面，两种情况都隐藏落地阴影；叶丸在小窝软垫内不显示地面阴影。
    this.yuuno.footShadow.visible = this.elevation > 0 && this.getSeatLift() < 0.02;
    this.cafe.cutAwayWalls(
      (["back", "left", "right", "front"] as const).filter(
        (side) => WALL_OUTWARD[side][0] * sinYaw + WALL_OUTWARD[side][1] * cosYaw > 0.01,
      ),
    );
    this.cafe.setOverheadVisible(this.elevationDegrees === 0);
  }

  private resize = () => {
    const clientW = Math.max(1, this.container.clientWidth);
    const clientH = Math.max(1, this.container.clientHeight);
    const scale = this.pixelGrid
      ? clientW / this.pixelGrid.width
      : Math.max(
          VIEW_GRID.minScale,
          Math.floor(Math.min(clientW / VIEW_GRID.width, clientH / VIEW_GRID.height)),
        );
    const pixelW = this.pixelGrid?.width ?? 2 * Math.ceil(clientW / scale / 2);
    const pixelH = this.pixelGrid?.height ?? 2 * Math.ceil(clientH / scale / 2);

    this.camera.left = (-pixelW * LIT_PIXEL) / 2;
    this.camera.right = (pixelW * LIT_PIXEL) / 2;
    this.camera.top = (pixelH * LIT_PIXEL) / 2;
    this.camera.bottom = (-pixelH * LIT_PIXEL) / 2;
    this.camera.updateProjectionMatrix();

    const cssW = pixelW * scale;
    const cssH = pixelH * scale;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const dprScale = Math.min(dpr, MAX_RENDER_WIDTH / Math.max(1, cssW));
    const renderW = Math.max(2, Math.round(cssW * dprScale));
    const renderH = Math.max(2, Math.round(cssH * dprScale));

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(renderW, renderH, false);
    this.pixelPass.setPixelSize(pixelW, pixelH);
    this.composer.setSize(renderW, renderH);
    this.bloomPass.setSize(renderW, renderH);
    this.exposureBlend.setSize(renderW, renderH);

    const canvas = this.renderer.domElement;
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.style.left = `${Math.floor((clientW - cssW) / 2)}px`;
    canvas.style.top = `${Math.floor((clientH - cssH) / 2)}px`;
  };

  private tick = (now: number) => {
    this.frameId = requestAnimationFrame(this.tick);
    const dt = Math.min(0.06, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.advance(dt);
  };

  /** 推进 dt 秒：角色、场景动画、镜头，然后渲染一帧。 */
  private advance(dt: number) {
    this.time += dt;

    if (this.brewTimer > 0) {
      this.brewTimer = Math.max(0, this.brewTimer - dt);
      if (this.brewTimer === 0 && this.stationaryLoop === "brew") {
        this.stationaryLoop = "idle";
        this.yuuno.card.setExpression("normal");
        this.yuuno.card.setLoop("idle");
        this.onStationaryLoopChange?.("idle");
      }
    }

    this.turnCamera(dt);
    this.tiltCamera(dt);
    const seatLoop = this.controllable ? this.updateSeatTransition(dt) : null;
    const walking = this.controllable && seatLoop === null && this.moveEightWay(dt);
    this.cafe.update(this.time, dt, this.self.x, this.self.z);
    this.lighting.update(this.time, dt);
    this.rain.update(this.time);
    this.updateInteractPrompt();
    this.aimCamera();
    this.audio.follow(this.earPosition.set(this.self.x, 1.1, this.self.z), this.camera.quaternion);
    const loop = seatLoop ?? (walking ? (this.running ? "run" : "walk") : this.stationaryLoop);
    // 脚步与走路动画的小碎步同频：走路每秒约 2.4 步，跑步约 3.8 步。
    if (loop === "walk" || loop === "run") {
      const before = this.stepCount;
      this.stepCount += (dt * (loop === "run" ? 12 : 7.5)) / Math.PI;
      if (Math.floor(this.stepCount) > Math.floor(before)) {
        this.audio.step(new Vector3(this.self.x, 0.05, this.self.z));
      }
    }
    this.yuuno.card.setFacing(this.self.facing, this.cameraYaw);
    this.yuuno.card.setLoop(loop);
    this.placeCharacter(this.yuuno, this.self.x, this.self.z, this.getSeatLift());
    this.yuuno.card.render(this.renderer, this.time);

    this.yamaru.card.setFacing(LIT_FOX_BED.facing, this.cameraYaw);
    this.placeCharacter(this.yamaru, LIT_FOX_BED.x, LIT_FOX_BED.z, LIT_FOX_BED.y);
    this.yamaru.card.render(this.renderer, this.time);

    for (const entity of this.customers.values()) {
      if (entity.mesh.visible) {
        entity.card.render(this.renderer, this.time);
      }
    }

    this.composer.render();
  }

  /** 将当前按住的方向键合成为相机空间 8 向世界移动朝向角（弧度），无按键或对向抵消时返回 null。 */
  private getMoveFacing(): number | null {
    let screenRight = 0;
    let screenUp = 0;
    for (const code of this.heldMoveKeys) {
      const dir = KEY_TO_DIRECTION[code];
      if (dir === "up") {
        screenUp += 1;
      } else if (dir === "down") {
        screenUp -= 1;
      } else if (dir === "right") {
        screenRight += 1;
      } else if (dir === "left") {
        screenRight -= 1;
      }
    }
    if (screenRight === 0 && screenUp === 0) {
      return null;
    }
    return Math.atan2(screenRight, -screenUp) + this.viewYaw;
  }

  /** 相对当前相机视角的 8 向合成移动：W 往屏幕上方、W+D 往屏幕右上方，速度严格归一化且支持斜角分轴贴墙滑动。 */
  private moveEightWay(dt: number): boolean {
    const targetFacing = this.getMoveFacing();
    if (targetFacing === null) {
      return false;
    }
    if (this.brewTimer > 0) {
      this.brewTimer = 0;
      this.yuuno.card.setExpression("normal");
    }
    this.self.facing = lerpAngle(
      this.self.facing,
      targetFacing,
      Math.min(1, dt * TURN_FACING_SPEED),
    );
    if (this.stationaryLoop !== "idle") {
      this.stationaryLoop = "idle";
      this.onStationaryLoopChange?.("idle");
    }
    const speed = this.running ? RUN_SPEED : WALK_SPEED;
    const nextX = this.self.x + Math.sin(targetFacing) * speed * dt;
    const nextZ = this.self.z + Math.cos(targetFacing) * speed * dt;
    if (!this.blocked(nextX, nextZ)) {
      this.self.x = nextX;
      this.self.z = nextZ;
    } else if (!this.blocked(nextX, this.self.z)) {
      this.self.x = nextX;
    } else if (!this.blocked(this.self.x, nextZ)) {
      this.self.z = nextZ;
    }
    return true;
  }

  private blocked(x: number, z: number) {
    if (
      x < LIT_WALKABLE.minX ||
      x > LIT_WALKABLE.maxX ||
      z < LIT_WALKABLE.minZ ||
      z > LIT_WALKABLE.maxZ
    ) {
      return true;
    }
    return LIT_OBSTACLES.some((rect) => {
      const nx = Math.min(Math.max(x, rect.minX), rect.maxX);
      const nz = Math.min(Math.max(z, rect.minZ), rect.maxZ);
      return Math.hypot(x - nx, z - nz) < LIT_CUSTOMER_RADIUS;
    });
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    this.running = event.shiftKey;
    const target = event.target as HTMLElement;
    if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") {
      return;
    }
    if (this.controllable && KEY_TO_DIRECTION[event.code]) {
      event.preventDefault();
      this.heldMoveKeys.add(event.code);
      return;
    }
    if (!event.repeat) {
      if (event.code === "KeyQ") {
        this.pressTurn(-1);
      } else if (event.code === "KeyE") {
        this.pressTurn(1);
      } else if (event.code === "KeyC") {
        this.holdTilt(1);
      } else if (event.code === "KeyZ") {
        this.holdTilt(-1);
      } else if (event.code === "KeyR") {
        this.resetCamera();
      } else if (this.controllable && event.code === "KeyF") {
        this.triggerInteract();
      } else if (this.enableDevShortcuts) {
        if (event.code === "Digit1") {
          this.playOneShot("wave");
        } else if (event.code === "Digit2") {
          this.playOneShot("bow");
        } else if (event.code === "Digit3") {
          this.playOneShot("serve");
        } else if (event.code === "Digit4") {
          this.toggleStationaryLoop("wipe");
        } else if (event.code === "Digit5") {
          this.showEmote("heart");
        }
      }
    }
  };

  private handleKeyUp = (event: KeyboardEvent) => {
    this.running = event.shiftKey;
    this.heldMoveKeys.delete(event.code);
    if (event.code === "KeyQ") {
      this.releaseTurn(-1);
    } else if (event.code === "KeyE") {
      this.releaseTurn(1);
    }
    if (
      (event.code === "KeyC" && this.heldTilt === 1) ||
      (event.code === "KeyZ" && this.heldTilt === -1)
    ) {
      this.heldTilt = 0;
    }
  };

  private handlePointerDown = (event: PointerEvent) => {
    if (event.button !== 2) {
      return;
    }
    this.turnPress = null;
    this.yawTarget = null;
    this.dragTurn = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY };
    this.renderer.domElement.setPointerCapture(event.pointerId);
  };

  private handlePointerMove = (event: PointerEvent) => {
    if (!this.dragTurn || this.dragTurn.pointerId !== event.pointerId) {
      return;
    }
    const dx = event.clientX - this.dragTurn.lastX;
    const dy = event.clientY - this.dragTurn.lastY;
    this.dragTurn.lastX = event.clientX;
    this.dragTurn.lastY = event.clientY;
    if (dx !== 0) {
      this.viewYaw -= dx * DRAG_TURN_RAD_PER_PX;
      this.reportCamera();
    }
    if (dy !== 0) {
      this.setElevationDegrees(this.elevationDegrees + dy * DRAG_TILT_DEG_PER_PX);
    }
  };

  private handlePointerUp = (event: PointerEvent) => {
    if (!this.dragTurn || this.dragTurn.pointerId !== event.pointerId) {
      return;
    }
    this.dragTurn = null;
    this.snapYawIfNear90();
  };

  private handleContextMenu = (event: MouseEvent) => {
    event.preventDefault();
  };

  private unlockAudio = () => {
    this.audio.unlock();
  };

  private handleBlur = () => {
    this.heldMoveKeys.clear();
    this.turnPress = null;
    this.heldTilt = 0;
    this.dragTurn = null;
    this.running = false;
  };
}
