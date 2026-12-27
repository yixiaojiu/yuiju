import type { MeshStandardMaterial, Object3D } from "three";
import type { LitMaterialOptions } from "../../../engine/materials";
import type { PropKit } from "./prop-shapes";

/**
 * 灯具：乳白玻璃吊灯、台灯、壁灯、蜡烛。灯罩用自发光材质，灯光本身由 lit-lighting 按灯具位置放置。
 * 每盏灯的灯罩由调用方传入单独一份材质（用 LAMP_GLOW 的配方创建），熄灯时只关掉这一盏的自发光。
 */

/** 灯罩和火苗的材质配方：乳白玻璃、布面灯罩、烛火。 */
export const LAMP_GLOW = {
  milkGlass: ["#fff3d6", { emissive: "#ffca7a", emissiveIntensity: 1.32, roughness: 0.28 }],
  fabric: ["#f6e6c4", { emissive: "#ffbe6a", emissiveIntensity: 0.92, roughness: 0.8 }],
  flame: ["#fff6dc", { emissive: "#ffbe55", emissiveIntensity: 1.65, roughness: 0.2 }],
} as const satisfies Record<string, readonly [string, LitMaterialOptions]>;

/** 吊灯：吊线从 topY 垂下，黄铜灯头，钟形乳白玻璃罩，罩口在 y。 */
export function addPendant(
  kit: PropKit,
  parent: Object3D,
  x: number,
  y: number,
  z: number,
  topY: number,
  glass: MeshStandardMaterial,
) {
  const { black, brass } = kit.palette;
  kit.rod(parent, black, [x, topY, z], [x, y + 0.2, z], 0.008);
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0.16],
      [0.035, 0.16],
      [0.04, 0.2],
      [0.018, 0.22],
      [0, 0.22],
    ]),
    brass,
    { at: [x, y, z], cast: false },
  );
  kit.mesh(
    parent,
    kit.lathe([
      [0.13, 0],
      [0.12, 0.03],
      [0.09, 0.09],
      [0.05, 0.14],
      [0.035, 0.165],
      [0, 0.17],
    ]),
    glass,
    { at: [x, y, z], cast: false },
  );
  kit.cylinder(parent, glass, x, z, [y, y + 0.012], 0.13, { cast: false });
}

/** 台灯：黄铜底座和灯杆，布面锥形灯罩。 */
export function addDeskLamp(
  kit: PropKit,
  parent: Object3D,
  x: number,
  y: number,
  z: number,
  scale: number,
  shade: MeshStandardMaterial,
) {
  const s = scale;
  const { brass } = kit.palette;
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0],
      [0.09 * s, 0],
      [0.09 * s, 0.015 * s],
      [0.03 * s, 0.04 * s],
      [0, 0.04 * s],
    ]),
    brass,
    { at: [x, y, z] },
  );
  kit.cylinder(parent, brass, x, z, [y + 0.04 * s, y + 0.27 * s], 0.014 * s);
  kit.mesh(
    parent,
    kit.lathe([
      [0.13 * s, 0.22 * s],
      [0.12 * s, 0.24 * s],
      [0.07 * s, 0.37 * s],
      [0, 0.37 * s],
    ]),
    shade,
    { at: [x, y, z], cast: false },
  );
}

/** 壁灯：墙上一块黄铜底板，短臂挑出一只乳白玻璃球。outward 是离开墙面的方向。 */
export function addWallSconce(
  kit: PropKit,
  parent: Object3D,
  at: readonly [number, number, number],
  outward: readonly [number, number],
  glass: MeshStandardMaterial,
) {
  const [x, y, z] = at;
  const [ox, oz] = outward;
  const { brass } = kit.palette;
  kit.blob(
    parent,
    brass,
    [x, y, z],
    [0.04 + Math.abs(oz) * 0.01, 0.06, 0.04 + Math.abs(ox) * 0.01],
  );
  kit.rod(parent, brass, [x, y, z], [x + ox * 0.12, y + 0.04, z + oz * 0.12], 0.01);
  kit.blob(parent, glass, [x + ox * 0.14, y + 0.09, z + oz * 0.14], [0.065, 0.06, 0.065], {
    cast: false,
  });
}

/** 蜡烛：黄铜烛台小碟、奶油色蜡烛、火苗。返回火苗，熄灭时把它藏起来。 */
export function addCandle(
  kit: PropKit,
  parent: Object3D,
  x: number,
  y: number,
  z: number,
  flame: MeshStandardMaterial,
) {
  const { brass, cream } = kit.palette;
  kit.mesh(
    parent,
    kit.lathe([
      [0, 0],
      [0.06, 0],
      [0.07, 0.014],
      [0.064, 0.018],
      [0, 0.012],
    ]),
    brass,
    { at: [x, y, z] },
  );
  kit.cylinder(parent, cream, x, z, [y + 0.012, y + 0.12], 0.035);
  return kit.blob(parent, flame, [x, y + 0.15, z], [0.016, 0.03, 0.016], {
    cast: false,
    receive: false,
  });
}
