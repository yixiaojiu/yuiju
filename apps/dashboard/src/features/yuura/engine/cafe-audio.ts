import { AudioListener, AudioLoader, type Quaternion, type Scene, type Vector3 } from "three";
import type { LitCafeHandles } from "../scenes/cafe/cafe-scene";

/** 音频素材目录（public/large 不进 git，素材来源见同目录 CREDITS.md）。 */
const AUDIO_ROOT = "/large/yuura/audio";

const SFX_FILES = {
  clockTick: "clock-tick.wav",
  clockTock: "clock-tock.wav",
  step1: "step-1.wav",
  step2: "step-2.wav",
  step3: "step-3.wav",
  step4: "step-4.wav",
  espresso: "espresso.wav",
  cashRegister: "cash-register.wav",
  doorOpen: "door-open.wav",
  doorClose: "door-close.wav",
  windChime: "wind-chime.wav",
  chairCreak: "chair-creak.wav",
  needleDrop: "needle-drop.wav",
  needleLift: "needle-lift.wav",
  vinylCrackle: "vinyl-crackle.wav",
  roomTone: "room-tone.wav",
  rain: "rain.wav",
} as const;

type SfxName = keyof typeof SFX_FILES;

/** 唱片机歌单：HoliznaCC0 的 lofi，按随机顺序轮流播放。 */
const PLAYLIST = [
  "01-letting-go-of-the-past.mp3",
  "02-old-age.mp3",
  "03-blue-skies.mp3",
  "04-clouds.mp3",
  "05-opinions.mp3",
];

const STEP_SOUNDS: readonly SfxName[] = ["step1", "step2", "step3", "step4"];

/** 各声音的音量（素材已统一到峰值 -3 dBFS / 音乐 -18 LUFS，这里只管混音比例）。 */
const GAIN = {
  clock: 0.2,
  step: 0.42,
  espresso: 0.75,
  cashRegister: 0.7,
  door: 0.6,
  windChime: 0.5,
  chairCreak: 0.45,
  needle: 0.55,
  vinylCrackle: 0.1,
  roomTone: 0.22,
  rain: 0.4,
  music: 0.35,
};

type SoundSources = LitCafeHandles["soundSources"];

export type CafeAudio = ReturnType<typeof createCafeAudio>;

/**
 * 咖啡馆声音：物件的声音从各自位置发出；监听器放在角色身上、朝向与镜头一致，远近按角色与声源的距离，左右声道按声源在画面里的左右。
 * 浏览器要求先有一次用户操作才能出声，unlock 之后才开始播放环境声和音乐。
 */
export function createCafeAudio(scene: Scene, sources: SoundSources, recordPlaying: boolean) {
  const listener = new AudioListener();
  scene.add(listener);
  const context = listener.context;
  const output = listener.getInput();

  let buffers: Record<SfxName, AudioBuffer> | null = null;
  let unlocked = false;
  let disposed = false;
  let recordOn = recordPlaying;
  let clockTock = false;
  const loopSources: AudioBufferSourceNode[] = [];

  /** 从世界坐标 position 发出声音的声像节点：房间约 7×5 米，离开 2.5 米后缓慢变小。 */
  function pannerAt(position: Vector3) {
    const panner = context.createPanner();
    panner.panningModel = "equalpower";
    panner.distanceModel = "inverse";
    panner.refDistance = 2.5;
    panner.rolloffFactor = 0.8;
    panner.positionX.value = position.x;
    panner.positionY.value = position.y;
    panner.positionZ.value = position.z;
    panner.connect(output);
    return panner;
  }

  /** 在 position 处播放一次音效，播完自动断开。 */
  function playAt(name: SfxName, position: Vector3, gain: number, rate = 1) {
    if (!buffers || !unlocked) {
      return;
    }
    const source = context.createBufferSource();
    source.buffer = buffers[name];
    source.playbackRate.value = rate;
    const volume = context.createGain();
    volume.gain.value = gain;
    const panner = pannerAt(position);
    source.connect(volume).connect(panner);
    source.onended = () => panner.disconnect();
    source.start();
  }

  /** 唱片机的黑胶底噪：一直循环，唱片停下时音量降到 0。 */
  const crackleGain = context.createGain();
  crackleGain.gain.value = recordOn ? GAIN.vinylCrackle : 0;
  crackleGain.connect(pannerAt(sources.recordPlayer));

  /** 隔着窗的雨声：一直循环，滤掉高频显得闷，音量跟着雨量走。 */
  const rainGain = context.createGain();
  rainGain.gain.value = 0;
  const rainMuffle = context.createBiquadFilter();
  rainMuffle.type = "lowpass";
  rainMuffle.frequency.value = 1800;
  rainGain.connect(rainMuffle).connect(output);

  // 音乐用流式播放，不整首解码进内存；接到唱片机位置的声像上。
  const music = document.createElement("audio");
  const shuffled = [...PLAYLIST].sort(() => Math.random() - 0.5);
  let trackIndex = 0;
  music.src = `${AUDIO_ROOT}/music/${shuffled[trackIndex]}`;
  music.addEventListener("ended", () => {
    trackIndex = (trackIndex + 1) % shuffled.length;
    music.src = `${AUDIO_ROOT}/music/${shuffled[trackIndex]}`;
    void music.play();
  });
  const musicGain = context.createGain();
  musicGain.gain.value = 0;
  context
    .createMediaElementSource(music)
    .connect(musicGain)
    .connect(pannerAt(sources.recordPlayer));

  function startMusic() {
    void music.play();
    musicGain.gain.setTargetAtTime(GAIN.music, context.currentTime, 0.4);
  }

  function startLoops(loaded: Record<SfxName, AudioBuffer>) {
    const room = context.createBufferSource();
    room.buffer = loaded.roomTone;
    room.loop = true;
    const roomGain = context.createGain();
    roomGain.gain.value = GAIN.roomTone;
    room.connect(roomGain).connect(output);
    room.start();

    const crackle = context.createBufferSource();
    crackle.buffer = loaded.vinylCrackle;
    crackle.loop = true;
    crackle.connect(crackleGain);
    crackle.start();

    const rain = context.createBufferSource();
    rain.buffer = loaded.rain;
    rain.loop = true;
    rain.connect(rainGain);
    rain.start();

    loopSources.push(room, crackle, rain);
  }

  const loader = new AudioLoader();
  void Promise.all(
    Object.entries(SFX_FILES).map(async ([name, file]) => {
      const buffer = await loader.loadAsync(`${AUDIO_ROOT}/sfx/${file}`);
      return [name, buffer] as const;
    }),
  ).then((entries) => {
    if (disposed) {
      return;
    }
    buffers = Object.fromEntries(entries) as Record<SfxName, AudioBuffer>;
    if (unlocked) {
      startLoops(buffers);
    }
  });

  return {
    /** 第一次用户操作时调用：恢复音频上下文，开始环境声，唱片机在转就开始放歌。 */
    unlock() {
      if (unlocked) {
        return;
      }
      unlocked = true;
      void context.resume();
      if (buffers) {
        startLoops(buffers);
      }
      if (recordOn) {
        startMusic();
      }
    },
    /** 每帧把监听器放到角色耳朵位置，朝向与镜头一致。 */
    follow(position: Vector3, orientation: Quaternion) {
      listener.position.copy(position);
      listener.quaternion.copy(orientation);
    },
    setMuted(muted: boolean) {
      listener.setMasterVolume(muted ? 0 : 1);
    },
    /** 雨量 0~1。 */
    setRain(amount: number) {
      rainGain.gain.setTargetAtTime(GAIN.rain * amount, context.currentTime, 0.4);
    },
    /** 钟摆经过中点：滴、答交替。 */
    clockTick() {
      playAt(clockTock ? "clockTock" : "clockTick", sources.clock, GAIN.clock);
      clockTock = !clockTock;
    },
    /** 一步脚步声：随机挑一个录音并微调音高，连续走路不重复。 */
    step(position: Vector3) {
      const name = STEP_SOUNDS[Math.floor(Math.random() * STEP_SOUNDS.length)];
      playAt(name, position, GAIN.step, 0.94 + Math.random() * 0.12);
    },
    espresso() {
      playAt("espresso", sources.espresso, GAIN.espresso);
    },
    cashRegister() {
      playAt("cashRegister", sources.cashRegister, GAIN.cashRegister);
    },
    /** 推拉店门，门头的玻璃风铃跟着响。 */
    door(open: boolean) {
      playAt(open ? "doorOpen" : "doorClose", sources.door, GAIN.door);
      playAt("windChime", sources.door, GAIN.windChime);
    },
    chairCreak(position: Vector3) {
      playAt("chairCreak", position, GAIN.chairCreak);
    },
    /** 唱片机落针开始放歌，或抬针停下（停下时保留播放进度，下次接着放）。 */
    setRecordPlaying(playing: boolean) {
      recordOn = playing;
      playAt(playing ? "needleDrop" : "needleLift", sources.recordPlayer, GAIN.needle);
      crackleGain.gain.setTargetAtTime(playing ? GAIN.vinylCrackle : 0, context.currentTime, 0.2);
      if (!unlocked) {
        return;
      }
      if (playing) {
        startMusic();
      } else {
        musicGain.gain.setTargetAtTime(0, context.currentTime, 0.15);
        setTimeout(() => {
          if (!recordOn) {
            music.pause();
          }
        }, 800);
      }
    },
    dispose() {
      disposed = true;
      for (const source of loopSources) {
        source.stop();
      }
      music.pause();
      music.removeAttribute("src");
      music.load();
      scene.remove(listener);
      output.disconnect();
    },
  };
}
