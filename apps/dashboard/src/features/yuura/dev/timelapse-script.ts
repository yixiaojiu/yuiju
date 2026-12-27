import type { EyeShape } from "../character/character-design";
import type { YuunoMood } from "../engine/stage";
import type { LitWeather } from "../engine/tuning";
import { type CafeVisit, customerAt } from "../scenes/cafe/cafe-visits";

/**
 * 延时视频的时间线：19 个一模一样的日子越过越快，只有天气在换，段落跟着 BGM 走
 * （见 coverage/咖啡馆/延时摄影视频/构想.md）。
 * 视频时间用秒；店里的时间用从第 1 天 0 时起累计的小时数，第 2 天 7 时就是 31。
 */

export const FPS = 30;
export const DURATION_SECONDS = 133;
export const FRAME_COUNT = FPS * DURATION_SECONDS;

/** 开店时刻，以及灯全部熄灭的时刻（21:00 打烊）。 */
const OPEN_HOUR = 7;
const DARK_HOUR = 21.7;

/** 第 1 天开店在视频开始之前：第一帧就是亮着灯、有客人的早上 8 点。 */
const FIRST_OPEN_SECONDS = -1.3;
/** 每一天占视频多少秒：开店到灯全灭，熄灯到第二天开店。最后一天（第 19 天）单独写在 TIMELINE 里。 */
const DAYS: readonly (readonly [open: number, night: number])[] = [
  // 前奏，没有鼓
  [18.8, 2.2],
  // 19.7 秒鼓进来
  [15.8, 2.2],
  [12.8, 2.2],
  // 64.7 秒熄完灯，鼓停两小节；70.7 秒鼓回来
  [12, 6],
  [5.8, 2.2],
  [4.5, 2],
  [3.9, 1.6],
  [3.2, 1.3],
  [2.8, 1.2],
  [2.1, 0.9],
  [1.75, 0.75],
  [1.4, 0.6],
  [1.4, 0.6],
  [1.05, 0.45],
  [1.05, 0.45],
  [0.7, 0.3],
  [0.7, 0.3],
  [0.7, 0.3],
];
/** 比这更短的日子看不见客人走动，只拍到座位上的虚影。 */
const WALKING_MIN_OPEN_SECONDS = 5;

/** 视频时间和店里时间的对应点，中间匀速。 */
const TIMELINE: (readonly [seconds: number, hour: number])[] = [];
let opening = FIRST_OPEN_SECONDS;
for (const [day, [open, night]] of DAYS.entries()) {
  TIMELINE.push([opening, day * 24 + OPEN_HOUR], [opening + open, day * 24 + DARK_HOUR]);
  opening += open + night;
}
const LAST_DAY = DAYS.length * 24;
const NEXT_DAY = LAST_DAY + 24;
TIMELINE.push(
  [opening, LAST_DAY + OPEN_HOUR],
  // 尾奏，鼓停：突然慢下来，灯一盏盏熄灭
  [115.7, LAST_DAY + 21],
  [124.5, LAST_DAY + DARK_HOUR],
  // 正常速度，只剩挂钟滴答
  [128.8, LAST_DAY + DARK_HOUR + 4.3 / 3600],
  // 又一天开店，灯亮起来，停在和第一帧相同的时刻
  [129.6, NEXT_DAY + OPEN_HOUR],
  [130.3, NEXT_DAY + 7.5],
  [DURATION_SECONDS, NEXT_DAY + 8],
);

/** 每天轮换的天气：晴、雨、阴，在夜里慢慢变化。 */
const WEATHER_CYCLE: readonly LitWeather[] = [
  { cloud: 0, rain: 0 },
  { cloud: 1, rain: 0.9 },
  { cloud: 1, rain: 0 },
];

/** 悠乃和画面随视频时间的变化：头上扬的角度（负数是低头）、她褪色的程度、整个画面的饱和度，中间匀速。 */
const MOOD: readonly (readonly [
  seconds: number,
  pitch: number,
  fade: number,
  saturation: number,
])[] = [
  [0, 20, 0, 1.06],
  [35, 20, 0, 1.06],
  [64.7, 8, 0.25, 0.95],
  // 第 4 夜第一次低下头，第二天又抬起来一点
  [67.5, -14, 0.3, 0.92],
  [70.2, -14, 0.35, 0.9],
  [72, 2, 0.35, 0.88],
  [115.7, -16, 0.85, 0.5],
  [129.8, -16, 0.85, 0.5],
  // 灯又亮了，她抬起头
  [130.6, 20, 0.85, 0.5],
  [DURATION_SECONDS, 20, 0.85, 0.5],
];

/** 从视频第几秒起换成哪种眼睛，都选在熄灯的夜里换，看不出跳变。 */
const EYES: readonly (readonly [seconds: number, eyes: EyeShape])[] = [
  [0, "open"],
  [51.6, "dull"],
  [84, "hollow"],
];

/** 在按第 column 列升序排的表里找到 at 所在的一段，返回两端的行和 at 在其中的比例。at 必须在表的范围内。 */
function segmentAt<Row extends readonly number[]>(rows: readonly Row[], at: number, column = 0) {
  const index = rows.findIndex((row, i) => i > 0 && row[column] >= at);
  const from = rows[index - 1];
  const to = rows[index];
  return { from, to, k: (at - from[column]) / (to[column] - from[column]) };
}

/** 视频第 seconds 秒时店里的时间。 */
export function hourAt(seconds: number) {
  const { from, to, k } = segmentAt(TIMELINE, seconds);
  return from[1] + (to[1] - from[1]) * k;
}

/** 店里的时间对应视频的第几秒。 */
function secondsAt(hour: number) {
  const { from, to, k } = segmentAt(TIMELINE, hour, 1);
  return from[0] + (to[0] - from[0]) * k;
}

/** 第 day 天（从 0 起）的天气；视频结尾的那个早上和第 1 天一样是晴天。 */
function weatherOfDay(day: number) {
  return WEATHER_CYCLE[day > DAYS.length ? 0 : day % WEATHER_CYCLE.length];
}

/** 当天的天气保持到熄灯，凌晨 5 点前过渡成第二天的。 */
export function weatherAt(hour: number): LitWeather {
  const day = Math.floor((hour - 5) / 24);
  const today = weatherOfDay(day);
  const tomorrow = weatherOfDay(day + 1);
  const k = Math.max(0, (hour - day * 24 - DARK_HOUR) / (29 - DARK_HOUR));
  return {
    cloud: today.cloud + (tomorrow.cloud - today.cloud) * k,
    rain: today.rain + (tomorrow.rain - today.rain) * k,
  };
}

/** 视频第 seconds 秒时悠乃的状态和整个画面的饱和度。 */
export function moodAt(seconds: number): { yuuno: YuunoMood; saturation: number } {
  const { from, to, k } = segmentAt(MOOD, seconds);
  return {
    yuuno: {
      gaze: {
        pitch: from[1] + (to[1] - from[1]) * k,
        eyes: EYES.filter(([since]) => seconds >= since).at(-1)![1],
      },
      fade: from[2] + (to[2] - from[2]) * k,
    },
    saturation: from[3] + (to[3] - from[3]) * k,
  };
}

/** 营业时间的灯：7:00 开店后半小时内一盏盏亮起，21:00 打烊后 40 分钟内一盏盏熄灭。 */
export function lampsAt(hour: number) {
  const clock = hour % 24;
  if (clock < OPEN_HOUR) {
    return 0;
  }
  if (clock < 7.5) {
    return (clock - OPEN_HOUR) / 0.5;
  }
  if (clock < 21) {
    return 1;
  }
  return Math.max(0, 1 - (clock - 21) / (40 / 60));
}

/** 每天都一样的来访：进门时刻、谁、坐哪、起身时刻。同一个人、同一个座位的两次来访不能重叠。 */
const DAILY_VISITS: readonly (readonly [
  arrive: number,
  preset: CafeVisit["preset"],
  seat: string,
  leave: number,
])[] = [
  [7.1, "elder_vest", "seat-bench-1", 11.5],
  [8.2, "worker_trench", "seat-stool-2", 12.4],
  [9.2, "elder_cap", "seat-front-1-1", 14.0],
  [10.3, "traveler_bucket", "seat-front-0-0", 14.8],
  [11.4, "worker_ol", "seat-stool-0", 14.6],
  [12.2, "traveler_beret", "seat-bench-0", 16.6],
  [13.2, "traveler_hoodie", "seat-front-0-1", 17.4],
  [15.2, "student_bob", "seat-front-1-0", 18.8],
  [15.6, "student_bun", "seat-front-1-1", 18.8],
  [16.6, "worker_trench", "seat-stool-2", 20.5],
  [17.8, "worker_ol", "seat-stool-0", 20.4],
  [18.2, "elder_cap", "seat-bench-1", 20.7],
];

export const VISITS: readonly CafeVisit[] = [...DAYS.keys(), DAYS.length].flatMap((day) =>
  DAILY_VISITS.map(([arrive, preset, seat, leave]) => ({
    preset,
    seat,
    arrive: secondsAt(day * 24 + arrive),
    leave: secondsAt(day * 24 + leave),
    seatedOnly:
      secondsAt(day * 24 + 21) - secondsAt(day * 24 + OPEN_HOUR) < WALKING_MIN_OPEN_SECONDS,
  })),
);

/** 长曝光：每帧把前面这么多秒里客人经过的位置都拍进来，走动的客人变成拖影。 */
const EXPOSURE_SECONDS = 0.14;
/** 日子快到看不见走动时，曝光拉长到这么多秒，坐着的客人也只剩虚影。 */
const GHOST_EXPOSURE_SECONDS = 0.5;
const EXPOSURE_COUNT = 12;

/** 视频第 seconds 秒那一帧曝光期间客人先后的位置；期间没人变化时只需要一次曝光。 */
export function exposuresAt(seconds: number) {
  const ghosts = VISITS.some(
    ({ seatedOnly, arrive, leave }) =>
      seatedOnly && arrive <= seconds && leave > seconds - GHOST_EXPOSURE_SECONDS,
  );
  const span = ghosts ? GHOST_EXPOSURE_SECONDS : EXPOSURE_SECONDS;
  const exposures = Array.from({ length: EXPOSURE_COUNT }, (_, i) => {
    const at = seconds - (span * i) / EXPOSURE_COUNT;
    return VISITS.flatMap((visit) => customerAt(visit, at, ghosts ? at : seconds) ?? []);
  });
  const moving = exposures.some((customers) => customers.some(({ seatId }) => seatId === null));
  return ghosts || moving ? exposures : exposures.slice(0, 1);
}

/** 混音要用的线索：看得见的客人进门的时间，以及每一秒的雨量和店里人数。 */
export function soundCues() {
  const eachSecond = Array.from({ length: DURATION_SECONDS + 1 }, (_, seconds) => seconds);
  return {
    arrivals: VISITS.filter(({ arrive, seatedOnly }) => arrive >= 0 && !seatedOnly).map(
      ({ arrive }) => arrive,
    ),
    rain: eachSecond.map((seconds) => weatherAt(hourAt(seconds)).rain),
    customers: eachSecond.map(
      (seconds) => VISITS.filter((visit) => customerAt(visit, seconds, seconds) !== null).length,
    ),
  };
}
