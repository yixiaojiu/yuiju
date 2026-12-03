import {
  BufferGeometry,
  type Camera,
  Color,
  DataTexture,
  Float32BufferAttribute,
  type Group,
  Matrix4,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from "three";
import {
  FACE_PROFILE,
  type Folds,
  faceProfileRadius,
  PIXEL,
  type Ring,
  STAMP_GRID,
} from "../pixel-character";
import type { NpcEyeStyle, NpcMouthStyle, NpcPreset } from "./npc-presets";

const DEG = Math.PI / 180;

/** NPC 共用的肤色、腮红与嘴色。 */
export const BASE_SKIN = "#fce0ce";
export const WARM_SKIN = "#f6d5bf";
export const ELDER_SKIN = "#f2cfb8";
export const SOFT_BLUSH = "#efb0a8";
export const SOFT_MOUTH = "#cf8d86";

/** 脸部椭球半径与五官位置（头部局部坐标）；发型紧贴脸表面、眼镜对准眼睛都要用到。 */
export const FACE_RX = 0.285;
export const FACE_RY = 0.268;
export const FACE_RZ = 0.238;
export const EYE_Y = -0.025;
export const EYE_YAW = 28 * DEG;
const MOUTH_Y = -0.14;
/** 眼睛高度处的脸截面单位半径。 */
export const EYE_SLICE = faceProfileRadius(EYE_Y / FACE_RY);

/** 两档明暗共用的光照：与悠乃一致的光照方向与暗面色。 */
export const CEL_LIGHT = `
    float d=dot(normalize(vNormal),normalize(vec3(-.45,.75,.5)));
    vec3 shadow=vec3(.84,.74,.8);`;

/** 放样闭合体积（与悠乃相同算法，支持柔和竖褶）。 */
export function buildVolume(rings: readonly Ring[], folds: Folds = { count: 0, depth: 0 }) {
  const positions: number[] = [];
  const indices: number[] = [];
  const segments = 32;
  for (const [row, [y, x, z, rx, rz]] of rings.entries()) {
    for (let i = 0; i <= segments; i++) {
      const angle = ((i / segments) * 2 - 1) * Math.PI;
      const fold = 1 - folds.depth * Math.cos(angle * folds.count);
      positions.push(x + Math.sin(angle) * rx * fold, y, z + Math.cos(angle) * rz * fold);
      if (row > 0 && i < segments) {
        const a = (row - 1) * (segments + 1) + i;
        const b = a + segments + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  for (let i = 1; i < segments - 1; i++) {
    const top = (rings.length - 1) * (segments + 1);
    indices.push(0, i + 1, i, top, top + i, top + i + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute("normal");
  const startNormal = new Vector3();
  const endNormal = new Vector3();
  for (let row = 0; row < rings.length; row++) {
    const first = row * (segments + 1);
    const last = first + segments;
    startNormal
      .fromBufferAttribute(normals, first)
      .add(endNormal.fromBufferAttribute(normals, last))
      .normalize();
    normals.setXYZ(first, startNormal.x, startNormal.y, startNormal.z);
    normals.setXYZ(last, startNormal.x, startNormal.y, startNormal.z);
  }
  return geometry;
}

type EyePattern = { front: readonly string[]; side: readonly string[] };

/** NPC 降噪五官图章：小巧素雅，突出主角悠乃的 3×4 渐变紫大眼。 */
const NPC_EYE_PATTERNS: Record<NpcEyeStyle | "closed", EyePattern> = {
  dot: { front: ["dd", "dd"], side: ["d", "d"] },
  soft: { front: ["dd", "dd", "mm"], side: ["d", "d", "m"] },
  smile: { front: [".d.", "d.d"], side: ["dd", "d."] },
  calm: { front: ["dd", "mm"], side: ["d", "m"] },
  closed: { front: ["..", "dd"], side: ["..", "d."] },
};

const NPC_MOUTH_PATTERNS: Record<NpcMouthStyle, EyePattern | null> = {
  none: null,
  tiny: { front: ["q"], side: ["q"] },
  smile: { front: ["qq"], side: ["q"] },
};

type StampSlot = { texture: DataTexture; size: Vector2; origin: Vector2 };

function composeFrontEye(pattern: readonly string[], blush: number, mirrorX: boolean) {
  const w = pattern[0].length;
  const h = pattern.length;
  const paddedW = w + 2;
  const grid = Array.from({ length: h + 1 }, () => Array.from({ length: paddedW }, () => "."));
  for (let r = 0; r < h; r++) {
    const line = pattern[r];
    for (let c = 0; c < w; c++) {
      grid[r][1 + (mirrorX ? w - 1 - c : c)] = line[c];
    }
  }
  for (let k = 0; k < blush; k++) {
    const col = mirrorX ? paddedW - 1 - k : k;
    if (col >= 0 && col < paddedW) {
      grid[h][col] = "b";
    }
  }
  return { rows: grid.map((cells) => cells.join("")), originX: paddedW / 2, originY: h / 2 };
}

function composeSideEye(pattern: readonly string[], blush: number) {
  const w = pattern[0].length;
  const h = pattern.length;
  const paddedW = w + 2;
  const grid = Array.from({ length: h + 1 }, () => Array.from({ length: paddedW }, () => "."));
  for (let r = 0; r < h; r++) {
    const line = pattern[r];
    for (let c = 0; c < w; c++) {
      grid[r][1 + c] = line[c];
    }
  }
  for (let k = 0; k < blush; k++) {
    const col = w - k;
    if (col >= 0 && col < paddedW) {
      grid[h][col] = "b";
    }
  }
  return { rows: grid.map((cells) => cells.join("")), originX: paddedW / 2, originY: h / 2 };
}

/**
 * 在 head 上搭 3D 脸部与表面锚点像素五官（支持 360° 旋转）。
 * 返回 paint 用于眨眼时重绘眼睛图章，dispose 释放脸部材质与图章贴图。
 */
export function buildNpcFace(head: Group, preset: NpcPreset, celShading: { value: number }) {
  const { colors } = preset;
  const stampTextures: DataTexture[] = [];
  const stampPalette: Record<string, string> = {
    d: colors.eyeDark,
    m: colors.eyeMid,
    b: colors.blush,
    q: colors.mouth,
  };

  function createStampSlot(): StampSlot {
    const texture = new DataTexture(
      new Uint8Array(STAMP_GRID * STAMP_GRID * 4),
      STAMP_GRID,
      STAMP_GRID,
    );
    texture.colorSpace = SRGBColorSpace;
    texture.magFilter = texture.minFilter = NearestFilter;
    stampTextures.push(texture);
    return { texture, size: new Vector2(), origin: new Vector2() };
  }

  function writeStamp(slot: StampSlot, rows: readonly string[], originX: number, originY: number) {
    const width = rows[0].length;
    const height = rows.length;
    const data = slot.texture.image.data as Uint8Array;
    data.fill(0);
    for (let row = 0; row < height; row++) {
      const line = rows[row];
      for (let col = 0; col < width; col++) {
        const hex = stampPalette[line[col]];
        if (!hex) {
          continue;
        }
        const rgb = parseInt(hex.slice(1), 16);
        data.set(
          [rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255],
          ((STAMP_GRID - 1 - row) * STAMP_GRID + col) * 4,
        );
      }
    }
    slot.texture.needsUpdate = true;
    slot.size.set(width, height);
    slot.origin.set(originX, originY);
  }

  const eyeLeftFront = createStampSlot();
  const eyeLeftSide = createStampSlot();
  const eyeRightFront = createStampSlot();
  const eyeRightSide = createStampSlot();
  const mouthFront = createStampSlot();
  const mouthSide = createStampSlot();

  function paint(eyeStyle: NpcEyeStyle | "closed") {
    const eyePat = NPC_EYE_PATTERNS[eyeStyle];
    const leftF = composeFrontEye(eyePat.front, preset.blush, false);
    writeStamp(eyeLeftFront, leftF.rows, leftF.originX, leftF.originY);
    const leftS = composeSideEye(eyePat.side, preset.blush);
    writeStamp(eyeLeftSide, leftS.rows, leftS.originX, leftS.originY);

    const rightF = composeFrontEye(eyePat.front, preset.blush, true);
    writeStamp(eyeRightFront, rightF.rows, rightF.originX, rightF.originY);
    const rightS = composeSideEye(eyePat.side, preset.blush);
    writeStamp(eyeRightSide, rightS.rows, rightS.originX, rightS.originY);

    const mouthPat = NPC_MOUTH_PATTERNS[preset.mouth];
    if (mouthPat) {
      writeStamp(
        mouthFront,
        mouthPat.front,
        mouthPat.front[0].length / 2,
        mouthPat.front.length / 2,
      );
      writeStamp(mouthSide, mouthPat.side, mouthPat.side[0].length / 2, mouthPat.side.length / 2);
    } else {
      mouthFront.size.set(0, 0);
      mouthSide.size.set(0, 0);
    }
  }
  paint(preset.eyes);

  const faceUniforms = {
    pigment: { value: new Color(colors.skin) },
    celShading,
    pixel: { value: PIXEL },
    isPerspective: { value: 0 },
    leftEyeMap: { value: eyeLeftFront.texture },
    rightEyeMap: { value: eyeRightFront.texture },
    mouthMap: { value: mouthFront.texture },
    stampCenter: { value: [new Vector3(), new Vector3(), new Vector3()] },
    stampSize: { value: [new Vector2(), new Vector2(), new Vector2()] },
    stampOriginFlip: { value: [new Vector3(), new Vector3(), new Vector3()] },
  };
  const faceMaterial = new ShaderMaterial({
    uniforms: faceUniforms,
    vertexShader: `
      varying vec3 vNormal; varying vec3 vViewPos; varying vec3 vLocalPos;
      void main(){
        vNormal=normalMatrix*normal;
        vLocalPos=position;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vViewPos=mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform vec3 pigment; uniform float celShading; uniform float pixel; uniform float isPerspective;
      uniform sampler2D leftEyeMap; uniform sampler2D rightEyeMap; uniform sampler2D mouthMap;
      uniform vec3 stampCenter[3]; uniform vec2 stampSize[3]; uniform vec3 stampOriginFlip[3];
      varying vec3 vNormal; varying vec3 vViewPos; varying vec3 vLocalPos;

      vec4 sampleStamp(sampler2D map, vec3 center, vec2 size, vec3 originFlip){
        if(size.x<=0.5){return vec4(0.);}
        vec2 viewXY=isPerspective>0.5 ? vViewPos.xy*(center.z/vViewPos.z) : vViewPos.xy;
        vec2 delta=viewXY-center.xy;
        vec2 cell=originFlip.xy+vec2(delta.x*originFlip.z,-delta.y)/pixel;
        if(cell.x<0. || cell.x>=size.x || cell.y<0. || cell.y>=size.y){return vec4(0.);}
        vec2 uv=vec2(cell.x,${STAMP_GRID}.0-cell.y)/${STAMP_GRID}.0;
        return texture2D(map,uv);
      }

      void main(){
        vec3 base=pigment;
        if(vLocalPos.z>-0.04){
          vec4 s=sampleStamp(leftEyeMap,stampCenter[0],stampSize[0],stampOriginFlip[0]);
          if(s.a>0.5){base=s.rgb;}
          else{
            s=sampleStamp(rightEyeMap,stampCenter[1],stampSize[1],stampOriginFlip[1]);
            if(s.a>0.5){base=s.rgb;}
            else{
              s=sampleStamp(mouthMap,stampCenter[2],stampSize[2],stampOriginFlip[2]);
              if(s.a>0.5){base=s.rgb;}
            }
          }
        }
        ${CEL_LIGHT}
        gl_FragColor=vec4(d < -0.4 ? mix(base,base*shadow,celShading) : base,1.);
        #include <colorspace_fragment>
      }`,
  });

  const faceMesh = new Mesh(
    buildVolume(FACE_PROFILE.map(([y, r]): Ring => [y, 0, 0, r, r])),
    faceMaterial,
  );
  faceMesh.scale.set(FACE_RX, FACE_RY, FACE_RZ);
  head.add(faceMesh);

  const mouthSlice = faceProfileRadius(MOUTH_Y / FACE_RY);
  const faceAnchors = [
    {
      position: new Vector3(
        -FACE_RX * EYE_SLICE * Math.sin(EYE_YAW),
        EYE_Y,
        FACE_RZ * EYE_SLICE * Math.cos(EYE_YAW),
      ),
      kind: "leftEye" as const,
    },
    {
      position: new Vector3(
        FACE_RX * EYE_SLICE * Math.sin(EYE_YAW),
        EYE_Y,
        FACE_RZ * EYE_SLICE * Math.cos(EYE_YAW),
      ),
      kind: "rightEye" as const,
    },
    {
      position: new Vector3(0, MOUTH_Y, FACE_RZ * mouthSlice),
      kind: "mouth" as const,
    },
  ];
  const headToView = new Matrix4();
  const headCenterLocal = new Vector3(0, EYE_Y, 0);
  const eyeCenterAnchor = new Vector3(0, EYE_Y, FACE_RZ * EYE_SLICE * Math.cos(EYE_YAW));
  const tempPos = new Vector3();
  const tempHeadCenter = new Vector3();
  const tempEyeCenter = new Vector3();
  const tempForward = new Vector3();
  const tempRight = new Vector3();
  const snapToPixelCenter = (value: number, base: number, origin: number) => {
    const frac = origin - Math.floor(origin);
    return base + (Math.round((value - base) / PIXEL - frac) + frac) * PIXEL;
  };
  faceMesh.onBeforeRender = (_renderer, _scene, activeCamera: Camera) => {
    headToView.multiplyMatrices(activeCamera.matrixWorldInverse, head.matrixWorld);
    const ortho = activeCamera instanceof OrthographicCamera ? activeCamera : null;
    faceUniforms.isPerspective.value = ortho ? 0 : 1;

    tempForward.set(0, 0, 1).transformDirection(headToView);
    tempRight.set(1, 0, 0).transformDirection(headToView);
    const absYawDeg = Math.abs(Math.atan2(tempForward.x, tempForward.z)) / DEG;
    const turnSign = tempForward.x < 0 ? -1 : 1;
    const headScaleSq =
      head.matrixWorld.elements[0] ** 2 +
      head.matrixWorld.elements[1] ** 2 +
      head.matrixWorld.elements[2] ** 2;
    const headScale = Math.sqrt(headScaleSq);
    const faceHalfW =
      Math.hypot(FACE_RX * tempRight.x, FACE_RZ * tempForward.x) * EYE_SLICE * headScale;
    tempHeadCenter.copy(headCenterLocal).applyMatrix4(headToView);
    tempEyeCenter.copy(eyeCenterAnchor).applyMatrix4(headToView);

    for (let i = 0; i < faceAnchors.length; i++) {
      const anchor = faceAnchors[i];
      tempPos.copy(anchor.position).applyMatrix4(headToView);
      let slot: StampSlot | null = null;
      let flip = 1;

      if (anchor.kind === "mouth") {
        if (mouthFront.size.x > 0) {
          if (absYawDeg <= 52) {
            slot = mouthFront;
          } else if (absYawDeg <= 98) {
            slot = mouthSide;
            flip = turnSign;
            tempPos.x -= turnSign * 1.15 * PIXEL;
          }
        }
      } else {
        tempPos.y = tempEyeCenter.y;
        const isLeft = anchor.kind === "leftEye";
        const isFarEye = (anchor.kind === "rightEye" && turnSign > 0) || (isLeft && turnSign < 0);
        if (isFarEye) {
          if (absYawDeg <= 22) {
            slot = isLeft ? eyeLeftFront : eyeRightFront;
          } else if (absYawDeg <= 40) {
            slot = isLeft ? eyeLeftSide : eyeRightSide;
            flip = turnSign;
            tempPos.x -= turnSign * 0.7 * PIXEL;
          }
        } else {
          if (absYawDeg <= 48) {
            slot = isLeft ? eyeLeftFront : eyeRightFront;
          } else if (absYawDeg <= 98) {
            slot = isLeft ? eyeLeftSide : eyeRightSide;
            flip = turnSign;
            const maxOffset = Math.max(0, faceHalfW - 1.45 * PIXEL);
            const offset = tempPos.x - tempHeadCenter.x;
            if (Math.abs(offset) > maxOffset) {
              tempPos.x = tempHeadCenter.x + Math.sign(offset) * maxOffset;
            }
          }
        }
      }

      if (!slot || slot.size.x <= 0) {
        faceUniforms.stampSize.value[i].set(0, 0);
        continue;
      }
      if (i === 0) {
        faceUniforms.leftEyeMap.value = slot.texture;
      } else if (i === 1) {
        faceUniforms.rightEyeMap.value = slot.texture;
      } else {
        faceUniforms.mouthMap.value = slot.texture;
      }
      const cx = ortho ? snapToPixelCenter(tempPos.x, ortho.left, slot.origin.x) : tempPos.x;
      const cy = ortho ? snapToPixelCenter(tempPos.y, ortho.bottom, slot.origin.y) : tempPos.y;
      faceUniforms.stampCenter.value[i].set(cx, cy, tempPos.z);
      faceUniforms.stampSize.value[i].copy(slot.size);
      faceUniforms.stampOriginFlip.value[i].set(slot.origin.x, slot.origin.y, flip);
    }
  };

  return {
    paint,
    dispose() {
      faceMaterial.dispose();
      for (const texture of stampTextures) {
        texture.dispose();
      }
    },
  };
}
