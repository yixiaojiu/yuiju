import type { NpcPresetId } from "../../character/npc/npc-presets";
import type { PixelActionName } from "../../character/pixel-actions";
import type { LitCustomer } from "../../engine/stage";
import { LIT_SEATS } from "./cafe-scene";

/** 一次来访。时间都是视频里的秒数，不是店里的时刻。 */
export type CafeVisit = {
  preset: NpcPresetId;
  /** LIT_SEATS 里的座位 id。 */
  seat: string;
  /** 走进店门的时间。 */
  arrive: number;
  /** 从座位起身的时间。 */
  leave: number;
  /** 时间快到看不见走动：arrive 直接出现在座位上，leave 直接消失。 */
  seatedOnly: boolean;
};

type Point = readonly [number, number, number];

/** 延时摄影里客人走动的速度（米每秒）：真实步行不到一帧就走完，放慢到能看见一道拖影。 */
const DASH_SPEED = 7.5;
/** 正常走路的速度（米每秒），用来按走过的路程换算步子。 */
const STEP_SPEED = 1.15;
/** 在吧台前点单停留的秒数。 */
const ORDER_SECONDS = 0.17;
/** 坐着时每个姿势停留的秒数，时间一到直接跳到下一个，中间没有过渡。 */
const SEATED_HOLD_SECONDS = 0.27;

const DOOR: Point = [3.2, 0, 0.98];
/** 吧台前正对悠乃的位置。 */
const COUNTER: Point = [0.58, 0, 0];

/** 坐着时轮流出现的姿势：动作、动作第几秒的样子、身体侧转的角度（弧度）。 */
const SEATED_POSES: readonly { action: PixelActionName; at: number; turn: number }[] = [
  { action: "sit", at: 0, turn: 0 },
  { action: "drink", at: 2.8, turn: 0 },
  { action: "sit", at: 0, turn: 0.3 },
  { action: "phone", at: 0, turn: 0 },
  { action: "talk", at: 0.65, turn: -0.2 },
  { action: "phone", at: 0, turn: 0.15 },
  { action: "drink", at: 0, turn: 0 },
];

/** 从吧台走到座位的路点。长椅在桌子后面，要从两张桌子中间绕进去。 */
function seatRoute(seatId: string): Point[] {
  const seat = LIT_SEATS.find(({ id }) => id === seatId)!;
  const last: Point = [seat.at[0], 0, seat.at[1]];
  return seatId.startsWith("seat-bench-") && !seatId.startsWith("seat-bench-chair-")
    ? [COUNTER, [-1.7, 0, 0.4], [-2.7, 0, 0.4], seat.seatPos]
    : [COUNTER, last, seat.seatPos];
}

function routeLength(route: readonly Point[]) {
  return route
    .slice(1)
    .reduce((sum, [x, , z], i) => sum + Math.hypot(x - route[i][0], z - route[i][2]), 0);
}

/** 沿路点走了 distance 米时的位置和朝向，姿势是对应路程的走路步子。 */
function walkAlong(preset: NpcPresetId, route: readonly Point[], distance: number): LitCustomer {
  let left = distance;
  let segment = 0;
  let length = routeLength(route.slice(0, 2));
  while (left > length && segment < route.length - 2) {
    left -= length;
    segment += 1;
    length = routeLength(route.slice(segment, segment + 2));
  }
  const from = route[segment];
  const to = route[segment + 1];
  const k = left / length;
  return {
    preset,
    position: [
      from[0] + (to[0] - from[0]) * k,
      from[1] + (to[1] - from[1]) * k,
      from[2] + (to[2] - from[2]) * k,
    ],
    facing: Math.atan2(to[0] - from[0], to[2] - from[2]),
    action: "walk",
    actionTime: distance / STEP_SPEED,
    seatId: null,
  };
}

/** 坐在座位上的样子：来了之后每隔 SEATED_HOLD_SECONDS 换一个姿势。 */
function seatedCustomer({ preset, seat: seatId, arrive }: CafeVisit, seconds: number): LitCustomer {
  const seat = LIT_SEATS.find(({ id }) => id === seatId)!;
  const pose =
    SEATED_POSES[
      Math.floor(Math.max(0, seconds - arrive) / SEATED_HOLD_SECONDS) % SEATED_POSES.length
    ];
  return {
    preset,
    position: seat.seatPos,
    facing: seat.seatFacing + pose.turn,
    action: pose.action,
    actionTime: pose.at,
    seatId,
  };
}

/**
 * 视频第 seconds 秒时这位客人的样子，不在店里时返回 null。
 * 一次来访：进门 → 吧台前点单 → 入座 → 起身离店。
 * 坐姿按 poseSeconds 取：同一帧的多次曝光传同一个值，换姿势是干脆的跳变，不会糊成两个姿势叠在一起。
 */
export function customerAt(
  visit: CafeVisit,
  seconds: number,
  poseSeconds: number,
): LitCustomer | null {
  const { preset, seat: seatId, arrive, leave, seatedOnly } = visit;
  if (seatedOnly) {
    return seconds >= arrive && seconds < leave ? seatedCustomer(visit, poseSeconds) : null;
  }
  const enterRoute = [DOOR, COUNTER];
  const toSeat = seatRoute(seatId);
  const exitRoute = [...toSeat.slice(1).reverse(), DOOR];
  const ordering = arrive + routeLength(enterRoute) / DASH_SPEED;
  const ordered = ordering + ORDER_SECONDS;
  const seated = ordered + routeLength(toSeat) / DASH_SPEED;
  const gone = leave + routeLength(exitRoute) / DASH_SPEED;

  if (seconds < arrive || seconds >= gone) {
    return null;
  }
  if (seconds < ordering) {
    return walkAlong(preset, enterRoute, (seconds - arrive) * DASH_SPEED);
  }
  if (seconds < ordered) {
    return {
      preset,
      position: COUNTER,
      facing: Math.PI,
      action: "idle",
      actionTime: 0,
      seatId: null,
    };
  }
  if (seconds < seated) {
    return walkAlong(preset, toSeat, (seconds - ordered) * DASH_SPEED);
  }
  if (seconds < leave) {
    return seatedCustomer(visit, poseSeconds);
  }
  return walkAlong(preset, exitRoute, (seconds - leave) * DASH_SPEED);
}

/** 店门拉开需要的秒数，客人到门口之前就要开始开。 */
const DOOR_LEAD_SECONDS = 0.3;

/** 视频第 seconds 秒时店门要不要开着：这一刻或马上就有客人经过门口。 */
export function isDoorNeeded(visits: readonly CafeVisit[], seconds: number) {
  return visits.some((visit) =>
    [0, DOOR_LEAD_SECONDS / 2, DOOR_LEAD_SECONDS].some((ahead) => {
      const customer = customerAt(visit, seconds + ahead, seconds);
      return (
        customer !== null &&
        Math.hypot(customer.position[0] - DOOR[0], customer.position[2] - DOOR[2]) < 0.9
      );
    }),
  );
}
