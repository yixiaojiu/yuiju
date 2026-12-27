"use client";

import { Maximize2, Minimize2, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { OutfitName } from "../character/character-design";
import { type LitCameraState, YuuraStage } from "../engine/stage";

/** 咖啡馆营业时悠乃穿洛丽塔。 */
const INITIAL_OUTFIT: OutfitName = "lolita";
const DEFAULT_ELEVATION = 30;

/** 羽浦线上正式页（/yuura）：当前开放薄暮咖啡馆，悠乃安静待在吧台，玩家自由环顾场景。 */
export function YuuraPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<YuuraStage | null>(null);

  const [camera, setCamera] = useState<LitCameraState>({ yaw: 0, elevation: DEFAULT_ELEVATION });
  const [helpOpen, setHelpOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    const stage = new YuuraStage(container, {
      outfit: INITIAL_OUTFIT,
      maxElevation: 30,
      controllable: false,
      enableDevShortcuts: false,
      onCameraChange: setCamera,
    });
    stageRef.current = stage;
    return () => {
      stage.dispose();
      stageRef.current = null;
    };
  }, []);

  useEffect(() => {
    const syncFullscreen = () => {
      setFullscreen(document.fullscreenElement === rootRef.current);
    };
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  useEffect(() => {
    if (!helpOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Escape") {
        setHelpOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [helpOpen]);

  async function toggleFullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (rootRef.current) {
      await rootRef.current.requestFullscreen();
    }
  }

  function toggleMuted() {
    stageRef.current?.setMuted(!muted);
    setMuted(!muted);
  }

  const isOrtho = camera.yaw % 90 === 0;
  const isModified = camera.yaw !== 0 || camera.elevation !== DEFAULT_ELEVATION;

  return (
    <div ref={rootRef} className="relative h-dvh w-full overflow-hidden bg-[#0d0e16] select-none">
      <div ref={containerRef} className="absolute inset-0" />

      <div className="pointer-events-none absolute right-4 bottom-4 flex flex-col items-end gap-2">
        {helpOpen && (
          <div className="pointer-events-auto w-64 rounded-[3px] border border-[#5e4733] bg-[#16110e]/92 px-3 py-2.5 text-[11px] leading-relaxed text-[#dfd0bc] shadow-lg">
            <div className="mb-2 flex items-center justify-between border-b border-[#3a2c20] pb-1.5 text-[#c8a97e]">
              <span className="tracking-wider">视角操作</span>
              <span className="font-mono text-[10px] text-[#8d765d]">ESC 关闭</span>
            </div>
            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5">
              <dt className="font-mono text-[#e8cba0]">Q / E</dt>
              <dd className="text-[#c5b49e]">短按转 90° · 长按自由转</dd>
              <dt className="font-mono text-[#e8cba0]">右键拖拽</dt>
              <dd className="text-[#c5b49e]">360° 旋转与俯仰（近 90° 对齐）</dd>
              <dt className="font-mono text-[#e8cba0]">Z / C</dt>
              <dd className="text-[#c5b49e]">调俯视角（0°~30°）</dd>
              <dt className="font-mono text-[#e8cba0]">R</dt>
              <dd className="text-[#c5b49e]">回正默认视角</dd>
            </dl>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-1.5 opacity-75 transition-opacity hover:opacity-100">
          {isModified && (
            <button
              type="button"
              onClick={() => stageRef.current?.resetCamera()}
              title="回正默认视角 (R)"
              aria-label="回正默认视角"
              className="flex size-7 cursor-pointer items-center justify-center rounded-[3px] border border-[#5e4733] bg-[#16110e]/85 text-[#c8a97e] transition-colors hover:border-[#8e6d4b] hover:text-[#f2dec0]"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => stageRef.current?.stepYaw90(1)}
            title={`切换 90° 视角（当前 ${camera.yaw}° · 短按 Q/E）`}
            aria-label="顺时针切换 90 度视角"
            className="flex size-7 cursor-pointer items-center justify-center rounded-[3px] border border-[#5e4733] bg-[#16110e]/85 text-[#c8a97e] transition-colors hover:border-[#8e6d4b] hover:text-[#f2dec0]"
          >
            <svg
              viewBox="0 0 16 16"
              className="size-4"
              fill="none"
              aria-hidden="true"
              style={{
                transform: `rotate(${camera.yaw}deg)`,
                transition: "transform 80ms linear",
              }}
            >
              <rect x="7.25" y="1" width="1.5" height="1.5" fill="currentColor" opacity="0.45" />
              <rect x="13.5" y="7.25" width="1.5" height="1.5" fill="currentColor" opacity="0.45" />
              <rect x="7.25" y="13.5" width="1.5" height="1.5" fill="currentColor" opacity="0.45" />
              <rect x="1" y="7.25" width="1.5" height="1.5" fill="currentColor" opacity="0.45" />
              <polygon points="8,3 10.2,8 8,7.1 5.8,8" fill={isOrtho ? "#e8c488" : "#b89a74"} />
              <polygon points="8,13 9.8,8.3 8,9.1 6.2,8.3" fill="currentColor" opacity="0.45" />
            </svg>
          </button>

          <button
            type="button"
            onClick={toggleMuted}
            title={muted ? "打开声音" : "静音"}
            aria-label={muted ? "打开声音" : "静音"}
            aria-pressed={muted}
            className="flex size-7 cursor-pointer items-center justify-center rounded-[3px] border border-[#5e4733] bg-[#16110e]/85 text-[#c8a97e] transition-colors hover:border-[#8e6d4b] hover:text-[#f2dec0]"
          >
            {muted ? (
              <VolumeX className="size-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="size-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            title={fullscreen ? "退出全屏" : "全屏"}
            aria-label={fullscreen ? "退出全屏" : "进入全屏"}
            aria-pressed={fullscreen}
            className="flex size-7 cursor-pointer items-center justify-center rounded-[3px] border border-[#5e4733] bg-[#16110e]/85 text-[#c8a97e] transition-colors hover:border-[#8e6d4b] hover:text-[#f2dec0]"
          >
            {fullscreen ? (
              <Minimize2 className="size-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="size-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setHelpOpen((open) => !open)}
            title="操作说明"
            aria-label="操作说明"
            aria-expanded={helpOpen}
            className={`flex size-7 cursor-pointer items-center justify-center rounded-[3px] border font-mono text-xs transition-colors ${
              helpOpen
                ? "border-[#9a7652] bg-[#2a2018]/92 text-[#f2dec0]"
                : "border-[#5e4733] bg-[#16110e]/85 text-[#c8a97e] hover:border-[#8e6d4b] hover:text-[#f2dec0]"
            }`}
          >
            ?
          </button>
        </div>
      </div>
    </div>
  );
}
