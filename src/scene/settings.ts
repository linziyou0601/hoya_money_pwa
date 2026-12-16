/** 場景的常數：晝夜、地圖的版面、3D 場景、物件、黏土、縮圖與操作的尺寸、比例、速度與固定的清單，場景的每一層直接讀；長度是世界單位，黏土素材以格子的外接圓半徑為 1 */

/**
 * 晝夜。
 * - phases：每一個時刻。name 是時刻的鍵，水色變數的字尾和它相同；from、to 是從幾點到幾點，超過 24 的是隔天的幾點
 * - phases 的 foam、glint、mist、stars、tint：水面的泡沫與亮紋各疊加幾成、遠處的薄霧幾成、星點與月光幾成，以及整片陸地乘上的色調
 * - start：頁面一開始的時刻
 * - blend：交界前幾個小時開始混合到下一個時刻
 * - cycle：晝夜循環轉一整天要幾秒
 * - clock、cycleTick：依時鐘與依循環時各隔幾毫秒重算一次
 * - modes：時刻以外的晝夜，依時鐘與依循環
 */
export const SKY = {
  phases: [
    {
      name: 'dawn',
      from: 5,
      to: 8,
      foam: 0.7,
      glint: 0.2,
      mist: 0.35,
      stars: 0,
      tint: [0.96, 0.98, 1],
    },
    { name: 'noon', from: 8, to: 16, foam: 0.75, glint: 0.28, mist: 0, stars: 0, tint: [1, 1, 1] },
    {
      name: 'dusk',
      from: 16,
      to: 19,
      foam: 0.65,
      glint: 0.42,
      mist: 0.12,
      stars: 0,
      tint: [1, 0.93, 0.87],
    },
    {
      name: 'night',
      from: 19,
      to: 29,
      foam: 0.45,
      glint: 0.3,
      mist: 0,
      stars: 1,
      tint: [0.76, 0.82, 0.96],
    },
  ],
  start: 'noon',
  blend: 1,
  cycle: 120,
  clock: 60000,
  cycleTick: 1000,
  modes: { auto: 'auto', cycle: 'cycle' },
} as const

/** 船的方向：進港是收入，出港是支出 */
export const FLOWS = { in: 'in', out: 'out' } as const

/** 地圖上點得到的物件種類：建築是持倉，吊車是負債，旗是里程碑，船是收付，救生站是保障。點選時帶著種類與識別交給事件 */
export const PICKS = {
  holding: 'holding',
  loan: 'loan',
  flag: 'flag',
  flow: 'flow',
  station: 'station',
} as const

/**
 * 地圖的版面。
 * - radius：六角格外接圓的半徑，世界的長度都以它為準
 * - coast.waves：海岸的每一組起伏 [一圈幾個, 幅度, 種子乘上多少, 相位]，幅度的合計是海岸最多凸出或內縮幾成
 * - coast.jitter：每一格的雜湊佔排序分數的比重，海岸才不會太圓
 * - step：離海每幾步升一階
 */
export const LAYOUT = {
  radius: 11,
  coast: {
    waves: [
      [3, 0.15, 1.7, 0],
      [5, 0.1, 2.9, 1],
      [8, 0.06, 1, 0],
    ],
    jitter: 0.45,
  },
  step: 0.8,
} as const

/**
 * 3D 場景的數值，長度是世界單位。
 * - view：預設的偏航與俯仰，單位是弧度，以及相機離對準的地方多遠、看得到多深
 * - map：地圖的範圍。rim 是半徑比格子的範圍多幾個格子半徑，sea 是水面鋪到半徑的幾倍，margin 是取景時四周多留幾個格子半徑
 * - land：floor 是第 0 階的頂面多高，rise 是每一階再高多少，bottom 是板的底延伸到水面下多深
 * - land 的 coast、cliff：海岸與台地的輪廓各自把角切掉邊長的幾成與倒角多大
 * - land 的 segments：倒角與圓角各分成幾段
 * - light：預設視角下指向光的方向，畫面上從左上方來，隨相機的偏航轉
 * - water：level 是水面的高度，reach 是距離存到幾格遠
 * - water.seabed：沉在水下的格子。tint 的 strong 與 faint 是格子的顏色透出水面的濃與淡，line 是格子之間的水線佔格子半徑的幾成
 * - bridge：deck 是兩端的高，spans 是拱起的橋面分成幾段，shore 是兩端架在陸地上的長，拱洞與橋墩只排在中間的水面上
 * - bridge.stone：石橋共用的橋身。wide 是橋寬，every 是一個拱洞加一座橋墩約佔多長，pier 是橋墩的寬，crown 是拱頂到橋面的石頭多厚，under 是拱洞伸到水面下多深，parapet 是女兒牆的高與厚，nose 是分水尖伸出多遠
 * - bridge.balustrade：新古典的多孔圓拱橋。lift 是中間拱起多高，cornice 是橋面下一道線腳的高、伸出多少與在橋面下多深，baluster 是瓶狀欄杆柱的間距、半徑、中段鼓起的倍數、高與邊數，rail 是扶手的高與寬，plinth 是橋墩上方的方座與座上石甕的半徑
 * - bridge.statue：巴洛克的雕像橋。lift 是中間拱起多高，pedestal 是每座橋墩上方台座的寬與高，figure 是雕像的高、身體的半徑與頭的半徑，lamp 是兩端燈柱的高、半徑與燈的半徑
 * - bridge.gatehouse：哥德的城堡橋。lift 是中間拱起多高，every 是一個尖拱加一座橋墩約佔多長，merlon 是城垛的間距、寬與高，tower 是門樓：at 是離端點幾成的 shore，long、out、tall 是沿橋的長、兩側多寬出橋多少與牆高，roof 是尖頂的高，gate 是門洞佔牆高與橋寬的幾成，pinnacle 是四角小尖塔的半徑與高
 * - bridge.house：都鐸的橋上屋。lift 是中間拱起多高，long、out 是房子沿橋的長與兩側寬出橋多少，ground、upper 是一樓與出挑的二樓的高，jetty 是二樓出挑多少，roof 是屋頂的高，gate 是穿過一樓的門洞佔一樓的高與橋寬的幾成，frame 是露明木構的間距與粗，chimney 是煙囪的寬與高出屋頂多少
 * - bridge.suspension：美式的吊橋。wide、thick 是橋面的寬與厚，girder 是兩側加勁梁的高。tower 是主塔：at 是在橋的哪幾成，tall 是塔頂多高，leg 是塔柱的粗，beams 是橫樑在塔高的哪幾成，footing 是水面上塔基的高。cable 是主纜的半徑、中間最低處高出橋面多少、兩端錨定高出橋面多少與沿纜取幾個點，hanger 是吊索的間距與粗
 * - bridge.stucco：地中海的灰泥拱橋。lift 是中間拱起多高，every 是一個寬拱加一座橋墩約佔多長，rise 是低拱的拱高佔拱寬的幾成，wall 是實心矮牆的高與厚，coping 是牆頂陶瓦的厚與兩側伸出多少，tile 是兩側彩磚帶的高與在橋面下多深
 * - bridge.horseshoe：摩爾的馬蹄拱橋。lift 是中間拱起多高，flare 是馬蹄拱在拱心下方再收回的角度，單位是弧度，voussoir 是一圈相間的拱石的塊數、徑向的長與厚，merlon 是尖頂城垛的間距、半徑與高
 * - bridge.humpback：唐風的駝峰石拱橋。rise 是拱起的高佔橋長的比例，most 是最多拱起多高，side 是兩側小拱對中間大拱的寬的倍數，post 是石望柱的間距、寬、高與柱頭的半徑，panel 是望柱之間欄板的高與厚
 * - bridge.slab：閩南的石板橋。wide、thick 是石板的寬與厚，raise 是石板的頂比兩端的陸地高多少，every 是一片石板佔多長，gap 是石板之間的縫。pier 是船形石墩的寬、橫過橋的長與兩端尖出多少，post 是兩側矮石柱每幾片一根與它的寬和高
 * - bridge.plank：木板橋。wide、thick 是木板的寬與厚，pitch 是一片木板佔的長，gap 是木板之間的縫，rise 是拱起的高佔橋長的比例，least 是最少幾片
 * - bridge.plank.post：木樁。every 是每幾片一根，tall 是高出繩子多少，radius、sides 是粗細與邊數，snap 是高取到的整數倍
 * - bridge.plank.rope：兩側的繩。radius、sides 是粗細與邊數，lift 是繩高出橋面多少，sag 是兩根木樁之間垂下多少
 * - bridge.covered：廊橋。wide、thick 是橋面的寬與厚，wall、side 是牆的高與厚，roof 是屋頂的高，eave 是屋簷伸出多少，pier 是橋墩
 * - bridge.covered 的帶：band 是牆上一道深色的帶的高，bandAt 是帶在牆高的幾成，bandDepth 是帶的厚，bandInset 是帶比牆短多少，hollow 是洞口裡深色的一塊比牆小多少
 * - bridge.moon：月橋。wide、thick 是橋面的寬與厚，rise 是拱起的高佔橋長的比例，pitch 是一片橋面佔的長，overlap 是相鄰兩片疊在一起的倍數，least 是最少幾片
 * - bridge.moon.post：望柱。every 是每幾片一根，tall、radius、sides 是高、粗細與邊數，finial 是柱頂寶珠的半徑對柱的倍數
 * - bridge.moon.rail：扶手。radius、sides 是粗細與邊數，height 是扶手的高對望柱的倍數
 * - motion：物件的動畫，idle、flutter、sway、bob 各是一種。lift 是起伏的高，單位是格子半徑；angle 是擺動的角度，單位是弧度；speed 是一秒轉幾圈，rock 為 true 時前後搖晃
 * - motion 的 fps、rest、stagger：每秒最多重畫幾次，幾秒沒有操作就停下動畫，相鄰的物件的相位錯開多少
 * - label：地圖上的標籤。island、item 是每一種往下移幾個像素、站得比格子頂面高幾個格子半徑
 * - label 的估算：一個字估成字級的 wide 倍寬，一行估成 tall 倍高，底下多留 tail 行，左右共多留 pad
 * - label 的 tries：擺不下時依序往下移幾行再試
 * - shadow：物件腳下的接觸陰影抬離頂面多少，避免和頂面重疊閃爍
 */
export const SCENE = {
  view: { yaw: Math.PI / 4, pitch: 0.62, distance: 8000, depth: 20000 },
  map: { rim: 4, sea: 40, margin: 0.5 },
  land: {
    floor: 3.5,
    rise: 3.6,
    bottom: -4,
    coast: { cut: 0.45, bevel: 1.6 },
    cliff: { cut: 0.3, bevel: 1.4 },
    segments: 4,
  },
  light: { from: [-0.55, 1, 0.35] },
  water: { level: -0.6, reach: 7, seabed: { tint: { strong: 0.5, faint: 0.14 }, line: 0.09 } },
  bridge: {
    deck: 3.5,
    spans: 24,
    shore: 9,
    stone: {
      wide: 7,
      every: 13,
      pier: 2.6,
      crown: 1.3,
      under: 1.2,
      parapet: { tall: 1.3, wide: 0.8 },
      nose: 2,
    },
    balustrade: {
      lift: 4.5,
      cornice: { tall: 0.5, over: 0.5, drop: 0.4 },
      baluster: { every: 1.3, radius: 0.2, belly: 1.6, tall: 1.1, sides: 8 },
      rail: { tall: 0.35, wide: 0.7 },
      plinth: { wide: 1.2, tall: 1.7, urn: 0.45 },
    },
    statue: {
      lift: 4,
      pedestal: { wide: 1.7, tall: 1.4 },
      figure: { tall: 3.4, radius: 0.8, head: 0.6 },
      lamp: { tall: 4.5, radius: 0.22, light: 0.6 },
    },
    gatehouse: {
      lift: 4,
      every: 10,
      merlon: { every: 1.8, wide: 0.9, tall: 0.8 },
      tower: {
        at: 0.55,
        long: 6,
        out: 1,
        tall: 10,
        roof: 5.5,
        gate: 0.65,
        pinnacle: { radius: 0.45, tall: 2.4 },
      },
    },
    house: {
      lift: 2,
      long: 13,
      out: 1.5,
      ground: 4.2,
      upper: 4,
      jetty: 0.8,
      roof: 5,
      gate: 0.7,
      frame: { every: 1.6, width: 0.32 },
      chimney: { wide: 1.4, tall: 3.5 },
    },
    suspension: {
      wide: 6.5,
      thick: 1,
      girder: 1.1,
      tower: { at: [0.24, 0.76], tall: 21, leg: 1.3, beams: [0.45, 0.72, 1], footing: 2.2 },
      cable: { radius: 0.32, low: 2, end: 1, points: 48 },
      hanger: { every: 2.2, width: 0.16 },
    },
    stucco: {
      lift: 2.8,
      every: 18,
      rise: 0.38,
      wall: { tall: 1.5, wide: 1.1 },
      coping: { tall: 0.35, over: 0.25 },
      tile: { tall: 0.45, at: 0.9 },
    },
    horseshoe: {
      lift: 3.5,
      flare: 0.45,
      voussoir: { count: 11, deep: 1.1, thick: 0.25 },
      merlon: { every: 1.8, radius: 0.6, tall: 1.1 },
    },
    humpback: {
      rise: 0.13,
      most: 10,
      side: 0.45,
      post: { every: 2.6, wide: 0.7, tall: 2, finial: 0.38 },
      panel: { tall: 1.2, wide: 0.35 },
    },
    slab: {
      wide: 6,
      thick: 0.9,
      raise: 0.5,
      every: 8,
      gap: 0.25,
      pier: { wide: 2.2, long: 10, nose: 2.2 },
      post: { every: 2, wide: 0.6, tall: 1 },
    },
    plank: {
      wide: 8,
      thick: 0.9,
      pitch: 2.4,
      gap: 0.7,
      rise: 0.06,
      least: 2,
      post: { every: 7, tall: 2.6, radius: 0.36, snap: 0.5, sides: 10 },
      rope: { radius: 0.32, lift: 2.2, sag: 0.5, sides: 6 },
    },
    covered: {
      wide: 7,
      thick: 1.2,
      wall: 3.2,
      side: 0.7,
      band: 0.9,
      bandAt: 0.5,
      bandDepth: 0.8,
      bandInset: 1.6,
      hollow: 0.4,
      roof: 2.2,
      eave: 0.8,
      pier: { every: 22, radius: 1.4, taper: 1.2, sides: 12 },
    },
    moon: {
      wide: 6,
      thick: 1,
      rise: 0.2,
      pitch: 2,
      overlap: 1.05,
      least: 4,
      post: { every: 3, tall: 2.4, radius: 0.32, sides: 10, finial: 1.5 },
      rail: { radius: 0.26, height: 0.8, sides: 6 },
    },
  },
  motion: {
    idle: { lift: 0.02, angle: 0.12, speed: 0.25, rock: false },
    flutter: { lift: 0, angle: 0.18, speed: 0.6, rock: false },
    sway: { lift: 0, angle: 0.05, speed: 0.08, rock: false },
    bob: { lift: 0.035, angle: 0.07, speed: 0.4, rock: true },
    fps: 24,
    rest: 20,
    stagger: 1.7,
  },
  label: {
    island: { drop: 0, lift: 0 },
    item: { drop: 0, lift: 0.9 },
    wide: 0.95,
    tall: 1.3,
    tail: 0.3,
    pad: 2,
    tries: [0, 1.3, -1.3, 2.6],
  },
  shadow: { lift: 0.05 },
} as const

/**
 * 物件的擺法。
 * - shadow、scale：腳下接觸陰影的半徑，單位是格子半徑，與放大的倍數
 * - turn：轉向，單位是度
 * - motion：SCENE.motion 的哪一種動畫
 * - at：燈塔、旗與救生站在中心島依角度排序的海岸格裡第幾成的位置，0 到 1，flags.step 是相鄰兩面旗相隔幾成
 * - boats：gap 是船離中心島最遠的格多遠，clear 是船離任何陸地至少多遠，單位是格子半徑；start 是第一艘的角度，單位是弧度
 * - scenery：every 是大約每幾格露出水面的陸地種一棵，seed 是轉向的雜湊錯開多少，和挑種類的雜湊分開
 * - cloud：檢視開了雨雲時，賠錢的那一檔建築上空的雲。lift 是浮在頂面之上幾個格子半徑，full 是報酬虧到多少時雲最深，rain 是深到幾成開始下雨
 */
export const OBJECTS = {
  building: { shadow: 0.9, scale: 1.6 },
  scenery: { shadow: 0.35, scale: 1.4, every: 5, seed: 3 },
  keeper: { shadow: 0.45, scale: 2.1, turn: 45, motion: 'idle' },
  lighthouse: { shadow: 0.45, scale: 1.5, at: 0.75 },
  flags: { shadow: 0.25, scale: 1.8, at: 0.15, step: 0.08, motion: 'flutter' },
  crane: { shadow: 0.45, scale: 1.4, turn: 30, motion: 'sway' },
  station: { shadow: 0.75, scale: 1.6, at: 0.45, turn: 20 },
  boats: { shadow: 0, scale: 1.7, gap: 3, clear: 2.2, start: 0.4, motion: 'bob' },
  cloud: { shadow: 0, scale: 3, lift: 4, full: 0.2, rain: 0.5, motion: 'bob' },
} as const

/**
 * 黏土素材。
 * - sky、sun：天光與太陽光的強度
 * - shadow、shadowTexture：物件腳下接觸陰影的不透明度與貼圖的解析度
 * - round、segments：圓角與倒角佔最短邊的比例，圓角分幾段
 * - finish：材質的粗糙度與金屬感，粗糙度低於 1 時表面帶一層柔和的光澤
 * - glow：燈的亮度分幾階
 * - curve、cylinder、sphere：輪廓擠出時曲線分幾段，圓柱的邊數，球的細分
 * - hemisphere、ring、sheet：半球的經緯各分幾段，圓環的截面與圓周各分幾段，曲面板預設的格數
 * - tube、tubeSides：管子每一個點分幾段，管子的截面分幾邊
 * - pane：窗貼在牆上的厚
 */
export const CLAY = {
  sky: 2.1,
  sun: 2.3,
  shadow: 0.28,
  shadowTexture: 128,
  round: 0.2,
  segments: 3,
  finish: { roughness: 0.6, metalness: 0 },
  glow: 4,
  curve: 10,
  cylinder: 24,
  sphere: 3,
  hemisphere: [32, 16],
  ring: [8, 20],
  sheet: [16, 16],
  tube: 4,
  tubeSides: 8,
  pane: 0.03,
} as const

/**
 * 縮圖。
 * - shots：每一種拍法。size 是邊長、單位是 CSS 像素，fill 是外框佔畫面的幾成，half 與 focus 是固定的視野與對準的點，frontal 為 true 時物件正對相機，pitch 是俯仰、沒寫時和舞台相同
 * - ratio：讀不到裝置的像素密度時用的像素密度
 * - near、far、sun、distance：相機的遠近、光離物件多遠、相機離支點多遠
 * - size、fill：沒有指定拍法時的邊長與外框佔畫面的幾成
 */
export const THUMB = {
  shots: {
    avatar: { size: 128, half: 0.21, focus: [0, 0.5, 0.02], frontal: true, pitch: 0.1 },
    figure: { size: 256, fill: 0.86, frontal: true, pitch: 0.22 },
  },
  ratio: 2,
  near: 0.1,
  far: 400,
  sun: 30,
  distance: 100,
  size: 96,
  fill: 0.8,
} as const

/**
 * 地圖的操作。
 * - click：按下到放開移動幾個像素以內算點選
 * - grip：兩指移動超過幾個像素才認定是哪一個手勢
 * - zoom、wheel、step：縮放的最小與最大倍數，滾輪一格的縮放比例，按一次縮放鍵的倍數
 * - turn：按一次旋轉鍵轉幾弧度
 * - tilt：拖曳旋轉時俯仰比預設低與高的範圍，單位是弧度，預設的俯仰在 SCENE.view
 */
export const CONTROLS = {
  click: 4,
  grip: 8,
  zoom: [0.6, 4],
  wheel: 0.0015,
  step: 1.25,
  turn: Math.PI / 12,
  tilt: [-0.42, 0.62],
} as const

/** 時間：second 是一秒的毫秒數 */
export const TIME = { second: 1000 } as const

/** 色票：依序編號的顏色變數最多查到第幾號 */
export const PALETTE = { numbered: 12 } as const
