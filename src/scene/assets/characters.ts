/** 角色：島主的裸人偶與表情。每個物種共用一套骨架，身體與頭是壓扁的球，手腳是膠囊，五官貼在頭的曲面上，朝著曲面的法向；耳朵、尾巴、口鼻、花紋與龜殼是骨架上的部件，幾種表情時耳朵、尾巴、頭與手腳換成那一種表情的樣子；骨架的尺寸交給配件，衣服、頭飾與道具照它長出來，任何一套能穿在任何一隻上。道具交出握點，手伸到握點，拿著的東西擺在身體前面，不穿過身體。單位是格子的外接圓半徑為 1，腳底在原點，臉朝 +z，顏色取色票的 FIGURE，骨架與部件的表寫的是 FIGURE 的鍵 */

import type { Group, Material, Object3D } from 'three'

import { DoubleSide, Mesh, SphereGeometry, Vector3 } from 'three'

import type {
  ArmKind,
  ArmSpec,
  BeakKind,
  BeakSpec,
  Camel,
  CharacterInput,
  CharacterKit,
  CharacterRig,
  ClayKid,
  ClayTools,
  EarPose,
  Expression,
  EyesFaceInput,
  FaceKind,
  FaceMouth,
  FaceSpec,
  FigureTone,
  MoodPose,
  MouthShape,
  MouthSize,
  OpenEye,
  PoseKind,
  ScreenFaceInput,
  WearKit,
} from '@/types/scene'
import type { KeeperLook, Species } from '@/types/screen'

import { KEEPERS } from '@/constants/screen'
import { cacheKeyOf } from '@/scene/render/clay'
import { blend, shade } from '@/scene/render/colors'

import { NO_WEAR } from './wear'

/** 可以選的物種，和 RIGS 的鍵與畫面的選擇的島主相同 */
export const SPECIES: readonly Species[] = KEEPERS

/** 可以選的表情，和 FACES 的鍵相同 */
export const EXPRESSIONS: readonly Expression[] = [
  'smile',
  'focus',
  'worried',
  'panic',
  'cheer',
  'sleep',
  'wink',
]

/** 嘴的尺寸：每一種臉一組，鍵是骨架的 face，畫法共用 mouthOf */
const MOUTH_SIZES: Record<FaceKind, MouthSize> = {
  eyes: {
    smile: [0.026, 0.006],
    open: 0.03,
    small: [0.014, 0.005],
    wavy: [0.012, 0.005],
    o: [0.018],
  },
  screen: {
    smile: [0.03, 0.008],
    open: 0.032,
    small: [0.016, 0.007],
    wavy: [0.014, 0.006],
    o: [0.012, 0.022],
  },
}

/** 每個物種的骨架：毛色、淺色與腳的顏色、身體與頭的尺寸、肩的位置、手與五官的畫法，以及有哪些部件 */
const RIGS: Record<Species, CharacterRig> = {
  otter: {
    fur: 'otter',
    light: 'otterLight',
    foot: 'nose',
    body: [0, 0.21, 0, 0.165, 0.19, 0.15],
    head: [0, 0.5, 0.01, 0.19],
    shoulder: [0.13, 0.31, 0.02],
    arm: 'paw',
    face: 'eyes',
    muzzle: 'round',
    whiskers: true,
    ears: 'round',
    tail: 'otter',
    cheek: true,
    belly: true,
  },
  bear: {
    fur: 'bear',
    light: 'bearLight',
    foot: 'bear',
    body: [0, 0.22, 0, 0.18, 0.2, 0.16],
    head: [0, 0.52, 0.01, 0.2],
    shoulder: [0.14, 0.32, 0.02],
    arm: 'paw',
    face: 'eyes',
    muzzle: 'round',
    ears: 'bear',
    tail: 'ball',
    cheek: true,
  },
  penguin: {
    fur: 'penguin',
    light: 'penguinLight',
    foot: 'beak',
    body: [0, 0.22, 0, 0.17, 0.21, 0.15],
    head: [0, 0.5, 0.01, 0.18],
    shoulder: [0.15, 0.32, 0],
    arm: 'flipper',
    face: 'eyes',
    mask: true,
    beak: 'penguin',
    cheek: true,
    belly: true,
  },
  robot: {
    fur: 'robot',
    light: 'robotJoint',
    foot: 'robotJoint',
    body: [0, 0.21, 0, 0.16, 0.17, 0.14],
    head: [0, 0.52, 0.01, 0.19],
    shoulder: [0.16, 0.3, 0],
    arm: 'metal',
    face: 'screen',
    visor: true,
  },
  owl: {
    fur: 'owl',
    light: 'owlLight',
    foot: 'beak',
    body: [0, 0.22, 0, 0.17, 0.2, 0.15],
    head: [0, 0.5, 0.01, 0.2],
    shoulder: [0.15, 0.31, 0],
    arm: 'wing',
    face: 'eyes',
    disc: true,
    beak: 'owl',
    tufts: true,
    belly: true,
    chevrons: true,
  },
  cat: {
    fur: 'cat',
    light: 'catLight',
    foot: 'catLight',
    body: [0, 0.2, 0, 0.16, 0.18, 0.14],
    head: [0, 0.49, 0.01, 0.19],
    shoulder: [0.13, 0.3, 0.02],
    arm: 'paw',
    face: 'eyes',
    muzzle: 'round',
    noseTone: 'cheek',
    whiskers: true,
    ears: 'pointed',
    tail: 'curl',
    cheek: true,
    belly: true,
    stripes: true,
    iris: 'iris',
    mouths: { smile: 'omega' },
    moods: { worried: { ears: 'flat' }, panic: { ears: 'flat' }, sleep: { tail: 'front' } },
  },
  fox: {
    fur: 'fox',
    light: 'foxLight',
    foot: 'nose',
    body: [0, 0.21, 0, 0.15, 0.19, 0.14],
    head: [0, 0.5, 0.02, 0.18],
    shoulder: [0.13, 0.31, 0.02],
    arm: 'paw',
    face: 'eyes',
    muzzle: 'snout',
    ears: 'pointed',
    earScale: 1.3,
    tail: 'brush',
    earTip: 'nose',
    belly: true,
    almond: true,
    moods: { cheer: { tail: 'up' }, worried: { ears: 'back' }, panic: { ears: 'back' } },
  },
  rabbit: {
    fur: 'rabbit',
    light: 'rabbitLight',
    foot: 'rabbitLight',
    body: [0, 0.2, 0, 0.16, 0.18, 0.15],
    head: [0, 0.48, 0.01, 0.19],
    shoulder: [0.13, 0.3, 0.02],
    arm: 'paw',
    face: 'eyes',
    muzzle: 'round',
    muzzleTone: 'rabbit',
    noseTone: 'rabbitLight',
    whiskers: true,
    whiskerTone: 'robotJoint',
    ears: 'long',
    tail: 'ball',
    cheek: true,
    teeth: true,
    moods: {
      cheer: { ears: 'up' },
      worried: { ears: 'fold' },
      panic: { ears: 'back' },
      sleep: { ears: 'droop' },
    },
  },
  panda: {
    fur: 'panda',
    light: 'panda',
    foot: 'pandaDark',
    body: [0, 0.22, 0, 0.18, 0.2, 0.16],
    head: [0, 0.51, 0.01, 0.2],
    shoulder: [0.14, 0.32, 0.02],
    arm: 'paw',
    face: 'eyes',
    muzzle: 'round',
    ears: 'bear',
    tail: 'ball',
    earTone: 'pandaDark',
    limbTone: 'pandaDark',
    patches: 'pandaDark',
    saddle: 'pandaDark',
  },
  turtle: {
    fur: 'turtle',
    light: 'turtleLight',
    foot: 'turtle',
    body: [0, 0.2, 0, 0.17, 0.17, 0.15],
    head: [0, 0.49, 0.03, 0.185],
    shoulder: [0.15, 0.3, 0],
    arm: 'flipper',
    face: 'eyes',
    muzzle: 'round',
    noseTone: 'turtleLight',
    spots: true,
    cheek: true,
    belly: true,
    shell: 'turtleShell',
    mouths: { smile: 'long', small: 'long' },
    moods: { sleep: { tuck: true }, panic: { short: true } },
  },
}

/** 手的畫法：手臂的粗與前後壓扁的比例，末端那顆掌的顏色，以及手臂的顏色，沒有掌時沒有 palm，手臂的顏色沒寫時是毛色 */
const ARMS: Record<ArmKind, ArmSpec> = {
  paw: { radius: 0.042, squash: 1, palm: 'light' },
  flipper: { radius: 0.042, squash: 0.45 },
  wing: { radius: 0.05, squash: 0.45 },
  metal: { radius: 0.042, squash: 1, palm: 'robot', color: 'robotJoint' },
}

/** 喙：圓錐的底半徑、長、邊數、往前轉的角度，以及貼在臉上的高與往外浮多少，高是頭的半徑的幾倍 */
const BEAKS: Record<BeakKind, BeakSpec> = {
  penguin: { radius: 0.032, length: 0.08, sides: 12, tilt: Math.PI / 2, at: -0.18, lift: 0.03 },
  owl: { radius: 0.026, length: 0.06, sides: 10, tilt: Math.PI * 0.62, at: -0.12, lift: 0.05 },
}

/** 表情：左右眼的形狀、眉毛與嘴，panic 的額角多一滴汗 */
const FACES: Record<Expression, FaceSpec> = {
  smile: { eyes: ['dot', 'dot'], mouth: 'smile' },
  focus: { eyes: ['narrow', 'narrow'], brows: 'flat', mouth: 'small' },
  worried: { eyes: ['dot', 'dot'], brows: 'worried', mouth: 'wavy' },
  panic: { eyes: ['wide', 'wide'], brows: 'worried', mouth: 'o', sweat: true },
  cheer: { eyes: ['happy', 'happy'], mouth: 'open' },
  sleep: { eyes: ['shut', 'shut'], mouth: 'small' },
  wink: { eyes: ['dot', 'happy'], mouth: 'smile' },
}

/** 擔心時眉毛內側往上轉的角度，單位是弧度 */
const WORRIED_TILT = 0.45

/** 頭上下與前後壓扁的比例，五官照它貼在頭的曲面上 */
const HEAD_SQUASH = 0.95

/** 眼睛的大小：每一種張開的眼睛的半徑 */
const EYE_SIZES: Record<OpenEye, number> = { dot: 0.03, narrow: 0.03, wide: 0.036 }

/** 螢幕上的眼睛：每一種張開的眼睛畫成多長的膠囊 */
const SCREEN_EYES: Record<OpenEye, number> = { dot: 0.025, narrow: 0.001, wide: 0.04 }

/** 姿勢：兩手的目標位置，以身體為準，道具會指定要哪一個姿勢 */
const POSES: Record<
  PoseKind,
  readonly [readonly [number, number, number], readonly [number, number, number]]
> = {
  rest: [
    [-0.19, 0.15, 0.06],
    [0.19, 0.15, 0.06],
  ],
  hold: [
    [-0.12, 0.22, 0.2],
    [0.12, 0.22, 0.2],
  ],
  grip: [
    [-0.19, 0.15, 0.06],
    [0.13, 0.25, 0.2],
  ],
  raise: [
    [-0.19, 0.15, 0.06],
    [0.2, 0.5, 0.09],
  ],
  cheer: [
    [-0.24, 0.58, 0.04],
    [0.24, 0.58, 0.04],
  ],
}

/** 尖耳：水滴形的半寬、高與前後的厚，底貼在頭上的位置是頭的半徑的幾倍，往外斜的角度，單位是弧度；內耳與耳尖的半寬、半高、厚是耳朵的幾倍，與中心在耳朵的半高的幾倍高，內耳另有往前移厚的幾倍 */
const POINTED = {
  radius: 0.05,
  height: 0.11,
  thick: 0.026,
  at: [0.6, 0.7, -0.14],
  lean: 0.32,
  lining: [0.6, 0.66, 0.5, 0.82, 0.62],
  tip: [0.56, 0.46, 1.12, 1.6],
} as const

/** 水滴形由底往頂收窄的比例，頂端剩下這個比例以外的寬 */
const DROP_TAPER = 0.78

/** 長耳：上下接成一支的每一節的半徑與兩頭圓心之間的長、底貼在頭上的位置是頭的半徑的幾倍，與往外斜的角度，單位是弧度 */
const LONG = { radius: 0.038, length: 0.11, at: [0.3, 0.84, -0.1], lean: 0.12 } as const

/** 耳朵的每一種樣子：整支再往外轉、往前倒、長耳的上半截往外折與耳根沿著頭往兩側滑的角度，單位是弧度，負的往前倒是往後倒，一隻往下折時 +x 那一支照 fold、另一支照 rest */
const EAR_TURNS: Record<EarPose | 'rest', readonly [number, number, number, number]> = {
  rest: [0, -0.12, 0, 0],
  flat: [1, 0, 0, 0],
  back: [0.25, -1.1, 0, 0],
  up: [-0.1, 0, 0, 0],
  fold: [0, -0.12, 1.9, 0],
  droop: [2.3, 0.25, 0.35, 0.85],
}

/** 捲尾的路徑：平常往上彎成問號，繞到身前時貼著地繞到腳前，每一點是離身體背面的 x、y、z，尾端多一顆圓頭 */
const CURLS: Record<'rest' | 'front', ReadonlyArray<readonly [number, number, number]>> = {
  rest: [
    [0, 0.08, 0.03],
    [0.02, 0.07, -0.06],
    [0.06, 0.14, -0.13],
    [0.1, 0.26, -0.15],
    [0.12, 0.35, -0.11],
    [0.11, 0.37, -0.05],
  ],
  front: [
    [0, 0.06, 0.03],
    [0.09, 0.045, -0.03],
    [0.18, 0.035, 0.06],
    [0.18, 0.03, 0.19],
    [0.1, 0.03, 0.27],
  ],
}

/** 捲尾的粗 */
const CURL_RADIUS = 0.022

/** 大尾巴：根離身體背面的 x、y、z 與往外伸的方向，平常往旁邊與後面斜，豎起時朝上 */
const BRUSHES: Record<
  'rest' | 'up',
  { at: readonly [number, number, number]; dir: readonly [number, number, number] }
> = {
  rest: { at: [0.02, 0.09, 0.02], dir: [0.8, 0.35, -1] },
  up: { at: [0.02, 0.14, 0.02], dir: [0.8, 1, -0.4] },
}

/** 大尾巴：毛色的一段與淺色的尾端，各是三軸的半徑與中心離根多遠 */
const BRUSH_PARTS = { body: [0.068, 0.068, 0.15, 0.14], tip: [0.062, 0.062, 0.08, 0.25] } as const

/** 白色的面罩：每一塊球的半徑與頂出頭的高，是頭的半徑的幾倍，與每一塊往哪一個方向頂出，兩頰各一塊、下巴一塊 */
const MASK = {
  size: [0.6, 0.05],
  lobes: [
    [-0.56, -0.44, 0.7],
    [0.56, -0.44, 0.7],
    [0, -0.6, 0.8],
  ],
} as const

/** 尖口鼻：淺色的口鼻三軸的半徑，是頭的半徑的幾倍 */
const SNOUT = [0.4, 0.27, 0.4] as const

/** 虎斑：額頭的每一道是離中線多遠與往外轉的角度，背上的每一道是在身體的幾成高與繞背面多大的弧 */
const STRIPES = {
  forehead: [
    [-0.17, -0.3],
    [0, 0],
    [0.17, 0.3],
  ],
  back: [0.45, 0.15, -0.15],
  sweep: Math.PI * 0.55,
} as const

/** 頭上的斑：每一塊在臉上的 x、y 與半徑，都是頭的半徑的幾倍 */
const SPOTS: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0.72, 0.16],
  [-0.3, 0.6, 0.12],
  [0.3, 0.6, 0.12],
  [-0.62, 0.42, 0.11],
  [0.62, 0.42, 0.11],
  [-0.16, 0.86, 0.1],
  [0.16, 0.86, 0.1],
]

/** 門牙：一顆的半徑與長 */
const TOOTH = [0.008, 0.012] as const

/** 眼圈：三軸的半徑與往外斜的角度 */
const PATCH = { radii: [0.046, 0.062, 0.012], tilt: 0.55 } as const

/** 有虹膜的眼睛的瞳孔：每一種張開的眼睛的三軸是眼睛的幾倍，瞇眼時是直的細縫 */
const PUPILS: Record<OpenEye, readonly [number, number, number]> = {
  dot: [0.5, 0.85, 0.3],
  narrow: [0.18, 0.95, 0.3],
  wide: [0.72, 0.95, 0.3],
}

/** 杏仁形的眼：左右放大、上下壓扁的倍數，與外眼角往上斜的角度，沒有眉毛的表情斜得少、有眉毛的斜得多 */
const ALMOND = { wide: 1.3, tall: 0.78, tilt: 0.08, brows: 0.26 } as const

/** 細長的弧的嘴：半徑是微笑的幾倍、粗是微笑的幾倍，與弧的角度 */
const LONG_MOUTH = [3, 1.1, 0.8] as const

/** 龜殼：背面半個橢球的三軸是身體的幾倍，往上移多少與往後移身體前後半徑的幾成，盾片的外接圓半徑與厚，殼緣的粗 */
const SHELL = {
  size: [1.22, 1.18, 1.2],
  lift: 0.02,
  back: 0.35,
  scute: [0.05, 0.016],
  rim: 0.02,
} as const

/** 龜殼的盾片：每一塊在半個橢球上的經度與緯度，單位是 π，經度 1.5 是正後方，緯度 0 是頂 */
const SCUTES: ReadonlyArray<readonly [number, number]> = [
  [1.5, 0.5],
  [1.5, 0.22],
  [1.5, 0.76],
  [1.2, 0.38],
  [1.8, 0.38],
  [1.2, 0.64],
  [1.8, 0.64],
]

/** 肩上的帶子：由身體的幾成高包到幾成高，0 是頂 */
const SADDLE = [0.12, 0.4] as const

/** 頭往殼裡縮一截：往下與往後多少 */
const TUCK = [0.045, 0.035] as const

/** 手腳縮短時，空著的手由肩膀伸到姿勢的幾成，腳是幾倍大 */
const SHORT = { arm: 0.55, foot: 0.7 } as const

/**
 * 島主的樣子換成角色收的資料。
 * @param look 畫面的選擇裡島主的物種、衣服、頭飾與道具
 * @param expression 表情
 * @returns 角色收的資料
 */
export function keeperInput(look: KeeperLook, expression: Expression): CharacterInput {
  return {
    species: look.keeper,
    expression,
    outfit: look.outfit,
    headwear: look.headwear,
    prop: look.prop,
  }
}

/**
 * 角色的建模函式。
 * @param tools render 的 clayOf 交出的黏土工具
 * @param figure 色票的 FIGURE
 * @param wear wearOf 交出的配件
 * @returns 依物種、表情與穿戴建一個角色
 */
export function charactersOf(
  tools: ClayTools,
  figure: Record<Camel<FigureTone>, string>,
  wear: WearKit,
): CharacterKit {
  const { clay, colors, cylinder, flat, group, put, ring, shape, tube } = tools

  // 橢球，位置是中心
  const ellipsoid = (
    radii: readonly [number, number, number],
    skin: Material,
    at: readonly [number, number, number],
  ): Mesh => {
    const mesh = put(new Mesh(shape('SphereGeometry', 1, 32, 20), skin), ...at)
    mesh.scale.set(...radii)
    return mesh
  }

  // 膠囊：從 from 到 to 的一段，手臂與尾巴用它，squash 是前後壓扁成幾成，鰭與翅膀用
  const capsule = (
    from: readonly [number, number, number],
    to: readonly [number, number, number],
    radius: number,
    hex: string,
    squash = 1,
  ): Mesh => {
    const [start, end] = [new Vector3(...from), new Vector3(...to)]
    const mesh = new Mesh(
      shape('CapsuleGeometry', radius, Math.max(0.001, start.distanceTo(end)), 6, 14),
      clay(hex),
    )
    mesh.position.copy(start).add(end).multiplyScalar(0.5)
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), end.clone().sub(start).normalize())
    mesh.scale.z = squash
    return mesh
  }

  // 一筆弧：半圈的環，up 時兩端朝下、往上彎，畫笑眼、閉眼、嘴與胸前的羽紋；材質由 skin 給，環的顏色留空
  const stroke = (radius: number, thick: number, up: boolean, skin: Material): Group => {
    const mesh = ring(radius, thick, '', Math.PI, skin)

    // 往下彎的弧把半圈轉過來
    if (!up) {
      mesh.rotation.z = Math.PI
    }
    return group(mesh)
  }

  // 一張嘴，每一種臉共用的畫法，尺寸取 MOUTH_SIZES 的一組
  const mouthOf = (kind: MouthShape, ink: Material, size: MouthSize): Group => {
    const [width, thick] = size.wavy
    const [radius, outer] = size.o

    // 每一種嘴的形狀，驚訝的圓有外半徑時是圓環，ω 是並排往下彎的小弧，細長的弧和微笑的底同高
    const shapes: Record<MouthShape, () => Group> = {
      smile: () => stroke(size.smile[0], size.smile[1], false, ink),
      open: () => group(new Mesh(shape('CircleGeometry', size.open, 20, Math.PI, Math.PI), ink)),
      small: () => stroke(size.small[0], size.small[1], false, ink),
      wavy: () =>
        group(
          stroke(width, thick, true, ink).translateX(-width),
          stroke(width, thick, false, ink).translateX(width),
        ),
      o: () =>
        group(
          new Mesh(
            outer === undefined
              ? shape('CircleGeometry', radius, 20)
              : shape('RingGeometry', radius, outer, 20),
            ink,
          ),
        ),
      omega: () =>
        group(
          stroke(width, thick, false, ink).translateX(-width),
          stroke(width, thick, false, ink).translateX(width),
        ),
      long: () => {
        const [smile, line] = size.smile
        const [scale, weight, sweep] = LONG_MOUTH
        const arc = ring(smile * scale, line * weight, '', sweep, ink)
        arc.rotation.z = -Math.PI / 2 - sweep / 2
        arc.position.y = smile * (scale - 1)
        return group(arc)
      },
    }
    return shapes[kind]()
  }

  // 畫在臉上的五官：圓眼是深色的扁球加一顆亮點，笑眼與閉眼是弧，貓頭鷹的眼睛大、有琥珀色的虹膜，有虹膜的瞳孔小、瞇眼時是細縫，杏仁形的眼壓扁斜放，有眼圈的眼睛畫在眼圈上、外加一圈白，再加眉毛、腮紅、嘴、門牙與汗
  const eyesFace = ({ face, fur, hr, mouth, rig, stick }: EyesFaceInput): void => {
    // 有臉盤的眼睛低一點、浮在臉盤上，有眼圈的浮在眼圈上，企鵝的白臉比較厚，眼睛浮得更多
    const gap = hr * 0.36
    const height = rig.disc ? hr * 0.04 : hr * 0.1
    let lift = 0.002
    if (rig.disc || rig.patches) {
      lift = 0.016
    } else if (rig.mask) {
      lift = 0.022
    }

    // 眼圈：左右兩片橢圓，上緣往鼻樑靠、下緣往外斜
    if (rig.patches) {
      for (const side of [-1, 1]) {
        const patch = new Mesh(shape('SphereGeometry', 1, 20, 14), clay(figure[rig.patches]))
        patch.scale.set(...PATCH.radii)
        stick(patch, side * gap * 1.05, height - 0.01, 0).rotateZ(side * PATCH.tilt)
      }
    }

    // 每一隻眼睛照它的形狀畫：弧、虹膜、眼珠與亮點
    face.eyes.forEach((form, index) => {
      // 笑眼與閉眼是一筆弧，畫在眼圈上時是白的
      const side = index === 0 ? -1 : 1
      const x = side * gap
      if (form === 'happy' || form === 'shut') {
        const ink = flat(rig.patches ? colors.wall : figure.eye)
        stick(stroke(0.024, 0.0075, form === 'happy', ink), x, height, lift + 0.004)
        return
      }

      // 貓頭鷹的眼睛底下一圈虹膜
      const size = EYE_SIZES[form] * (rig.disc ? 1.35 : 1)
      if (rig.disc) {
        stick(
          new Mesh(shape('CircleGeometry', size * 1.25, 24), clay(figure.beak)),
          x,
          height,
          0.012,
        )
      }

      // 眼圈上的眼睛外加一圈白
      if (rig.patches) {
        stick(
          new Mesh(shape('CircleGeometry', size * 1.45, 24), clay(colors.wall)),
          x,
          height,
          lift - 0.003,
        )
      }

      // 有虹膜時眼珠是虹膜上的瞳孔，杏仁形的眼左右放大、上下壓扁、外眼角往上，有眉毛時斜得多，其餘瞇眼壓扁、略高於寬
      const eye = new Mesh(shape('SphereGeometry', size, 20, 14), clay(figure.eye))
      if (rig.iris) {
        stick(
          new Mesh(shape('CircleGeometry', size * 1.1, 24), clay(figure[rig.iris])),
          x,
          height,
          lift,
        )
        eye.scale.set(...PUPILS[form])
        stick(eye, x, height, lift + 0.002)
      } else if (rig.almond) {
        eye.scale.set(ALMOND.wide, (form === 'narrow' ? 0.45 : 1) * ALMOND.tall, 0.45)
        stick(eye, x, height, lift).rotateZ(side * (face.brows ? ALMOND.brows : ALMOND.tilt))
      } else {
        eye.scale.set(1, form === 'narrow' ? 0.45 : 1.12, 0.45)
        stick(eye, x, height, lift)
      }

      // 亮點：左上方一顆小白點，畫在眼圈上時大一點
      stick(
        new Mesh(
          shape('SphereGeometry', size * (rig.patches ? 0.45 : 0.32), 10, 8),
          flat(colors.wall),
        ),
        x - size * 0.35,
        height + size * 0.4,
        lift + size * 0.42,
      )
    })

    // 眉毛：膠囊貼上曲面之後再繞法向轉成橫的，擔心時靠鼻樑的內側往上
    if (face.brows) {
      face.eyes.forEach((_, index) => {
        const side = index === 0 ? -1 : 1
        const brow = new Mesh(shape('CapsuleGeometry', 0.009, 0.03, 4, 8), flat(shade(fur, 0.5)))
        const tilt = face.brows === 'worried' ? -side * WORRIED_TILT : 0
        stick(brow, side * gap, height + 0.05, lift + 0.004).rotateZ(Math.PI / 2 + tilt)
      })
    }

    // 腮紅：左右各一片淡淡的粉色
    if (rig.cheek) {
      for (const side of [-1, 1]) {
        stick(
          new Mesh(
            shape('CircleGeometry', 0.026, 20),
            flat(figure.cheek, { transparent: true, opacity: 0.6 }),
          ),
          side * hr * 0.6,
          -hr * 0.18,
          0.003,
        )
      }
    }

    // 嘴：有喙時沒有
    if (mouth) {
      stick(
        mouthOf(face.mouth, flat(figure.nose), MOUTH_SIZES.eyes),
        mouth.at[0],
        mouth.at[1],
        mouth.lift,
      )
    }

    // 門牙：微笑與張開笑時，嘴的上緣露出兩顆
    if (rig.teeth && mouth && (face.mouth === 'smile' || face.mouth === 'open')) {
      const [radius, length] = TOOTH
      for (const side of [-1, 1]) {
        const tooth = new Mesh(shape('CapsuleGeometry', radius, length, 2, 8), clay(colors.wall))
        tooth.scale.z = 0.5
        stick(
          tooth,
          mouth.at[0] + side * radius * 1.15,
          mouth.at[1] - length * 0.6,
          mouth.lift + 0.003,
        )
      }
    }

    // 汗：額角一滴淺藍色
    if (face.sweat) {
      stick(
        new Mesh(shape('SphereGeometry', 0.02, 12, 8), clay(colors.glass)),
        hr * 0.62,
        hr * 0.42,
        0.01,
      )
    }
  }

  // 螢幕上的臉：眼睛、嘴與眉毛是螢幕的光畫成的扁平形狀，貼在螢幕前面
  const screenFace = ({ at, face, hr, parts }: ScreenFaceInput): void => {
    // 一個形狀擺到螢幕上，x、y 是離螢幕中心往右與往上多少
    const glow = flat(figure.glow)
    const pin = (mesh: Object3D, x: number, y: number): void => {
      mesh.position.set(at[0] + x, at[1] + y, at[2])
      parts.push(mesh)
    }

    // 每一隻眼睛照它的形狀畫，笑眼與閉眼是一筆弧，瞇眼轉成橫的
    face.eyes.forEach((form, index) => {
      const x = (index === 0 ? -1 : 1) * hr * 0.42
      if (form === 'happy' || form === 'shut') {
        pin(stroke(0.03, 0.009, form === 'happy', glow), x, 0.02)
        return
      }
      const eye = new Mesh(shape('CapsuleGeometry', 0.018, SCREEN_EYES[form], 4, 10), glow)
      if (form === 'narrow') {
        eye.rotation.z = Math.PI / 2
      }
      pin(eye, x, 0.02)
    })

    // 嘴：螢幕的光畫的扁平形狀
    pin(mouthOf(face.mouth, glow, MOUTH_SIZES.screen), 0, -0.05)

    // 眉毛：橫的短膠囊，擔心時內側往上
    if (face.brows) {
      for (const side of [-1, 1]) {
        const brow = new Mesh(shape('CapsuleGeometry', 0.006, 0.03, 4, 8), glow)
        brow.rotation.z = Math.PI / 2 - (face.brows === 'worried' ? side * WORRIED_TILT : 0)
        pin(brow, side * hr * 0.42, 0.075)
      }
    }
  }

  // 水滴形：下面圓、往上收成圓鈍的尖，法線平滑，三軸由 radii 縮放、中心在 at，尖耳、內耳與耳尖用它
  const drop = (
    radii: readonly [number, number, number],
    hex: string,
    at: readonly [number, number, number],
  ): Mesh => {
    const form = tools.geometry('drop', () => {
      const ball = new SphereGeometry(1, 28, 20)
      const position = ball.getAttribute('position')
      for (let i = 0; i < position.count; i += 1) {
        const narrow = 1 - DROP_TAPER * ((position.getY(i) + 1) / 2)
        position.setXYZ(i, position.getX(i) * narrow, position.getY(i), position.getZ(i) * narrow)
      }
      ball.computeVertexNormals()
      return ball
    })
    const mesh = put(new Mesh(form, clay(hex)), ...at)
    mesh.scale.set(...radii)
    return mesh
  }

  // 往外伸的橢球：三軸的 z 順著 dir，大尾巴用它
  const blob = (
    radii: readonly [number, number, number],
    hex: string,
    at: Vector3,
    dir: Vector3,
  ): Mesh => {
    const mesh = ellipsoid(radii, clay(hex), [at.x, at.y, at.z])
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), dir)
    return mesh
  }

  // 一支尖耳或長耳：尖耳是前後壓扁的圓錐加一片內耳，長耳是上下接成的兩節、每一節前面一片內耳，顏色是外耳與內耳的，底貼在頭上，照表情的樣子往外轉、往前後倒，長耳的上半截往外折
  const earOf = (
    rig: CharacterRig,
    side: number,
    pose: EarPose | undefined,
    [outer, inner]: readonly [string, string],
  ): Group => {
    const [hx, hy, hz, hr] = rig.head
    const [turn, forward, bend, slide] =
      EAR_TURNS[pose === 'fold' && side < 0 ? 'rest' : (pose ?? 'rest')]
    const spec = rig.ears === 'long' ? LONG : POINTED
    let ear: Group
    if (rig.ears === 'long') {
      // 長耳的一節：前後壓扁的膠囊，前面陷著一條顏色柔和的內耳；上半截接在下半截頂端的圓頭的中心，彎折時接縫粗細不變
      const { radius, length } = LONG
      const soft = blend(inner, outer, 0.25)
      const piece = (lining: number): Group => {
        const skin = put(
          new Mesh(shape('CapsuleGeometry', radius, length, 8, 20), clay(outer)),
          0,
          length / 2,
          0,
        )
        skin.scale.z = 0.62
        const strip = put(
          new Mesh(shape('CapsuleGeometry', radius * 0.56, length * lining, 8, 20), clay(soft)),
          0,
          (length * lining) / 2 + length * 0.08,
          radius * 0.36,
        )
        strip.scale.z = 0.55
        return group(skin, strip)
      }
      const tip = piece(0.72)
      tip.position.y = length
      tip.rotation.z = -side * bend
      ear = group(piece(0.92), tip)
    } else {
      // 尖耳：有厚度的水滴形，放大的倍數照骨架，前面陷著一片顏色柔和的內耳
      const scale = rig.earScale ?? 1
      const [width, half, thick] = [
        POINTED.radius * scale,
        (POINTED.height * scale) / 2,
        POINTED.thick * scale,
      ]
      const [lw, lh, lt, ly, lz] = POINTED.lining
      const shell = drop([width, half, thick], outer, [0, half, 0])
      const lining = drop([width * lw, half * lh, thick * lt], blend(inner, outer, 0.3), [
        0,
        half * ly,
        thick * lz,
      ])

      // 耳尖：有耳尖的顏色時，順著耳朵的尖端套一個稍大的水滴形
      const [tw, th, tt, ty] = POINTED.tip
      const tip =
        rig.earTip &&
        drop([width * tw, half * th, thick * tt], figure[rig.earTip], [0, half * ty, 0])
      ear = group(shell, lining, tip)
    }

    // 底貼在頭上，沿著頭往兩側滑，先往外斜再往前後倒
    const [ax, ay, az] = spec.at
    const [cos, sin] = [Math.cos(slide), Math.sin(slide)]
    ear.position.set(
      hx + side * hr * (ax * cos + ay * sin),
      hy + hr * (ay * cos - ax * sin),
      hz + hr * az,
    )
    ear.rotation.set(forward, 0, -side * (spec.lean + turn))
    return ear
  }

  // 尾巴：海獺是往後拖的一段，熊是一顆小球，捲尾是往上彎成問號的管子與圓頭，大尾巴是毛色的一段與淺色的尾端，捲尾照表情繞到身前，大尾巴照表情豎起
  const tailOf = (rig: CharacterRig, pose: MoodPose['tail']): ClayKid => {
    const fur = figure[rig.fur]
    const [, , bz, , , rz] = rig.body
    const back = bz - rz
    if (rig.tail === 'otter') return capsule([0, 0.08, -0.12], [0, 0.02, -0.28], 0.045, fur, 0.55)
    if (rig.tail === 'ball') return ellipsoid([0.04, 0.04, 0.04], clay(fur), [0, 0.12, -rz - 0.01])

    // 捲尾：沿著路徑的管子，尾端一顆圓頭
    if (rig.tail === 'curl') {
      const way = pose === 'front' ? 'front' : 'rest'
      const path = CURLS[way].map(([x, y, z]): [number, number, number] => [x, y, back + z])
      const end = path.at(-1) ?? [0, 0, back]
      return group(
        tube(cacheKeyOf(['curl', way, back]), path, CURL_RADIUS, fur),
        ellipsoid([CURL_RADIUS * 1.15, CURL_RADIUS * 1.15, CURL_RADIUS * 1.15], clay(fur), end),
      )
    }

    // 大尾巴：由根往外伸的毛色的一段與淺色的尾端
    if (rig.tail === 'brush') {
      const { at, dir } = BRUSHES[pose === 'up' ? 'up' : 'rest']
      const axis = new Vector3(...dir).normalize()
      const root = new Vector3(at[0], at[1], back + at[2])
      const [bodyX, bodyY, bodyZ, bodyAt] = BRUSH_PARTS.body
      const [tipX, tipY, tipZ, tipAt] = BRUSH_PARTS.tip
      return group(
        blob([bodyX, bodyY, bodyZ], fur, root.clone().addScaledVector(axis, bodyAt), axis),
        blob(
          [tipX, tipY, tipZ],
          figure[rig.light],
          root.clone().addScaledVector(axis, tipAt),
          axis,
        ),
      )
    }
    return undefined
  }

  // 龜殼：背面半個比身體大的橢球，殼面貼幾塊六角的盾片，殼的開口一圈殼緣
  const shellOf = (rig: CharacterRig, hex: string): Group => {
    const [bx, by, bz, rx, ry, rz] = rig.body
    const [sx, sy, sz] = [rx * SHELL.size[0], ry * SHELL.size[1], rz * SHELL.size[2]]
    const center = new Vector3(bx, by + SHELL.lift, bz - rz * SHELL.back)

    // 圓拱的殼：經度 π 到 2π 是背面的半個
    const dome = new Mesh(
      shape('SphereGeometry', 1, 32, 16, Math.PI, Math.PI),
      clay(shade(hex, 0.82), { side: DoubleSide }),
    )
    dome.scale.set(sx, sy, sz)
    dome.position.copy(center)

    // 盾片：六角柱的軸順著殼面的法向
    const [scute, thick] = SHELL.scute
    const plates = SCUTES.map(([phi, theta]) => {
      const [p, t] = [phi * Math.PI, theta * Math.PI]
      const unit = new Vector3(-Math.cos(p) * Math.sin(t), Math.cos(t), Math.sin(p) * Math.sin(t))
      const plate = cylinder(scute, scute, thick, hex, 0, 0, 0, 6)
      plate.quaternion.setFromUnitVectors(
        new Vector3(0, 1, 0),
        new Vector3(unit.x / sx, unit.y / sy, unit.z / sz).normalize(),
      )
      plate.position.set(unit.x * sx, unit.y * sy, unit.z * sz).add(center)
      return plate
    })

    // 殼緣：開口那一圈，貼著身體的左右與上下
    const rim = ring(sx, SHELL.rim, shade(hex, 1.25))
    rim.scale.y = sy / sx
    rim.position.copy(center)
    return group(dome, plates, rim)
  }

  // 一個角色：骨架、五官、衣服、頭飾與道具，userData.head 是頭的中心與半徑，頭貼照它取景
  const character: CharacterKit['character'] = ({
    species,
    expression = 'smile',
    outfit = NO_WEAR,
    headwear = NO_WEAR,
    prop = NO_WEAR,
  }) => {
    // 骨架與這一種表情帶動的部件，頭往殼裡縮時頭往下往後，找不到的物種用第一種
    const base = RIGS[species] ?? RIGS.otter
    const mood: MoodPose = base.moods?.[expression] ?? {}
    const [tx, ty, tz, tr] = base.head
    const rig: CharacterRig = mood.tuck
      ? { ...base, head: [tx, ty - TUCK[0], tz - TUCK[1], tr] }
      : base

    // 毛色、身體與頭的尺寸，以及拿的道具
    const fur = figure[rig.fur]
    const light = figure[rig.light]
    const [bx, by, bz, rx, ry, rz] = rig.body
    const [hx, hy, hz, hr] = rig.head
    const held = wear.prop(prop, { rig, figure })

    // 拿著道具時照道具的姿勢，歡呼時兩手舉高，其餘垂著
    let poseName: PoseKind = 'rest'
    if (held) {
      poseName = held.pose
    } else if (expression === 'cheer') {
      poseName = 'cheer'
    }
    const parts: ClayKid[] = []

    // 兩肩與兩手的位置：手腳縮短時，空著的手由肩膀只伸到姿勢的幾成，拿著道具的手照道具的姿勢
    const [sx, sy, sz] = rig.shoulder
    const shoulders = [new Vector3(-sx, sy, sz), new Vector3(sx, sy, sz)] as const
    const reach = (
      hand: readonly [number, number, number],
      from: Vector3,
    ): readonly [number, number, number] => {
      if (!mood.short || held) return hand
      const at = from.clone().lerp(new Vector3(...hand), SHORT.arm)
      return [at.x, at.y, at.z]
    }
    const [left, right] = POSES[poseName]
    const pose = [reach(left, shoulders[0]), reach(right, shoulders[1])] as const

    // 身體：壓扁的球
    parts.push(ellipsoid([rx, ry, rz], clay(fur), [bx, by, bz]))
    if (rig.visor) {
      // 有面罩的胸前是一塊小螢幕與一顆燈
      parts.push(
        ellipsoid([rx * 0.5, ry * 0.36, rz * 0.2], clay(figure.screen), [
          0,
          by + ry * 0.05,
          rz * 0.86,
        ]),
      )
      parts.push(
        ellipsoid([0.016, 0.016, 0.008], flat(figure.glow), [rx * 0.22, by + ry * 0.05, rz * 1.04]),
      )
    }

    // 肚子是淺色的一片
    if (rig.belly) {
      parts.push(
        ellipsoid([rx * 0.74, ry * 0.78, rz * 0.6], clay(light), [0, by - ry * 0.06, rz * 0.48]),
      )
    }

    // 胸前往下彎的羽紋
    if (rig.chevrons) {
      for (const [x, y] of [
        [0, 0],
        [-0.05, -0.05],
        [0.05, -0.05],
        [0, -0.1],
      ] as const) {
        parts.push(
          put(stroke(0.018, 0.005, false, clay(shade(fur, 0.95))), x, by + y + 0.04, rz * 0.98),
        )
      }
    }

    // 肩上的帶子：比身體大一點的一段球面，由肩膀包到胸口
    if (rig.saddle) {
      const [from, to] = SADDLE
      const band = new Mesh(
        shape('SphereGeometry', 1, 32, 12, 0, Math.PI * 2, Math.PI * from, Math.PI * (to - from)),
        clay(figure[rig.saddle], { side: DoubleSide }),
      )
      band.scale.set(rx * 1.012, ry * 1.012, rz * 1.012)
      band.position.set(bx, by, bz)
      parts.push(band)
    }

    // 背上的虎斑：繞著背面的幾道弧，照那一個高度的身體的粗
    if (rig.stripes) {
      for (const k of STRIPES.back) {
        const arc = ring(rx * Math.sqrt(1 - k * k), 0.01, shade(fur, 0.55), STRIPES.sweep)
        arc.rotation.set(Math.PI / 2, 0, Math.PI * 1.5 - STRIPES.sweep / 2)
        arc.scale.y = rz / rx
        arc.position.set(bx, by + ry * k, bz)
        parts.push(arc)
      }
    }

    // 龜殼
    if (rig.shell) {
      parts.push(shellOf(rig, figure[rig.shell]))
    }

    // 腳：左右各一隻壓扁的橢球，往前伸一點，手腳縮短時小一點、收到身體下面
    const foot = mood.short ? SHORT.foot : 1
    for (const side of [-1, 1]) {
      parts.push(
        ellipsoid([0.055 * foot, 0.032 * foot, 0.072 * foot], clay(figure[rig.foot]), [
          side * 0.075,
          0.03 * foot,
          0.05 * foot,
        ]),
      )
    }

    // 尾巴
    parts.push(tailOf(rig, mood.tail))

    // 手：從肩伸到姿勢的位置，有掌的末端一顆掌，手的顏色照骨架
    const arm = ARMS[rig.arm]
    const limb = rig.limbTone ? figure[rig.limbTone] : undefined
    for (const [shoulder, hand] of [
      [shoulders[0], pose[0]],
      [shoulders[1], pose[1]],
    ] as const) {
      parts.push(
        capsule(
          [shoulder.x, shoulder.y, shoulder.z],
          hand,
          arm.radius,
          arm.color ? figure[arm.color] : (limb ?? fur),
          arm.squash,
        ),
      )
      if (arm.palm) {
        parts.push(
          ellipsoid(
            [0.046, 0.046, 0.046],
            clay(limb ?? (arm.palm === 'light' ? light : figure[arm.palm])),
            hand,
          ),
        )
      }
    }

    // 頭
    const head = new Vector3(hx, hy, hz)
    parts.push(ellipsoid([hr, hr * HEAD_SQUASH, hr * HEAD_SQUASH], clay(fur), [hx, hy, hz]))
    if (rig.visor) {
      // 面罩：一片壓扁的深色球殼貼在臉的前面，兩側的耳機是短圓柱，頭頂一根天線與一顆燈
      parts.push(
        ellipsoid([hr * 0.8, hr * 0.56, hr * 0.5], clay(figure.screen), [
          hx,
          hy - hr * 0.04,
          hz + hr * 0.52,
        ]),
      )
      for (const side of [-1, 1]) {
        const ear = put(
          cylinder(0.045, 0.045, 0.04, figure.robotJoint, 0, 0, 0, 20),
          side * hr * 0.98,
          hy,
          hz,
        )
        ear.rotation.z = Math.PI / 2
        parts.push(ear)
      }
      parts.push(cylinder(0.008, 0.008, 0.1, figure.robotJoint, 0, hy + hr * 0.9, hz, 6))
      parts.push(ellipsoid([0.026, 0.026, 0.026], flat(figure.glow), [0, hy + hr * 0.9 + 0.11, hz]))
    }

    // 臉上的一點：頭的曲面上的位置與它朝外的方向，lift 是沿法向往外浮多少
    const surface = (x: number, y: number, lift = 0): { at: Vector3; normal: Vector3 } => {
      const z = Math.sqrt(Math.max(0, hr * hr - x * x - y * y)) * HEAD_SQUASH
      const normal = new Vector3(x, y, z).normalize()
      return {
        at: head
          .clone()
          .add(new Vector3(x, y, z))
          .addScaledVector(normal, lift),
        normal,
      }
    }

    // 一個部件貼在臉上，朝著曲面的法向
    const stick = <T extends Object3D>(mesh: T, x: number, y: number, lift = 0.004): T => {
      const { at, normal } = surface(x, y, lift)
      mesh.position.copy(at)
      mesh.lookAt(at.clone().add(normal))
      parts.push(mesh)
      return mesh
    }

    // 耳朵：圓耳是一對小橢球，熊耳是大一點的外耳加淺色的內耳，尖耳與長耳照表情的樣子，有耳朵的顏色時外耳與內耳都是它
    const earOuter = figure[rig.earTone ?? rig.fur]
    const earInner = figure[rig.earTone ?? rig.light]
    if (rig.ears === 'round') {
      for (const side of [-1, 1]) {
        parts.push(
          ellipsoid([0.04, 0.035, 0.025], clay(earOuter), [
            side * hr * 0.78,
            hy + hr * 0.5,
            hz - 0.02,
          ]),
        )
      }
    }
    if (rig.ears === 'bear') {
      for (const side of [-1, 1]) {
        parts.push(
          ellipsoid([0.055, 0.055, 0.035], clay(earOuter), [
            side * hr * 0.66,
            hy + hr * 0.72,
            hz - 0.02,
          ]),
        )
        parts.push(
          ellipsoid([0.032, 0.032, 0.012], clay(earInner), [
            side * hr * 0.66,
            hy + hr * 0.72,
            hz + 0.012,
          ]),
        )
      }
    }
    if (rig.ears === 'pointed' || rig.ears === 'long') {
      for (const side of [-1, 1]) parts.push(earOf(rig, side, mood.ears, [earOuter, earInner]))
    }

    // 頭上的斑：頭頂與兩側幾塊深一階的扁圓，貼在曲面上
    if (rig.spots) {
      for (const [x, y, size] of SPOTS) {
        const spot = new Mesh(shape('SphereGeometry', 1, 16, 10), clay(shade(fur, 0.72)))
        spot.scale.set(hr * size, hr * size * 0.8, 0.006)
        stick(spot, hr * x, hr * y, 0)
      }
    }

    // 額頭的虎斑：眉毛上面三道，兩側的往外轉
    if (rig.stripes) {
      for (const [x, tilt] of STRIPES.forehead) {
        const mark = new Mesh(shape('CapsuleGeometry', 0.009, 0.03, 4, 8), clay(shade(fur, 0.55)))
        mark.scale.z = 0.5
        stick(mark, hr * x, hr * 0.62, 0.002).rotateZ(tilt)
      }
    }

    // 企鵝的白臉：左右的橢球在眉心相接成心形，包住眼睛以下與兩頰
    if (rig.mask) {
      for (const side of [-1, 1]) {
        parts.push(
          ellipsoid([hr * 0.5, hr * 0.62, hr * 0.5], clay(light), [
            hx + side * hr * 0.3,
            hy - hr * 0.02,
            hz + hr * 0.52,
          ]),
        )
      }
    }

    // 貓頭鷹的臉盤：左右淺色的橢球圍住眼睛
    if (rig.disc) {
      for (const side of [-1, 1]) {
        parts.push(
          ellipsoid([hr * 0.42, hr * 0.46, hr * 0.3], clay(light), [
            hx + side * hr * 0.36,
            hy + hr * 0.02,
            hz + hr * 0.66,
          ]),
        )
      }
    }

    // 貓頭鷹的羽冠：頭頂兩側往外斜的圓錐
    if (rig.tufts) {
      for (const side of [-1, 1]) {
        const tuft = put(
          new Mesh(shape('ConeGeometry', 0.035, 0.1, 10), clay(shade(fur, 0.85))),
          side * hr * 0.62,
          hy + hr * 0.86,
          hz - 0.01,
        )
        tuft.rotation.z = -side * 0.4
        parts.push(tuft)
      }
    }

    // 嘴貼在臉的哪裡，有口鼻時移到口鼻上，有喙時沒有嘴
    let mouth: FaceMouth | undefined = { at: [0, -hr * 0.42], lift: 0.004 }
    if (rig.muzzle === 'round') {
      // 口鼻：橢球與頂上的鼻頭，顏色照骨架，沒有時口鼻是淺色
      const snout = surface(0, -hr * 0.3, -0.03)
      const nose = snout.at.clone().add(new Vector3(0, hr * 0.12, hr * 0.3))
      parts.push(
        ellipsoid([hr * 0.5, hr * 0.34, hr * 0.32], clay(figure[rig.muzzleTone ?? rig.light]), [
          snout.at.x,
          snout.at.y,
          snout.at.z,
        ]),
      )
      parts.push(
        ellipsoid([0.032, 0.022, 0.02], clay(figure[rig.noseTone ?? 'nose']), [
          nose.x,
          nose.y,
          nose.z,
        ]),
      )

      // 鬍鬚：口鼻兩側各一排細線，以中間那一根為準往兩側散開
      if (rig.whiskers) {
        const offsets = [-0.02, 0, 0.02]
        const ink = flat(rig.whiskerTone ? figure[rig.whiskerTone] : colors.wall)
        for (const side of [-1, 1]) {
          for (const [index, dy] of offsets.entries()) {
            const whisker = new Mesh(shape('CapsuleGeometry', 0.003, 0.06, 2, 4), ink)
            whisker.rotation.z = Math.PI / 2 + side * (index - (offsets.length - 1) / 2) * 0.25
            whisker.position.copy(snout.at).add(new Vector3(side * hr * 0.5, dy, hr * 0.22))
            parts.push(whisker)
          }
        }
      }
      mouth = { at: [0, -hr * 0.46], lift: hr * 0.16 }
    }
    if (rig.muzzle === 'snout') {
      // 尖口鼻：淺色的口鼻往前伸、前端一顆小鼻頭，上面一道毛色的鼻樑由兩眼之間接到鼻頭
      const snout = surface(0, -hr * 0.34, -0.02)
      const [sx, sy, sz] = SNOUT
      const front = snout.at.clone().add(new Vector3(0, 0, hr * sz * 0.4))
      const tip = front.clone().add(new Vector3(0, hr * 0.1, hr * sz * 0.92))
      parts.push(ellipsoid([hr * sx, hr * sy, hr * sz], clay(light), [front.x, front.y, front.z]))
      const bridge = surface(0, -hr * 0.1, -0.01)
      const ridge = ellipsoid([hr * 0.15, hr * 0.11, hr * 0.3], clay(fur), [
        bridge.at.x,
        bridge.at.y,
        bridge.at.z + hr * 0.1,
      ])
      ridge.rotation.x = 0.32
      parts.push(ridge)
      parts.push(ellipsoid([0.025, 0.019, 0.019], clay(figure.nose), [tip.x, tip.y, tip.z]))

      // 白色的面罩：口鼻往兩頰與下巴延伸，每一塊是一顆比頭小、分得細的球由頭裡往外略略頂出，露出來的是貼著頭的圓弧，接起來的外緣是圓鈍的波浪
      const [lobe, rise] = MASK.size
      for (const [x, y, z] of MASK.lobes) {
        const way = new Vector3(x, y, z).normalize()
        const reach = hr - hr * lobe + hr * rise
        const ball = put(
          new Mesh(shape('SphereGeometry', 1, 64, 40), clay(light)),
          hx + way.x * reach,
          hy + way.y * reach * HEAD_SQUASH,
          hz + way.z * reach * HEAD_SQUASH,
        )
        ball.scale.set(hr * lobe, hr * lobe * HEAD_SQUASH, hr * lobe * HEAD_SQUASH)
        parts.push(ball)
      }
      mouth = { at: [0, -hr * 0.56], lift: hr * 0.3 }
    }

    // 喙：圓錐從臉上往前伸
    if (rig.beak) {
      const beak = BEAKS[rig.beak]
      const cone = new Mesh(
        shape('ConeGeometry', beak.radius, beak.length, beak.sides),
        clay(figure.beak),
      )
      cone.rotation.x = beak.tilt
      cone.position.copy(surface(0, hr * beak.at, beak.lift).at)
      parts.push(cone)
      mouth = undefined
    }

    // 表情：找不到的表情用微笑，嘴換成這個物種的嘴，臉是 screen 的畫在螢幕上、用螢幕的光，其餘畫在臉上
    const spec = FACES[expression] ?? FACES.smile
    const face: FaceSpec = { ...spec, mouth: rig.mouths?.[spec.mouth] ?? spec.mouth }
    if (rig.face === 'screen') {
      screenFace({ parts, face, at: [hx, hy - hr * 0.04, hz + hr * 1.03], hr })
    } else {
      eyesFace({ face, rig, fur, hr, stick, mouth })
    }

    // 衣服與頭飾照骨架的尺寸長出來
    parts.push(wear.outfit(outfit, { rig, figure }))
    parts.push(wear.headwear(headwear, { rig, figure }))

    // 道具的握點對到手：兩手拿的放在兩手中間，其餘拿在右手
    if (held) {
      const [gripX, gripY, gripZ] = held.grip
      if (held.hands === 2) {
        held.object.position.set(
          -gripX,
          (pose[0][1] + pose[1][1]) / 2 - gripY,
          (pose[0][2] + pose[1][2]) / 2 - gripZ,
        )
      } else {
        held.object.position.set(pose[1][0] - gripX, pose[1][1] - gripY, pose[1][2] - gripZ)
      }
      parts.push(held.object)
    }

    // 組成一個角色，記下頭的中心與半徑
    const root = group(parts)
    root.userData.head = { at: [hx, hy, hz], r: hr }
    return root
  }

  // 交出建角色的函式
  return { character }
}
