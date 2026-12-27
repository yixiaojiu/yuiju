"use client";

import { Maximize2, Minimize2, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { type OutfitName, outfitLabels } from "../character/character-design";
import type { PixelActionName } from "../character/pixel-actions";
import { type LitCameraState, type LitInteractPrompt, YuuraStage } from "../engine/stage";
import { type LitTuning, type LitWeather, tuningAtHour } from "../engine/tuning";
import { InteractPrompt } from "../ui/interact-prompt";
import { CameraControls } from "./camera-controls";
import { LightingPanel } from "./lighting-panel";

/** 调试台默认穿洛丽塔，方便直接对照营业状态。 */
const INITIAL_OUTFIT: OutfitName = "lolita";

/** 羽浦场景开发调试页（/yuura/dev/game）：复用线上舞台内核，外挂调光、动作与吧台道具调试工具。 */
export function DevGamePage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<YuuraStage | null>(null);

  // 调光面板在当前时刻的参数上实时修改；拖动时刻时载入那个时刻的整套参数。
  const [hour, setHour] = useState(15);
  const [tuning, setTuning] = useState<LitTuning>(tuningAtHour(15));
  const [lamps, setLamps] = useState(1);
  const [weather, setWeather] = useState<LitWeather>({ cloud: 0, rain: 0 });
  const [panelOpen, setPanelOpen] = useState(false);
  const [activeLoop, setActiveLoop] = useState<PixelActionName>("idle");
  const [outfit, setOutfit] = useState<OutfitName>(INITIAL_OUTFIT);
  const [camera, setCamera] = useState<LitCameraState>({ yaw: 0, elevation: 30 });
  const [interactPrompt, setInteractPrompt] = useState<LitInteractPrompt | null>(null);
  const [recordPlaying, setRecordPlaying] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    const stage = new YuuraStage(container, {
      outfit: INITIAL_OUTFIT,
      maxElevation: 60,
      controllable: true,
      enableDevShortcuts: true,
      onStationaryLoopChange: setActiveLoop,
      onCameraChange: setCamera,
      onInteractChange: setInteractPrompt,
    });
    stageRef.current = stage;
    return () => {
      stage.dispose();
      stageRef.current = null;
    };
  }, []);

  useEffect(() => {
    stageRef.current?.applyTuning(tuning);
  }, [tuning]);

  useEffect(() => {
    stageRef.current?.setClock(hour);
  }, [hour]);

  useEffect(() => {
    stageRef.current?.setLamps(lamps);
  }, [lamps]);

  useEffect(() => {
    stageRef.current?.setWeather(weather);
  }, [weather]);

  useEffect(() => {
    const syncFullscreen = () => {
      setFullscreen(document.fullscreenElement === rootRef.current);
    };
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  function toggleMuted() {
    stageRef.current?.setMuted(!muted);
    setMuted(!muted);
  }

  async function toggleFullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (rootRef.current) {
      await rootRef.current.requestFullscreen();
    }
  }

  return (
    <div ref={rootRef} className="relative h-dvh w-full overflow-hidden bg-[#0d0e16] select-none">
      <div ref={containerRef} className="absolute inset-0" />

      <div className="pointer-events-none absolute top-4 left-4 flex items-center gap-1.5 text-xs">
        <span className="rounded-lg border border-amber-300/35 bg-amber-300/15 px-2.5 py-1 font-medium text-amber-100 backdrop-blur-md">
          DEV 调试台
        </span>
        <Link
          href="/yuura"
          className="pointer-events-auto rounded-lg border border-amber-200/15 bg-[#121018]/80 px-2.5 py-1 text-amber-100/80 backdrop-blur-md transition hover:bg-amber-300/20 hover:text-amber-50"
        >
          线上页
        </Link>
        <Link
          href="/yuura/dev/character"
          className="pointer-events-auto rounded-lg border border-amber-200/15 bg-[#121018]/80 px-2.5 py-1 text-amber-100/80 backdrop-blur-md transition hover:bg-amber-300/20 hover:text-amber-50"
        >
          角色编辑器
        </Link>
      </div>

      <div className="pointer-events-none absolute top-4 right-4 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleMuted}
            title={muted ? "打开声音" : "静音"}
            aria-label={muted ? "打开声音" : "静音"}
            aria-pressed={muted}
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-amber-200/15 bg-[#121018]/80 px-2.5 py-1.5 text-xs text-amber-50 backdrop-blur-md hover:bg-amber-300/20"
          >
            {muted ? (
              <VolumeX className="size-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="size-3.5" aria-hidden="true" />
            )}
            <span>{muted ? "已静音" : "声音"}</span>
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={fullscreen ? "退出全屏" : "全屏"}
            aria-label={fullscreen ? "退出全屏" : "进入全屏"}
            aria-pressed={fullscreen}
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-amber-200/15 bg-[#121018]/80 px-2.5 py-1.5 text-xs text-amber-50 backdrop-blur-md hover:bg-amber-300/20"
          >
            {fullscreen ? (
              <Minimize2 className="size-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="size-3.5" aria-hidden="true" />
            )}
            <span>{fullscreen ? "退出全屏" : "全屏"}</span>
          </button>
          <button
            type="button"
            onClick={() => setPanelOpen(!panelOpen)}
            className="cursor-pointer rounded-lg border border-amber-200/15 bg-[#121018]/80 px-3 py-1.5 text-xs text-amber-50 backdrop-blur-md hover:bg-amber-300/20"
          >
            {panelOpen ? "收起调光" : "调光"}
          </button>
        </div>
        {panelOpen && (
          <LightingPanel
            tuning={tuning}
            onChange={setTuning}
            onReset={() => setTuning(tuningAtHour(hour))}
          />
        )}
      </div>

      {interactPrompt && (
        <InteractPrompt
          prompt={interactPrompt}
          onTrigger={() => stageRef.current?.triggerInteract()}
        />
      )}

      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-xl border border-amber-200/15 bg-[#121018]/80 px-3.5 py-2 text-xs whitespace-nowrap text-amber-50 shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => stageRef.current?.playOneShot("wave")}
            className="cursor-pointer rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-amber-100 transition hover:bg-amber-300/20"
          >
            挥手 (1)
          </button>
          <button
            type="button"
            onClick={() => stageRef.current?.playOneShot("bow")}
            className="cursor-pointer rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-amber-100 transition hover:bg-amber-300/20"
          >
            鞠躬 (2)
          </button>
          <button
            type="button"
            onClick={() => stageRef.current?.playOneShot("serve")}
            className="cursor-pointer rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-amber-100 transition hover:bg-amber-300/20"
          >
            上饮品 (3)
          </button>
          <button
            type="button"
            onClick={() => stageRef.current?.toggleStationaryLoop("wipe")}
            className={`cursor-pointer rounded-lg border px-2.5 py-1 transition ${
              activeLoop === "wipe"
                ? "border-amber-300/50 bg-amber-300/25 text-amber-50"
                : "border-white/10 bg-white/5 text-amber-100 hover:bg-amber-300/20"
            }`}
          >
            擦杯子 (4)
          </button>
          <button
            type="button"
            onClick={() => stageRef.current?.toggleStationaryLoop("gaze")}
            className={`cursor-pointer rounded-lg border px-2.5 py-1 transition ${
              activeLoop === "gaze"
                ? "border-amber-300/50 bg-amber-300/25 text-amber-50"
                : "border-white/10 bg-white/5 text-amber-100 hover:bg-amber-300/20"
            }`}
          >
            仰望
          </button>
          <button
            type="button"
            onClick={() => stageRef.current?.showEmote("heart")}
            className="cursor-pointer rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-amber-100 transition hover:bg-amber-300/20"
          >
            爱心 (5)
          </button>
          <button
            type="button"
            onClick={() => stageRef.current?.brewCoffee()}
            className={`cursor-pointer rounded-lg border px-2.5 py-1 transition ${
              activeLoop === "brew"
                ? "border-amber-300/50 bg-amber-300/25 text-amber-50"
                : "border-white/10 bg-white/5 text-amber-100 hover:bg-amber-300/20"
            }`}
          >
            冲煮
          </button>
          <button
            type="button"
            onClick={() => {
              const next = stageRef.current?.toggleRecordPlayer();
              if (next !== undefined) {
                setRecordPlaying(next);
              }
            }}
            className={`cursor-pointer rounded-lg border px-2.5 py-1 transition ${
              recordPlaying
                ? "border-amber-300/50 bg-amber-300/25 text-amber-50"
                : "border-white/10 bg-white/5 text-amber-100 hover:bg-amber-300/20"
            }`}
          >
            {recordPlaying ? "唱片·播" : "唱片·停"}
          </button>
          <button
            type="button"
            onClick={() => stageRef.current?.openCashRegister()}
            className="cursor-pointer rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-amber-100 transition hover:bg-amber-300/20"
          >
            收银
          </button>
        </div>

        <div className="h-4 w-px bg-white/15" />

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 p-0.5">
          {(Object.keys(outfitLabels) as OutfitName[]).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => {
                setOutfit(name);
                stageRef.current?.setOutfit(name);
              }}
              className={`cursor-pointer rounded-md px-2.5 py-1 transition ${
                outfit === name
                  ? "bg-amber-300/25 font-medium text-amber-50"
                  : "text-amber-100/60 hover:text-amber-50"
              }`}
            >
              {outfitLabels[name]}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1">
          <span className="text-amber-100/70">时刻</span>
          <input
            type="range"
            min={0}
            max={24}
            step={0.25}
            value={hour}
            onChange={(event) => {
              setHour(event.target.valueAsNumber);
              setTuning(tuningAtHour(event.target.valueAsNumber));
            }}
            className="h-3 w-28 accent-amber-300"
          />
          <output className="w-10 font-mono tabular-nums">
            {`${String(Math.floor(hour)).padStart(2, "0")}:${String((hour % 1) * 60).padStart(2, "0")}`}
          </output>
        </label>

        <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1">
          <span className="text-amber-100/70">灯</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.125}
            value={lamps}
            onChange={(event) => setLamps(event.target.valueAsNumber)}
            className="h-3 w-20 accent-amber-300"
          />
          <output className="w-6 font-mono tabular-nums">{lamps * 8}</output>
        </label>

        {(
          [
            ["cloud", "云量"],
            ["rain", "雨量"],
          ] as const
        ).map(([key, label]) => (
          <label
            key={key}
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1"
          >
            <span className="text-amber-100/70">{label}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={weather[key]}
              onChange={(event) => setWeather({ ...weather, [key]: event.target.valueAsNumber })}
              className="h-3 w-20 accent-amber-300"
            />
            <output className="w-8 font-mono tabular-nums">{weather[key].toFixed(2)}</output>
          </label>
        ))}

        <CameraControls
          camera={camera}
          onPressTurn={(direction) => stageRef.current?.pressTurn(direction)}
          onReleaseTurn={(direction) => stageRef.current?.releaseTurn(direction)}
          onSetYawDegrees={(degrees) => stageRef.current?.setYawDegrees(degrees)}
          onResetCamera={() => stageRef.current?.resetCamera()}
          onHoldTilt={(direction) => stageRef.current?.holdTilt(direction)}
        />

        <span className="pl-1 text-[11px] text-amber-100/55">
          WASD 8向移动 · Shift 跑步 · F 客区交互 · 1~5 测试动作 · 短按 QE 转90° /
          长按或右键拖拽旋转俯仰（±12°吸附）· R 复正 · ZC 俯视角
        </span>
      </div>
    </div>
  );
}
