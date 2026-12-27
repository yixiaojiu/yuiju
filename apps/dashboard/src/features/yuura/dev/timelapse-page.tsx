"use client";

import { useEffect, useRef, useState } from "react";
import { npcPresets } from "../character/npc/npc-presets";
import { YuuraStage } from "../engine/stage";
import { tuningAtHour } from "../engine/tuning";
import { isDoorNeeded } from "../scenes/cafe/cafe-visits";
import {
  exposuresAt,
  FPS,
  FRAME_COUNT,
  hourAt,
  lampsAt,
  moodAt,
  soundCues,
  VISITS,
  weatherAt,
} from "./timelapse-script";

/** 输出视频的画面尺寸（像素）：横屏 16:9。 */
const OUTPUT_WIDTH = 1920;
const OUTPUT_HEIGHT = 1080;
/** 画面分成的像素格，每格 5×5 像素：整间店连同前排座位都在画面里。 */
const PIXEL_GRID = { width: OUTPUT_WIDTH / 5, height: OUTPUT_HEIGHT / 5 };

type TimelapseRecorder = {
  fps: number;
  frameCount: number;
  /** 混音线索，录制脚本存成文件给合成脚本用。 */
  soundCues: ReturnType<typeof soundCues>;
  /** 推进一帧并渲染第 index 帧，返回 PNG 的 data URL。帧要按顺序从 0 开始取，场景动画按帧累计。 */
  renderFrame: (index: number) => string;
};

declare global {
  interface Window {
    /** 录制脚本从这里逐帧取画面（见 coverage/咖啡馆/延时摄影视频/录制）。 */
    yuuraTimelapse?: TimelapseRecorder;
  }
}

/**
 * 延时录制页（/yuura/dev/timelapse）：固定机位（俯视 50°、店居中），悠乃一直望着一个方向。
 * 舞台不自己刷新，每帧由录制脚本调用 window.yuuraTimelapse.renderFrame 按 1/30 秒推进。
 * 画布按设备像素比换算 CSS 尺寸，保证渲染出来正好是 1920×1080。
 */
export function TimelapsePage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState({ frame: 0, hour: hourAt(0), lamps: 0 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    container.style.width = `${OUTPUT_WIDTH / window.devicePixelRatio}px`;
    container.style.height = `${OUTPUT_HEIGHT / window.devicePixelRatio}px`;
    const stage = new YuuraStage(container, {
      outfit: "lolita",
      maxElevation: 50,
      pixelGrid: PIXEL_GRID,
      manualFrames: true,
      customerPresets: npcPresets
        .filter(({ category }) => category !== "manager")
        .map(({ id }) => id),
    });
    stage.setElevationDegrees(50);
    stage.toggleStationaryLoop("gaze");
    stage.setMuted(true);

    window.yuuraTimelapse = {
      fps: FPS,
      frameCount: FRAME_COUNT,
      soundCues: soundCues(),
      renderFrame(index) {
        const seconds = index / FPS;
        const hour = hourAt(seconds);
        const lamps = lampsAt(hour);
        const { yuuno, saturation } = moodAt(seconds);
        stage.setYuunoMood(yuuno);
        stage.applyTuning({ ...tuningAtHour(hour % 24), saturation });
        stage.setWeather(weatherAt(hour));
        stage.setClock(hour % 24);
        stage.setLamps(lamps);
        stage.setShopDoorOpen(isDoorNeeded(VISITS, seconds));
        const dataUrl = stage.renderFrame(1 / FPS, exposuresAt(seconds)).toDataURL("image/png");
        setPreview({ frame: index, hour, lamps });
        return dataUrl;
      },
    };
    return () => {
      window.yuuraTimelapse = undefined;
      stage.dispose();
    };
  }, []);

  return (
    <div className="flex min-h-dvh flex-col items-center gap-3 bg-[#0d0c12] p-4 text-xs text-amber-50">
      <div ref={containerRef} className="relative overflow-hidden" />
      <div className="flex items-center gap-4 font-mono tabular-nums">
        <span>
          帧 {preview.frame + 1}/{FRAME_COUNT}
        </span>
        <span>
          第 {Math.floor(preview.hour / 24) + 1} 天{" "}
          {String(Math.floor(preview.hour % 24)).padStart(2, "0")}:
          {String(Math.floor((preview.hour % 1) * 60)).padStart(2, "0")}
        </span>
        <span>灯 {Math.ceil(preview.lamps * 8)}/8</span>
        <input
          type="range"
          min={0}
          max={FRAME_COUNT - 1}
          value={preview.frame}
          onChange={(event) => window.yuuraTimelapse?.renderFrame(event.target.valueAsNumber)}
          className="h-3 w-64 accent-amber-300"
        />
      </div>
    </div>
  );
}
