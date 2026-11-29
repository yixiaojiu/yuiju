import { DataTexture, NearestFilter, RepeatWrapping, SRGBColorSpace } from "three";

type Rgba = readonly [number, number, number, number];

function hexToRgba(hex: string, alpha = 255): Rgba {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, alpha];
}

function clampByte(v: number) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function scaleRgba(base: Rgba, factor: number): Rgba {
  return [
    clampByte(base[0] * factor),
    clampByte(base[1] * factor),
    clampByte(base[2] * factor),
    base[3],
  ];
}

function hash2d(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createPixelTexture(
  width: number,
  height: number,
  paint: (x: number, y: number) => Rgba,
  /** 铺满表面的贴图要首尾相接地重复，图案贴图只贴一次。 */
  tiled = false,
) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = paint(x, y);
      const offset = ((height - 1 - y) * width + x) * 4;
      data[offset] = r;
      data[offset + 1] = g;
      data[offset + 2] = b;
      data[offset + 3] = a;
    }
  }
  const texture = new DataTexture(data, width, height);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  if (tiled) {
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
  }
  texture.needsUpdate = true;
  return texture;
}

function stampTexture(rows: readonly string[], palette: Record<string, string>) {
  const width = rows[0].length;
  const height = rows.length;
  const lookup = Object.fromEntries(
    Object.entries(palette).map(([key, hex]) => [key, hexToRgba(hex)]),
  );
  return createPixelTexture(width, height, (x, y) => {
    const cell = rows[y][x];
    return lookup[cell] ?? [0, 0, 0, 0];
  });
}

/**
 * 场景表面的像素贴图，尺寸按米来定，和俯视角无关。
 * 铺满表面的贴图（地板、土間、木条、台面、砂壁）在材质里按世界坐标铺，一个纹素是 2 个屏幕像素宽（0.056 米）见方，
 * 不管贴在多大的物体上、朝哪个方向、从哪个视角看，纹理的疏密都一样。
 * 图案贴图（长垫、木菜单、挂画）按物体自身的 UV 贴满一次，物体按纹素数换算成米来定尺寸。
 */
export function createLitTextures() {
  const created: DataTexture[] = [];
  const track = (t: DataTexture) => {
    created.push(t);
    return t;
  };

  // 木地板：偏深的町家旧木色，每块板 5 纹素宽（0.28 米），沿进深方向 24 纹素长，接缝错开。
  const planks = (hex: string) => {
    const base = hexToRgba(hex);
    return track(
      createPixelTexture(
        20,
        24,
        (x, y) => {
          const plank = Math.floor(x / 5);
          const lx = x % 5;
          const seamY = (y + plank * 9) % 24;
          if (lx === 0 || seamY === 0) {
            return scaleRgba(base, 0.6);
          }
          const tone = [1.0, 0.92, 1.04, 0.95][plank % 4];
          const grain = lx === 2 && seamY % 7 > 3 ? 0.94 : 1.0;
          return scaleRgba(base, tone * grain);
        },
        true,
      ),
    );
  };
  const woodFloorColor = planks("#7c4f31");
  // 吧台内的地板再深一档，自然分出店员区。
  const barFloorColor = planks("#603c27");

  // 门口土間的青灰石砖：每块 6 纹素见方，砖缝深色，每块砖的明暗略有不同。
  const stoneBase = hexToRgba("#7d7369");
  const domaColor = track(
    createPixelTexture(
      12,
      12,
      (x, y) => {
        if (x % 6 === 0 || y % 6 === 0) {
          return scaleRgba(stoneBase, 0.64);
        }
        return scaleRgba(stoneBase, 0.94 + hash2d(Math.floor(x / 6), Math.floor(y / 6)) * 0.12);
      },
      true,
    ),
  );

  // 老木台面：沉稳琥珀木色，每 4 纹素一道浅木纹。
  const honeyBase = hexToRgba("#be8446");
  const honeyWoodColor = track(
    createPixelTexture(
      8,
      8,
      (x, y) => {
        if (y % 4 === 0) {
          return scaleRgba(honeyBase, 0.86);
        }
        return scaleRgba(honeyBase, (x + y) % 5 === 0 ? 1.04 : 0.99);
      },
      true,
    ),
  );

  // 竖条木护墙板和吧台立面：町家深棕杉木色，每条 3 纹素宽。
  const slatBase = hexToRgba("#4d2f1f");
  const woodSlatsColor = track(
    createPixelTexture(
      6,
      6,
      (x) => {
        const m = x % 3;
        if (m === 0) {
          return scaleRgba(slatBase, 0.58);
        }
        if (m === 1) {
          return scaleRgba(slatBase, 1.08);
        }
        return slatBase;
      },
      true,
    ),
  );

  // 京都町家砂壁/京壁：暖灰土米色，用 2×2 粗颗粒低频起伏，转动镜头不闪。
  const wallBase = hexToRgba("#d8c29e");
  const plasterWallColor = track(
    createPixelTexture(
      16,
      16,
      (x, y) => scaleRgba(wallBase, 0.965 + hash2d(Math.floor(x / 2), Math.floor(y / 2)) * 0.055),
      true,
    ),
  );

  // 长椅角的素雅编织长垫：低饱和苔绿灰配深木边，18 × 44 纹素，铺满两张小桌底下。
  const benchRugColor = track(
    createPixelTexture(18, 44, (x, y) => {
      const edge = Math.min(x, 17 - x, y, 43 - y);
      if (edge === 0) {
        return hexToRgba("#3b3326");
      }
      if (edge === 2) {
        return hexToRgba("#d8c5a0");
      }
      return (x + y) % 8 === 0 ? hexToRgba("#7c8a62") : hexToRgba("#6b7955");
    }),
  );

  // 楼梯口「私人区域请勿入内」小木牌：14 × 8 纹素，浅米木底配醒目朱红字迹，一个纹素 1 个屏幕像素宽。
  const privateSignColor = track(
    stampTexture(
      [
        "OOOOOOOOOOOOOO",
        "OcccccccccccOO",
        "Oc.rr.rrrr.c.O",
        "Oc.rr.rrrr.c.O",
        "Oc..c.c..c.c.O",
        "Oc.rrrrrrrr..O",
        "OcccccccccccOO",
        "OOOOOOOOOOOOOO",
      ],
      {
        O: "#321d14",
        c: "#efe0be",
        ".": "#e2cfa6",
        r: "#a84438",
      },
    ),
  );

  // 老喫茶店木札菜单：28 × 16 纹素，深木框里挂着一排错落的浅木札与素雅字迹，一个纹素 1 个屏幕像素宽。
  const woodMenuColor = track(
    stampTexture(
      [
        "OOOOOOOOOOOOOOOOOOOOOOOOOOOO",
        "ObbbbbbbbbbbbbbbbbbbbbbbbbbO",
        "Ob.ppp.ppp.ppp.ppp.ppp.ppp.O",
        "Ob.pcp.pcp.pyp.pcp.pcp.pyp.O",
        "Ob.pcp.pcp.pyp.ppp.pcp.pyp.O",
        "Ob.ppp.pcp.pyp.pcp.pcp.ppp.O",
        "Ob.pcp.ppp.pyp.pcp.ppp.pyp.O",
        "Ob.pcp.pcp.ppp.pcp.pcp.pyp.O",
        "Ob.pcp.pcp.pyp.pcp.pcp.pyp.O",
        "Ob.ppp.pcp.pyp.ppp.pcp.ppp.O",
        "Ob.pcp.ppp.pyp.pcp.ppp.ppp.O",
        "Ob.pcp.ppp.ppp.ppp.pcp.bbb.O",
        "Ob.ppp.bbb.ppp.bbb.ppp.bbb.O",
        "Ob.bbb.bbb.bbb.bbb.bbb.bbb.O",
        "ObbbbbbbbbbbbbbbbbbbbbbbbbbO",
        "OOOOOOOOOOOOOOOOOOOOOOOOOOOO",
      ],
      {
        O: "#2e1a12",
        b: "#3e2418",
        ".": "#351f14",
        p: "#8c5c39",
        c: "#efe0be",
        y: "#f5d89e",
      },
    ),
  );

  // 素雅山水/暮色小挂画：18 × 14 纹素，一个纹素 1 个屏幕像素宽。
  const paintingWarm = track(
    stampTexture(
      [
        "OOOOOOOOOOOOOOOOOO",
        "OMMMMMMMMMMMMMMMMO",
        "OMssssssssssssssMO",
        "OMsssoooooooosssMO",
        "OMssooyyyyyyoossMO",
        "OMsssoooooooosssMO",
        "OMttttmmmmmtttttMO",
        "OMtttmmmmmmmttttMO",
        "OMttmmmmmmmmmtttMO",
        "OMbbbbbbbbbbbbbbMO",
        "OMddddbbbbbbddddMO",
        "OMddddddddddddddMO",
        "OMMMMMMMMMMMMMMMMO",
        "OOOOOOOOOOOOOOOOOO",
      ],
      {
        O: "#2b1a14",
        M: "#523220",
        s: "#d6ad78",
        o: "#ebd2a2",
        y: "#f7ecd2",
        t: "#8d6342",
        m: "#664937",
        b: "#7d6b56",
        d: "#3d271c",
      },
    ),
  );

  return {
    woodFloorColor,
    barFloorColor,
    domaColor,
    honeyWoodColor,
    woodSlatsColor,
    plasterWallColor,
    benchRugColor,
    privateSignColor,
    woodMenuColor,
    paintingWarm,
    dispose() {
      for (const t of created) {
        t.dispose();
      }
    },
  };
}

export type LitTextures = ReturnType<typeof createLitTextures>;
