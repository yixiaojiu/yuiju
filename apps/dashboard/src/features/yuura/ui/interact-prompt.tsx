"use client";

import type { LitInteractPrompt } from "../engine/stage";

/** 客区可交互对象靠近时显示的浮动 [F] 交互胶囊（支持键盘 F 或点击触发）。 */
export function InteractPrompt({
  prompt,
  onTrigger,
}: {
  prompt: LitInteractPrompt;
  onTrigger: () => void;
}) {
  return (
    <div className="pointer-events-none absolute top-1/2 left-[60%] -translate-y-1/2">
      <button
        type="button"
        onClick={onTrigger}
        className="pointer-events-auto flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200/35 bg-[#16121c]/85 py-1.5 pr-3.5 pl-2 text-xs font-medium text-amber-50 shadow-xl backdrop-blur-md transition hover:border-amber-200/60 hover:bg-[#221a28]/90"
      >
        <span className="flex size-5 items-center justify-center rounded border border-amber-200/50 bg-amber-300/20 font-mono text-[11px] font-bold text-amber-200">
          F
        </span>
        <span>{prompt.label}</span>
      </button>
    </div>
  );
}
