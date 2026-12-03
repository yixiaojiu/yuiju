"use client";

import { useEffect, useRef, useState } from "react";
import {
  DepthTexture,
  type Group,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import {
  type CharacterDesign,
  defaultCharacterDesign,
  type OutfitName,
} from "../character/character-design";
import {
  createFoxCharacter,
  type FoxActionName,
  type FoxCharacter,
  foxActionLabels,
} from "../character/fox-character";
import { createModelView, type ModelView, type ModelViewMode } from "../character/model-view";
import { createNpcCharacter } from "../character/npc/npc-character";
import {
  type NpcPresetId,
  npcCategories,
  npcPresetMap,
  npcPresets,
} from "../character/npc/npc-presets";
import { type PixelActionName, pixelActions } from "../character/pixel-actions";
import {
  aimPixelCamera,
  createPixelCamera,
  createPixelCharacter,
  type EmoteName,
  type ExpressionName,
  emotes,
  expressions,
  INNER_SHADE,
  OUTLINE_SHADE,
  type PixelFocus,
} from "../character/pixel-character";
import { CharacterEditor, type DesignChange } from "./character-editor";

const width = 64,
  height = 64;
const actionNames = Object.keys(pixelActions) as PixelActionName[];
const foxActionNames = Object.keys(foxActionLabels) as FoxActionName[];
type PreviewTarget = "yuuno" | "yamaru" | "npc";
/** 常用朝向快捷按钮，配合下方 0°~360° 连续滑条随时检查任意角度。 */
const views = [
  { label: "正面", angle: 0 },
  { label: "30°", angle: 30 },
  { label: "朝右", angle: 90 },
  { label: "背面", angle: 180 },
  { label: "朝左", angle: 270 },
];
/**
 * 俯视角的档位（度），和光影喫茶店场景一致。造型细节按 30° 调，其他角度帽子、刘海和脸的相对位置会差一两个像素。
 */
/** 64×64 画面的取景：画面中心比头部中心低 10 个像素。 */
const focus: PixelFocus = { x: 0, z: 0, up: -10 };
/**
 * 编辑中的造型存在浏览器本地，刷新页面不丢。草稿记下它基于的默认造型，
 * 代码里的默认造型改过（比如草稿已经写回）之后，旧草稿不再载入。
 */
const DRAFT_KEY = "cafe.pixel-character.draft";
const defaultDesignJson = JSON.stringify(defaultCharacterDesign);
type Draft = { base: string; design: CharacterDesign };
const modelViewModes: [ModelViewMode, string][] = [
  ["free", "自由视角"],
  ["pixel", "同机位"],
];
/** 64×64 的格子叠在同机位画面上，每一格就是左边的一个像素。 */
const pixelGridStyle = {
  backgroundImage:
    "linear-gradient(to right, rgba(61,42,54,.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(61,42,54,.28) 1px, transparent 1px)",
  backgroundSize: `calc(100% / ${width}) calc(100% / ${height})`,
};
const selectedButton = "bg-[#51453f] text-[#fff9ee]";
const quietButton = "text-[#645a4e] hover:bg-[#e9e1d4]";

/**
 * 像素画面的后处理：场景先按像素网格渲染到离屏贴图，再画到屏幕上，同时加上自选色描边（和光影场景的立牌一致），
 * 并在脚底投影到画面上的位置画一个椭圆影子。
 */
function createInk(camera: OrthographicCamera, width: number, height: number) {
  const target = new WebGLRenderTarget(width, height, {
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthTexture: new DepthTexture(width, height),
  });
  const material = new ShaderMaterial({
    uniforms: {
      source: { value: target.texture },
      depth: { value: target.depthTexture },
      texel: { value: new Vector2(1 / width, 1 / height) },
      shade: { value: OUTLINE_SHADE },
      innerShade: { value: INNER_SHADE },
      // 前后两个部件相距超过 0.1 个世界单位时，在靠后的那一侧画内描边。
      depthGap: { value: 0.1 / (camera.far - camera.near) },
      shadowCenter: { value: new Vector2() },
      shadowRadius: { value: new Vector2(9 / width, 3.5 / height) },
      shadowAlpha: { value: 0 },
    },
    vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      uniform sampler2D source; uniform sampler2D depth; uniform vec2 texel; uniform vec3 shade; uniform vec3 innerShade;
      uniform float depthGap; uniform vec2 shadowCenter; uniform vec2 shadowRadius; uniform float shadowAlpha;
      varying vec2 vUv;
      // 沿一个方向判断要不要画内描边：近的一侧比自己近出 depthGap 以上才算两个部件前后相叠。
      // 同一个斜面上（比如压扁的帽顶、30° 俯视时几乎平行于视线），另一侧会远出差不多的量，
      // 减掉它就不会误画线。另一侧是透明背景时不画：这个像素挨着外轮廓，
      // 多半是曲面转到侧面的边缘，深度变化最陡，分不出是不是两个部件。
      bool crease(vec2 uv,vec2 offset,float d){
        float a=texture2D(depth,uv+offset).r,b=texture2D(depth,uv-offset).r;
        if(texture2D(source,a>b?uv+offset:uv-offset).a<.5)return false;
        return d-min(a,b)-max(max(a,b)-d,0.)>depthGap;
      }
      // 记下四邻里最靠前（深度最小）的不透明像素，外描边取它的颜色压暗。
      void closer(vec2 uv,inout vec4 picked,inout float pickedDepth){
        vec4 c=texture2D(source,uv); float d=texture2D(depth,uv).r;
        if(c.a>.5&&d<pickedDepth){picked=c;pickedDepth=d;}
      }
      void main(){
        vec4 c=texture2D(source,vUv);
        vec2 dx=vec2(texel.x,0.),dy=vec2(0.,texel.y);
        if(c.a<.5){
          vec4 picked=vec4(0.); float pickedDepth=2.;
          closer(vUv+dx,picked,pickedDepth); closer(vUv-dx,picked,pickedDepth);
          closer(vUv+dy,picked,pickedDepth); closer(vUv-dy,picked,pickedDepth);
          if(picked.a>.5){
            c=vec4(picked.rgb*shade,1.);
          }else{
            vec2 offset=(vUv-shadowCenter)/shadowRadius;
            c=vec4(vec3(.15,.18,.14),dot(offset,offset)<1.? shadowAlpha : 0.);
          }
        }else{
          float d=texture2D(depth,vUv).r;
          if(crease(vUv,dx,d)||crease(vUv,dy,d))c.rgb*=innerShade;
        }
        gl_FragColor=c;
        #include <colorspace_fragment>
      }`,
  });
  const screen = new Scene(),
    quad = new PlaneGeometry(2, 2);
  const surface = new Mesh(quad, material);
  surface.frustumCulled = false;
  screen.add(surface);
  const screenCamera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  return {
    /** 相机换了俯角后重新对准脚底的影子；0° 平视时地面看不到，影子藏起来。 */
    aimShadow(visible: boolean) {
      const ground = new Vector3(0, 0, 0).project(camera);
      material.uniforms.shadowCenter.value.set((ground.x + 1) / 2, (ground.y + 1) / 2);
      material.uniforms.shadowAlpha.value = visible ? 0.18 : 0;
    },
    render(renderer: WebGLRenderer, scene: Scene) {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(screen, screenCamera);
    },
    dispose() {
      quad.dispose();
      material.dispose();
      target.dispose();
    },
  };
}

export function PixelCharacterPreview() {
  const mount = useRef<HTMLDivElement>(null);
  const modelColumn = useRef<HTMLDivElement>(null);
  const modelFrame = useRef<HTMLDivElement>(null);
  const modelView = useRef<ModelView | null>(null);
  const [modelMode, setModelMode] = useState<ModelViewMode>("free");
  const [wireframe, setWireframe] = useState(false);
  const [pixelGrid, setPixelGrid] = useState(true);
  const [target, setTarget] = useState<PreviewTarget>("yuuno");
  const activeModel = useRef<{ root: Group; animate: (time: number) => void } | null>(null);
  const character = useRef<ReturnType<typeof createPixelCharacter> | null>(null);
  const fox = useRef<FoxCharacter | null>(null);
  const stage = useRef<{
    scene: Scene;
    camera: OrthographicCamera;
    ink: ReturnType<typeof createInk>;
  } | null>(null);
  const [design, setDesign] = useState(defaultCharacterDesign);
  const [angle, setAngle] = useState(0);
  const [elevation, setElevation] = useState(30);
  const dragAngleRef = useRef<{ pointerId: number; startX: number; startAngle: number } | null>(
    null,
  );
  // 右边「渲染前的 3D 模型」是否显示；关掉时像素结果占满整行，3D 模型也不再渲染。
  const [showModel, setShowModel] = useState(true);
  const showModelRef = useRef(true);
  useEffect(() => {
    showModelRef.current = showModel;
  }, [showModel]);
  const [looping, setLooping] = useState<PixelActionName>("idle");
  const [expression, setExpression] = useState<ExpressionName>("normal");
  const [outfit, setOutfit] = useState<OutfitName>("uniform");
  const [foxAction, setFoxAction] = useState<FoxActionName>("sit");
  const [npcPreset, setNpcPreset] = useState<NpcPresetId>("manager_bob");
  const angleRef = useRef(0);
  const outfitRef = useRef<OutfitName>("uniform");
  const loopingRef = useRef<PixelActionName>("idle");
  const expressionRef = useRef<ExpressionName>("normal");
  const foxActionRef = useRef<FoxActionName>("sit");
  useEffect(() => {
    angleRef.current = angle;
    loopingRef.current = looping;
    expressionRef.current = expression;
    outfitRef.current = outfit;
    foxActionRef.current = foxAction;
  }, [angle, looping, expression, outfit, foxAction]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramTarget = params.get("target");
    if (paramTarget === "yuuno" || paramTarget === "yamaru" || paramTarget === "npc") {
      setTarget(paramTarget);
    }
    const paramPreset = params.get("preset");
    if (paramPreset && paramPreset in npcPresetMap) {
      setNpcPreset(paramPreset as NpcPresetId);
    }
    const paramAngle = params.get("angle");
    if (paramAngle !== null && !Number.isNaN(Number(paramAngle))) {
      setAngle(((Number(paramAngle) % 360) + 360) % 360);
    }
    const paramElevation = params.get("elevation");
    if (paramElevation !== null && !Number.isNaN(Number(paramElevation))) {
      setElevation(Math.min(30, Math.max(0, Number(paramElevation))));
    }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(DRAFT_KEY);
    if (saved) {
      const draft = JSON.parse(saved) as Draft;
      if (draft.base === defaultDesignJson) {
        setDesign(draft.design);
      }
    }
  }, []);
  /** 改造型的同时写入草稿。写入放在 setDesign 的更新函数里，连续修改时每次都基于最新的造型。 */
  const changeDesign: DesignChange = (change) => {
    setDesign((current) => {
      const next = change(current);
      const draft: Draft = { base: defaultDesignJson, design: next };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      return next;
    });
  };

  useEffect(() => {
    const container = mount.current!;
    const renderer = new WebGLRenderer({
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
    });
    renderer.setSize(width, height, false);
    renderer.setClearColor(0, 0);
    const canvas = renderer.domElement;
    canvas.style.imageRendering = "pixelated";
    container.appendChild(canvas);
    const observer = new ResizeObserver(() => {
      const scale = Math.max(
        1,
        Math.floor(Math.min(container.clientWidth / width, container.clientHeight / height)),
      );
      canvas.style.width = width * scale + "px";
      canvas.style.height = height * scale + "px";
    });
    observer.observe(container);

    const scene = new Scene();
    const camera = createPixelCamera(width, height, focus);
    const ink = createInk(camera, width, height);
    ink.aimShadow(true);
    stage.current = { scene, camera, ink };
    const view = createModelView({
      column: modelColumn.current!,
      frame: modelFrame.current!,
      scene,
      pixelCamera: camera,
    });
    modelView.current = view;

    let previous = performance.now(),
      time = 0;
    renderer.setAnimationLoop((now) => {
      time += Math.min(0.06, (now - previous) / 1000);
      previous = now;
      const model = activeModel.current;
      if (!model) {
        return;
      }
      model.root.rotation.y = (angleRef.current * Math.PI) / 180;
      model.animate(time);
      ink.render(renderer, scene);
      if (showModelRef.current) {
        view.render();
      }
    });
    return () => {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      stage.current = null;
      modelView.current = null;
      view.dispose();
      ink.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, []);
  // 换俯角：像素相机重新对准，角色的起伏和情绪符号按相机实际朝向算，跟着变；3D 模型的「同机位」用的也是这台相机。
  useEffect(() => {
    const { camera, ink } = stage.current!;
    aimPixelCamera(camera, width, height, focus, (elevation * Math.PI) / 180);
    ink.aimShadow(elevation > 0);
  }, [elevation]);
  // 切换角色、NPC 候选或修改悠乃造型时重建当前预览模型，保留已选动作和角度。
  useEffect(() => {
    const { scene, camera } = stage.current!;
    if (target === "yamaru") {
      const model = createFoxCharacter(foxActionRef.current);
      scene.add(model.root);
      fox.current = model;
      character.current = null;
      activeModel.current = model;
      return () => {
        scene.remove(model.root);
        model.dispose();
        fox.current = null;
        activeModel.current = null;
      };
    }
    if (target === "npc") {
      const model = createNpcCharacter(npcPreset);
      scene.add(model.root);
      character.current = null;
      fox.current = null;
      activeModel.current = model;
      return () => {
        scene.remove(model.root);
        model.dispose();
        activeModel.current = null;
      };
    }
    const model = createPixelCharacter(camera, design, outfitRef.current);
    model.play(loopingRef.current);
    model.setExpression(expressionRef.current);
    scene.add(model.root);
    character.current = model;
    fox.current = null;
    activeModel.current = model;
    return () => {
      scene.remove(model.root);
      model.dispose();
      character.current = null;
      activeModel.current = null;
    };
  }, [target, design, npcPreset]);

  const activeNpc = npcPresetMap[npcPreset];
  const activeNpcCategory = npcCategories.find((item) => item.id === activeNpc.category)!;

  return (
    <main className="min-h-dvh bg-[#f6f2e9] px-4 py-6 text-[#403731] sm:px-8 md:py-10">
      <div className="mx-auto max-w-[1120px]">
        <header className="mb-5 flex items-end justify-between gap-3 border-b border-[#cfc6b8] pb-4">
          <h1 className="font-serif text-[28px] font-semibold tracking-[.04em] sm:text-[34px]">
            {target === "yuuno"
              ? "像素店员 · 悠乃"
              : target === "yamaru"
                ? "小狐狸 · 叶丸"
                : `薄暮咖啡 NPC · ${activeNpc.name}`}
          </h1>
          <div className="flex items-center gap-1 rounded-lg border border-[#cfc6b8] bg-[#faf7f0] p-1 text-sm">
            {(
              [
                ["yuuno", "悠乃"],
                ["yamaru", "叶丸"],
                ["npc", `NPC (${npcPresets.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={target === id}
                className={`cursor-pointer rounded-md px-3 py-1 transition ${
                  target === id ? selectedButton : quietButton
                }`}
                onClick={() => setTarget(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </header>
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_340px]">
          <section className="overflow-hidden rounded-2xl border border-[#ccc6b8] bg-[#faf7f0]">
            <div
              className={`grid h-[min(58dvh,510px)] min-h-[290px] bg-[#cbd7c3] ${showModel ? "grid-cols-2" : "grid-cols-1"}`}
            >
              <div className={`relative min-w-0 ${showModel ? "border-r border-[#b7c4ae]" : ""}`}>
                <div className="pointer-events-none absolute inset-x-3 top-2 flex items-center justify-between text-xs text-[#5d6b57]">
                  <span>像素结果 64×64</span>
                  <span className="text-[11px] opacity-75">左右拖动旋转</span>
                </div>
                <div
                  ref={mount}
                  className="flex h-full cursor-grab select-none items-center justify-center overflow-hidden touch-none active:cursor-grabbing"
                  onPointerDown={(event) => {
                    if (event.button !== 0) {
                      return;
                    }
                    event.preventDefault();
                    dragAngleRef.current = {
                      pointerId: event.pointerId,
                      startX: event.clientX,
                      startAngle: angleRef.current,
                    };
                    event.currentTarget.setPointerCapture(event.pointerId);
                  }}
                  onPointerMove={(event) => {
                    const drag = dragAngleRef.current;
                    if (!drag || drag.pointerId !== event.pointerId) {
                      return;
                    }
                    const delta = Math.round((event.clientX - drag.startX) * 0.8);
                    setAngle((((drag.startAngle + delta) % 360) + 360) % 360);
                  }}
                  onPointerUp={(event) => {
                    if (dragAngleRef.current?.pointerId === event.pointerId) {
                      dragAngleRef.current = null;
                    }
                  }}
                  onPointerCancel={(event) => {
                    if (dragAngleRef.current?.pointerId === event.pointerId) {
                      dragAngleRef.current = null;
                    }
                  }}
                />
              </div>
              <div className={`relative min-w-0 ${showModel ? "" : "hidden"}`}>
                <div className="absolute inset-x-3 top-2 z-10 flex flex-wrap items-center justify-between gap-1 text-xs text-[#5d6b57]">
                  <span>渲染前的 3D 模型</span>
                  <div className="flex flex-wrap gap-1">
                    {modelViewModes.map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={modelMode === mode}
                        className={`rounded px-1.5 py-0.5 ${modelMode === mode ? selectedButton : "hover:bg-[#b9c7b1]"}`}
                        onClick={() => {
                          setModelMode(mode);
                          modelView.current!.setMode(mode);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                    <button
                      type="button"
                      aria-pressed={wireframe}
                      className={`rounded px-1.5 py-0.5 ${wireframe ? selectedButton : "hover:bg-[#b9c7b1]"}`}
                      onClick={() => {
                        setWireframe(!wireframe);
                        modelView.current!.setWireframe(!wireframe);
                      }}
                    >
                      线框
                    </button>
                    {modelMode === "pixel" && (
                      <button
                        type="button"
                        aria-pressed={pixelGrid}
                        className={`rounded px-1.5 py-0.5 ${pixelGrid ? selectedButton : "hover:bg-[#b9c7b1]"}`}
                        onClick={() => setPixelGrid(!pixelGrid)}
                      >
                        像素网格
                      </button>
                    )}
                  </div>
                </div>
                <div
                  ref={modelColumn}
                  className="flex h-full items-center justify-center overflow-hidden"
                >
                  <div ref={modelFrame} className="relative">
                    {modelMode === "pixel" && pixelGrid && (
                      <div
                        className="pointer-events-none absolute inset-0"
                        style={pixelGridStyle}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {views.map((view) => (
                  <button
                    key={view.label}
                    type="button"
                    aria-pressed={angle === view.angle}
                    className={`rounded-md px-2.5 py-1.5 text-sm ${angle === view.angle ? selectedButton : quietButton}`}
                    onClick={() => setAngle(view.angle)}
                  >
                    {view.label}
                  </button>
                ))}
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={1}
                  value={angle}
                  aria-label="朝向角度"
                  className="ml-1 h-4 w-28 cursor-pointer accent-[#876950]"
                  onChange={(event) => setAngle(event.target.valueAsNumber % 360)}
                />
                <output className="w-10 text-right font-mono text-sm tabular-nums text-[#5e5145]">
                  {angle}°
                </output>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-pressed={showModel}
                  className={`mr-2 rounded-md px-2.5 py-1.5 text-sm ${showModel ? selectedButton : quietButton}`}
                  onClick={() => setShowModel(!showModel)}
                >
                  3D 模型
                </button>
                <span className="text-xs text-[#786c60]">俯视角</span>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={elevation}
                  aria-label="俯视角"
                  className="ml-2 h-4 w-28 cursor-pointer accent-[#876950]"
                  onChange={(event) => setElevation(event.target.valueAsNumber)}
                />
                <output className="w-8 text-right font-mono text-sm tabular-nums text-[#5e5145]">
                  {elevation}°
                </output>
              </div>
            </div>
            {target === "yuuno" ? (
              <div className="grid gap-3 border-t border-[#e4dccf] px-4 py-4 text-sm">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="w-20 text-xs text-[#786c60]">循环动作</span>
                  {actionNames
                    .filter((name) => pixelActions[name].loop)
                    .map((name) => (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={looping === name}
                        className={`rounded-md px-2.5 py-1.5 ${looping === name ? selectedButton : quietButton}`}
                        onClick={() => {
                          setLooping(name);
                          character.current?.play(name);
                        }}
                      >
                        {pixelActions[name].label}
                      </button>
                    ))}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="w-20 text-xs text-[#786c60]">一次性动作</span>
                  {actionNames
                    .filter((name) => !pixelActions[name].loop)
                    .map((name) => (
                      <button
                        key={name}
                        type="button"
                        className={`rounded-md px-2.5 py-1.5 ${quietButton}`}
                        onClick={() => character.current?.play(name)}
                      >
                        {pixelActions[name].label}
                      </button>
                    ))}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="w-20 text-xs text-[#786c60]">表情</span>
                  {(Object.keys(expressions) as ExpressionName[]).map((name) => (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={expression === name}
                      className={`rounded-md px-2.5 py-1.5 ${expression === name ? selectedButton : quietButton}`}
                      onClick={() => {
                        setExpression(name);
                        character.current?.setExpression(name);
                      }}
                    >
                      {expressions[name].label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="w-20 text-xs text-[#786c60]">情绪符号</span>
                  {(Object.keys(emotes) as EmoteName[]).map((name) => (
                    <button
                      key={name}
                      type="button"
                      className={`rounded-md px-2.5 py-1.5 ${quietButton}`}
                      onClick={() => character.current?.showEmote(name)}
                    >
                      {emotes[name].label}
                    </button>
                  ))}
                </div>
              </div>
            ) : target === "yamaru" ? (
              <div className="grid gap-3 border-t border-[#e4dccf] px-4 py-4 text-sm">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="w-20 text-xs text-[#786c60]">姿态动作</span>
                  {foxActionNames.map((name) => (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={foxAction === name}
                      className={`rounded-md px-2.5 py-1.5 ${foxAction === name ? selectedButton : quietButton}`}
                      onClick={() => {
                        setFoxAction(name);
                        fox.current?.play(name);
                      }}
                    >
                      {foxActionLabels[name]}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid gap-2.5 border-t border-[#e4dccf] px-4 py-4 text-sm">
                {npcCategories.map((category) => (
                  <div key={category.id} className="flex flex-wrap items-center gap-1.5">
                    <span className="w-24 text-xs font-medium text-[#786c60]">
                      {category.label}
                    </span>
                    {npcPresets
                      .filter((item) => item.category === category.id)
                      .map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={npcPreset === item.id}
                          className={`cursor-pointer rounded-md px-2.5 py-1.5 transition ${
                            npcPreset === item.id ? selectedButton : quietButton
                          }`}
                          onClick={() => setNpcPreset(item.id)}
                        >
                          {item.shortLabel}
                        </button>
                      ))}
                  </div>
                ))}
              </div>
            )}
          </section>
          {target === "yuuno" ? (
            <CharacterEditor
              design={design}
              outfit={outfit}
              onChange={changeDesign}
              onOutfitChange={(name) => {
                setOutfit(name);
                character.current?.setOutfit(name);
              }}
              onReset={() => {
                localStorage.removeItem(DRAFT_KEY);
                setDesign(defaultCharacterDesign);
              }}
            />
          ) : target === "yamaru" ? (
            <aside className="flex flex-col gap-3 rounded-2xl border border-[#ccc6b8] bg-[#faf7f0] p-4 text-sm text-[#5e5145]">
              <h2 className="font-serif text-base font-semibold text-[#403731]">叶丸设定</h2>
              <p className="text-xs leading-relaxed text-[#6b5e51]">
                参考《稻荷恋之歌》小狐狸体态，采用纯 3D 几何体三渲二构建，与悠乃共用 64×64
                像素比例尺（1 像素 = 0.04 单位），支持 360° 自由旋转与 0°~30° 俯视角。
              </p>
              <dl className="grid grid-cols-[72px_1fr] gap-y-2 border-t border-[#e4dccf] pt-3 text-xs">
                <dt className="text-[#8a7c6d]">毛色</dt>
                <dd>纯奶白色（耳内浅樱粉）</dd>
                <dt className="text-[#8a7c6d]">特征</dt>
                <dd>头顶一片 3D 翠绿小叶 + 高翘蓬松大尾</dd>
                <dt className="text-[#8a7c6d]">五官</dt>
                <dd>纯 3D 极简小豆眼（自动眨眼）与小黑鼻尖</dd>
                <dt className="text-[#8a7c6d]">咖啡馆位置</dt>
                <dd>右下角店门旁抹茶小窝（默认蜷缩打盹）</dd>
              </dl>
            </aside>
          ) : (
            <aside className="flex flex-col gap-3 rounded-2xl border border-[#ccc6b8] bg-[#faf7f0] p-4 text-sm text-[#5e5145]">
              <div>
                <div className="text-xs text-[#8a7c6d]">{activeNpcCategory.label}</div>
                <h2 className="mt-0.5 font-serif text-base font-semibold text-[#403731]">
                  {activeNpc.name}
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-[#6b5e51]">{activeNpc.tagline}</p>
              <p className="text-xs leading-relaxed text-[#7c7063]">{activeNpcCategory.summary}</p>
              <dl className="grid grid-cols-[72px_1fr] gap-y-2 border-t border-[#e4dccf] pt-3 text-xs">
                <dt className="text-[#8a7c6d]">编号</dt>
                <dd className="font-mono text-[#403731]">{activeNpc.id}</dd>
                <dt className="text-[#8a7c6d]">身高倍率</dt>
                <dd>{activeNpc.scale.toFixed(2)}×</dd>
                <dt className="text-[#8a7c6d]">五官风格</dt>
                <dd>降噪小五官（{activeNpc.eyes} / 自动眨眼）</dd>
                <dt className="text-[#8a7c6d]">站姿手位</dt>
                <dd>{activeNpc.handPose === "front" ? "身前轻拢" : "自然垂于体侧"}</dd>
              </dl>
              <div className="border-t border-[#e4dccf] pt-3">
                <div className="mb-2 text-xs text-[#8a7c6d]">低饱和复古色板</div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["发色", activeNpc.colors.hair],
                      ["上衣", activeNpc.colors.top],
                      ["内搭", activeNpc.colors.inner],
                      ["下装", activeNpc.colors.bottom],
                      ["点缀", activeNpc.colors.accent],
                      ["头饰", activeNpc.colors.headgear],
                    ] as const
                  ).map(([label, hex]) => (
                    <span
                      key={label}
                      className="inline-flex items-center gap-1 rounded border border-[#ded6c8] bg-[#f4efe6] px-1.5 py-0.5 text-[11px]"
                    >
                      <span
                        className="inline-block size-2.5 rounded-full border border-black/15"
                        style={{ backgroundColor: hex }}
                      />
                      {label}
                    </span>
                  ))}
                </div>
              </div>
            </aside>
          )}
        </div>
      </div>
    </main>
  );
}
