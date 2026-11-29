"use client";

import type { LitCameraState } from "../engine/stage";

/** 调试台视角控件：短按 Q/E 步进 90°、长按连续 360°（±12° 磁吸）、滑条直调及 Z/C 俯视角控制。 */
export function CameraControls({
  camera,
  onPressTurn,
  onReleaseTurn,
  onSetYawDegrees,
  onResetCamera,
  onHoldTilt,
}: {
  camera: LitCameraState;
  onPressTurn: (direction: 1 | -1) => void;
  onReleaseTurn: (direction?: 1 | -1) => void;
  onSetYawDegrees: (degrees: number) => void;
  onResetCamera: () => void;
  onHoldTilt: (direction: 1 | -1 | 0) => void;
}) {
  return (
    <>
      <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-1.5 py-0.5">
        <button
          type="button"
          onPointerDown={() => onPressTurn(-1)}
          onPointerUp={() => onReleaseTurn(-1)}
          onPointerLeave={() => onReleaseTurn(-1)}
          className="cursor-pointer rounded-md px-1.5 py-1 text-amber-100/80 transition hover:text-amber-50"
        >
          ⟲ Q
        </button>
        <input
          type="range"
          min={0}
          max={360}
          step={1}
          value={camera.yaw}
          aria-label="横向转动角度"
          className="h-3.5 w-24 cursor-pointer accent-amber-300"
          onChange={(event) => onSetYawDegrees(event.target.valueAsNumber % 360)}
        />
        <span className="min-w-9 text-center font-mono tabular-nums text-amber-50">
          {camera.yaw}°
        </span>
        <button
          type="button"
          onPointerDown={() => onPressTurn(1)}
          onPointerUp={() => onReleaseTurn(1)}
          onPointerLeave={() => onReleaseTurn(1)}
          className="cursor-pointer rounded-md px-1.5 py-1 text-amber-100/80 transition hover:text-amber-50"
        >
          E ⟳
        </button>
        <button
          type="button"
          disabled={camera.yaw === 0 && camera.elevation === 30}
          onClick={onResetCamera}
          className="cursor-pointer rounded-md border border-white/10 bg-white/5 px-2 py-1 text-amber-100 transition hover:bg-amber-300/20 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-white/5"
        >
          复正
        </button>
      </div>

      <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 p-0.5">
        <button
          type="button"
          onPointerDown={() => onHoldTilt(-1)}
          onPointerUp={() => onHoldTilt(0)}
          onPointerLeave={() => onHoldTilt(0)}
          className="cursor-pointer rounded-md px-2 py-1 text-amber-100/80 transition hover:text-amber-50"
        >
          Z ▽
        </button>
        <span className="min-w-8 text-center text-amber-50">{camera.elevation}°</span>
        <button
          type="button"
          onPointerDown={() => onHoldTilt(1)}
          onPointerUp={() => onHoldTilt(0)}
          onPointerLeave={() => onHoldTilt(0)}
          className="cursor-pointer rounded-md px-2 py-1 text-amber-100/80 transition hover:text-amber-50"
        >
          △ C
        </button>
      </div>
    </>
  );
}
