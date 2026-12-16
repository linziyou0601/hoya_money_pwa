/** 橋：兩點之間的一座橋，一種建築風格一種造型，每一種造型各自由橋身或橋面、欄杆、橋墩與裝飾組成；沿著 x 軸建好，寬度以 z = 0 為中心，最後轉到兩端的方向，平面的 x、y 對到世界的 x、z，高度是世界的 y，石橋的橋身是一張側面的輪廓沿橋寬擠出，拱洞是輪廓裡的洞，拱洞與橋墩只排在兩端陸地之間的水面上，尺寸取 SCENE.bridge 與 SIZES，單位是世界單位，形狀與材質經過呼叫端交進來的黏土工具，顏色由呼叫端依建築風格給 */

import type { Group, Mesh } from 'three'

import { Path, Shape, Vector2 } from 'three'

import type {
  ArchCircle,
  ArchKind,
  ArchOpening,
  ArchPath,
  BridgeArch,
  BridgeBand,
  BridgeColors,
  BridgePack,
  BridgeRamp,
  ClayKid,
  ClayTools,
} from '@/types/scene'

import { SCENE } from '@/scene/settings'

/** 每一種造型的鍵，順序和建築風格相同，第一種是沒有指定時的造型 */
export const PACK_KEYS: readonly [BridgePack, ...BridgePack[]] = [
  'balustrade',
  'statue',
  'gatehouse',
  'house',
  'covered',
  'suspension',
  'stucco',
  'horseshoe',
  'plank',
  'humpback',
  'slab',
  'moon',
  'beam',
  'aqueduct',
  'trestle',
  'pavilion',
  'teak',
  'chain',
  'bascule',
  'steelarch',
  'log',
  'mandapa',
  'pontoon',
  'causeway',
  'dingbu',
  'geumcheon',
  'qeswachaka',
  'cantilever',
  'guell',
  'pierslab',
  'boxgirder',
  'helix',
]

/** 尖拱的圓弧半徑對拱寬的倍數，大於 0.5 時左右的圓弧在拱頂相交成尖 */
const POINTED = 0.65

/** 拱頂和橋面之間至少留多少，拱放不下時改成低拱 */
const ROOM = 0.2

/**
 * SCENE.bridge 沒有的造型的尺寸，與 SCENE.bridge 裡的造型多的部件的尺寸，單位是世界單位，橋面的高、石橋的寬與岸邊的長仍取 SCENE.bridge。
 * - balustrade.column：新古典的貼牆多立克柱，每一個拱洞兩側、橋身兩面各一根。gap 是離拱腳多遠，out 是柱心離牆面多遠，radius 是柱的半徑，base、plinth 是柱腳方石的寬與高，capital 是柱頭方石的高
 * - statue：巴洛克的雕像橋多的雕像。every 是兩岸之間約多長一尊，clear 是離橋墩上的雕像至少多遠，halo 是頭後金色光環的半徑與粗，trim 是拱圈與女兒牆下線腳的厚與凸出多少
 * - covered：北歐的廊橋。turf 是屋頂上草皮的厚與比屋頂小多少，horn 是兩端交叉的博風板伸出屋脊多長、粗與板端捲起的半徑，mullion 是窗帶上白色窗櫺的間距與寬，trim 是窗帶上下白色窗框的高
 * - humpback：唐風的拱橋多的部件。rail 是欄板上扶手的高出欄板多少與粗，ring 是拱圈的厚與凸出橋身多少，shoulder 是岸邊的小拱：widths 是由大拱往岸邊每一個小拱想要的寬，gap 是相鄰的小拱之間的牆，sill、jamb 是窗台比兩端高多少，負的是低多少，與直的拱腳的高，room 是拱頂離橋面至少多遠，shrink、tries 是放不下時縮成幾倍與最多縮幾次，least 是最窄多寬
 * - beam：埃及的石梁橋。every 是一跨加一座橋墩約佔多長，depth 是石梁的深，gap 是石梁之間的縫，parapet 是女兒牆的高與厚，cornice 是凹弧簷口外撇多少、下緣滾邊的半徑與圓弧分幾段
 * - beam.column：紙莎草柱。count、margin 是一座橋墩橫排幾根與最外一根離橋邊多遠，radius、neck 是柱腳的半徑與柱頸對柱腳的倍數，band 是柱頸一道金帶的高，capital、flare 是柱頭的高與張開的半徑，abacus 是承梁方石的高，base、long、out、batter 是水裡墩座露出水面多高、沿橋的長、兩側寬出橋多少與往上收的倍數
 * - beam.disc：橋中間梁側的帶翼日輪。radius、thick 是圓盤的半徑與厚，wing、tall 是一側翅膀的長與高，tilt 是翅膀往下垂的角度，單位是弧度
 * - beam.obelisk：兩端的方尖碑。at 是離端點幾成的 shore，base、plinth 是台座的寬與高，wide、tall、taper 是碑身的底寬、高與頂寬對底寬的倍數，tip 是金色尖頂的高，gap 是離橋邊多遠
 * - beam.sphinx：兩端的獅身像。at 是離端點幾成的 shore，plinth 是台座的長、高與寬，body、paws、head 是身體、前掌與頭胸的長、高、寬與離台座中心多遠，nemes 是金色頭巾的長、寬、高、頂寬對底寬的倍數與離台座中心多遠
 * - beam.pylon：兩端跨過橋面的塔門。at 是離端點幾成的 shore，long、deep 是一座塔沿橋的長與橫過橋的寬，tall 是塔高出橋面多少，taper 是由水底到塔頂，頂對底的倍數，cornice 是塔頂凹弧簷口的高與往外撇的倍數，lintel 是門楣沿橋的長、高與底高出橋面多少，mast 是塔前旗桿的半徑、高出塔頂多少與旗的長、高
 * - aqueduct：拜占庭的連拱水道橋。lift 是水面上的一段比兩端高多少，ramp 是上坡由離端點幾成的 shore 開始，every 是下層一個大拱加一座橋墩約佔多長，apex 是下層拱頂高出水面多少
 * - aqueduct 的層與帶：string 是上下層之間的束帶高出水面多少、厚與凸出多少，upper 是上層小拱約佔多長、拱間牆的寬、窗台高出束帶多少與直的拱腳多高，ring 是拱圈磚的厚與凸出多少，course 是下層磚帶高出水面多少、厚與凸出多少，cornice 是頂下一道磚帶在頂下多深、厚與凸出多少，coping 是女兒牆頂的壓頂的厚與兩側伸出多少
 * - trestle：俄羅斯的木棧橋。wide 是木板的寬，plank 是木板的厚、一片佔的長與縫，stringer 是縱梁的根數、半徑與最外一根離橋邊多遠
 * - trestle.crib：原木疊成的木籠。every 是約多長一座，long、out 是沿橋的長與兩側寬出橋多少，log、step 是原木的半徑與一層的高，over 是端頭伸出轉角多少，under 是最下一層沒入水面多深
 * - trestle.bent：木籠之間的排架。every 是約多長一座，post、inset 是立柱的半徑與離橋邊多遠，cap、over 是帽木的半徑與兩端伸出多少，brace、low 是斜撐的粗與下端高出水面多少
 * - trestle.rail：原木欄杆。every 是欄杆柱的間距，post、tall 是柱的半徑與高，log、mid 是橫木的半徑與中間一根的高；gate 是兩端門柱：at 是離端點幾成的 shore，tall、radius 是柱的高與半徑，neck 是柱頂短頸的高，onion、stretch 是洋蔥頂的半徑與拉高的倍數，tip 是金尖的高
 * - pavilion：蒙兀兒帶亭的多拱橋。lift 是中間拱起多高，every 是一個尖拱加一座橋墩約佔多長，frame 是拱外白石方框的寬、凸出牆面多少與頂框高出拱頂多少，inlay 是女兒牆下一道嵌飾帶在橋面下多深、高與凸出多少
 * - pavilion.bastion：立亭的方座。long、out 是沿橋的長與凸出橋邊多少；kiosk 是座上的亭：base、plinth 是台的寬與高，column、tall 是四角細柱的半徑與高，eave 是斜簷的底寬、高與頂寬對底寬的倍數，drum 是鼓座的高，dome、bulb 是圓頂的半徑與拉高的倍數，finial 是頂飾的半徑與高
 * - teak：泰式的柚木橋。wide 是橋面的寬，lift 是中間拱起多高，plank 是木板的厚、一片佔的長與縫，bent 是排柱的間距、半徑、邊數、沒入水面多深，以及橋面下橫樑的粗與兩端伸出多少，rail 是扶手高出橋面多少、粗與中間一道的高
 * - teak.sala：橋中間的亭。long 是沿橋的長，column、tall、sides 是紅柱的半徑、高與邊數，capital 是金色柱頭的高，beam 是柱頂樑的粗，tiers 是由下往上每一層屋頂的長、兩側寬出橋多少、高與屋簷離柱頂多高，horn 是鴟尾的半徑、長與往外傾的角度，panel 是金色山花佔山牆的幾成，ridge 是屋脊的半徑
 * - chain：藏式的鐵索橋。wide 是橋面的寬，at 是門樓離端點幾成的 shore，sag、most 是鐵索垂下的高佔門樓間距的比例與最多垂多少，plank 是木板的厚、一片佔的長與縫，chain 是鐵索的半徑、邊數、沿索取幾個點、扶手高出橋面多少與托木板的鐵索離橋邊多遠，hanger 是吊繩的間距與粗，path 是門樓外一段石板路的厚
 * - chain.tower：門樓。long、side 是沿橋的長與橋兩側的牆厚，taper 是頂寬對底寬的倍數，tall 是頂高出橋面多少，gate、door 是門洞的高與底寬，band、cap 是邊瑪牆帶與壓頂的厚，proud 是門洞與牆帶凸出牆面多少，eave 是壓頂伸出多少，banner 是四角勝利幢的半徑與高；chorten 是樓頂的白塔：base、step 是塔座的寬與一階的高，bulb 是塔身的半徑，spire、tip 是塔剎的高與頂上寶珠的半徑
 * - chain.flag：經幡。every 是一面佔多長，wide、tall、thick 是一面的寬、高與厚，low 是繩的最低處高出橋面中間多少，out 是繩離橋邊多遠，string 是繩的半徑，bake 是烘成一組時一面旗的頂點數上限
 * - bascule：荷蘭的開合吊橋。wide、thick 是橋面的寬與厚，leaf 是一片活動橋板的長，seam 是橋板之間與橋板和固定段之間的縫；pier 是橋墩：every 是固定段約多長一座，wide、slim 是門架下與固定段下的墩沿橋的長，out 是兩側寬出橋多少，cap、lip 是白色墩帽的厚與伸出多少
 * - bascule 的吊架：portal 是門架的柱粗、高出橋面多少、橫樑的高、斜撐的粗、斜撐離轉角多遠與橫樑兩端伸出多少，balance 是平衡桿的粗、前端離橋中間多遠與往外伸出多少，weight 是尾端配重框的長、斜撐的粗與配重箱的高，rod 是吊桿的粗，tip 是橋板端頭橫木的長，lamp 是燈的半徑，rail 是欄杆柱的間距、粗與高和扶手的粗
 * - steelarch：裝飾藝術的鋼拱橋。thick、girder 是橋面的厚與兩側縱梁的高，rail 是欄板的高與厚，reach 是橋太短時拱腳離端點幾成的橋長，spring 是拱腳高出水面多少，rise、least、most 是拱高佔跨距的比例與最低、最高，depth 是桁架在拱腳與拱頂的深，panel 是一格約多長，chord、web 是弦桿與腹桿的半寬，rib、out 是拱肋的厚與中線離橋邊多遠，hole 是挖空的三角形至少多大
 * - steelarch 的吊桿與塔：hanger 是吊桿的粗與下弦至少高出橋面多少才有吊桿，brace 是橫撐每幾個節點一根、粗與下弦至少高出橋面多少，pylon 是塔：long、wide 是最下一層沿橋的長與寬，gap 是離橋邊多遠，tall 是最下一層高出橋面多少，steps 是往上每一層的縮放與高，band、proud 是金帶的厚與凸出塔身多少，crown 是金冠的縮放與高，groove 是外側深色凹槽的條數、寬、高與間距
 * - log：巨石的原木橋。logs 是由 -z 往 +z 每一根原木的半徑，gap 是原木之間的縫，sides 是原木的邊數，end 是兩端截面的厚；lash 是藤繩：every 是約多長一道，thick 是繩的半徑，pad 是離原木多遠，round 是一圈的超橢圓次方，愈小愈方，points 是一圈取幾個點，wraps、spread 是一道纏幾圈與圈的間距
 * - log 的石堆與立石：cairn 是水裡承著原木接頭的石堆：every 是約多長一座，long、out 是沿橋的長與兩側寬出原木多少，taper 是頂寬對底寬的倍數，rock、squash 是大石頭的半徑與壓扁的倍數；stone 是兩岸的立石：at 是離端點幾成的 shore，wide、deep、tall 是沿橋的寬、橫過橋的厚與高出地面多少，taper 是頂對底的倍數，sides 是邊數，sink 是埋進地裡多深，lean 是往外傾的角度，單位是弧度，gap 是離原木多遠；turf 是立石腳下草皮的半徑與壓扁的倍數
 * - mandapa：達羅毗荼的石柱橋。every 是一跨約多長，slab 是石板的厚、橫過橋並排幾片與片之間的縫，lintel 是柱頂石樑沿橋的長、高與兩側伸出多少，column 是一列的方柱：count、margin 是橫排幾根與最外一根離橋邊多遠，wide 是柱寬，base 是水裡柱座的寬與高出水面多少，cap 是托石沿橋的長與高
 * - mandapa.hall：橋中間的柱廳。long 是沿橋的長，margin 是柱離橋邊多遠，tall 是柱高，base、shaft、block、capital 是雕花柱由下往上的方柱座、八角柱身的半徑、中間的方塊與托木的大小，beam 是柱頂樑的高，roof 是頂上石板沿橋伸出多少、厚與橫過橋伸出多少，attic 是拱頂下鵝黃基座的高與寬，vault 是筒形拱頂的半徑，kudu 是山面拱飾的半徑對拱頂的倍數與厚，pot 是金罐的半徑、尖頂的高與排在屋脊的哪幾成
 * - mandapa.elephant：兩岸的石象。at 是離端點幾成的 shore，gap 是離橋邊多遠，plinth 是台座的長、高與寬，body 是身體沿橋、高、橫過橋的半徑，leg 是腿的半徑、高與離身體中心沿橋、橫過橋多遠，head 是頭的半徑，ear 是耳朵的長、高與厚，trunk 是象鼻的半徑，tusk 是象牙的半徑與長，crown 是額頭金飾的半徑
 * - pontoon：薩赫勒的浮橋。wide 是橋面的寬，float 是水面上的一段橋面高出水面多少，ramp 是兩岸的斜坡，照 dipOf，plank 是木板的厚、一片佔的長與縫，stringer 是縱梁的寬、高與離橋邊多遠，canoe 是獨木舟：every 是間距，long、beam、depth 是船長、船寬與船底在船舷下多深，rise、tip 是船頭翹起多高與由船頭往船中多長開始翹，steps 是側面取幾段，above 是船舷高出水面多少
 * - pontoon 的船艙與繩：hollow 是船艙的深色帶離船舷內緣多遠、兩頭留多長、高出船舷多少與厚，anchor 是錨繩每幾艘一艘、沒入水裡的點離船頭多遠與在水面下多深和粗，rail 是欄杆柱每幾艘一艘、柱的半徑與高出橋面多少、扶手的繩的半徑與柱間垂下多少，mooring 是繫船柱離坡頂多遠、半徑、高與頂上鴕鳥蛋的半徑和拉高的倍數
 * - causeway：阿茲特克的堤道。wide 是堤頂的寬，low 是水面上的一段堤頂高出水面多少，ramp 是兩岸的坡，照 dipOf，skirt 是下段寬出的一階在堤頂下多深與兩側寬出多少，cut 是缺口約多長一個、缺口的長與木樑兩端架進堤身多深，beam 是缺口上橫過橋並排幾根木樑、樑之間的縫、樑高與頂比堤頂低多少，curb 是堤頂兩側白灰泥路緣的高與寬
 * - causeway 的欄與旗：fence 是木欄的間距、柱的粗、高、橫木的粗、中間一道的高與離路緣多遠，banner 是羽毛旗：every 是約多長一根，pole、tall、sink 是竿的半徑、高出堤頂多少與插進堤身多深，flag、drop 是旗的寬、高、厚與旗頂在竿頂下多深，disc 是旗心金盤的半徑，plume 是竿頂的羽毛幾根、根部的半徑、長與相鄰兩根張開的角度
 * - dingbu：徽派的碇步橋。ramp 是兩岸的石階，照 dipOf，stair 是石階的寬與一階約多高，stone 是碇石：size 是方石的邊長，gap 是高低兩排之間的縫，pitch 是高的一排的間距，room 是頭尾的碇石離石階多遠，high、low 是高的與低的碇石高出水面多少；drum 是石階頂兩側的抱鼓石：long、base、wide 是座的長、高與厚，radius 是鼓的半徑
 * - geumcheon：韓屋的錦川橋。rise、least、most 是中間拱起的高佔水面的比例與最低、最高，smallest 是拱最小的半徑，ring 是拱圈的厚與凸出橋身多少；face 是兩拱之間的鬼面：most 是面板最大的半徑，room 是面板頂離橋面至少多遠，at 是面板中心在拱腳上方幾成的拱半徑，thick 是面板的厚，eye、pupil、brow、nose、mouth、fang、horn 是眼、瞳、眉的長高與斜角、鼻、嘴的寬高、牙的半徑與長、角的半徑長與斜角，都是面板半徑的倍數，角度除外
 * - geumcheon 的石欄與石獸：rail 是石欄：every 是望柱的間距，post、tall、bud 是望柱的粗、高與柱頂蓮苞的半徑，top、base 是扶手與地栿的厚和頂高出橋面多少，strut 是托柱的粗；beast 是石獸：at 是離端點幾成的 shore，gap 是離橋邊多遠，above 是水裡的台高出水面多少，plinth 是台座的長、高與寬，body 是身體的半徑，head 是頭的半徑，leg 是前腿的半徑與高，mane 是鬃毛的半徑，ear 是耳朵的半徑與高
 * - qeswachaka：印加的草繩吊橋。sag、most 是草繩垂下的高佔兩座橋台間距的比例與最多垂多少，points 是沿橋取幾個點，floor 是橋底的草繩並排幾根、半徑、最外兩根之間多寬與邊數，mat 是草蓆的厚與寬，rail 是扶手的半徑、高出橋面多少、比最外的草繩往外多少與邊數，net 是網一格約多長與細繩的半徑
 * - qeswachaka 的橋台：abutment 是石砌的橋台：at 是中心離端點幾成的 shore，long、out 是沿橋的長與兩側寬出橋底的草繩多少，reach 是橋太短時前緣離端點幾成的橋長，taper 是頂對底的倍數，step、inset 是頂上退進的一階的高與退進多少；post 是繫扶手的石柱的寬與高出橋面多少，anchor 是後緣石樑的半徑與離後緣多遠
 * - cantilever：維多利亞的懸臂桁架橋。wide、thick 是橋面的寬與厚，least 是一座塔至少分到多長的水面，most 是最多幾座塔，reach 是一臂伸出的長佔塔距的比例，arm 是一臂最長多長，rise 是塔頂高出橋面多少對一臂的倍數，tip 是臂端與吊跨的上弦高出橋面多少，footing 是塔腳高出水面多少，panel 是一格約多長，out 是桁架離橋邊多遠，chord、web 是弦桿與腹桿的半徑，sides 是鋼管的邊數
 * - cantilever 的撐與墩：clear 是塔上交叉斜撐的底高出橋面多少，brace 是橫撐與斜撐的粗，pier 是塔腳下圓石墩的半徑與墩帽的高，seat 是岸邊承著吊跨的圓石墩的半徑，finial 是塔頂金球的半徑，rail 是鑄鐵欄杆的間距、柱的粗、高與扶手的粗
 * - guell：新藝術的斜柱石廊。lift、ramp 是水面上的一段比兩端高多少與上坡由離端點幾成的 shore 開始，every 是一格約多長，slab 是步道板的厚，tilt 是柱往外斜的角度，單位是弧度，column 是斜柱：radius、drums、wobble、sides 是半徑、疊幾塊、每一塊的半徑差多少與邊數，cap、flare 是柱頭張開的倍數與高，arcade 是拱廊：drop 是柱頭在步道板底下多深，crown 是拱頂離步道板底多遠，head 是柱頭兩側各寬多少，depth 是牆厚
 * - guell 的花台：parapet 是矮牆的高與厚，pot 是花缽的間距、半徑、高與金邊的粗，agave 是龍舌蘭的葉數、葉根的半徑、葉長與往外斜的角度，shrub 是灌木的間距與半徑
 * - pierslab：包浩斯的細柱平板橋。wide、thick 是平板的寬與厚，soffit 是板底淺灰的一層的厚與比平板窄多少，every 是柱距，column 是細圓柱的半徑與邊數，rail 是鋼管欄杆：every、post、tall 是柱距、柱的半徑與高，bar、rows 是橫管的半徑與每一道的高，inset 是離橋邊多遠；sign 是橋頭的牌：at 是離端點幾成的 shore，wide、tall、thick 是牆的寬、高與厚，gap 是離橋邊多遠，square、disc、triangle 是紅方的邊長、黃圓的半徑與藍三角的邊長，proud 是三原色的形狀凸出牆面多少
 * - boxgirder：粗獷主義的箱型梁橋。lift、ramp 是水面上的一段比兩端高多少與上坡由離端點幾成的 shore 開始，every 是墩距，section 是箱型梁的斷面：half 是頂板的半寬，flange 是翼板外緣的厚，wing、web 是翼板伸出多少與翼板根部在頂下多深，depth、base 是梁深與箱底的半寬
 * - boxgirder 的墩與欄板：pier 是 V 形墩：base 是墩座沿橋的長與高出水面多少，spread 是腿頂離墩心多遠，leg 是腿的粗，crotch 是兩腿交會處在腿頂下多深，wide 是橫過橋的寬，bearing、lip 是鏽紅支承的厚與寬出腿多少；parapet 是欄板的高、厚與頂上鏽紅扶手的高和寬；planter 是花槽的長、高、寬，與灌木的半徑和每一槽幾團
 * - helix：未來城的雙螺旋橋。at 是螺旋的兩端離端點幾成的 shore，radius、axis 是螺旋的半徑與軸高出橋面多少，pitch 是一圈沿橋多長，points 是一圈取幾個點，tube、sides 是鋼管的半徑與邊數，hoop 是圓環一圈取幾個點與粗，light 是燈：every 是每幾圈一盞，radius 是燈的半徑，inset 是離鋼管的中心往內多少，strip 是光帶的半徑，bake 是烘成一組時一盞燈的頂點數上限
 * - helix 的步道與墩：walk 是步道：wide、thick 是寬與厚，edge、lip 是白色邊樑的寬與高出步道多少，glass 是玻璃欄板的厚與高，opacity 是玻璃的不透明度；post 是吊桿的粗，pier 是墩距與細柱的半徑
 */
const SIZES = {
  balustrade: {
    column: { gap: 0.7, out: 0.35, radius: 0.55, base: 1.4, plinth: 0.6, capital: 0.45 },
  },
  statue: { every: 5, clear: 2.4, halo: [0.62, 0.1], trim: { tall: 0.4, out: 0.18 } },
  covered: {
    turf: { thick: 0.35, inset: 0.35 },
    horn: { reach: 2.6, thick: 0.4, curl: 0.7 },
    mullion: { every: 2.2, wide: 0.3 },
    trim: 0.25,
  },
  humpback: {
    rail: { above: 0.45, thick: 0.22 },
    ring: { thick: 0.55, out: 0.12 },
    shoulder: {
      widths: [3, 2.2],
      gap: 0.9,
      sill: -0.6,
      jamb: 0.3,
      room: 0.8,
      shrink: 0.75,
      tries: 3,
      least: 1.2,
    },
  },
  beam: {
    every: 8,
    depth: 1.1,
    gap: 0.2,
    parapet: { tall: 1.1, wide: 0.9 },
    cornice: { flare: 0.55, roll: 0.16, steps: 4 },
    column: {
      count: 2,
      margin: 1.3,
      radius: 0.72,
      neck: 0.8,
      band: 0.14,
      capital: 0.7,
      flare: 1.02,
      abacus: 0.3,
      base: 0.25,
      long: 2.4,
      out: 0.4,
      batter: 0.9,
    },
    disc: { radius: 0.42, thick: 0.12, wing: 1.1, tall: 0.3, tilt: 0.12 },
    obelisk: {
      at: 0.75,
      base: 1.4,
      plinth: 0.5,
      wide: 0.9,
      tall: 5.2,
      taper: 0.6,
      tip: 0.7,
      gap: 0.3,
    },
    sphinx: {
      at: 0.32,
      plinth: [2.6, 0.4, 1.1],
      body: [1.8, 0.75, 0.8, 0.25],
      paws: [0.9, 0.25, 0.7, 0.75],
      head: [0.55, 1.25, 0.6, 0.45],
      nemes: [0.62, 0.9, 0.7, 0.55, 0.35],
    },
    pylon: {
      at: 1.2,
      long: 2.8,
      deep: 3.2,
      tall: 6,
      taper: 0.8,
      cornice: { tall: 0.7, flare: 1.18 },
      lintel: { long: 2, tall: 1.3, at: 3.9 },
      mast: { radius: 0.12, above: 2.6, flag: [1.3, 0.6] },
    },
  },
  aqueduct: {
    lift: 2.3,
    ramp: 0.15,
    every: 6.5,
    apex: 3.1,
    string: { at: 3.4, tall: 0.35, out: 0.15 },
    upper: { every: 3.2, pier: 1, sill: 0.1, jamb: 0.35 },
    ring: { thick: 0.28, out: 0.1 },
    course: { at: 0.35, tall: 0.3, out: 0.08 },
    cornice: { drop: 0.45, tall: 0.3, out: 0.2 },
    coping: { tall: 0.25, over: 0.12 },
  },
  trestle: {
    wide: 6.6,
    plank: { thick: 0.4, pitch: 2, gap: 0.4 },
    stringer: { count: 3, radius: 0.28, margin: 0.8 },
    crib: { every: 13, long: 3.2, out: 0.3, log: 0.32, step: 0.56, over: 0.45, under: 0.6 },
    bent: { every: 4.2, post: 0.24, inset: 0.7, cap: 0.3, over: 0.4, brace: 0.16, low: 0.3 },
    rail: { every: 5, post: 0.2, tall: 1.5, log: 0.16, mid: 0.7 },
    gate: { at: 0.75, tall: 3.4, radius: 0.34, neck: 0.3, onion: 0.55, stretch: 1.25, tip: 0.6 },
  },
  pavilion: {
    lift: 2.2,
    every: 9,
    frame: { wide: 0.36, over: 0.12, above: 0.45 },
    inlay: { drop: 0.55, tall: 0.28, out: 0.06 },
    bastion: { long: 1.6, out: 1.6 },
    kiosk: {
      base: 2.6,
      plinth: 0.35,
      column: 0.16,
      tall: 2.3,
      eave: [3.2, 0.45, 0.6],
      drum: 0.35,
      dome: 1,
      bulb: 1.15,
      finial: [0.14, 0.7],
    },
  },
  teak: {
    wide: 6.4,
    lift: 1.2,
    plank: { thick: 0.45, pitch: 1.5, gap: 0.25 },
    bent: { every: 3, post: 0.22, sides: 8, under: 0.4, header: 0.3, over: 0.4 },
    rail: { tall: 1.5, thick: 0.22, mid: 0.7 },
    sala: {
      long: 8.4,
      column: 0.26,
      tall: 3.4,
      sides: 12,
      capital: 0.35,
      beam: 0.3,
      tiers: [
        { long: 10.4, out: 1.2, tall: 2.4, at: 0.3 },
        { long: 7, out: 0, tall: 3.6, at: 1.3 },
      ],
      horn: [0.14, 1.2, 0.55],
      panel: 0.6,
      ridge: 0.12,
    },
  },
  chain: {
    wide: 4.6,
    at: 0.55,
    sag: 0.07,
    most: 2.6,
    plank: { thick: 0.3, pitch: 1.3, gap: 0.35 },
    chain: { radius: 0.14, sides: 6, points: 32, rail: 2.2, inset: 0.5 },
    hanger: { every: 2.4, width: 0.08 },
    path: 0.25,
    tower: {
      long: 3.4,
      side: 1.8,
      taper: 0.8,
      tall: 5.2,
      gate: 3.2,
      door: 3.2,
      band: 0.6,
      cap: 0.25,
      proud: 0.06,
      eave: 0.2,
      banner: [0.18, 0.8],
    },
    chorten: { base: 1.6, step: 0.3, bulb: 0.6, spire: 1.3, tip: 0.2 },
    flag: {
      every: 0.75,
      wide: 0.5,
      tall: 0.62,
      thick: 0.05,
      low: 3.4,
      out: 0.35,
      string: 0.04,
      bake: 64,
    },
  },
  bascule: {
    wide: 6.4,
    thick: 0.9,
    leaf: 4.4,
    seam: 0.12,
    pier: { every: 6, wide: 1.6, slim: 1, out: 0.3, cap: 0.35, lip: 0.12 },
    portal: { post: 0.5, tall: 6.4, beam: 0.5, brace: 0.22, knee: 1.4, over: 0.2 },
    balance: { thick: 0.42, front: 0.4, back: 4.6 },
    weight: { long: 2.6, brace: 0.2, tall: 1 },
    rod: 0.1,
    tip: 0.4,
    lamp: 0.2,
    rail: { every: 3, post: 0.18, tall: 1.2, bar: 0.2 },
  },
  steelarch: {
    thick: 1,
    girder: 0.9,
    rail: { tall: 0.8, wide: 0.25 },
    reach: 0.3,
    spring: 0.9,
    rise: 0.36,
    least: 6,
    most: 14,
    depth: { end: 3.6, crown: 1.5 },
    panel: 2.6,
    chord: 0.34,
    web: 0.16,
    rib: 0.6,
    out: 0.5,
    hole: 0.05,
    hanger: { width: 0.16, clear: 0.6 },
    brace: { every: 2, tall: 0.35, clear: 4.5 },
    pylon: {
      long: 3.6,
      wide: 2.8,
      gap: 0.2,
      tall: 5.5,
      steps: [
        [0.8, 1.6],
        [0.62, 1.1],
      ],
      band: 0.3,
      proud: 0.05,
      crown: [0.42, 0.6],
      groove: { count: 3, wide: 0.22, tall: 3.6, pitch: 0.8 },
    },
  },
  log: {
    logs: [0.95, 1.1, 0.9],
    gap: 0.06,
    sides: 9,
    end: 0.1,
    lash: { every: 3.4, thick: 0.12, pad: 0.06, round: 0.4, points: 24, wraps: 2, spread: 0.3 },
    cairn: { every: 15, long: 3.2, out: 0.6, taper: 0.7, rock: 0.85, squash: 0.65 },
    stone: {
      at: 0.45,
      wide: 1.7,
      deep: 1,
      tall: 6.2,
      taper: 0.55,
      sides: 6,
      sink: 0.6,
      lean: 0.07,
      gap: 0.6,
    },
    turf: { radius: 1.1, squash: 0.45 },
  },
  mandapa: {
    every: 3.6,
    slab: { thick: 0.6, count: 3, gap: 0.12 },
    lintel: { long: 1.1, tall: 0.55, over: 0.25 },
    column: { count: 3, margin: 0.9, wide: 0.9, base: [1.3, 0.5], cap: [1.5, 0.4] },
    hall: {
      long: 7,
      margin: 0.5,
      tall: 3.4,
      base: [0.8, 0.5],
      shaft: 0.3,
      block: [0.72, 0.5],
      capital: [1.2, 0.32, 0.7],
      beam: 0.45,
      roof: [1.2, 0.5, 0.5],
      attic: [0.9, 2.8],
      vault: 1.3,
      kudu: [0.75, 0.08],
      pot: [0.32, 0.5, 0.32],
    },
    elephant: {
      at: 0.4,
      gap: 0.3,
      plinth: [3.4, 0.5, 1.8],
      body: [1.4, 0.95, 0.78],
      leg: [0.3, 1.15, 0.72, 0.36],
      head: 0.62,
      ear: [0.75, 0.85, 0.1],
      trunk: 0.17,
      tusk: [0.07, 0.6],
      crown: 0.16,
    },
  },
  pontoon: {
    wide: 6,
    float: 1,
    ramp: { back: 1.5, run: 4.5, share: 0.3 },
    plank: { thick: 0.22, pitch: 1, gap: 0.14 },
    stringer: { wide: 0.4, tall: 0.36, inset: 0.9 },
    canoe: {
      every: 2.2,
      long: 10.8,
      beam: 1.5,
      depth: 0.95,
      rise: 0.8,
      tip: 2.2,
      steps: 12,
      above: 0.42,
    },
    hollow: { inset: 0.2, long: 0.9, lift: 0.02, thick: 0.06 },
    anchor: { every: 2, out: 1.4, down: 1.8, width: 0.07 },
    rail: { every: 2, post: 0.12, tall: 1.3, rope: 0.08, sag: 0.18 },
    mooring: { back: 0.6, radius: 0.24, tall: 2.4, egg: 0.3, stretch: 1.3 },
  },
  causeway: {
    wide: 7,
    low: 1.4,
    ramp: { back: 1, run: 5, share: 0.3 },
    skirt: { drop: 0.7, out: 0.5 },
    cut: { every: 15, long: 3.4, bear: 0.6 },
    beam: { count: 4, gap: 0.2, tall: 0.75, sink: 0.03 },
    curb: { tall: 0.35, wide: 0.5 },
    fence: { every: 2.2, post: 0.16, tall: 1.4, rail: 0.11, mid: 0.65, inset: 0.2 },
    banner: {
      every: 7.5,
      pole: 0.09,
      tall: 5.2,
      sink: 0.4,
      flag: [1.3, 1.7, 0.06],
      drop: 0.6,
      disc: 0.32,
      plume: { count: 5, radius: 0.15, long: 1.9, fan: 0.3 },
    },
  },
  dingbu: {
    ramp: { back: 2.5, run: 3.5, share: 0.22 },
    stair: { wide: 4.6, rise: 0.42 },
    stone: { size: 1.9, gap: 0.4, pitch: 2, room: 0.3, high: 1.1, low: 0.5 },
    drum: { long: 1.1, base: 0.5, wide: 0.5, radius: 0.55 },
  },
  geumcheon: {
    rise: 0.12,
    least: 1.2,
    most: 4,
    smallest: 0.8,
    ring: { thick: 0.5, out: 0.1 },
    face: {
      most: 1.5,
      room: 0.3,
      at: 0.78,
      thick: 0.24,
      eye: 0.2,
      pupil: 0.09,
      brow: [0.42, 0.1, 0.4],
      nose: 0.16,
      mouth: [1, 0.22],
      fang: [0.1, 0.28],
      horn: [0.13, 0.42, 0.35],
    },
    rail: {
      every: 2.8,
      post: 0.5,
      tall: 1.5,
      bud: 0.26,
      top: [0.22, 1.05],
      base: [0.34, 0.42],
      strut: 0.22,
    },
    beast: {
      at: 0.4,
      gap: 0.3,
      above: 0.4,
      plinth: [1.7, 0.55, 1.3],
      body: [0.95, 0.62, 0.6],
      head: 0.5,
      leg: [0.17, 0.62],
      mane: 0.24,
      ear: [0.1, 0.3],
    },
  },
  qeswachaka: {
    sag: 0.08,
    most: 3.2,
    points: 40,
    floor: { count: 4, radius: 0.3, wide: 3.8, sides: 7 },
    mat: { thick: 0.14, wide: 3.4 },
    rail: { radius: 0.24, tall: 1.9, out: 0.55, sides: 7 },
    net: { every: 0.8, radius: 0.05 },
    abutment: { at: 0.62, long: 5.2, out: 1.6, reach: 0.4, taper: 0.88, step: 0.9, inset: 0.4 },
    post: { wide: 0.75, tall: 2.3 },
    anchor: { radius: 0.4, back: 0.7 },
  },
  cantilever: {
    wide: 6.6,
    thick: 0.8,
    least: 11,
    most: 3,
    reach: 0.38,
    arm: 9,
    rise: 1.25,
    tip: 1.6,
    footing: 0.8,
    panel: 2.2,
    out: 0.5,
    chord: 0.28,
    web: 0.13,
    sides: 8,
    clear: 2.8,
    brace: 0.22,
    pier: { radius: 1.1, cap: 0.4 },
    seat: 0.75,
    finial: 0.3,
    rail: { every: 2, post: 0.1, tall: 1.1, bar: 0.08 },
  },
  guell: {
    lift: 2.6,
    ramp: 0.15,
    every: 3.6,
    slab: 0.8,
    tilt: 0.24,
    column: { radius: 0.62, drums: 7, wobble: 0.14, sides: 7, cap: 1.35, flare: 0.5 },
    arcade: { drop: 2, crown: 0.35, head: 0.7, depth: 0.9 },
    parapet: { tall: 0.8, wide: 0.55 },
    pot: { every: 4.2, radius: 0.5, tall: 0.65, rim: 0.05 },
    agave: { count: 7, radius: 0.12, long: 1.2, fan: 0.6 },
    shrub: { every: 1.5, radius: 0.32 },
  },
  pierslab: {
    wide: 6.6,
    thick: 0.45,
    soffit: { thick: 0.18, inset: 0.6 },
    every: 3.6,
    column: { radius: 0.28, sides: 20 },
    rail: { every: 2.2, post: 0.07, tall: 1.15, bar: 0.06, rows: [0.4, 0.75, 1.1], inset: 0.25 },
    sign: {
      at: 0.6,
      wide: 1.8,
      tall: 2.6,
      thick: 0.22,
      gap: 0.3,
      square: 0.55,
      disc: 0.3,
      triangle: 0.6,
      proud: 0.06,
    },
  },
  boxgirder: {
    lift: 2.5,
    ramp: 0.2,
    every: 14,
    section: { half: 3.8, flange: 0.35, wing: 1.2, web: 0.55, depth: 2.3, base: 2.2 },
    pier: {
      base: [3.2, 0.6],
      spread: 2.4,
      leg: 1.3,
      crotch: 2.2,
      wide: 3.6,
      bearing: 0.3,
      lip: 0.2,
    },
    parapet: { tall: 1.15, wide: 0.4, rail: [0.12, 0.1] },
    planter: { long: 2.4, tall: 0.6, wide: 1, shrub: 0.42, shrubs: 3 },
  },
  helix: {
    at: 0.35,
    radius: 3.9,
    axis: 1.3,
    pitch: 13,
    points: 20,
    tube: 0.3,
    sides: 10,
    hoop: { points: 48, thick: 0.22 },
    light: { every: 0.125, radius: 0.22, inset: 0.36, strip: 0.08, bake: 256 },
    walk: { wide: 5.2, thick: 0.45, edge: 0.4, lip: 0.08, glass: [0.08, 1.15], opacity: 0.45 },
    post: 0.14,
    pier: { every: 16, radius: 0.45 },
  },
} as const

/** 每一種造型的鍵對到它的建法：收到黏土工具、橋長與各部分的顏色，交出沿 x 軸建好的每一個部分 */
const PACKS: Record<
  BridgePack,
  (tools: ClayTools, length: number, colors: BridgeColors) => ClayKid[]
> = {
  balustrade: balustradeBridge,
  statue: statueBridge,
  gatehouse: gatehouseBridge,
  house: houseBridge,
  covered: coveredBridge,
  suspension: suspensionBridge,
  stucco: stuccoBridge,
  horseshoe: horseshoeBridge,
  plank: plankBridge,
  humpback: humpbackBridge,
  slab: slabBridge,
  moon: moonBridge,
  beam: beamBridge,
  aqueduct: aqueductBridge,
  trestle: trestleBridge,
  pavilion: pavilionBridge,
  teak: teakBridge,
  chain: chainBridge,
  bascule: basculeBridge,
  steelarch: steelarchBridge,
  log: logBridge,
  mandapa: mandapaBridge,
  pontoon: pontoonBridge,
  causeway: causewayBridge,
  dingbu: dingbuBridge,
  geumcheon: geumcheonBridge,
  qeswachaka: qeswachakaBridge,
  cantilever: cantileverBridge,
  guell: guellBridge,
  pierslab: pierslabBridge,
  boxgirder: boxgirderBridge,
  helix: helixBridge,
}

/**
 * 兩端之間的長度與方位角。
 * @param from 一端在平面上的 x 與 y
 * @param to 另一端在平面上的 x 與 y
 * @returns 長度，以及 x 軸轉到兩端方向的方位角，單位是弧度
 */
function spanOf(
  from: readonly [number, number],
  to: readonly [number, number],
): { length: number; angle: number } {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
  return { length: Math.hypot(dx, dy), angle: Math.atan2(dy, dx) }
}

/**
 * 橋長等分成 count 段，兩端在內的每一個沿橋的位置。
 * @param length 橋長
 * @param count 分幾段
 * @returns 每一個位置
 */
function stepsAlong(length: number, count: number): number[] {
  return Array.from({ length: count + 1 }, (_, index) => (length * index) / count)
}

/**
 * 拱起的橋面：一條拋物線，兩端在 deck 的高度，中間高出 lift。
 * @param length 橋長
 * @param lift 中間比兩端高多少
 * @returns 收到沿橋走了多遠，topAt 交出橋面頂的高度，slopeAt 交出那裡的傾角
 */
function archOf(length: number, lift: number): BridgeArch {
  // 沿橋的位置換成 -1 到 1，兩端是 -1 與 1，中間是 0
  const centred = (along: number): number => (2 * along) / length - 1
  return {
    topAt: (along) => SCENE.bridge.deck + lift * (1 - centred(along) ** 2),
    slopeAt: (along) => Math.atan((-lift * 4 * centred(along)) / length),
  }
}

/**
 * 兩端爬坡的橋面：兩端在 deck 的高，由離端點 from 的地方上坡，到岸邊升高 lift，水面上的一段是平的，坡是平滑的 S 形；離較近的一端多遠換成坡上的進度，0 到 1，再套上 S 形。
 * @param length 橋長
 * @param lift 水面上的一段比兩端高多少
 * @param from 上坡由離端點多遠開始
 * @returns 收到沿橋走了多遠，topAt 交出橋面頂的高
 */
function rampOf(length: number, lift: number, from: number): BridgeRamp {
  const { deck, shore } = SCENE.bridge
  return {
    topAt: (along) => {
      const progress = Math.min(
        Math.max((Math.min(along, length - along) - from) / (shore - from), 0),
        1,
      )
      return deck + lift * progress * progress * (3 - 2 * progress)
    },
  }
}

/**
 * 下到水面的橋面：兩端在 deck 的高，由離端點 shore - back 的地方往下斜，直線降到離端點 shore + run 的地方，水面上的一段是平的，高在 low；水面窄時 run 收成水面的 share 倍；浮橋的斜坡、堤道的堤頂與碇步的石階用它。
 * @param length 橋長
 * @param low 水面上的一段的高
 * @param ramp 斜坡伸進陸地多長、伸到水面上多長與最多佔水面的幾成
 * @param ramp.back 坡頂離岸邊多遠，往陸地的方向，要大於 0
 * @param ramp.run 坡底離岸邊多遠，往水面的方向
 * @param ramp.share 水面窄時坡底最多伸到水面的幾成
 * @returns walk 收到沿橋走了多遠，交出橋面頂的高與傾角；bends 是左側的坡頂與坡底沿橋的位置，右側對稱
 */
function dipOf(
  length: number,
  low: number,
  ramp: { back: number; run: number; share: number },
): { walk: BridgeArch; bends: [number, number] } {
  const { deck, shore } = SCENE.bridge
  const run = Math.min(ramp.run, Math.max(length - shore * 2, 0) * ramp.share)
  const [top, bottom] = [shore - ramp.back, shore + run]
  const grade = (low - deck) / (bottom - top)

  // 離較近的一端多遠換成坡上的進度，0 是坡頂，1 是坡底
  const progressAt = (along: number): number =>
    Math.min(Math.max((Math.min(along, length - along) - top) / (bottom - top), 0), 1)
  return {
    walk: {
      topAt: (along) => deck + (low - deck) * progressAt(along),
      slopeAt: (along) => {
        const progress = progressAt(along)
        if (progress <= 0 || progress >= 1) return 0
        return Math.atan(along < length / 2 ? grade : -grade)
      },
    },
    bends: [top, bottom],
  }
}

/**
 * 沿著拱一段一段的板：每一片的頂面貼著橋面，順著斜率轉，木板橋的木板與月橋的厚板用它。
 * @param tools 黏土工具
 * @param arch 拱起的橋面
 * @param length 橋長
 * @param count 分幾段，板比段多一片
 * @param size 一片的長、厚與寬
 * @param hex 顏色
 * @returns 每一片板
 */
function slatsOf(
  tools: ClayTools,
  arch: BridgeArch,
  length: number,
  count: number,
  size: readonly [number, number, number],
  hex: string,
): Group[] {
  const [long, thick, wide] = size
  return stepsAlong(length, count).map((along) => {
    const one = tools.group(tools.box(long, thick, wide, hex, 0, -thick, 0))
    one.position.set(along, arch.topAt(along), 0)
    one.rotation.z = arch.slopeAt(along)
    return one
  })
}

/**
 * 柱子的位置：兩端與每隔幾段一根。
 * @param length 橋長
 * @param count 分幾段
 * @param every 每隔幾段一根
 * @returns 每一根沿橋的位置
 */
function stopsOf(length: number, count: number, every: number): number[] {
  return stepsAlong(length, count).filter((_, index) => index % every === 0 || index === count)
}

/**
 * 兩側各一排：每一個位置在左右兩側各建一個。
 * @param stops 沿橋的位置
 * @param side 離橋的中線多遠
 * @param make 收到沿橋的位置與 z，交出一個物件
 * @returns 每一個物件
 */
function bothSides<T>(
  stops: readonly number[],
  side: number,
  make: (along: number, z: number) => T,
): T[] {
  return stops.flatMap((along) => [-1, 1].map((sign) => make(along, sign * side)))
}

/**
 * 橫躺的圓柱：軸沿 x 或 z，原木、橫木、滾邊與圓盤用它；圓柱立著建好，以中心為支點繞 z 軸轉四分之一圈躺成沿 x，繞 x 軸轉躺成沿 z。
 * @param tools 黏土工具
 * @param radius 半徑
 * @param long 長
 * @param hex 顏色
 * @param centre 中心的 x、y、z
 * @param axis 軸沿哪一個方向
 * @param sides 圓周分幾邊，沒有時是 CLAY.cylinder
 * @returns 網格
 */
function lyingOf(
  tools: ClayTools,
  radius: number,
  long: number,
  hex: string,
  centre: readonly [number, number, number],
  axis: 'x' | 'z' = 'x',
  sides?: number,
): Mesh {
  const [x, y, z] = centre
  const one = tools.cylinder(radius, radius, long, hex, x, y - long / 2, z, sides)
  if (axis === 'x') one.rotation.z = Math.PI / 2
  else one.rotation.x = Math.PI / 2
  return one
}

/**
 * 往上收的方台：底面是寬 × 深的長方形，頂面是底面的 taper 倍，墩座、方尖碑、亭簷與門樓用它。
 * @param tools 黏土工具
 * @param size 底面沿 x 的寬與沿 z 的深
 * @param tall 高
 * @param taper 頂面對底面的倍數
 * @param hex 顏色
 * @param at 底面中心的 x、y、z
 * @returns 一組
 */
function taperOf(
  tools: ClayTools,
  size: readonly [number, number],
  tall: number,
  taper: number,
  hex: string,
  at: readonly [number, number, number],
): Group {
  const [wide, deep] = size
  return tools.frustum(wide, deep, tall, 1 - taper, hex, ...at)
}

/**
 * 立在水裡的橋墩：兩端之間平均每隔一段一座，由板的底伸到橋面的底，下面比上面粗，橋太短時一座也沒有。
 * @param tools 黏土工具
 * @param length 橋長
 * @param pier 間隔、上半徑、下半徑的倍數與邊數
 * @param pier.every 間隔
 * @param pier.radius 上半徑
 * @param pier.taper 下半徑對上半徑的倍數
 * @param pier.sides 邊數
 * @param headAt 收到沿橋的位置，交出橋墩的頂
 * @param hex 顏色
 * @returns 每一座橋墩
 */
function piersOf(
  tools: ClayTools,
  length: number,
  pier: { every: number; radius: number; taper: number; sides: number },
  headAt: (along: number) => number,
  hex: string,
): Mesh[] {
  const count = Math.max(Math.round(length / pier.every) - 1, 0)
  const foot = SCENE.land.bottom
  return Array.from({ length: count }, (_, index) => {
    const along = (length * (index + 1)) / (count + 1)
    return tools.cylinder(
      pier.radius,
      pier.radius * pier.taper,
      headAt(along) - foot,
      hex,
      along,
      foot,
      0,
      pier.sides,
    )
  })
}

/**
 * 沿著拱起的橋面的一條帶子：側面的輪廓沿寬度擠出，上緣由一端走到另一端，下緣低一個厚度走回起點，女兒牆、扶手、欄板、線腳與彩磚帶用它。
 * @param tools 黏土工具
 * @param length 橋長
 * @param hump 橋面
 * @param band 帶子的頂比橋面高多少、多厚、多寬，以及中線離橋的中線多遠
 * @param hex 顏色
 * @returns 帶子
 */
function bandOf(
  tools: ClayTools,
  length: number,
  hump: BridgeRamp,
  band: BridgeBand,
  hex: string,
): Mesh {
  const { lift, tall, depth, shift = 0 } = band
  const steps = stepsAlong(length, SCENE.bridge.spans)
  const outline = [
    ...steps.map((along): [number, number] => [along, hump.topAt(along) + lift]),
    ...[...steps]
      .reverse()
      .map((along): [number, number] => [along, hump.topAt(along) + lift - tall]),
  ]
  return tools.put(tools.profile(undefined, outline, depth, tall, hex), 0, 0, shift)
}

/**
 * 兩側的女兒牆：沿著橋面兩側的帶子，外緣貼齊橋身的兩側。
 * @param tools 黏土工具
 * @param length 橋長
 * @param hump 橋面
 * @param parapet 牆的高與厚
 * @param parapet.tall 牆的高
 * @param parapet.wide 牆的厚
 * @param hex 顏色
 * @returns 兩側的牆
 */
function parapetsOf(
  tools: ClayTools,
  length: number,
  hump: BridgeRamp,
  parapet: { tall: number; wide: number },
  hex: string,
): Mesh[] {
  const side = (SCENE.bridge.stone.wide - parapet.wide) / 2
  return [-1, 1].map((sign) =>
    bandOf(
      tools,
      length,
      hump,
      { lift: parapet.tall, tall: parapet.tall, depth: parapet.wide, shift: sign * side },
      hex,
    ),
  )
}

/**
 * 拱洞的位置：兩端陸地之間的水面平均分成幾格，每一格是一個拱洞，格與格的交界是橋墩，水面太窄時一個拱洞置中。
 * @param length 橋長
 * @param every 一個拱洞加一座橋墩約佔多長
 * @returns 每一個拱洞的兩端與每一座橋墩的中心，都是沿橋的位置
 */
function baysOf(length: number, every: number): { bays: Array<[number, number]>; piers: number[] } {
  const { pier } = SCENE.bridge.stone
  const reach = Math.max(length - SCENE.bridge.shore * 2, every)
  const count = Math.max(1, Math.round(reach / every))
  const start = (length - reach) / 2
  const cell = reach / count
  return {
    bays: Array.from({ length: count }, (_, index): [number, number] => [
      start + cell * index + pier / 2,
      start + cell * (index + 1) - pier / 2,
    ]),
    piers: Array.from({ length: count - 1 }, (_, index) => start + cell * (index + 1)),
  }
}

/**
 * 低拱：圓弧的一段，拱高 rise、拱頂在 apex，兩側的牆腳由水面下立到拱腳，拱高是半個拱寬時是半圓。
 * @param from 拱洞的一端，沿橋的位置
 * @param to 拱洞的另一端
 * @param apex 拱頂的高
 * @param rise 拱高
 * @returns 拱洞的輪廓，以及拱的圓心、半徑與起訖的角度
 */
function segmentOf(from: number, to: number, apex: number, rise: number): ArchCircle {
  // 拱腳的角度：右側的拱腳在圓心右上方，左側對稱
  const low = SCENE.water.level - SCENE.bridge.stone.under
  const half = (to - from) / 2
  const radius = (half * half + rise * rise) / (2 * rise)
  const centre: [number, number] = [from + half, apex - radius]
  const end = Math.atan2(radius - rise, half)
  const path = new Path()
  path.moveTo(from, low)
  path.lineTo(from, apex - rise)
  path.absarc(centre[0], centre[1], radius, Math.PI - end, end, true)
  path.lineTo(to, low)
  path.closePath()
  return { path, centre, radius, start: Math.PI - end, end }
}

/**
 * 拱洞的輪廓：兩側的牆腳由水面下立起，接上一段拱，拱頂不高過 apex，放不下時改成同寬的低拱；round 是半圓，pointed 是圓弧在拱頂相交的尖拱，半徑是拱寬的 POINTED 倍，horseshoe 是圓心之下再收回 flare 弧度的馬蹄拱，segment 是拱高是拱寬 rise 倍的低拱。
 * @param kind 拱的形狀
 * @param from 拱洞的一端，沿橋的位置
 * @param to 拱洞的另一端
 * @param apex 拱頂最高到哪裡
 * @param shape 低拱的拱高比例與馬蹄拱收回的角度
 * @param shape.rise 低拱的拱高對拱寬的比例
 * @param shape.flare 馬蹄拱收回的角度，單位是弧度
 * @returns 拱洞的輪廓，以及拱的圓心、半徑與起訖的角度，尖拱沒有圓心
 */
function archPathOf(
  kind: ArchKind,
  from: number,
  to: number,
  apex: number,
  { rise = 0.3, flare = 0.45 }: { rise?: number; flare?: number } = {},
): ArchPath {
  const low = SCENE.water.level - SCENE.bridge.stone.under
  const half = (to - from) / 2
  const room = apex - low - ROOM

  // 尖拱：左半段以右側的一點為圓心，右半段以左側的一點為圓心，在中線相交；放得下才畫尖拱，放不下時改成半圓
  if (kind === 'pointed') {
    const radius = POINTED * half * 2
    const offset = radius - half
    const tall = Math.sqrt(radius * radius - offset * offset)
    if (tall > room) return archPathOf('round', from, to, apex)
    const spring = apex - tall
    const meet = Math.acos(-offset / radius)
    const path = new Path()
    path.moveTo(from, low)
    path.lineTo(from, spring)
    path.absarc(from + radius, spring, radius, Math.PI, meet, true)
    path.absarc(to - radius, spring, radius, Math.PI - meet, 0, true)
    path.lineTo(to, low)
    path.closePath()
    return { path }
  }

  // 馬蹄拱：圓弧在兩側拱腳之下再收回 flare，拱腳的寬等於拱洞的寬；放得下才畫馬蹄拱，放不下時改成半圓
  if (kind === 'horseshoe') {
    const radius = half / Math.cos(flare)
    if (radius * (1 + Math.sin(flare)) > room) return archPathOf('round', from, to, apex)
    const centre: [number, number] = [from + half, apex - radius]
    const path = new Path()
    path.moveTo(from, low)
    path.lineTo(from, centre[1] - radius * Math.sin(flare))
    path.absarc(centre[0], centre[1], radius, Math.PI + flare, -flare, true)
    path.lineTo(to, low)
    path.closePath()
    return { path, centre, radius, start: Math.PI + flare, end: -flare }
  }

  // 低拱與半圓：拱高取想要的高與放得下的高裡小的
  const wanted = kind === 'segment' ? half * 2 * rise : half
  return segmentOf(from, to, apex, Math.max(Math.min(wanted, room), ROOM))
}

/**
 * 一個拱洞是圓弧的拱：圓心、半徑與起訖的角度都有，拱圈與拱石沿著它排。
 * @param arch 拱洞
 * @returns 是圓弧的拱時是 true
 */
function isCircle(arch: ArchPath): arch is ArchCircle {
  return (
    arch.centre !== undefined &&
    arch.radius !== undefined &&
    arch.start !== undefined &&
    arch.end !== undefined
  )
}

/**
 * 每一個拱洞的輪廓：拱頂取拱洞中間的橋面高減去拱頂的石頭厚。
 * @param kind 拱的形狀
 * @param length 橋長
 * @param hump 橋面
 * @param shape 拱距與 archPathOf 的形狀
 * @param shape.every 一個拱洞加一座橋墩約佔多長，沒有時是 SCENE.bridge.stone.every
 * @param shape.rise 低拱的拱高對拱寬的比例
 * @param shape.flare 馬蹄拱收回的角度
 * @returns 每一個拱洞與每一座橋墩的中心
 */
function archesOf(
  kind: ArchKind,
  length: number,
  hump: BridgeRamp,
  shape: { every?: number; rise?: number; flare?: number } = {},
): { arches: ArchPath[]; piers: number[] } {
  const { every, crown } = SCENE.bridge.stone
  const { bays, piers } = baysOf(length, shape.every ?? every)
  return {
    arches: bays.map(([from, to]) =>
      archPathOf(kind, from, to, hump.topAt((from + to) / 2) - crown, shape),
    ),
    piers,
  }
}

/**
 * 石砌的橋身：側面由水底的地基到拱起的橋面，沿橋寬擠出，拱洞是輪廓裡的洞。
 * @param tools 黏土工具
 * @param length 橋長
 * @param hump 橋面
 * @param arches 每一個拱洞
 * @param hex 顏色
 * @returns 橋身
 */
function viaductOf(
  tools: ClayTools,
  length: number,
  hump: BridgeRamp,
  arches: readonly ArchPath[],
  hex: string,
): Mesh {
  const { wide, crown } = SCENE.bridge.stone
  const outline = new Shape()
  outline.moveTo(0, SCENE.land.bottom)
  outline.lineTo(length, SCENE.land.bottom)
  for (const along of stepsAlong(length, SCENE.bridge.spans).reverse())
    outline.lineTo(along, hump.topAt(along))
  outline.closePath()
  outline.holes.push(...arches.map((one) => one.path))
  return tools.profile(undefined, outline, wide, crown, hex)
}

/**
 * 分水尖：每一座橋墩在橋身兩側各一個三角柱，由水底立到拱腳的高度，尖端朝外；俯看是一個三角形，底邊貼著橋身，尖端朝 -z，+z 那一側轉半圈。
 * @param tools 黏土工具
 * @param piers 每一座橋墩的中心，沿橋的位置
 * @param hump 橋面
 * @param hex 顏色
 * @returns 每一個分水尖
 */
function nosesOf(
  tools: ClayTools,
  piers: readonly number[],
  hump: BridgeRamp,
  hex: string,
): Mesh[] {
  const { wide, pier, nose, crown } = SCENE.bridge.stone
  const foot = SCENE.land.bottom
  const outline: Array<[number, number]> = [
    [-pier / 2, 0],
    [pier / 2, 0],
    [0, nose],
  ]
  return piers.flatMap((along) => {
    const tall = (SCENE.water.level + hump.topAt(along) - crown) / 2 - foot
    return [-1, 1].map((sign) => {
      const one = tools.extrude(
        `bridge-nose:${pier}:${nose}:${tall.toFixed(3)}`,
        outline,
        tall,
        hex,
      )
      one.rotation.y = sign > 0 ? Math.PI : 0
      return tools.put(one, along, foot, (sign * wide) / 2)
    })
  })
}

/**
 * 不落到水面的拱窗：平的窗台、兩側直的拱腳與半圓的拱頂，是橋身輪廓裡的洞，水道橋的上層用它。
 * @param from 拱窗的一端，沿橋的位置
 * @param to 拱窗的另一端
 * @param sill 窗台的高
 * @param spring 拱腳的高，半圓由這裡起拱
 * @returns 拱窗的輪廓、拱的圓心、半徑與起訖的角度，以及兩端沿橋的位置
 */
function openingOf(from: number, to: number, sill: number, spring: number): ArchOpening {
  const radius = (to - from) / 2
  const path = new Path()
  path.moveTo(from, sill)
  path.lineTo(from, spring)
  path.absarc(from + radius, spring, radius, Math.PI, 0, true)
  path.lineTo(to, sill)
  path.closePath()
  return { path, centre: [from + radius, spring], radius, start: Math.PI, end: 0, from, to }
}

/**
 * 拱圈：沿拱的圓弧一圈厚 thick 的拱石，內緣貼著拱洞，沿橋寬擠出 depth，比橋身寬時兩面都凸出牆面；外圈由起點順時針走到終點，內圈走回來。
 * @param tools 黏土工具
 * @param arch 圓弧的拱
 * @param thick 拱圈的厚
 * @param depth 沿橋寬擠出多寬
 * @param hex 顏色
 * @returns 拱圈
 */
function ringOf(
  tools: ClayTools,
  arch: ArchCircle,
  thick: number,
  depth: number,
  hex: string,
): Mesh {
  const { centre, radius, start, end } = arch
  const outline = new Shape()
  outline.absarc(0, 0, radius + thick, start, end, true)
  outline.absarc(0, 0, radius, end, start, false)
  outline.closePath()
  const key = `bridge-ring:${radius.toFixed(3)}:${thick}:${start.toFixed(3)}:${end.toFixed(3)}:${depth}`
  return tools.put(tools.profile(key, outline, depth, thick, hex), centre[0], centre[1], 0)
}

/**
 * 往內收的三角形：每一條邊往內平移各自的距離，交出新的角，桁架挖空的洞用它。
 * @param points 逆時針的每一個角
 * @param insets 每一條邊往內收多少，第 i 條是第 i 個角到下一個角
 * @param least 至少多大才留下
 * @returns 收好的每一個角，收到翻面或太小時沒有
 */
function insetOf(
  points: ReadonlyArray<readonly [number, number]>,
  insets: readonly number[],
  least: number,
): Array<[number, number]> | undefined {
  // 每一條邊平移之後的直線：逆時針時內側在左手邊
  const lines = points.map((point, index): { from: [number, number]; along: [number, number] } => {
    const next = points[(index + 1) % points.length] ?? point
    const [dx, dy] = [next[0] - point[0], next[1] - point[1]]
    const size = Math.hypot(dx, dy)
    const inset = insets[index] ?? 0
    return {
      from: [point[0] - (dy / size) * inset, point[1] + (dx / size) * inset],
      along: [dx, dy],
    }
  })

  // 每一個角是前一條與這一條直線的交點
  const corners = lines.map((line, index): [number, number] => {
    const prior = lines[(index + lines.length - 1) % lines.length] ?? line
    const cross = prior.along[0] * line.along[1] - prior.along[1] * line.along[0]
    const scale =
      ((line.from[0] - prior.from[0]) * line.along[1] -
        (line.from[1] - prior.from[1]) * line.along[0]) /
      cross
    return [prior.from[0] + prior.along[0] * scale, prior.from[1] + prior.along[1] * scale]
  })

  // 收過頭時邊的方向反過來，面積太小時也不留
  const [first, second] = corners
  const [edge] = lines
  if (!first || !second || !edge) return undefined
  const kept = (second[0] - first[0]) * edge.along[0] + (second[1] - first[1]) * edge.along[1] > 0
  const area =
    corners.reduce((sum, [x, y], index) => {
      const [nx, ny] = corners[(index + 1) % corners.length] ?? [x, y]
      return sum + x * ny - nx * y
    }, 0) / 2
  return kept && area > least ? corners : undefined
}

/**
 * 新古典的多孔圓拱橋：白石的橋身與一排半圓的拱洞，每一個拱洞兩側、橋身兩面各一根貼著牆的多立克柱，橋墩上的柱成一對，柱頂承著橋面下的一道線腳，兩側一整排瓶狀欄杆柱上架扶手，兩端與每一座橋墩的上方一個方座，座上一個石甕。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 橋身、柱與欄杆的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function balustradeBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { wide, every } = SCENE.bridge.stone
  const { lift, cornice, baluster, rail, plinth } = SCENE.bridge.balustrade
  const { column } = SIZES.balustrade
  const hump = archOf(length, lift)
  const { arches, piers } = archesOf('round', length, hump)

  // 多立克柱：每一個拱洞的拱腳外側，由水面立到線腳的底，柱腳與柱頭各一塊方石
  const { bays } = baysOf(length, every)
  const columns = bothSides(
    bays.flatMap(([from, to]) => [from - column.gap, to + column.gap]),
    wide / 2 + column.out,
    (along, z) => {
      const head = hump.topAt(along) - cornice.drop - cornice.tall - column.capital
      const foot = SCENE.water.level
      return tools.group(
        tools.box(column.base, column.plinth, column.base, colors.deck, along, foot, z),
        tools.cylinder(
          column.radius * 0.86,
          column.radius,
          head - foot - column.plinth,
          colors.post,
          along,
          foot + column.plinth,
          z,
          16,
        ),
        tools.box(column.base, column.capital, column.base, colors.post, along, head, z),
      )
    },
  )

  // 瓶狀欄杆柱：兩側一整排，下粗上細
  const side = (wide - rail.wide) / 2
  const balusters = bothSides(
    stepsAlong(length, Math.max(2, Math.round(length / baluster.every))),
    side,
    (along, z) =>
      tools.cylinder(
        baluster.radius,
        baluster.radius * baluster.belly,
        baluster.tall,
        colors.post,
        along,
        hump.topAt(along),
        z,
        baluster.sides,
      ),
  )

  // 扶手：架在欄杆柱的頂上，順著橋面拱起
  const rails = [-1, 1].map((sign) =>
    bandOf(
      tools,
      length,
      hump,
      { lift: baluster.tall + rail.tall, tall: rail.tall, depth: rail.wide, shift: sign * side },
      colors.post,
    ),
  )

  // 方座與石甕：岸邊與每一座橋墩的上方
  const shore = SCENE.bridge.shore
  const plinths = bothSides([shore, ...piers, length - shore], side, (along, z) =>
    tools.group(
      tools.box(plinth.wide, plinth.tall, plinth.wide, colors.deck, along, hump.topAt(along), z),
      tools.ball(
        plinth.urn,
        colors.deck,
        along,
        hump.topAt(along) + plinth.tall + plinth.urn,
        z,
        1,
      ),
    ),
  )
  return [
    viaductOf(tools, length, hump, arches, colors.deck),
    bandOf(
      tools,
      length,
      hump,
      { lift: -cornice.drop, tall: cornice.tall, depth: wide + cornice.over * 2 },
      colors.post,
    ),
    columns,
    balusters,
    rails,
    plinths,
  ]
}

/**
 * 巴洛克的雕像橋：粉彩的半圓拱石橋身，每一個拱外一圈白色的拱圈，白色實心的女兒牆下一道白色的線腳，橋墩兩側有分水尖；兩岸之間的女兒牆上兩側一整排立在台座上的雕像，每一座橋墩的上方各一尊，其餘每隔一段一尊，頭後一圈金色的光環，岸邊各一對燈柱。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 橋身、女兒牆、燈柱、雕像、光環與燈的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function statueBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { wide, parapet } = SCENE.bridge.stone
  const { lift, pedestal, figure, lamp } = SCENE.bridge.statue
  const { every, clear, halo, trim } = SIZES.statue
  const hump = archOf(length, lift)
  const { arches, piers } = archesOf('round', length, hump)
  const side = (wide - parapet.wide) / 2
  const shore = SCENE.bridge.shore

  // 雕像的位置：每一座橋墩的上方，以及兩岸之間平均每隔 every 一尊，離橋墩上的雕像太近的不放
  const reach = Math.max(length - shore * 2, 0)
  const count = Math.max(1, Math.round(reach / every))
  const between = Array.from(
    { length: count },
    (_, index) => shore + (reach * (index + 0.5)) / count,
  ).filter((along) => piers.every((pier) => Math.abs(pier - along) >= clear))

  // 雕像：台座立在女兒牆上，台座上一個收腰的身體與頭，頭後一圈朝外的金色光環
  const statues = bothSides([...piers, ...between], side, (along, z) => {
    const foot = hump.topAt(along) + parapet.tall
    const stand = foot + pedestal.tall
    const head = stand + figure.tall + figure.head * 0.7
    return tools.group(
      tools.box(pedestal.wide, pedestal.tall, pedestal.wide, colors.deck, along, foot, z),
      tools.cylinder(figure.radius * 0.6, figure.radius, figure.tall, colors.roof, along, stand, z),
      tools.ball(figure.head, colors.roof, along, head, z, 1),
      tools.put(
        tools.ring(halo[0], halo[1], colors.ornament),
        along,
        head + figure.head * 0.3,
        z - Math.sign(z) * figure.head * 0.4,
      ),
    )
  })

  // 白色的拱圈與線腳：每一個拱外一圈，女兒牆下一道
  const rings = arches
    .filter(isCircle)
    .map((arch) => ringOf(tools, arch, trim.tall * 2, wide + trim.out * 2, colors.deck))
  const moulding = bandOf(
    tools,
    length,
    hump,
    { lift: 0, tall: trim.tall, depth: wide + trim.out * 2 },
    colors.deck,
  )

  // 燈柱：岸邊兩側各一根，柱頂一盞燈
  const lamps = bothSides([shore, length - shore], side, (along, z) => {
    const foot = hump.topAt(along) + parapet.tall
    return tools.group(
      tools.cylinder(lamp.radius, lamp.radius * 1.3, lamp.tall, colors.post, along, foot, z),
      tools.ball(lamp.light, colors.ornament, along, foot + lamp.tall + lamp.light * 0.6, z, 1),
    )
  })
  return [
    viaductOf(tools, length, hump, arches, colors.wall),
    rings,
    moulding,
    parapetsOf(tools, length, hump, parapet, colors.deck),
    nosesOf(tools, piers, hump, colors.wall),
    statues,
    lamps,
  ]
}

/**
 * 哥德的城堡橋：尖拱的石橋身、女兒牆上的城垛與橋墩的分水尖，兩端各一座跨過橋面的門樓，門樓有門洞、尖頂與四角的小尖塔。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 橋身、小尖塔與尖頂的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function gatehouseBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { wide, parapet } = SCENE.bridge.stone
  const { lift, every, merlon, tower } = SCENE.bridge.gatehouse
  const hump = archOf(length, lift)
  const { arches, piers } = archesOf('pointed', length, hump, { every })
  const side = (wide - parapet.wide) / 2

  // 城垛：女兒牆頂上隔一段一塊
  const count = Math.max(2, Math.round(length / merlon.every))
  const merlons = bothSides(
    stepsAlong(length, count).filter((_, index) => index % 2 === 0),
    side,
    (along, z) =>
      tools.box(
        merlon.wide,
        merlon.tall,
        parapet.wide,
        colors.deck,
        along,
        hump.topAt(along) + parapet.tall,
        z,
      ),
  )

  // 門樓：岸邊各一座，由水底立起，兩端的牆面各一個深色的門洞；尖頂是四邊的錐，轉 45 度讓四邊和牆對齊
  const across = wide + tower.out * 2
  const towers = [tower.at * SCENE.bridge.shore, length - tower.at * SCENE.bridge.shore].map(
    (along) => {
      const floor = hump.topAt(along)
      const top = floor + tower.tall
      const corners = bothSides(
        [along - tower.long / 2, along + tower.long / 2],
        across / 2,
        (x, z) =>
          tools.cylinder(0, tower.pinnacle.radius, tower.pinnacle.tall, colors.post, x, top, z, 6),
      )
      const spire = tools.cylinder(
        0,
        (Math.max(tower.long, across) + tower.out) / Math.SQRT2,
        tower.roof,
        colors.roof,
        along,
        top,
        0,
        4,
      )
      spire.rotation.y = Math.PI / 4
      return tools.group(
        tools.box(
          tower.long,
          top - SCENE.land.bottom,
          across,
          colors.deck,
          along,
          SCENE.land.bottom,
          0,
        ),
        [-1, 1].map((sign) =>
          tools.box(
            tower.out / 2,
            tower.tall * tower.gate,
            wide * tower.gate,
            tools.colors.ink,
            along + (sign * tower.long) / 2,
            floor,
            0,
          ),
        ),
        spire,
        corners,
      )
    },
  )
  return [
    viaductOf(tools, length, hump, arches, colors.deck),
    parapetsOf(tools, length, hump, parapet, colors.deck),
    merlons,
    nosesOf(tools, piers, hump, colors.deck),
    towers,
  ]
}

/**
 * 都鐸的橋上屋：半圓拱的石橋身與女兒牆，中間一棟跨過橋面的房子，石砌的一樓有穿過的門洞，二樓出挑、灰泥牆上露明的木構，雙坡屋頂的山牆朝著橋的兩端，一側一根煙囪。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 橋身、木構、灰泥牆與屋頂的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function houseBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { wide, parapet } = SCENE.bridge.stone
  const house = SCENE.bridge.house
  const hump = archOf(length, house.lift)
  const { arches } = archesOf('round', length, hump)
  const mid = length / 2
  const base = hump.topAt(mid)
  const across = wide + house.out * 2
  const [upperLong, upperAcross] = [house.long + house.jetty * 2, across + house.jetty * 2]
  const upperBase = base + house.ground
  const { every, width } = house.frame

  // 露明的木構：二樓的長牆上直柱成排，上下各一根橫木，兩端的格子各一對斜撐
  const posts = stepsAlong(upperLong, Math.max(2, Math.round(upperLong / every))).map(
    (at) => mid - upperLong / 2 + at,
  )
  const [first = mid, second = mid] = posts
  const [last = mid, before = mid] = [posts.at(-1), posts.at(-2)]
  const frames = [-1, 1].map((sign) => {
    const z = (sign * upperAcross) / 2
    return tools.group(
      posts.map((x) => tools.bar(width, house.upper, width, colors.post, x, upperBase, z)),
      [0, house.upper - width].map((y) =>
        tools.bar(upperLong, width, width, colors.post, mid, upperBase + y, z),
      ),
      [
        [first, second],
        [last, before],
      ].map(([from = mid, to = mid]) =>
        tools.strut([from, upperBase, z], [to, upperBase + house.upper, z], width, colors.post),
      ),
    )
  })

  // 屋頂：山牆朝著橋的兩端，屋脊橫過橋
  const roof = tools.gable(upperLong + width * 4, upperAcross + width * 4, house.roof, colors.roof)
  roof.position.set(mid, upperBase + house.upper, 0)
  return [
    viaductOf(tools, length, hump, arches, colors.deck),
    parapetsOf(tools, length, hump, parapet, colors.deck),
    tools.box(house.long, house.ground, across, colors.deck, mid, base, 0),
    [-1, 1].map((sign) =>
      tools.box(
        house.out / 2,
        house.ground * house.gate,
        wide * house.gate,
        tools.colors.ink,
        mid + (sign * house.long) / 2,
        base,
        0,
      ),
    ),
    tools.box(upperLong, house.upper, upperAcross, colors.wall, mid, upperBase, 0),
    frames,
    roof,
    tools.box(
      house.chimney.wide,
      house.roof + house.chimney.tall,
      house.chimney.wide,
      colors.roof,
      mid + upperLong * 0.3,
      upperBase + house.upper,
      upperAcross * 0.2,
    ),
  ]
}

/**
 * 美式的吊橋：平的橋面與兩側的加勁梁，主塔由水面的塔基立起，塔柱之間幾道橫樑，主纜由兩端的錨定越過塔頂、在主塔之間垂成拋物線，吊索由主纜垂到橋面；主纜是一次性的形狀，釋放時一併釋放。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 橋面與塔基、主塔、主纜與吊索的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function suspensionBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { deck } = SCENE.bridge
  const { wide, thick, girder, tower, cable, hanger } = SCENE.bridge.suspension
  const mid = length / 2
  const [left, right] = [length * tower.at[0], length * tower.at[1]]
  const top = deck + tower.tall
  const side = wide / 2 + tower.leg / 2
  const anchor = deck + cable.end
  const low = deck + cable.low

  // 主纜在一個位置的高：塔外由錨定直線升到塔頂，主塔之間是拋物線，最低處在中間
  const cableAt = (along: number): number => {
    if (along <= left) return anchor + ((top - anchor) * along) / left
    if (along >= right) return anchor + ((top - anchor) * (length - along)) / (length - right)
    return low + (top - low) * ((along - mid) / (right - mid)) ** 2
  }

  // 主纜：沿橋取點，塔頂一定在點裡，兩側各一條
  const points = [...new Set([...stepsAlong(length, cable.points), left, right])].sort(
    (one, other) => one - other,
  )
  const cables = [-1, 1].map((sign) =>
    tools.tube(
      undefined,
      points.map((along): [number, number, number] => [along, cableAt(along), sign * side]),
      cable.radius,
      colors.rope,
    ),
  )

  // 吊索：每隔一段一根，避開塔柱，主纜離橋面太近的地方不畫
  const hangers = bothSides(
    stepsAlong(length, Math.max(2, Math.round(length / hanger.every))).filter(
      (along) =>
        Math.min(Math.abs(along - left), Math.abs(along - right)) > tower.leg &&
        cableAt(along) - deck > hanger.every / 2,
    ),
    side,
    (along, z) =>
      tools.strut([along, deck, z], [along, cableAt(along), z], hanger.width, colors.rope),
  )

  // 主塔：塔基、塔柱與幾道橫樑
  const towers = [left, right].map((along) =>
    tools.group(
      tools.box(
        tower.leg * 3,
        SCENE.water.level + tower.footing - SCENE.land.bottom,
        wide + tower.leg * 4,
        colors.deck,
        along,
        SCENE.land.bottom,
        0,
      ),
      [-1, 1].map((sign) =>
        tools.box(
          tower.leg,
          top + tower.leg - SCENE.water.level,
          tower.leg,
          colors.rope,
          along,
          SCENE.water.level,
          sign * side,
        ),
      ),
      tower.beams.map((ratio) =>
        tools.box(
          tower.leg * 0.8,
          tower.leg,
          side * 2 + tower.leg,
          colors.rope,
          along,
          deck + (top - deck) * ratio - tower.leg,
          0,
        ),
      ),
    ),
  )
  return [
    tools.box(length, thick, wide, colors.deck, mid, deck - thick, 0),
    [-1, 1].map((sign) =>
      tools.bar(length, girder, tower.leg / 3, colors.rope, mid, deck - girder, (sign * wide) / 2),
    ),
    towers,
    cables,
    hangers,
  ]
}

/**
 * 地中海的灰泥拱橋：白色灰泥的橋身與寬而低的拱，兩側實心的矮牆，牆頂一道陶瓦，橋面下兩側各一道彩磚帶。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 橋身、彩磚與陶瓦的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function stuccoBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { wide } = SCENE.bridge.stone
  const { lift, every, rise, wall, coping, tile } = SCENE.bridge.stucco
  const hump = archOf(length, lift)
  const { arches } = archesOf('segment', length, hump, { every, rise })
  const side = (wide - wall.wide) / 2
  return [
    viaductOf(tools, length, hump, arches, colors.deck),
    parapetsOf(tools, length, hump, wall, colors.deck),
    [-1, 1].map((sign) =>
      bandOf(
        tools,
        length,
        hump,
        {
          lift: wall.tall + coping.tall,
          tall: coping.tall,
          depth: wall.wide + coping.over * 2,
          shift: sign * side,
        },
        colors.roof,
      ),
    ),
    bandOf(
      tools,
      length,
      hump,
      { lift: -tile.at, tall: tile.tall, depth: wide + coping.over },
      colors.rope,
    ),
  ]
}

/**
 * 摩爾的馬蹄拱橋：沙色的橋身與一排馬蹄拱，每一個拱的兩面沿拱排一圈兩色相間的拱石，女兒牆上一排尖頂的城垛。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 橋身與相間拱石的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function horseshoeBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { wide, parapet } = SCENE.bridge.stone
  const { lift, flare, voussoir, merlon } = SCENE.bridge.horseshoe
  const hump = archOf(length, lift)
  const { arches } = archesOf('horseshoe', length, hump, { flare })

  // 拱石：沿拱的圓弧均分，徑向立著，兩色相間，橋身兩面各一圈
  const stones = arches.filter(isCircle).flatMap((one) => {
    const ring = one.radius + voussoir.deep / 2
    const sweep = one.end - one.start
    const size = (Math.abs(sweep) * ring * 0.9) / voussoir.count
    return Array.from({ length: voussoir.count }, (_, index) => {
      const angle = one.start + (sweep * (index + 0.5)) / voussoir.count
      const hex = index % 2 ? colors.deck : colors.rope
      return [-1, 1].map((sign) => {
        const block = tools.group(
          tools.box(size, voussoir.deep, voussoir.thick, hex, 0, -voussoir.deep / 2, 0),
        )
        block.position.set(
          one.centre[0] + ring * Math.cos(angle),
          one.centre[1] + ring * Math.sin(angle),
          sign * (wide / 2 + voussoir.thick / 2),
        )
        block.rotation.z = angle - Math.PI / 2
        return block
      })
    })
  })

  // 尖頂的城垛：女兒牆頂上一排四邊的錐，轉 45 度和牆對齊
  const side = (wide - parapet.wide) / 2
  const merlons = bothSides(
    stepsAlong(length, Math.max(2, Math.round(length / merlon.every))),
    side,
    (along, z) => {
      const one = tools.cylinder(
        0,
        merlon.radius,
        merlon.tall,
        colors.deck,
        along,
        hump.topAt(along) + parapet.tall,
        z,
        4,
      )
      one.rotation.y = Math.PI / 4
      return one
    },
  )
  return [
    viaductOf(tools, length, hump, arches, colors.deck),
    parapetsOf(tools, length, hump, parapet, colors.deck),
    stones,
    merlons,
  ]
}

/**
 * 敞肩的小拱：大拱兩側的橋肩由靠大拱的一端往岸邊排幾個不落到水面的拱窗，像趙州橋的敞肩拱；窗台在兩端的高加上 sill，拱頂離橋面至少 room，和其他的拱洞重疊的不開，放不下時縮窄再試，太窄的不開。
 * @param hump 橋面
 * @param length 橋長
 * @param main 大拱的兩端，沿橋的位置
 * @param taken 已經有拱洞的範圍，每一個是兩端沿橋的位置
 * @returns 每一個拱窗
 */
function shouldersOf(
  hump: BridgeRamp,
  length: number,
  main: readonly [number, number],
  taken: ReadonlyArray<readonly [number, number]>,
): ArchOpening[] {
  const { widths, gap, sill, jamb, room, shrink, tries, least } = SIZES.humpback.shoulder
  const floor = SCENE.bridge.deck + sill
  return [-1, 1].flatMap((sign) => {
    // 由大拱的拱腳往岸邊走：左側往 x 小的方向，右側往 x 大的方向
    let edge = sign < 0 ? main[0] - gap : main[1] + gap
    return widths.flatMap((want) => {
      for (
        let width: number = want, attempt = 0;
        attempt <= tries && width >= least;
        attempt += 1, width *= shrink
      ) {
        const [from, to] = sign < 0 ? [edge - width, edge] : [edge, edge + width]
        const ceiling = Math.min(hump.topAt(from), hump.topAt(to)) - room
        const fits =
          from > 0 &&
          to < length &&
          floor + jamb + width / 2 <= ceiling &&
          taken.every(([a, b]) => to <= a - gap + 1e-6 || from >= b + gap - 1e-6)
        if (fits) {
          edge = sign < 0 ? from - gap : to + gap
          return [openingOf(from, to, floor, floor + jamb)]
        }
      }
      return []
    })
  })
}

/**
 * 唐風的駝峰石拱橋：高高拱起的灰石橋身，中間一個大的半圓拱，水面夠寬時兩側各一個小拱，大拱兩側的橋肩各開幾個敞肩的小拱窗，每一個拱外一圈白石的拱圈；兩側白石的望柱與欄板，欄板上一道扶手連過每一根望柱，柱頭一顆圓珠。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 橋身與欄杆的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function humpbackBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { wide, crown, pier } = SCENE.bridge.stone
  const { rise, most, side, post, panel } = SCENE.bridge.humpback
  const { rail, ring } = SIZES.humpback
  const hump = archOf(length, Math.min(length * rise, most))
  const mid = length / 2
  const reach = Math.max(length - SCENE.bridge.shore * 2, pier * 2)

  // 大拱的半寬：取水面的四分之一，與拱腳剛好落在水面的半圓的半徑裡小的
  const apex = hump.topAt(mid) - crown
  const big = Math.min(reach / 4, apex - SCENE.water.level)
  const arches: ArchPath[] = [archPathOf('round', mid - big, mid + big, apex)]

  // 小拱：大拱與岸邊之間放得下時，兩側各一個
  const small = big * side
  const taken: Array<[number, number]> = [[mid - big, mid + big]]
  if (reach / 2 - big - pier >= small * 2 + pier) {
    for (const sign of [-1, 1]) {
      const centre = mid + sign * (big + pier + small)
      arches.push(archPathOf('round', centre - small, centre + small, hump.topAt(centre) - crown))
      taken.push([centre - small, centre + small])
    }
  }

  // 敞肩的小拱窗與每一個拱外的白石拱圈；小拱窗窄而深，斜看時看不穿，兩面離牆面不遠各一片深色的板，看得出是洞
  const shoulders = shouldersOf(hump, length, [mid - big, mid + big], taken)
  const rings = [...arches, ...shoulders]
    .filter(isCircle)
    .map((arch) => ringOf(tools, arch, ring.thick, wide + ring.out * 2, colors.wall))
  const shadows = shoulders.flatMap((one) =>
    [-1, 1].map((sign) =>
      tools.put(
        tools.profile(
          undefined,
          new Shape(one.path.getPoints()),
          ring.out * 2,
          ring.out * 2,
          tools.colors.ink,
        ),
        0,
        0,
        sign * (wide / 2 - ring.thick),
      ),
    ),
  )

  // 望柱與欄板：兩側一排方柱，柱頭一顆圓珠，柱與柱之間一道欄板
  const sideZ = (wide - post.wide) / 2
  const posts = bothSides(
    stepsAlong(length, Math.max(2, Math.round(length / post.every))),
    sideZ,
    (along, z) =>
      tools.group(
        tools.box(post.wide, post.tall, post.wide, colors.wall, along, hump.topAt(along), z),
        tools.ball(
          post.finial,
          colors.wall,
          along,
          hump.topAt(along) + post.tall + post.finial * 0.7,
          z,
          1,
        ),
      ),
  )
  const panels = [-1, 1].map((sign) =>
    bandOf(
      tools,
      length,
      hump,
      { lift: panel.tall, tall: panel.tall, depth: panel.wide, shift: sign * sideZ },
      colors.wall,
    ),
  )

  // 扶手：欄板上方一道細的石條，順著橋面拱起，連過每一根望柱
  const rails = [-1, 1].map((sign) =>
    bandOf(
      tools,
      length,
      hump,
      {
        lift: panel.tall + rail.above + rail.thick,
        tall: rail.thick,
        depth: rail.thick * 1.6,
        shift: sign * sideZ,
      },
      colors.wall,
    ),
  )
  return [
    viaductOf(tools, length, hump, [...arches, ...shoulders], colors.deck),
    rings,
    shadows,
    panels,
    rails,
    posts,
  ]
}

/**
 * 閩南的石板橋：平的橋面由一片一片的長石板鋪成，石板的接縫下是船形的石墩，尖端朝著水流的方向，兩側每隔幾片一根矮石柱。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 石板與石墩的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function slabBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  // 石板的頂比兩端的陸地高一點，接上岸時是一階
  const { wide, thick, raise, every, gap, pier, post } = SCENE.bridge.slab
  const deck = SCENE.bridge.deck + raise
  const count = Math.max(1, Math.round(length / every))
  const piece = length / count
  const foot = SCENE.land.bottom
  const half = pier.long / 2

  // 船形石墩：俯看是兩端尖出的六角形，橫過橋，由水底立到石板的底
  const outline: Array<[number, number]> = [
    [-pier.wide / 2, -half + pier.nose],
    [0, -half],
    [pier.wide / 2, -half + pier.nose],
    [pier.wide / 2, half - pier.nose],
    [0, half],
    [-pier.wide / 2, half - pier.nose],
  ]
  const height = deck - thick - foot
  const piers = Array.from({ length: count - 1 }, (_, index) =>
    tools.put(
      tools.extrude(
        `bridge-slab-pier:${pier.wide}:${pier.long}:${pier.nose}:${height}`,
        outline,
        height,
        colors.deck,
      ),
      piece * (index + 1),
      foot,
      0,
    ),
  )
  return [
    Array.from({ length: count }, (_, index) =>
      tools.box(piece - gap, thick, wide, colors.deck, piece * (index + 0.5), deck - thick, 0),
    ),
    piers,
    bothSides(stopsOf(length, count, post.every), (wide - post.wide) / 2, (along, z) =>
      tools.box(post.wide, post.tall, post.wide, colors.deck, along, deck, z),
    ),
  ]
}

/**
 * 木板橋：沿著拱起的曲線一片一片的木板，兩端與每隔幾片一根木樁，兩側的繩子在木樁之間垂下；繩子是一次性的形狀，釋放時一併釋放。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 木板、木樁與繩的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function plankBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { wide, thick, pitch, gap, rise, least, post, rope } = SCENE.bridge.plank
  const arch = archOf(length, length * rise)
  const count = Math.max(least, Math.round(length / pitch))
  const stops = stopsOf(length, count, post.every)
  const side = wide / 2 - post.radius

  // 一根木樁的高：由水面立到繩子之上，取到 snap 的整數倍，相鄰的木樁才高低整齊
  const heightAt = (along: number): number =>
    Math.ceil((arch.topAt(along) + post.tall - SCENE.water.level) / post.snap) * post.snap

  // 繩：兩側各一條，經過每一根木樁的頂，相鄰的木樁之間垂下 sag；每一段由上一根木樁到這一根，第一段才包含起點，之後的起點已經是上一段的終點
  const ropes = [-1, 1].map((sign) => {
    const points: Array<[number, number, number]> = []
    stops.slice(1).forEach((end, index) => {
      const start = stops[index] ?? 0
      const steps = Math.max(least, Math.round((end - start) / pitch))
      for (let segment = index === 0 ? 0 : 1; segment <= steps; segment += 1) {
        const along = start + ((end - start) * segment) / steps
        points.push([
          along,
          arch.topAt(along) + rope.lift - rope.sag * Math.sin((Math.PI * segment) / steps),
          sign * side,
        ])
      }
    })
    return tools.tube(undefined, points, rope.radius, colors.rope, rope.sides)
  })
  return [
    slatsOf(tools, arch, length, count, [pitch - gap, thick, wide], colors.deck),
    bothSides(stops, side, (along, z) =>
      tools.cylinder(
        post.radius,
        post.radius,
        heightAt(along),
        colors.post,
        along,
        SCENE.water.level,
        z,
        post.sides,
      ),
    ),
    ropes,
  ]
}

/**
 * 北歐的廊橋：平的橋面，兩側是紅牆，牆上一道深色的窗帶，白色的窗框與一格一格的白窗櫺，上面一片出簷的雙坡屋頂，屋頂上鋪一層綠色的草皮；兩端的山牆各一對交叉的博風板，伸出屋脊之後往外捲起，像木板教堂的龍頭，兩端的洞口看得到深色的裡面，每隔一段一座由水底立起的石墩。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 橋面、石墩與窗框、牆與屋頂的顏色，草皮與博風板取固定色
 * @returns 沿 x 軸建好的每一個部分
 */
function coveredBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { deck } = SCENE.bridge
  const { wide, thick, wall, side, band, bandAt, bandDepth, bandInset, hollow, roof, eave, pier } =
    SCENE.bridge.covered
  const { turf, horn, mullion, trim } = SIZES.covered
  const mid = length / 2
  const wallZ = wide / 2 - side / 2
  const eaves = deck + wall

  // 屋頂：雙坡的屋脊沿著橋，兩端與兩側各出簷
  const top = tools.gable(wide + eave * 2, length + eave * 2, roof, colors.roof)
  top.rotation.y = Math.PI / 2
  top.position.set(mid, eaves, 0)

  // 草皮：和屋頂同一個斜度、四周比屋頂小一圈的綠色雙坡，貼著屋面高出 turf.thick
  const half = wide / 2 + eave
  const slope = roof / half
  const sod = tools.gable(
    (half - turf.inset) * 2,
    length + (eave - turf.inset) * 2,
    slope * (half - turf.inset),
    tools.colors.leaf3,
  )
  sod.rotation.y = Math.PI / 2
  sod.position.set(mid, eaves + slope * turf.inset + turf.thick, 0)

  // 博風板：兩端的山牆各一對，順著屋頂的兩坡往上，在屋脊交叉之後再伸出 reach，板端往外捲起一圈
  const ridge = eaves + roof
  const reach = horn.reach / Math.hypot(1, slope)
  const boards = [-eave, length + eave].map((along) =>
    [-1, 1].map((sign) => {
      const tip: [number, number, number] = [along, ridge + slope * reach, -sign * reach]
      const curl = tools.put(
        tools.ring(horn.curl, horn.thick / 2, tools.colors.woodDark, Math.PI * 1.4),
        along,
        tip[1] + horn.curl,
        tip[2] - sign * horn.curl * 0.2,
      )
      curl.rotation.y = Math.PI / 2
      curl.rotation.z = sign > 0 ? Math.PI * 0.6 : -Math.PI * 0.2
      return tools.group(
        tools.strut([along, eaves, sign * half], tip, horn.thick, tools.colors.woodDark),
        curl,
      )
    }),
  )

  // 白色的窗框與窗櫺：窗帶上下各一條白框，窗帶上每隔一段一根白窗櫺，牆的兩端各一條白色的轉角板
  const low = deck + wall * bandAt
  const count = Math.max(2, Math.round((length - bandInset) / mullion.every))
  const frames = [-1, 1].map((sign) => [
    [low - trim, low + band].map((y) =>
      tools.box(
        length - bandInset + trim * 2,
        trim,
        bandDepth + 0.04,
        colors.post,
        mid,
        y,
        sign * wallZ,
      ),
    ),
    stepsAlong(length - bandInset, count).map((along) =>
      tools.box(
        mullion.wide,
        band,
        bandDepth + 0.04,
        colors.post,
        bandInset / 2 + along,
        low,
        sign * wallZ,
      ),
    ),
    [0, length].map((along) =>
      tools.box(
        mullion.wide * 1.4,
        wall,
        side + 0.06,
        colors.post,
        along + (along ? -1 : 1) * mullion.wide * 0.7,
        deck,
        sign * wallZ,
      ),
    ),
  ])

  // 橋面；洞口裡面深色的一塊，填滿兩側的牆之間，長與高比牆少 hollow；兩側的牆，牆上一道窗帶
  return [
    tools.box(length, thick, wide, colors.deck, mid, deck - thick, 0),
    tools.box(length - hollow, wall - hollow, wide - side * 2, tools.colors.ink, mid, deck, 0),
    [-1, 1].map((sign) =>
      tools.group(
        tools.box(length, wall, side, colors.wall, mid, deck, sign * wallZ),
        tools.box(
          length - bandInset,
          band,
          bandDepth,
          tools.colors.ink,
          mid,
          deck + wall * bandAt,
          sign * wallZ,
        ),
      ),
    ),
    top,
    sod,
    boards,
    frames,
    piersOf(tools, length, pier, () => deck - thick, colors.post),
  ]
}

/**
 * 月橋：高高拱起的橋面，一段一段的厚板順著拱，兩側每隔幾段一根望柱，柱頂一顆寶珠，扶手順著拱起連過每一根望柱；扶手是一次性的形狀，釋放時一併釋放。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 橋面、望柱、扶手與寶珠的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function moonBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { wide, thick, rise, pitch, overlap, least, post, rail } = SCENE.bridge.moon
  const arch = archOf(length, length * rise)
  const count = Math.max(least, Math.round(length / pitch))
  const side = wide / 2 - post.radius

  // 扶手：兩側各一條，順著橋面拱起，高在望柱的 rail.height 倍
  const rails = [-1, 1].map((sign) =>
    tools.tube(
      undefined,
      stepsAlong(length, count).map((along): [number, number, number] => [
        along,
        arch.topAt(along) + post.tall * rail.height,
        sign * side,
      ]),
      rail.radius,
      colors.rope,
      rail.sides,
    ),
  )

  // 相鄰的厚板疊一點，拱起時板與板之間才不露縫
  return [
    slatsOf(tools, arch, length, count, [pitch * overlap, thick, wide], colors.deck),
    bothSides(stopsOf(length, count, post.every), side, (along, z) =>
      tools.group(
        tools.cylinder(
          post.radius,
          post.radius,
          post.tall,
          colors.post,
          along,
          arch.topAt(along),
          z,
          post.sides,
        ),
        tools.ball(
          post.radius * post.finial,
          colors.ornament,
          along,
          arch.topAt(along) + post.tall,
          z,
          1,
        ),
      ),
    ),
    rails,
  ]
}

/**
 * 埃及的石梁橋：平的砂岩石梁一段一段架在橋墩上，梁的兩側是女兒牆，牆頂一道往外撇成凹弧的藍綠簷口，簷口下一道金色的滾邊；橋墩是水裡一座矮的墩座上一排粗短的紙莎草柱，柱頸一道金帶，柱頭張開成鐘形，上面一塊方石承梁；橋中間的梁側各一個帶翼的日輪，兩端的岸上各一對金頂的方尖碑，外側各一對戴金頭巾的獅身像，內側跨過橋面一座塔門，像神廟前的獅身像大道、方尖碑與塔門。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 石梁、柱、墩座與金飾的顏色，簷口的藍綠取固定色
 * @returns 沿 x 軸建好的每一個部分
 */
function beamBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { deck, shore } = SCENE.bridge
  const { wide } = SCENE.bridge.stone
  const { every, depth, gap, parapet, cornice, column, disc, obelisk, sphinx, pylon } = SIZES.beam
  const half = wide / 2
  const inner = half - parapet.wide
  const top = parapet.tall

  // 橋墩：兩端之間的水面上平均排，水面太窄時一座置中
  const { piers: found } = baysOf(length, every)
  const piers = found.length ? found : [length / 2]

  // 凹弧簷口的一段圓弧：圓心在牆面外 flare、簷口下緣的高，由牆面上的起點的下一點轉到簷口的頂，由牆面往外
  const cavetto = (): Array<[number, number]> =>
    Array.from({ length: cornice.steps }, (_, index): [number, number] => {
      const angle = Math.PI - ((Math.PI / 2) * (index + 1)) / cornice.steps
      return [
        half + cornice.flare + cornice.flare * Math.cos(angle),
        top - cornice.flare + cornice.flare * Math.sin(angle),
      ]
    })

  // 石梁的斷面：梁身與兩側的女兒牆，橋面在 y = 0，牆頂到簷口的下緣
  const ledge = top - cornice.flare
  const section: Array<[number, number]> = [
    [-half, -depth],
    [half, -depth],
    [half, ledge],
    [inner, ledge],
    [inner, 0],
    [-inner, 0],
    [-inner, ledge],
    [-half, ledge],
  ]

  // 石梁：橋墩之間一段一段，段與段之間留一道縫，兩端伸到陸地上；斷面畫在 xy 平面、沿 z 擠出，轉四分之一圈讓擠出的方向沿著橋
  const ends = [0, ...piers, length]
  const beams = ends.slice(1).map((end, index) => {
    const from = (ends[index] ?? 0) + (index > 0 ? gap / 2 : 0)
    const to = end - (index < ends.length - 2 ? gap / 2 : 0)
    const key = `bridge-beam:${(to - from).toFixed(3)}:${wide}:${depth}:${ledge}:${parapet.wide}`
    const one = tools.profile(key, section, to - from, parapet.wide, colors.deck)
    one.rotation.y = Math.PI / 2
    return tools.put(one, (from + to) / 2, deck, 0)
  })

  // 簷口：女兒牆頂一整條往外撇的凹弧，漆成和埃及建築的飾帶相近的藍綠，右側的斷面轉正負四分之一圈分給兩側
  const cap: Array<[number, number]> = [[half, ledge], ...cavetto(), [inner, top], [inner, ledge]]
  const capKey = `bridge-beam-cornice:${length.toFixed(3)}:${half}:${inner}:${ledge}:${top}:${cornice.flare}:${cornice.steps}`
  const cornices = [-1, 1].map((sign) => {
    const one = tools.profile(capKey, cap, length, cornice.flare, tools.colors.teal)
    one.rotation.y = (-sign * Math.PI) / 2
    return tools.put(one, length / 2, deck, 0)
  })

  // 滾邊：簷口下緣兩側各一道，由一端到另一端
  const rolls = [-1, 1].map((sign) =>
    lyingOf(tools, cornice.roll, length, colors.rope, [
      length / 2,
      deck + ledge - cornice.roll,
      sign * (half + cornice.roll / 2),
    ]),
  )

  // 紙莎草柱：橫過橋排成一排，柱身往上略收，柱頸一道金帶，鐘形的柱頭上一塊承梁的方石
  const foot = SCENE.water.level + column.base
  const shaft = deck - depth - column.abacus - column.capital - foot
  const neck = column.radius * column.neck
  const spread = column.count > 1 ? (wide - column.margin * 2) / (column.count - 1) : 0
  const across = Array.from(
    { length: column.count },
    (_, index) => (index - (column.count - 1) / 2) * spread,
  )
  const supports = piers.map((along) =>
    tools.group(
      taperOf(
        tools,
        [column.long, wide + column.out * 2],
        foot - SCENE.land.bottom,
        column.batter,
        colors.roof,
        [along, SCENE.land.bottom, 0],
      ),
      across.map((z) => [
        tools.cylinder(neck, column.radius, shaft, colors.post, along, foot, z),
        tools.cylinder(
          neck * 1.1,
          neck * 1.1,
          column.band,
          colors.rope,
          along,
          foot + shaft - column.band * 2,
          z,
        ),
        tools.cylinder(column.flare, neck, column.capital, colors.post, along, foot + shaft, z),
        tools.box(
          column.flare * 1.6,
          column.abacus,
          column.flare * 1.6,
          colors.roof,
          along,
          foot + shaft + column.capital,
          z,
        ),
      ]),
    ),
  )

  // 帶翼的日輪：橋中間的梁側各一個，金色的圓盤兩側各伸出一片略往下垂的翅膀
  const centre = deck - depth / 2
  const discs = [-1, 1].map((sign) => {
    const z = sign * (half + disc.thick / 2)
    return tools.group(
      lyingOf(tools, disc.radius, disc.thick, colors.rope, [length / 2, centre, z], 'z'),
      [-1, 1].map((side) => {
        const wing = tools.box(
          disc.wing,
          disc.tall,
          disc.thick,
          colors.rope,
          length / 2 + side * (disc.radius + disc.wing / 2),
          centre - disc.tall / 2,
          z,
        )
        wing.rotation.z = side * -disc.tilt
        return wing
      }),
    )
  })

  // 方尖碑：兩端的岸上、橋的兩側各一座，台座上往上收的碑身，頂上金色的尖
  const obelisks = bothSides(
    [shore * obelisk.at, length - shore * obelisk.at],
    half + obelisk.base / 2 + obelisk.gap,
    (along, z) => {
      const stand = deck + obelisk.plinth
      const tip = tools.cylinder(
        0,
        (obelisk.wide * obelisk.taper) / Math.SQRT2,
        obelisk.tip,
        colors.rope,
        along,
        stand + obelisk.tall,
        z,
        4,
      )
      tip.rotation.y = Math.PI / 4
      return tools.group(
        tools.box(obelisk.base, obelisk.plinth, obelisk.base, colors.roof, along, deck, z),
        taperOf(tools, [obelisk.wide, obelisk.wide], obelisk.tall, obelisk.taper, colors.post, [
          along,
          stand,
          z,
        ]),
        tip,
      )
    },
  )

  // 獅身像：方尖碑外側的岸上、橋的兩側各一座，臉朝著陸地，台座上伏著的身體、前伸的雙掌、昂起的頭胸與金色的頭巾
  const sphinxes = bothSides(
    [shore * sphinx.at, length - shore * sphinx.at],
    half + sphinx.plinth[2] / 2 + obelisk.gap,
    (along, z) => {
      const face = along < length / 2 ? -1 : 1
      const stand = deck + sphinx.plinth[1]
      return tools.group(
        tools.box(
          sphinx.plinth[0],
          sphinx.plinth[1],
          sphinx.plinth[2],
          colors.roof,
          along,
          deck,
          z,
        ),
        [sphinx.body, sphinx.paws, sphinx.head].map(([long, tall, deep, shift], index) =>
          tools.box(
            long,
            tall,
            deep,
            colors.deck,
            along + (index === 0 ? -face : face) * shift,
            stand,
            z,
          ),
        ),
        taperOf(
          tools,
          [sphinx.nemes[0], sphinx.nemes[1]],
          sphinx.nemes[2],
          sphinx.nemes[3],
          colors.rope,
          [along + face * sphinx.nemes[4], stand + sphinx.head[1] - sphinx.nemes[2] * 0.75, z],
        ),
      )
    },
  )

  // 塔門：方尖碑內側、橋的兩端各一座，往上收的塔由水底立起、夾著橋面，塔頂一道往外撇的藍綠簷口，塔前各一根旗桿與紅旗；塔之間跨過橋面一道門楣，門楣頂上一道藍綠簷口，朝外的一面一個帶翼的日輪
  const pylons = [shore * pylon.at, length - shore * pylon.at].map((along) => {
    const face = along < length / 2 ? -1 : 1
    const side = half + pylon.deep / 2
    const roof = deck + pylon.tall
    const beam = deck + pylon.lintel.at
    const front = along + face * (pylon.lintel.long / 2 + disc.thick / 2)
    return tools.group(
      [-1, 1].map((sign) => [
        taperOf(
          tools,
          [pylon.long, pylon.deep],
          roof - SCENE.land.bottom,
          pylon.taper,
          colors.deck,
          [along, SCENE.land.bottom, sign * side],
        ),
        taperOf(
          tools,
          [pylon.long * pylon.taper, pylon.deep * pylon.taper],
          pylon.cornice.tall,
          pylon.cornice.flare,
          tools.colors.teal,
          [along, roof, sign * side],
        ),
        tools.cylinder(
          pylon.mast.radius,
          pylon.mast.radius,
          pylon.tall + pylon.mast.above,
          colors.post,
          along + face * (pylon.long / 2 + pylon.mast.radius),
          deck,
          sign * side,
        ),
        tools.box(
          pylon.mast.flag[0],
          pylon.mast.flag[1],
          pylon.mast.radius,
          tools.colors.coral,
          along + face * (pylon.long / 2 + pylon.mast.radius + pylon.mast.flag[0] / 2),
          roof + pylon.mast.above - pylon.mast.flag[1],
          sign * side,
        ),
      ]),
      tools.box(
        pylon.lintel.long,
        pylon.lintel.tall,
        wide + pylon.deep,
        colors.deck,
        along,
        beam,
        0,
      ),
      tools.box(
        pylon.lintel.long * 1.15,
        pylon.cornice.tall * 0.6,
        wide + pylon.deep * 1.1,
        tools.colors.teal,
        along,
        beam + pylon.lintel.tall,
        0,
      ),
      lyingOf(tools, disc.radius, disc.thick, colors.rope, [
        front,
        beam + pylon.lintel.tall / 2,
        0,
      ]),
      [-1, 1].map((side) => {
        const wing = tools.box(
          disc.thick,
          disc.tall,
          disc.wing,
          colors.rope,
          front,
          beam + pylon.lintel.tall / 2 - disc.tall / 2,
          side * (disc.radius + disc.wing / 2),
        )
        wing.rotation.x = side * disc.tilt
        return wing
      }),
    )
  })
  return [beams, cornices, rolls, supports, discs, obelisks, sphinxes, pylons]
}

/**
 * 拜占庭的連拱水道橋：兩端由陸地爬上坡，水面上一段平的高牆，下層一排落到水裡的大半圓拱，上層每一格幾個小拱窗，每一個拱外一圈磚紅的拱圈；米色的石牆上幾道磚帶，水面上與大拱的拱腳各一道，上下層之間一道束帶，上層的拱腳一道，頂下一道，女兒牆頂一道磚紅的壓頂。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 石牆、女兒牆與磚帶的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function aqueductBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { wide, pier, parapet } = SCENE.bridge.stone
  const { lift, ramp, every, apex, string, upper, ring, course, cornice, coping } = SIZES.aqueduct
  const level = SCENE.water.level
  const hump = rampOf(length, lift, SCENE.bridge.shore * ramp)
  const { bays } = baysOf(length, every)

  // 下層：每一格一個半圓拱，拱頂高出水面 apex
  const lower = bays.map(([from, to]) => archPathOf('round', from, to, level + apex))

  // 上層：每一格依寬分成幾個小拱窗，窗台在束帶之上
  const sill = level + string.at + string.tall + upper.sill
  const openings = bays.flatMap(([from, to]) => {
    const [start, end] = [from - pier / 2, to + pier / 2]
    const count = Math.max(2, Math.round((end - start) / upper.every))
    const cell = (end - start) / count
    return Array.from({ length: count }, (_, index) => {
      const left = start + cell * index + upper.pier / 2
      return openingOf(left, left + cell - upper.pier, sill, sill + upper.jamb)
    })
  })

  // 拱圈：上下層的每一個拱外一圈磚，兩面都凸出牆面
  const rings = [...lower, ...openings]
    .filter(isCircle)
    .map((one) => ringOf(tools, one, ring.thick, wide + ring.out * 2, colors.rope))

  // 牆面上一道磚帶：底在 y，砌在洞與洞之間的牆面，兩端伸到橋的兩頭；holes 是每一個洞沿橋的兩端，由小到大
  const courseOf = (holes: ReadonlyArray<readonly [number, number]>, y: number): Mesh[] => {
    const edges = [0, ...holes.flat(), length]
    return Array.from({ length: holes.length + 1 }, (_, index) => {
      const [from, to] = [edges[index * 2] ?? 0, edges[index * 2 + 1] ?? length]
      return tools.bar(
        to - from,
        course.tall,
        wide + course.out * 2,
        colors.rope,
        (from + to) / 2,
        y,
        0,
      )
    })
  }

  // 磚帶：下層在水面上與大拱的拱腳各一道，上層在小拱的拱腳一道，拱腳太低時只留水面上的一道
  const impost = (lower[0]?.centre?.[1] ?? level) - course.tall
  const courses = [
    courseOf(bays, level + course.at),
    impost > level + course.at + course.tall * 2 ? courseOf(bays, impost) : [],
    courseOf(
      openings.map((one): [number, number] => [one.from, one.to]),
      sill + upper.jamb - course.tall,
    ),
  ]

  // 女兒牆頂的壓頂：兩側各一道，比牆寬一點
  const side = (wide - parapet.wide) / 2
  const copings = [-1, 1].map((sign) =>
    bandOf(
      tools,
      length,
      hump,
      {
        lift: parapet.tall + coping.tall,
        tall: coping.tall,
        depth: parapet.wide + coping.over * 2,
        shift: sign * side,
      },
      colors.rope,
    ),
  )
  return [
    viaductOf(tools, length, hump, [...lower, ...openings], colors.deck),
    rings,
    courses,
    tools.bar(
      length,
      string.tall,
      wide + string.out * 2,
      colors.rope,
      length / 2,
      level + string.at,
      0,
    ),
    bandOf(
      tools,
      length,
      hump,
      { lift: -cornice.drop, tall: cornice.tall, depth: wide + cornice.out * 2 },
      colors.rope,
    ),
    parapetsOf(tools, length, hump, parapet, colors.wall),
    copings,
  ]
}

/**
 * 俄羅斯的木棧橋：平的木板橋面鋪在原木縱梁上，水裡每隔一段一座原木疊成的木籠，一層沿橋、一層橫過橋交錯，端頭在轉角伸出，水下是實心的木墩；木籠之間是排架，立柱、交叉的斜撐與橫過橋的帽木，兩側的原木欄杆是短柱上架橫木，兩端的岸上各一對頂著洋蔥頂與金尖的門柱。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 木板、立柱與縱梁、木籠、欄杆、洋蔥頂與金尖的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function trestleBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { deck, shore } = SCENE.bridge
  const { wide, plank, stringer, crib, bent, rail, gate } = SIZES.trestle
  const level = SCENE.water.level
  const foot = SCENE.land.bottom

  // 高度：木板的底、縱梁的中心與支撐的頂
  const under = deck - plank.thick
  const beamY = under - stringer.radius
  const seat = beamY - stringer.radius

  // 木籠：兩岸之間平均排，水面太窄時一座置中
  const reach = Math.max(length - shore * 2, crib.every)
  const start = (length - reach) / 2
  const count = Math.max(1, Math.round(reach / crib.every))
  const cribs = Array.from({ length: count }, (_, index) => start + (reach * (index + 0.5)) / count)

  // 排架：岸邊、木籠彼此之間平均再排幾座
  const marks = [start, ...cribs, start + reach]
  const bents = marks.slice(1).flatMap((end, index) => {
    const from = marks[index] ?? start
    const steps = Math.max(1, Math.round((end - from) / bent.every))
    return Array.from(
      { length: steps - 1 },
      (_, step) => from + ((end - from) * (step + 1)) / steps,
    )
  })

  // 木籠：水下一塊實心的木墩，水上的原木由頂往下一層一層，最上一層橫過橋承著縱梁，往下沿橋與橫過橋交錯，排到沒入水面為止
  const across = wide + crib.out * 2
  const layers = Math.floor((seat - (level - crib.under)) / crib.step)
  const boxes = cribs.map((along) =>
    tools.group(
      tools.box(
        crib.long - crib.log * 2,
        seat - foot - crib.log,
        across - crib.log * 2,
        colors.post,
        along,
        foot,
        0,
      ),
      Array.from({ length: layers }, (_, index) => {
        const y = seat - crib.log - index * crib.step
        return index % 2 === 0
          ? [-1, 1].map((sign) =>
              lyingOf(
                tools,
                crib.log,
                across + crib.over * 2,
                colors.wall,
                [along + sign * (crib.long / 2 - crib.log), y, 0],
                'z',
                10,
              ),
            )
          : [-1, 1].map((sign) =>
              lyingOf(
                tools,
                crib.log,
                crib.long + crib.over * 2,
                colors.wall,
                [along, y, sign * (across / 2 - crib.log)],
                'x',
                10,
              ),
            )
      }),
    ),
  )

  // 排架：立柱由水裡立到帽木，一對交叉的斜撐，帽木橫過橋承著縱梁
  const postZ = wide / 2 - bent.inset
  const capY = seat - bent.cap
  const frames = bents.map((along) =>
    tools.group(
      [-1, 1].map((sign) =>
        tools.cylinder(
          bent.post,
          bent.post * 1.1,
          capY - level + crib.under,
          colors.post,
          along,
          level - crib.under,
          sign * postZ,
          10,
        ),
      ),
      lyingOf(tools, bent.cap, wide + bent.over * 2, colors.post, [along, capY, 0], 'z', 10),
      [-1, 1].map((sign) =>
        tools.strut(
          [along, level + bent.low, -sign * postZ],
          [along, capY - bent.cap, sign * postZ],
          bent.brace,
          colors.post,
        ),
      ),
    ),
  )

  // 縱梁：幾根原木由一端架到另一端，木板鋪在上面
  const spread = (wide - stringer.margin * 2) / (stringer.count - 1)
  const stringers = Array.from({ length: stringer.count }, (_, index) =>
    lyingOf(
      tools,
      stringer.radius,
      length,
      colors.post,
      [length / 2, beamY, -wide / 2 + stringer.margin + spread * index],
      'x',
      10,
    ),
  )

  // 欄杆：兩側每隔一段一根短木柱，柱頂與柱腰各一根橫躺的原木
  const railZ = wide / 2 - rail.post
  const railing = [
    bothSides(stepsAlong(length, Math.max(2, Math.round(length / rail.every))), railZ, (along, z) =>
      tools.cylinder(rail.post, rail.post, rail.tall, colors.post, along, deck, z, 8),
    ),
    [-1, 1].flatMap((sign) =>
      [rail.tall - rail.log, rail.mid].map((y) =>
        lyingOf(tools, rail.log, length, colors.rope, [length / 2, deck + y, sign * railZ], 'x', 8),
      ),
    ),
  ]

  // 門柱：兩端的岸上各一對高木柱，柱頂一圈短頸，上面拉高的圓球是洋蔥頂，頂上一根金尖
  const gates = bothSides(
    [shore * gate.at, length - shore * gate.at],
    wide / 2 + gate.radius,
    (along, z) => {
      const head = deck + gate.tall
      const middle = head + gate.neck + gate.onion * 0.9
      const onion = tools.ball(gate.onion, colors.roof, along, middle, z)
      onion.scale.y = gate.stretch
      return tools.group(
        tools.cylinder(gate.radius, gate.radius, gate.tall, colors.post, along, deck, z),
        tools.cylinder(
          gate.radius * 0.75,
          gate.radius * 1.15,
          gate.neck,
          colors.roof,
          along,
          head,
          z,
        ),
        onion,
        tools.cylinder(
          0,
          gate.onion * 0.3,
          gate.tip,
          colors.ornament,
          along,
          middle + gate.onion * (gate.stretch - 0.15),
          z,
          8,
        ),
      )
    },
  )
  return [
    slatsOf(
      tools,
      archOf(length, 0),
      length,
      Math.max(2, Math.round(length / plank.pitch)),
      [plank.pitch - plank.gap, plank.thick, wide],
      colors.deck,
    ),
    stringers,
    boxes,
    frames,
    railing,
    gates,
  ]
}

/**
 * 蒙兀兒帶亭的多拱橋：紅砂岩的橋身與一排尖拱，每一個尖拱外一圈白石的方框，女兒牆是白石，牆下一道嵌飾帶，其他橋墩的兩側有分水尖；兩端與正中間的橋墩兩側各一座由水底立起的方座，座頂和女兒牆一樣高，座上一座白石的亭，四角細柱、斜出的簷、鼓座、球根形的圓頂與金色的頂飾。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 橋身、白石、嵌飾與頂飾的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function pavilionBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { shore } = SCENE.bridge
  const { wide, pier, parapet, crown } = SCENE.bridge.stone
  const { lift, every, frame, inlay, bastion, kiosk } = SIZES.pavilion
  const hump = archOf(length, lift)

  // 拱洞的格數取偶數，正中間才是一座橋墩
  const reach = Math.max(length - shore * 2, every)
  const { bays, piers } = baysOf(length, reach / (2 * Math.max(1, Math.round(reach / (every * 2)))))
  const arches = bays.map(([from, to]) =>
    archPathOf('pointed', from, to, hump.topAt((from + to) / 2) - crown),
  )
  const central = piers.length % 2 === 1 ? piers[(piers.length - 1) / 2] : undefined

  // 拱框：每一個尖拱外一圈白石的方框，兩側的直框由水面立到拱頂之上，頂上一道橫框
  const frames = bays.map(([from, to]) => {
    const head = hump.topAt((from + to) / 2) - crown + frame.above
    const depth = wide + frame.over * 2
    return tools.group(
      [from - frame.wide / 2, to + frame.wide / 2].map((x) =>
        tools.bar(
          frame.wide,
          head - SCENE.water.level,
          depth,
          colors.wall,
          x,
          SCENE.water.level,
          0,
        ),
      ),
      tools.bar(
        to - from + frame.wide * 2,
        frame.wide,
        depth,
        colors.wall,
        (from + to) / 2,
        head,
        0,
      ),
    )
  })

  // 一座亭：方形的台、四角的細柱、往外斜出的簷、鼓座、拉高的球根形圓頂與金色的頂飾；x 是中心沿橋的位置，y 是台的底，z 是中心離橋的中線多遠
  const kioskOf = (x: number, y: number, z: number): Group => {
    const corner = kiosk.base / 2 - kiosk.column * 2
    const head = y + kiosk.plinth + kiosk.tall
    const drum = head + kiosk.eave[1]
    const middle = drum + kiosk.drum + kiosk.dome * 0.4
    const dome = tools.ball(kiosk.dome, colors.wall, x, middle, z)
    dome.scale.y = kiosk.bulb
    return tools.group(
      tools.box(kiosk.base, kiosk.plinth, kiosk.base, colors.post, x, y, z),
      bothSides([x - corner, x + corner], corner, (cx, cz) =>
        tools.cylinder(
          kiosk.column,
          kiosk.column * 1.25,
          kiosk.tall,
          colors.post,
          cx,
          y + kiosk.plinth,
          z + cz,
          10,
        ),
      ),
      taperOf(tools, [kiosk.eave[0], kiosk.eave[0]], kiosk.eave[1], kiosk.eave[2], colors.wall, [
        x,
        head,
        z,
      ]),
      tools.cylinder(kiosk.dome * 0.8, kiosk.dome * 0.8, kiosk.drum, colors.wall, x, drum, z),
      dome,
      tools.cylinder(
        0,
        kiosk.finial[0],
        kiosk.finial[1],
        colors.ornament,
        x,
        middle + kiosk.dome * kiosk.bulb * 0.9,
        z,
        8,
      ),
    )
  }

  // 亭座：兩端的岸邊與正中間的橋墩兩側各一座，由水底立到女兒牆頂，亭跨在女兒牆上
  const stations = [
    shore - bastion.long / 2 + pier / 2,
    ...(central === undefined ? [] : [central]),
    length - shore + bastion.long / 2 - pier / 2,
  ]
  const kiosks = stations.flatMap((along) =>
    [-1, 1].map((sign) => {
      const top = hump.topAt(along) + parapet.tall
      return tools.group(
        tools.box(
          bastion.long,
          top - SCENE.land.bottom,
          bastion.out,
          colors.deck,
          along,
          SCENE.land.bottom,
          sign * (wide / 2 + bastion.out / 2),
        ),
        kioskOf(along, top, sign * (wide / 2 + bastion.out - kiosk.base / 2)),
      )
    }),
  )
  return [
    viaductOf(tools, length, hump, arches, colors.deck),
    parapetsOf(tools, length, hump, parapet, colors.post),
    bandOf(
      tools,
      length,
      hump,
      { lift: -inlay.drop, tall: inlay.tall, depth: wide + inlay.out * 2 },
      colors.rope,
    ),
    frames,
    nosesOf(
      tools,
      piers.filter((along) => along !== central),
      hump,
      colors.deck,
    ),
    kiosks,
  ]
}

/**
 * 泰式的柚木橋：略為拱起的柚木板橋面，每隔一段一對柚木柱由水裡立起，橋面下一根橫樑接起它們，柱子穿過橋面成為欄杆柱，上面一道金色的扶手，中間一道柚木的橫木；橋中間一座亭，紅柱頂著金色的柱頭，上面疊起的雙坡屋頂，下層綠、上層橘，屋脊沿著橋，山牆一片金色的山花，屋脊兩端與下層屋簷的四角翹起金色的鴟尾。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 柚木、紅柱、上層屋頂、扶手與金飾的顏色，下層屋頂的綠取固定色
 * @returns 沿 x 軸建好的每一個部分
 */
function teakBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { wide, lift, plank, bent, rail, sala } = SIZES.teak
  const foot = SCENE.water.level - bent.under
  const hump = archOf(length, lift)
  const mid = length / 2
  const side = wide / 2 - bent.post

  // 排柱：每隔一段一對柱子由水裡立起，亭子裡的停在橋面下，其餘穿出橋面成為欄杆柱，橋面下一根橫樑接起這一對
  const bents = stepsAlong(length, Math.max(2, Math.round(length / bent.every))).map((along) => {
    const floor = hump.topAt(along)
    const top = Math.abs(along - mid) < sala.long / 2 ? floor - plank.thick : floor + rail.tall
    return tools.group(
      [-1, 1].map((sign) =>
        tools.cylinder(
          bent.post,
          bent.post,
          top - foot,
          colors.deck,
          along,
          foot,
          sign * side,
          bent.sides,
        ),
      ),
      tools.box(
        bent.header,
        bent.header,
        wide + bent.over * 2,
        colors.deck,
        along,
        floor - plank.thick - bent.header,
        0,
      ),
    )
  })

  // 扶手：兩側各一道金色的扶手與一道柚木的橫木，順著橋面拱起
  const rails = [-1, 1].map((sign) => [
    bandOf(
      tools,
      length,
      hump,
      { lift: rail.tall, tall: rail.thick, depth: rail.thick, shift: sign * side },
      colors.rope,
    ),
    bandOf(
      tools,
      length,
      hump,
      { lift: rail.mid, tall: rail.thick, depth: rail.thick, shift: sign * side },
      colors.deck,
    ),
  ])

  // 亭的柱：兩側一排紅柱由橋面立到同一個高，柱頂一圈往外張的金色柱頭
  const columnZ = wide / 2 - sala.column
  const head = hump.topAt(mid) + sala.tall
  const columns = bothSides([mid - sala.long / 2, mid, mid + sala.long / 2], columnZ, (along, z) =>
    tools.group(
      tools.cylinder(
        sala.column,
        sala.column,
        head - hump.topAt(along),
        colors.post,
        along,
        hump.topAt(along),
        z,
        sala.sides,
      ),
      tools.cylinder(
        sala.column * 1.7,
        sala.column,
        sala.capital,
        colors.ornament,
        along,
        head - sala.capital,
        z,
        sala.sides,
      ),
    ),
  )

  // 樑：柱頂兩側各一道紅樑，沿橋接起每一根柱
  const beams = [-1, 1].map((sign) =>
    tools.bar(
      sala.long + sala.beam * 2,
      sala.beam,
      sala.beam,
      colors.post,
      mid,
      head,
      sign * columnZ,
    ),
  )

  // 屋頂：由下往上每一層一個雙坡，屋脊沿著橋，上層較短較高，疊在下層的屋面上，下層綠、上層橘，和泰式建築的雙色屋頂相同
  const tierOf = (tier: (typeof sala.tiers)[number]) => ({
    long: tier.long,
    across: wide + tier.out * 2,
    tall: tier.tall,
    base: head + tier.at,
  })
  const tiers = sala.tiers.map(tierOf)
  const hues = [tools.colors.verdigris, colors.roof]
  const roofs = tiers.map(({ long, across, tall, base }, index) => {
    const one = tools.gable(
      across,
      long,
      tall,
      hues[Math.min(index, hues.length - 1)] ?? colors.roof,
    )
    one.rotation.y = Math.PI / 2
    return tools.put(one, mid, base, 0)
  })

  // 一支鴟尾：金色的細錐，底在 x、y、z，往橋的一端傾 lean，往 +x 傾是負的
  const hornOf = (x: number, y: number, z: number, lean: number): Group => {
    const one = tools.put(
      tools.group(tools.cylinder(0, sala.horn[0], sala.horn[1], colors.ornament, 0, 0, 0, 8)),
      x,
      y,
      z,
    )
    one.rotation.z = lean
    return one
  }

  // 鴟尾：每一層屋脊的兩端各一支，下層屋簷的四角各一支短的，都往外翹
  const horns = tiers.flatMap(({ long, across, tall, base }, index) =>
    [-1, 1].flatMap((sign) => [
      hornOf(mid + (sign * long) / 2, base + tall * 0.9, 0, -sign * sala.horn[2]),
      ...(index === 0
        ? [-1, 1].map((edge) =>
            hornOf(mid + (sign * long) / 2, base, (edge * across) / 2, -sign * sala.horn[2] * 1.4),
          )
        : []),
    ]),
  )

  // 屋脊與山花：最上一層的屋脊一根金色的圓木，兩面山牆各貼一片金色的三角形，大小是山牆的 panel 倍
  const peak = tiers.at(-1) ?? tierOf(sala.tiers[0])
  const ridge = lyingOf(tools, sala.ridge, peak.long, colors.ornament, [
    mid,
    peak.base + peak.tall - sala.ridge,
    0,
  ])
  const triangle: Array<[number, number]> = [
    [(-peak.across * sala.panel) / 2, 0],
    [(peak.across * sala.panel) / 2, 0],
    [0, peak.tall * sala.panel],
  ]
  const panels = [-1, 1].map((sign) => {
    const one = tools.profile(
      `bridge-teak-panel:${peak.across}:${peak.tall}:${sala.panel}:${sala.ridge}`,
      triangle,
      sala.ridge,
      sala.ridge,
      colors.ornament,
    )
    one.rotation.y = Math.PI / 2
    return tools.put(
      one,
      mid + sign * (peak.long / 2 + sala.ridge / 2),
      peak.base + peak.tall * (1 - sala.panel) * 0.4,
      0,
    )
  })
  return [
    slatsOf(
      tools,
      hump,
      length,
      Math.max(2, Math.round(length / plank.pitch)),
      [plank.pitch - plank.gap, plank.thick, wide],
      colors.deck,
    ),
    bents,
    rails,
    columns,
    beams,
    roofs,
    ridge,
    horns,
    panels,
  ]
}

/**
 * 藏式的鐵索橋：兩端的岸上各一座往上收的白石門樓跨過橋面，兩面各一個上窄下寬的深色門洞，樓頂一道暗紅的邊瑪牆帶、白色的壓頂、四角金色的勝利幢與一座白塔；鐵索由一座門樓垂到另一座，腳下的鐵索托著一片一片的木板，兩側的是扶手，扶手與木板之間一根一根的吊繩；兩側各一條經幡由門樓頂垂到另一座，繩上一面接一面藍白紅綠黃的小旗，門樓外一段石板路接到陸地；鐵索、經幡的繩與烘成一組的小旗是一次性的形狀，釋放時一併釋放。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 木板、吊繩、鐵索、白牆、金飾與塔頂的顏色，門洞、邊瑪牆帶、石板路與經幡的五色取固定色
 * @returns 沿 x 軸建好的每一個部分
 */
function chainBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { deck, shore } = SCENE.bridge
  const { wide, at, sag, most, plank, chain, hanger, path, tower, chorten, flag } = SIZES.chain
  const foot = SCENE.land.bottom
  const mid = length / 2
  const [left, right] = [shore * at, length - shore * at]
  const span = right - left
  const dip = Math.min(span * sag, most)

  // 鐵索在一個位置垂下多少，比兩端低多少：門樓之間是拋物線，最低處在中間，門樓之外是 0
  const dropAt = (along: number): number =>
    along <= left || along >= right ? 0 : dip * (1 - ((along - mid) / (span / 2)) ** 2)

  // 木板：鋪在門樓之間，頂面貼著下垂的橋面，順著拋物線的斜率轉，位置由左邊的門樓算起
  const walk: BridgeArch = {
    topAt: (along) => deck - dropAt(along + left),
    slopeAt: (along) => Math.atan((8 * dip * (along + left - mid)) / (span * span)),
  }
  const planks = tools.put(
    tools.group(
      slatsOf(
        tools,
        walk,
        span,
        Math.max(2, Math.round(span / plank.pitch)),
        [plank.pitch - plank.gap, plank.thick, wide],
        colors.deck,
      ),
    ),
    left,
    0,
    0,
  )

  // 鐵索：腳下的托著木板，兩側各一條扶手，由一座門樓垂到另一座，門樓之間沿橋取點，每一點比兩端低 dropAt
  const points = stepsAlong(span, chain.points).map((along) => along + left)
  const chainOf = (z: number, y: number): Mesh =>
    tools.tube(
      undefined,
      points.map((along): [number, number, number] => [along, y - dropAt(along), z]),
      chain.radius,
      colors.rope,
      chain.sides,
    )
  const chains = [-1, 1].flatMap((sign) => [
    chainOf(sign * (wide / 2 - chain.inset), deck - plank.thick - chain.radius),
    chainOf((sign * wide) / 2, deck + chain.rail),
  ])

  // 吊繩：兩側每隔一段一根，由扶手的鐵索垂到木板的邊，門樓裡不畫
  const hangers = bothSides(
    stepsAlong(span, Math.max(2, Math.round(span / hanger.every)))
      .map((along) => along + left)
      .filter((along) => along > left + tower.long / 2 && along < right - tower.long / 2),
    wide / 2,
    (along, z) =>
      tools.bar(
        hanger.width,
        chain.rail + plank.thick,
        hanger.width,
        colors.post,
        along,
        deck - plank.thick - dropAt(along),
        z,
      ),
  )

  // 門樓在一個高的寬：由底往上依 taper 線性收
  const across = wide + tower.side * 2
  const height = deck + tower.tall - foot
  const widthAt = (y: number, base: number): number =>
    base * (1 - ((1 - tower.taper) * (y - foot)) / height)

  // 門樓：往上收的白石樓，門洞隨牆面往上收，頂上依序是邊瑪牆帶、壓頂、勝利幢與白塔
  const towers = [left, right].map((along) => {
    const top = deck + tower.tall
    const band = top - tower.band
    const [long, deep] = [widthAt(top, tower.long), widthAt(top, across)]
    const [doorFoot, doorHead] = [
      widthAt(deck, tower.long) + tower.proud * 2,
      widthAt(deck + tower.gate, tower.long) + tower.proud * 2,
    ]
    const crest = top + tower.cap
    return tools.group(
      taperOf(tools, [tower.long, across], height, tower.taper, colors.wall, [along, foot, 0]),
      taperOf(tools, [doorFoot, tower.door], tower.gate, doorHead / doorFoot, tools.colors.ink, [
        along,
        deck,
        0,
      ]),
      tools.box(
        widthAt(band, tower.long) + tower.proud * 2,
        tower.band,
        widthAt(band, across) + tower.proud * 2,
        tools.colors.brick,
        along,
        band,
        0,
      ),
      tools.box(
        long + tower.eave * 2,
        tower.cap,
        deep + tower.eave * 2,
        colors.wall,
        along,
        top,
        0,
      ),
      bothSides([along - long / 2, along + long / 2], deep / 2, (x, z) =>
        tools.cylinder(
          tower.banner[0],
          tower.banner[0] * 1.2,
          tower.banner[1],
          colors.roof,
          x,
          crest,
          z,
          10,
        ),
      ),
      tools.box(chorten.base, chorten.step, chorten.base, colors.wall, along, crest, 0),
      tools.box(
        chorten.base * 0.75,
        chorten.step,
        chorten.base * 0.75,
        colors.wall,
        along,
        crest + chorten.step,
        0,
      ),
      tools.ball(
        chorten.bulb,
        colors.wall,
        along,
        crest + chorten.step * 2 + chorten.bulb * 0.8,
        0,
      ),
      tools.cylinder(
        chorten.bulb * 0.25,
        chorten.bulb * 0.5,
        chorten.spire,
        colors.roof,
        along,
        crest + chorten.step * 2 + chorten.bulb * 1.6,
        0,
        12,
      ),
      tools.ball(
        chorten.tip,
        colors.ornament,
        along,
        crest + chorten.step * 2 + chorten.bulb * 1.6 + chorten.spire + chorten.tip * 0.6,
        0,
      ),
    )
  })

  // 石板路：門樓外一段，由橋的兩頭鋪進門洞
  const paths = [[0, left] as const, [right, length] as const].map(([from, to]) =>
    tools.box(to - from, path, wide, tools.colors.rock, (from + to) / 2, deck - path / 2, 0),
  )

  // 經幡的繩在一個位置的高：拋物線，兩端在門樓頂，最低處在中間
  const high = deck + tower.tall
  const lowest = deck - dip + flag.low
  const lineAt = (along: number): number =>
    lowest + (high - lowest) * ((along - mid) / (span / 2)) ** 2

  // 經幡：兩側各一條繩由門樓頂垂到另一座，繩上一面接一面藍白紅綠黃的小旗，門樓裡沒有小旗，小旗烘成每一色一個網格
  const hues = [
    tools.colors.blue,
    tools.colors.wall,
    tools.colors.coral,
    tools.colors.leaf1,
    tools.colors.gold,
  ]
  const lineZ = wide / 2 + flag.out
  const lines = [-1, 1].map((sign) =>
    tools.tube(
      undefined,
      points.map((along): [number, number, number] => [along, lineAt(along), sign * lineZ]),
      flag.string,
      colors.post,
      4,
    ),
  )
  const flags = bothSides(
    stepsAlong(span, Math.max(2, Math.round(span / flag.every)))
      .map((along) => along + left)
      .filter((along) => along > left + tower.long / 2 && along < right - tower.long / 2),
    lineZ,
    (along, z) =>
      tools.bar(
        flag.wide,
        flag.tall,
        flag.thick,
        hues[Math.round((along - left) / flag.every) % hues.length] ?? tools.colors.blue,
        along,
        lineAt(along) - flag.tall,
        z,
      ),
  )
  return [planks, chains, hangers, towers, paths, lines, tools.bake(tools.group(flags), flag.bake)]
}

/**
 * 荷蘭的開合吊橋：白色的平橋面，兩端是架在細磚墩上的固定段，中間的活動橋板在正中間合起；每一片橋板的鉸接處一座白色的門架，柱、頂上的橫樑與兩角的斜撐，門架頂上的平衡桿往橋中間伸到橋板的端頭，以深色的吊桿吊著橋板，往外伸出的尾端以交叉的木架連成配重的框，下面吊一個深色的配重箱，桿端各一盞燈，兩側一整排白色的欄杆。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 白色的橋面與木架、磚墩、吊桿與配重箱、燈的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function basculeBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { deck, shore } = SCENE.bridge
  const { wide, thick, leaf, seam, pier, portal, balance, weight, rod, tip, lamp, rail } =
    SIZES.bascule
  const foot = SCENE.land.bottom
  const mid = length / 2
  const under = deck - thick
  const postZ = wide / 2 + portal.post / 2
  const top = deck + portal.tall
  const beamY = top + portal.beam

  // 橋面：兩端的固定段與中間的活動橋板，彼此之間一道縫
  const pieces: Array<[number, number]> = [
    [0, mid - leaf - seam],
    [mid - leaf, mid - seam / 2],
    [mid + seam / 2, mid + leaf],
    [mid + leaf + seam, length],
  ]
  const decks = pieces.map(([from, to]) =>
    tools.box(to - from, thick, wide, colors.deck, (from + to) / 2, under, 0),
  )

  // 橋墩：鉸接處各一座較寬的，固定段下每隔一段一座細的，磚砌的墩頂一塊白色的墩帽
  const hinges: [number, number] = [mid - leaf - seam / 2, mid + leaf + seam / 2]
  const approach = hinges[0] - shore
  const steps = Math.max(1, Math.round(approach / pier.every))
  const slims = Array.from(
    { length: steps - 1 },
    (_, index) => shore + (approach * (index + 1)) / steps,
  ).flatMap((along) => [along, length - along])
  const piers = [
    ...hinges.map((along): [number, number] => [along, pier.wide]),
    ...slims.map((along): [number, number] => [along, pier.slim]),
  ].map(([along, long]) =>
    tools.group(
      tools.box(long, under - pier.cap - foot, wide + pier.out * 2, colors.wall, along, foot, 0),
      tools.box(
        long + pier.lip * 2,
        pier.cap,
        wide + (pier.out + pier.lip) * 2,
        colors.deck,
        along,
        under - pier.cap,
        0,
      ),
    ),
  )

  // 門架：白柱立在橋面兩側，柱頂一根橫樑，兩角各一根斜撐
  const portals = hinges.map((along) =>
    tools.group(
      [-1, 1].map((sign) =>
        tools.box(
          portal.post,
          top + portal.beam - under,
          portal.post,
          colors.post,
          along,
          under,
          sign * postZ,
        ),
      ),
      tools.box(
        portal.post,
        portal.beam,
        postZ * 2 + portal.post + portal.over * 2,
        colors.post,
        along,
        top,
        0,
      ),
      [-1, 1].map((sign) =>
        tools.strut(
          [along, top - portal.knee, sign * postZ],
          [along, top, sign * (postZ - portal.knee)],
          portal.brace,
          colors.post,
        ),
      ),
    ),
  )

  // 平衡桿：門架頂上一對，前端伸到橋板的端頭，以吊桿吊著橋板端頭的深色橫木，尾端的橫木與交叉的斜撐連成配重的框，下面吊一個配重箱，桿的兩端各一盞燈
  const levers = hinges.map((along) => {
    const sign = Math.sign(along - mid)
    const front = mid + sign * balance.front
    const back = along + sign * balance.back
    const tail = back - sign * weight.long
    const across = postZ * 2 + balance.thick
    return tools.group(
      [-1, 1].map((side) =>
        tools.box(
          Math.abs(back - front),
          balance.thick,
          balance.thick,
          colors.post,
          (front + back) / 2,
          beamY,
          side * postZ,
        ),
      ),
      tools.box(balance.thick, balance.thick, across, colors.post, front, beamY, 0),
      [-1, 1].map((side) =>
        tools.bar(rod, beamY - deck, rod, colors.rope, front, deck, side * postZ),
      ),
      tools.box(tip, thick, across, colors.rope, front - (sign * tip) / 2, under, 0),
      [back, tail].map((x) =>
        tools.box(balance.thick, balance.thick, across, colors.post, x, beamY, 0),
      ),
      [-1, 1].map((side) =>
        tools.strut(
          [back, beamY + balance.thick / 2, side * postZ],
          [tail, beamY + balance.thick / 2, -side * postZ],
          weight.brace,
          colors.post,
        ),
      ),
      tools.box(
        weight.long * 0.8,
        weight.tall,
        postZ * 2 - balance.thick,
        colors.rope,
        (back + tail) / 2,
        beamY - weight.tall,
        0,
      ),
      bothSides([front, back], postZ, (x, z) =>
        tools.ball(lamp, colors.ornament, x, beamY + balance.thick + lamp * 0.6, z, 1),
      ),
    )
  })

  // 欄杆：兩側每隔一段一根白色的方柱，柱頂一根扶手
  const side = wide / 2 - rail.post / 2
  const railing = [
    bothSides(stepsAlong(length, Math.max(2, Math.round(length / rail.every))), side, (along, z) =>
      tools.box(rail.post, rail.tall, rail.post, colors.post, along, deck, z),
    ),
    [-1, 1].map((sign) =>
      tools.bar(
        length,
        rail.bar,
        rail.bar,
        colors.post,
        mid,
        deck + rail.tall - rail.bar,
        sign * side,
      ),
    ),
  ]
  return [decks, piers, portals, levers, railing]
}

/**
 * 裝飾藝術的鋼拱橋：平的鋼橋面，兩側的縱梁與實心的欄板；桁架的鋼拱由兩岸的拱腳升過橋面，上下弦之間一格一根直桿與一根斜桿，桿與桿之間挖空，拱腳一帶最深、往拱頂收淺，拱頂一帶幾根橫撐連起兩側的拱，下弦高過橋面的節點各一根吊桿吊著橋面；兩端的岸上、橋的兩側各一座塔，往上一層一層退縮，最上頂著金冠，最下一層頂下一道金帶，外側幾道直的深色凹槽。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 橋面、縱梁與欄板、鋼拱與吊桿、塔與金飾的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function steelarchBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { deck, shore } = SCENE.bridge
  const { wide } = SCENE.bridge.stone
  const {
    thick,
    girder,
    rail,
    reach,
    spring,
    rise,
    least,
    most,
    depth,
    panel,
    chord,
    web,
    rib,
    out,
    hole,
    hanger,
    brace,
    pylon,
  } = SIZES.steelarch
  const mid = length / 2

  // 拱腳：兩端的岸邊，橋短到放不下時取橋長的 reach 倍，拱高依跨距取，夾在最低與最高之間
  const [left, right] = [Math.min(shore, length * reach), length - Math.min(shore, length * reach)]
  const span = right - left
  const base = SCENE.water.level + spring
  const lift = Math.min(Math.max(span * rise, least), most)
  const ribZ = wide / 2 + out

  // 下弦在一個位置的高：拋物線，兩端在拱腳，最高處在中間，位置由左邊的拱腳算起
  const lowAt = (along: number): number =>
    base + lift * (1 - ((along - span / 2) / (span / 2)) ** 2)

  // 上弦在一個位置的高：下弦加上桁架的深，拱腳一帶最深，往拱頂收淺
  const highAt = (along: number): number =>
    lowAt(along) + depth.crown + (depth.end - depth.crown) * ((along - span / 2) / (span / 2)) ** 2

  // 節點：拱腳之間分成偶數格，上下弦各一排；桁架的外形是下弦由左到右，上弦由右回到左
  const count = Math.max(4, 2 * Math.round(span / (panel * 2)))
  const nodes = stepsAlong(span, count)
  const lows = nodes.map((along): [number, number] => [along, lowAt(along)])
  const highs = nodes.map((along): [number, number] => [along, highAt(along)])
  const outline = new Shape([...lows, ...[...highs].reverse()].map(([x, y]) => new Vector2(x, y)))

  // 挖空：每一格的斜桿把格子分成三角形，左半由下弦斜到右上，右半由上弦斜到右下，靠弦的邊收 chord，靠直桿與斜桿的邊收 web，收得下時才挖
  lows.slice(1).forEach((b1, index) => {
    const [b0, t0, t1] = [lows[index], highs[index], highs[index + 1]]
    if (!b0 || !t0 || !t1) return
    const pieces: Array<[Array<[number, number]>, number[]]> =
      index < count / 2
        ? [
            [
              [b0, b1, t1],
              [chord, web, web],
            ],
            [
              [b0, t1, t0],
              [web, chord, web],
            ],
          ]
        : [
            [
              [b0, b1, t0],
              [chord, web, web],
            ],
            [
              [b1, t1, t0],
              [web, chord, web],
            ],
          ]
    pieces.forEach(([corners, insets]) => {
      const inner = insetOf(corners, insets, hole)
      if (inner) outline.holes.push(new Path(inner.map(([x, y]) => new Vector2(x, y))))
    })
  })
  const key = `bridge-truss:${span.toFixed(3)}:${count}:${lift.toFixed(3)}:${base}:${depth.end}:${depth.crown}:${chord}:${web}:${rib}:${hole}`
  const trusses = [-1, 1].map((sign) =>
    tools.put(tools.profile(key, outline, rib, web * 2, colors.rope), left, 0, sign * ribZ),
  )

  // 吊桿：下弦高過橋面的節點各一根，由下弦垂到兩側的縱梁
  const hangers = bothSides(
    nodes.filter((along) => lowAt(along) > deck + hanger.clear),
    ribZ,
    (along, z) =>
      tools.bar(
        hanger.width,
        lowAt(along) - deck,
        hanger.width,
        colors.rope,
        left + along,
        deck,
        z,
      ),
  )

  // 橫撐：每幾個節點一根，橫過兩側的拱，排在下弦夠高的拱頂一帶
  const braces = nodes
    .filter((along, index) => index % brace.every === 0 && lowAt(along) > deck + brace.clear)
    .map((along) =>
      tools.bar(
        brace.tall,
        brace.tall,
        ribZ * 2 + rib,
        colors.rope,
        left + along,
        highAt(along) - brace.tall,
        0,
      ),
    )

  // 塔：拱腳外的岸上、橋的兩側各一座，最下一層由水底立起，往上一層一層退縮，頂上金冠，最下一層頂下一道金帶，外側幾道深色的凹槽
  const head = deck + pylon.tall
  const floors = pylon.steps.map(([scale, tall], index) => ({
    scale,
    tall,
    y: head + pylon.steps.slice(0, index).reduce((sum: number, [, one]) => sum + one, 0),
  }))
  const peak = head + pylon.steps.reduce((sum: number, [, one]) => sum + one, 0)
  const pylons = bothSides(
    [left - pylon.long / 2, right + pylon.long / 2],
    wide / 2 + pylon.gap + pylon.wide / 2,
    (along, z) => {
      const outer = z + Math.sign(z) * (pylon.wide / 2)
      return tools.group(
        tools.box(
          pylon.long,
          head - SCENE.land.bottom,
          pylon.wide,
          colors.wall,
          along,
          SCENE.land.bottom,
          z,
        ),
        floors.map(({ scale, tall, y }) =>
          tools.box(pylon.long * scale, tall, pylon.wide * scale, colors.wall, along, y, z),
        ),
        tools.box(
          pylon.long * pylon.crown[0],
          pylon.crown[1],
          pylon.wide * pylon.crown[0],
          colors.ornament,
          along,
          peak,
          z,
        ),
        tools.box(
          pylon.long + pylon.proud * 2,
          pylon.band,
          pylon.wide + pylon.proud * 2,
          colors.ornament,
          along,
          head - pylon.band * 3,
          z,
        ),
        Array.from({ length: pylon.groove.count }, (_, index) =>
          tools.bar(
            pylon.groove.wide,
            pylon.groove.tall,
            pylon.groove.wide,
            colors.post,
            along + (index - (pylon.groove.count - 1) / 2) * pylon.groove.pitch,
            head - pylon.band * 4 - pylon.groove.tall,
            outer,
          ),
        ),
      )
    },
  )

  // 橋面與兩側的縱梁，縱梁在拱肋的正下方，吊桿落在上面，橋面兩側一道實心的欄板
  return [
    tools.box(length, thick, wide, colors.deck, mid, deck - thick, 0),
    [-1, 1].map((sign) =>
      tools.bar(length, girder, rib, colors.post, mid, deck - girder, sign * ribZ),
    ),
    [-1, 1].map((sign) =>
      tools.bar(
        length,
        rail.tall,
        rail.wide,
        colors.post,
        mid,
        deck,
        sign * (wide / 2 - rail.wide / 2),
      ),
    ),
    trusses,
    hangers,
    braces,
    pylons,
  ]
}

/**
 * 巨石的原木橋：並排的粗原木由一岸架到另一岸，頂齊平成橋面，藤繩一道一道纏住整排原木；水面寬時原木一段一段，接頭落在水裡乾砌的石堆上，橋的兩端露出赭色的截面；兩岸各立一塊往外傾的立石當橋頭，腳下一團草皮，一岸的在 -z 側、另一岸的在 +z 側；藤繩共用快取的形狀。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 原木、藤繩、立石與石堆、草皮與截面的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function logBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { deck, shore } = SCENE.bridge
  const { logs, gap, sides, end, lash, cairn, stone, turf } = SIZES.log
  const foot = SCENE.land.bottom

  // 每一根原木橫過橋的中心：由 -z 往 +z 一根接一根，整排以 z = 0 為中心，頂都在 deck
  const width = logs.reduce((sum: number, one) => sum + one * 2, 0) + gap * (logs.length - 1)
  const centres = logs.map(
    (radius, index) =>
      -width / 2 +
      logs.slice(0, index).reduce((sum: number, one) => sum + one * 2 + gap, 0) +
      radius,
  )
  const thickest = Math.max(...logs)
  const under = deck - thickest * 2

  // 原木：兩端與每一座石堆之間一段，接頭留一道縫；石堆在兩岸之間的水面上平均排，水面窄時一座也沒有
  const { piers } = baysOf(length, cairn.every)
  const ends = [0, ...piers, length]
  const timbers = ends.slice(1).flatMap((to, index) => {
    const from = (ends[index] ?? 0) + (index > 0 ? gap / 2 : 0)
    const stop = to - (index < ends.length - 2 ? gap / 2 : 0)
    return logs.map((radius, which) =>
      lyingOf(
        tools,
        radius,
        stop - from,
        colors.deck,
        [(from + stop) / 2, deck - radius, centres[which] ?? 0],
        'x',
        sides,
      ),
    )
  })

  // 截面：橋的兩端每一根原木一片，比原木細一點，一半露在外面
  const faces = [0, length].flatMap((along) =>
    logs.map((radius, which) =>
      lyingOf(
        tools,
        radius * 0.8,
        end,
        colors.ornament,
        [along, deck - radius, centres[which] ?? 0],
        'x',
        sides,
      ),
    ),
  )

  // 藤繩的一圈：繞著整排原木的超橢圓，橫過橋的半寬是整排的一半加 pad，上下的半高是最粗的半徑加 pad，畫在 x = 0 的平面，頭尾相接
  const loop = Array.from({ length: lash.points + 1 }, (_, index): [number, number, number] => {
    const angle = (Math.PI * 2 * index) / lash.points
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    return [
      0,
      deck - thickest + (thickest + lash.pad) * Math.sign(sin) * Math.abs(sin) ** lash.round,
      (width / 2 + lash.pad) * Math.sign(cos) * Math.abs(cos) ** lash.round,
    ]
  })

  // 藤繩：兩端之間沿橋每隔一段一道，每一道並排纏幾圈
  const key = `bridge-log-lash:${width.toFixed(3)}:${thickest}:${lash.pad}:${lash.round}:${lash.points}:${lash.thick}`
  const lashings = stepsAlong(length, Math.max(2, Math.round(length / lash.every)))
    .slice(1, -1)
    .flatMap((along) =>
      Array.from({ length: lash.wraps }, (_, wrap) =>
        tools.put(
          tools.tube(key, loop, lash.thick, colors.rope, 6),
          along + (wrap - (lash.wraps - 1) / 2) * lash.spread,
          0,
          0,
        ),
      ),
    )

  // 一塊大石頭：壓扁的球，石堆的四角與頂上用它
  const rockAt = (x: number, y: number, z: number): Mesh => {
    const one = tools.ball(cairn.rock, colors.wall, x, y, z, 1)
    one.scale.y = cairn.squash
    return one
  }

  // 石堆：由水底堆到原木的底，往上收，水面上的四角與頂上的兩側各一塊大石頭，頂上的夾著原木
  const across = width + cairn.out * 2
  const cairns = piers.map((along) =>
    tools.group(
      taperOf(tools, [cairn.long, across], under - foot, cairn.taper, colors.wall, [
        along,
        foot,
        0,
      ]),
      bothSides([along - cairn.long * 0.4, along + cairn.long * 0.4], across * 0.44, (x, z) =>
        rockAt(x, SCENE.water.level, z),
      ),
      [-1, 1].map((sign) => rockAt(along, under, sign * across * cairn.taper * 0.4)),
    ),
  )

  // 立石：兩岸各一塊，一岸在 -z 側、另一岸在 +z 側，往上收的多邊柱沿橋寬、橫過橋壓扁，下段埋進地裡，以底為支點往外傾，腳下一團壓扁的草皮
  const banks: Array<[number, number]> = [
    [shore * stone.at, -1],
    [length - shore * stone.at, 1],
  ]
  const stones = banks.map(([along, sign]) => {
    const z = sign * (width / 2 + stone.gap + stone.deep / 2)
    const rock = tools.put(
      tools.group(
        tools.cylinder(
          (stone.wide / 2) * stone.taper,
          stone.wide / 2,
          stone.tall + stone.sink,
          colors.wall,
          0,
          0,
          0,
          stone.sides,
        ),
      ),
      along,
      deck - stone.sink,
      z,
    )
    rock.scale.z = stone.deep / stone.wide
    rock.rotation.x = sign * stone.lean
    const mound = tools.ball(turf.radius, colors.roof, along, deck, z, 2)
    mound.scale.y = turf.squash
    return tools.group(rock, mound)
  })
  return [timbers, faces, lashings, cairns, stones]
}

/**
 * 達羅毗荼的石柱橋：水裡一列一列粗的花崗石方柱，每一跨很短，每一根柱頂一塊托石，托著橫過橋的石樑，石樑上並排鋪著長石板；橋中間的橋面上一座小柱廳，兩側一排雕花的石柱，方的柱座、八角的柱身、粉紅的方塊與青綠的托木相間，柱頂的石板上一道鵝黃的基座與粉紅的筒形拱頂，兩端的山面一圈青綠的拱飾，屋脊排著金罐；兩岸的岸上、橋的兩側各一頭石象，朝著陸地，額頭一顆金飾，象鼻共用快取的形狀。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 石板、石柱、石象、拱頂與金飾的顏色，青綠、鵝黃與象牙取固定色
 * @returns 沿 x 軸建好的每一個部分
 */
function mandapaBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { deck, shore } = SCENE.bridge
  const { wide } = SCENE.bridge.stone
  const { every, slab, lintel, column, hall, elephant } = SIZES.mandapa
  const foot = SCENE.land.bottom
  const mid = length / 2
  const under = deck - slab.thick

  // 石板：兩端與柱列之間一段一段，每一段依長再分成約 every 長的幾片，橫過橋並排幾片，片與片之間一道縫；柱列在兩岸之間的水面上平均排
  const { piers: rows } = baysOf(length, every)
  const marks = [0, ...rows, length]
  const across = (wide - slab.gap * (slab.count - 1)) / slab.count
  const slabs = marks.slice(1).map((to, index) => {
    const from = marks[index] ?? 0
    const pieces = Math.max(1, Math.round((to - from) / every))
    const piece = (to - from) / pieces
    return Array.from({ length: pieces }, (_, step) =>
      Array.from({ length: slab.count }, (_, which) =>
        tools.box(
          piece - slab.gap,
          slab.thick,
          across,
          colors.deck,
          from + piece * (step + 0.5),
          under,
          -wide / 2 + across / 2 + (across + slab.gap) * which,
        ),
      ),
    )
  })

  // 柱列：橫過橋一排方柱，柱腳一塊方的柱座由水底立到水面上，柱頂一塊沿橋伸出的托石，托著橫過橋的石樑
  const spread = (wide - column.margin * 2) / (column.count - 1)
  const head = under - lintel.tall
  const base = SCENE.water.level + column.base[1]
  const piers = rows.map((along) =>
    tools.group(
      Array.from({ length: column.count }, (_, index) => {
        const z = -wide / 2 + column.margin + spread * index
        return [
          tools.box(column.base[0], base - foot, column.base[0], colors.post, along, foot, z),
          tools.box(
            column.wide,
            head - column.cap[1] - base,
            column.wide,
            colors.post,
            along,
            base,
            z,
          ),
          tools.box(
            column.cap[0],
            column.cap[1],
            column.wide,
            colors.post,
            along,
            head - column.cap[1],
            z,
          ),
        ]
      }),
      tools.box(lintel.long, lintel.tall, wide + lintel.over * 2, colors.post, along, head, 0),
    ),
  )

  // 柱廳的雕花柱：兩側一排，由下往上是方的柱座、八角的柱身、粉紅的方塊、八角的柱身與青綠的托木
  const columnZ = wide / 2 - hall.margin
  const shaft = (hall.tall - hall.base[1] - hall.block[1] - hall.capital[1]) / 2
  const columns = bothSides(
    [mid - hall.long / 2, mid, mid + hall.long / 2],
    columnZ,
    (along, z) => {
      const block = deck + hall.base[1] + shaft
      return tools.group(
        tools.box(hall.base[0], hall.base[1], hall.base[0], colors.post, along, deck, z),
        tools.cylinder(
          hall.shaft,
          hall.shaft,
          shaft,
          colors.post,
          along,
          deck + hall.base[1],
          z,
          8,
        ),
        tools.box(hall.block[0], hall.block[1], hall.block[0], colors.roof, along, block, z),
        tools.cylinder(
          hall.shaft,
          hall.shaft,
          shaft,
          colors.post,
          along,
          block + hall.block[1],
          z,
          8,
        ),
        tools.box(
          hall.capital[0],
          hall.capital[1],
          hall.capital[2],
          tools.colors.teal,
          along,
          deck + hall.tall - hall.capital[1],
          z,
        ),
      )
    },
  )

  // 柱廳的頂：柱頂兩側各一道石樑，上面一片伸出的石板，石板上一道鵝黃的基座，基座上半露的粉紅筒形拱頂
  const roof = deck + hall.tall + hall.beam
  const attic = roof + hall.roof[1]
  const ridge = attic + hall.attic[0]
  const cover = [
    [-1, 1].map((sign) =>
      tools.box(
        hall.long + hall.capital[0],
        hall.beam,
        hall.capital[2],
        colors.post,
        mid,
        deck + hall.tall,
        sign * columnZ,
      ),
    ),
    tools.box(
      hall.long + hall.roof[0] * 2,
      hall.roof[1],
      columnZ * 2 + hall.capital[2] + hall.roof[2] * 2,
      colors.wall,
      mid,
      roof,
      0,
    ),
    tools.box(hall.long, hall.attic[0], hall.attic[1], tools.colors.amber, mid, attic, 0),
    lyingOf(tools, hall.vault, hall.long, colors.roof, [mid, ridge, 0], 'x', 20),
  ]

  // 拱飾與金罐：拱頂兩端的山面各一圈青綠的圓盤，屋脊上排幾個金罐，罐頂一個尖
  const crests = [
    [-1, 1].map((sign) =>
      lyingOf(
        tools,
        hall.vault * hall.kudu[0],
        hall.kudu[1],
        tools.colors.teal,
        [mid + (sign * hall.long) / 2, ridge, 0],
        'x',
        20,
      ),
    ),
    [-1, 0, 1].map((step) => {
      const x = mid + step * hall.long * hall.pot[2]
      const y = ridge + hall.vault + hall.pot[0] * 0.7
      return tools.group(
        tools.ball(hall.pot[0], colors.ornament, x, y, 0, 2),
        tools.cylinder(
          0,
          hall.pot[0] * 0.45,
          hall.pot[1],
          colors.ornament,
          x,
          y + hall.pot[0] * 0.6,
          0,
          8,
        ),
      )
    }),
  ]

  // 一頭石象：台座上粗腿撐著壓扁的身體，頭在 +x 那一端，兩側一片耳朵，象鼻往下捲到台座，前面一對象牙，額頭一顆金飾；建在原點朝 +x，台座的底在 y = 0
  const [legRadius, legTall, legX, legZ] = elephant.leg
  const stand = elephant.plinth[1]
  const middle = stand + legTall + elephant.body[1] * 0.7
  const headX = elephant.body[0] * 0.95
  const headY = middle + elephant.body[1] * 0.35
  const trunkKey = `bridge-mandapa-trunk:${elephant.body.join(':')}:${elephant.leg.join(':')}:${elephant.head}:${elephant.trunk}:${stand}`
  const elephantOf = (): Group => {
    const body = tools.ball(1, colors.wall, 0, middle, 0, 2)
    body.scale.set(...elephant.body)
    return tools.group(
      tools.box(...elephant.plinth, colors.post),
      body,
      bothSides([-legX, legX], legZ, (x, z) =>
        tools.cylinder(
          legRadius,
          legRadius * 1.1,
          legTall + elephant.body[1] * 0.3,
          colors.wall,
          x,
          stand,
          z,
          10,
        ),
      ),
      tools.ball(elephant.head, colors.wall, headX, headY, 0, 2),
      [-1, 1].map((side) => {
        const tusk = tools.cylinder(
          0,
          elephant.tusk[0],
          elephant.tusk[1],
          tools.colors.wall,
          headX + elephant.head * 0.75,
          headY - elephant.head * 0.85,
          side * elephant.head * 0.35,
          8,
        )
        tusk.rotation.z = -1.1
        return tools.group(
          tools.box(
            ...elephant.ear,
            colors.wall,
            headX - elephant.head * 0.3,
            headY - elephant.ear[1] * 0.55,
            side * (elephant.head * 0.75 + elephant.ear[2] / 2),
          ),
          tusk,
        )
      }),
      tools.tube(
        trunkKey,
        [
          [headX + elephant.head * 0.6, headY - elephant.head * 0.2, 0],
          [headX + elephant.head * 1.05, headY - elephant.head * 0.9, 0],
          [headX + elephant.head * 1.15, stand + legTall * 0.6, 0],
          [headX + elephant.head * 0.85, stand + elephant.trunk, 0],
        ],
        elephant.trunk,
        colors.wall,
        8,
      ),
      tools.ball(
        elephant.crown,
        colors.ornament,
        headX + elephant.head * 0.55,
        headY + elephant.head * 0.65,
        0,
        1,
      ),
    )
  }

  // 石象：兩岸的岸上、橋的兩側各一頭，朝著陸地
  const elephants = bothSides(
    [shore * elephant.at, length - shore * elephant.at],
    wide / 2 + elephant.gap + elephant.plinth[2] / 2,
    (along, z) => {
      const one = tools.put(elephantOf(), along, deck, z)
      one.rotation.y = along < mid ? Math.PI : 0
      return one
    },
  )
  return [slabs, piers, columns, cover, crests, elephants]
}

/**
 * 薩赫勒的浮橋：一排獨木舟橫著並排浮在水面，船舷上兩側各一根縱梁，上面鋪一片一片的木板；兩岸的木板順著斜坡由岸上下到頭一艘獨木舟，獨木舟的兩頭翹起，船艙露出深色的裡面，每隔幾艘一艘的兩頭各一根錨繩沒入水裡；兩側的欄杆柱立在船舷上，扶手的繩由兩岸繫船柱的頂經過每一根欄杆柱的頂，柱與柱之間垂下，繫船柱頂上一顆白色的鴕鳥蛋；扶手的繩是一次性的形狀，釋放時一併釋放。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 木板、獨木舟與木柱、繩與鴕鳥蛋的顏色，船艙的深色取固定色
 * @returns 沿 x 軸建好的每一個部分
 */
function pontoonBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { deck } = SCENE.bridge
  const { wide, float, ramp, plank, stringer, canoe, hollow, anchor, rail, mooring } = SIZES.pontoon
  const level = SCENE.water.level
  const floor = level + float
  const gunwale = level + canoe.above
  const { walk, bends } = dipOf(length, floor, ramp)
  const [top, low] = bends

  // 獨木舟的位置：由一側的坡底排到另一側的坡底，頭尾各一艘承著斜坡，間距約 every
  const count = Math.max(1, Math.round(Math.abs(length - low * 2) / canoe.every))
  const boats = stepsAlong(length - low * 2, count)
    .map((along) => low + along)
    .sort((one, other) => one - other)

  // 船舷在一個位置的高：中段平直，離船頭 tip 之內往上翹，u 是離船中多遠
  const half = canoe.long / 2
  const rimAt = (u: number): number =>
    canoe.rise * (Math.max(Math.abs(u) - (half - canoe.tip), 0) / canoe.tip) ** 2

  // 獨木舟的側面：上緣是船舷，由一頭走到另一頭，下緣是往下的弧走回來，在船頭和上緣相接，舷在 v = 0；船艙是船舷上一道薄的深色帶，兩頭各留 hollow.long
  const hullAt = stepsAlong(canoe.long, canoe.steps).map((at) => at - half)
  const side: Array<[number, number]> = [
    ...hullAt.map((u): [number, number] => [u, rimAt(u)]),
    ...[...hullAt]
      .reverse()
      .slice(1, -1)
      .map((u): [number, number] => [
        u,
        canoe.rise * (u / half) ** 4 - canoe.depth * (1 - (u / half) ** 2),
      ]),
  ]
  const pitAt = stepsAlong(canoe.long - hollow.long * 2, canoe.steps).map(
    (at) => at - half + hollow.long,
  )
  const pit: Array<[number, number]> = [
    ...pitAt.map((u): [number, number] => [u, rimAt(u) + hollow.lift]),
    ...[...pitAt]
      .reverse()
      .map((u): [number, number] => [u, rimAt(u) + hollow.lift - hollow.thick]),
  ]

  // 獨木舟：側面沿船寬擠出，轉四分之一圈讓船身橫過橋，船舷在 gunwale
  const hullKey = `bridge-pontoon-hull:${canoe.long}:${canoe.beam}:${canoe.depth}:${canoe.rise}:${canoe.tip}:${canoe.steps}`
  const pitKey = `bridge-pontoon-pit:${canoe.long}:${canoe.beam}:${canoe.rise}:${canoe.tip}:${canoe.steps}:${hollow.inset}:${hollow.long}:${hollow.lift}:${hollow.thick}`
  const canoes = boats.map((along) => {
    const one = tools.group(
      tools.profile(hullKey, side, canoe.beam, canoe.rise, colors.post),
      tools.profile(pitKey, pit, canoe.beam - hollow.inset * 2, hollow.thick, tools.colors.ink),
    )
    one.rotation.y = Math.PI / 2
    return tools.put(one, along, gunwale, 0)
  })

  // 縱梁：水面上的一段由頭一艘架到最後一艘，兩側各一根架在船舷上；兩岸的斜坡上各一對斜的，由坡頂接到坡底
  const beamY = floor - plank.thick - stringer.tall
  const stringerZ = wide / 2 - stringer.inset
  const [first = low, last = length - low] = [boats[0], boats.at(-1)]
  const slopes: Array<[number, number]> = [
    [top, low],
    [length - top, length - low],
  ]
  const stringers = [
    [-1, 1].map((sign) =>
      tools.bar(
        last - first + canoe.beam,
        stringer.tall,
        stringer.wide,
        colors.post,
        (first + last) / 2,
        beamY,
        sign * stringerZ,
      ),
    ),
    slopes.flatMap(([from, to]) =>
      [-1, 1].map((sign) =>
        tools.strut(
          [from, deck - plank.thick - stringer.tall / 2, sign * stringerZ],
          [to, beamY + stringer.tall / 2, sign * stringerZ],
          stringer.wide,
          colors.post,
        ),
      ),
    ),
  ]

  // 錨繩：每隔幾艘一艘，兩頭的船頭各一根斜斜沒入水裡
  const anchors = boats
    .filter((_, index) => index % anchor.every === 0)
    .flatMap((along) =>
      [-1, 1].map((sign) =>
        tools.strut(
          [along, gunwale + canoe.rise * 0.8, sign * (half - canoe.tip * 0.1)],
          [along, level - anchor.down, sign * (half + anchor.out)],
          anchor.width,
          colors.rope,
        ),
      ),
    )

  // 欄杆柱：每隔幾艘一艘與最後一艘，船舷上兩側各一根細木樁穿過橋面
  const railZ = wide / 2 - rail.post
  const stanchions = boats.filter(
    (_, index) => index % rail.every === 0 || index === boats.length - 1,
  )
  const posts = bothSides(stanchions, railZ, (along, z) =>
    tools.cylinder(
      rail.post,
      rail.post,
      floor + rail.tall - gunwale,
      colors.post,
      along,
      gunwale,
      z,
      6,
    ),
  )

  // 繫船柱：兩岸的岸上、橋的兩側各一根，立在坡頂外，頂上一顆拉高的白色鴕鳥蛋
  const moor = top - mooring.back
  const moorZ = wide / 2 + mooring.radius
  const moorings = bothSides([moor, length - moor], moorZ, (along, z) => {
    const egg = tools.ball(
      mooring.egg,
      colors.ornament,
      along,
      deck + mooring.tall + mooring.egg * mooring.stretch * 0.8,
      z,
      2,
    )
    egg.scale.y = mooring.stretch
    return tools.group(
      tools.cylinder(
        mooring.radius,
        mooring.radius * 1.15,
        mooring.tall,
        colors.post,
        along,
        deck,
        z,
        8,
      ),
      egg,
    )
  })

  // 扶手的繩：兩側各一條，由繫船柱的頂下到每一根欄杆柱的頂，再上到另一岸的繫船柱，相鄰兩根柱的中點垂下 sag
  const stops: Array<[number, number, number]> = [
    [moor, deck + mooring.tall * 0.85, moorZ],
    ...stanchions.map((along): [number, number, number] => [along, floor + rail.tall, railZ]),
    [length - moor, deck + mooring.tall * 0.85, moorZ],
  ]
  const ropes = [-1, 1].map((sign) =>
    tools.tube(
      undefined,
      stops.flatMap(([x, y, z], index): Array<[number, number, number]> => {
        const next = stops[index + 1]
        const here: [number, number, number] = [x, y, sign * z]
        if (!next) return [here]
        return [here, [(x + next[0]) / 2, (y + next[1]) / 2 - rail.sag, (sign * (z + next[2])) / 2]]
      }),
      rail.rope,
      colors.rope,
      5,
    ),
  )
  return [
    slatsOf(
      tools,
      walk,
      length,
      Math.max(2, Math.round(length / plank.pitch)),
      [plank.pitch - plank.gap, plank.thick, wide],
      colors.deck,
    ),
    stringers,
    canoes,
    anchors,
    posts,
    moorings,
    ropes,
  ]
}

/**
 * 阿茲特克的湖上堤道：兩岸由陸地順著坡下到水面，水面上一段低的石堤貼著水面，下段兩側各寬出一階，堤頂兩側一道白灰泥的路緣；堤上幾個缺口，缺口上橫過橋並排幾根可以抽起的木樑；兩側的木欄連過整座堤道，堤邊每隔一段插一根羽毛旗，竿頂一束青綠與金色的羽毛，竿旁一面朱紅的旗，旗心一面金盤；堤身與路緣是一次性的形狀，釋放時一併釋放。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 石堤、木欄、木樑、路緣、旗與金飾的顏色，羽毛的青綠取固定色
 * @returns 沿 x 軸建好的每一個部分
 */
function causewayBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { wide, low, ramp, skirt, cut, beam, curb, fence, banner } = SIZES.causeway
  const foot = SCENE.land.bottom
  const floor = SCENE.water.level + low
  const { walk, bends } = dipOf(length, floor, ramp)
  const [, bottom] = bends

  // 缺口：堤頂貼近水面的一段上平均排，水面窄時一個置中
  const reach = Math.max(length - bottom * 2, cut.every)
  const count = Math.max(1, Math.round(reach / cut.every))
  const cuts = Array.from(
    { length: count },
    (_, index) => (length - reach) / 2 + (reach * (index + 0.5)) / count,
  )
  const clear = (along: number): boolean =>
    cuts.every((at) => Math.abs(at - along) > cut.long / 2 + fence.post * 2)

  // 堤的每一段：兩端與缺口之間，每一段的兩端沿橋的位置
  const edges = [
    0,
    ...cuts.flatMap((along) => [along - cut.long / 2, along + cut.long / 2]),
    length,
  ]
  const pieces = Array.from({ length: cuts.length + 1 }, (_, index): [number, number] => [
    edges[index * 2] ?? 0,
    edges[index * 2 + 1] ?? length,
  ])

  // 一段堤的側面：上緣順著堤頂、高出堤頂 lift，下緣在 bottomAt，沿橋約每隔 1 取一點
  const sideOf = (
    from: number,
    to: number,
    lift: number,
    bottomAt: (along: number) => number,
  ): Array<[number, number]> => {
    const steps = stepsAlong(to - from, Math.max(1, Math.ceil(to - from))).map((at) => from + at)
    return [
      ...steps.map((along): [number, number] => [along, walk.topAt(along) + lift]),
      ...[...steps].reverse().map((along): [number, number] => [along, bottomAt(along)]),
    ]
  }

  // 堤身：每一段由水底砌到堤頂，下段在堤頂下 drop 的地方兩側各寬出一階，堤頂兩側一道白灰泥的路緣
  const dikes = pieces.map(([from, to]) =>
    tools.group(
      tools.profile(
        undefined,
        sideOf(from, to, 0, () => foot),
        wide,
        1,
        colors.deck,
      ),
      tools.profile(
        undefined,
        sideOf(from, to, -skirt.drop, () => foot),
        wide + skirt.out * 2,
        skirt.out,
        colors.deck,
      ),
      [-1, 1].map((sign) =>
        tools.put(
          tools.profile(
            undefined,
            sideOf(from, to, curb.tall, (along) => walk.topAt(along)),
            curb.wide,
            curb.tall,
            colors.wall,
          ),
          0,
          0,
          sign * (wide / 2 - curb.wide / 2),
        ),
      ),
    ),
  )

  // 木樑：每一個缺口上橫過橋並排幾根，兩端架進堤身，頂比堤頂略低
  const span = (wide - beam.gap * (beam.count - 1)) / beam.count
  const beams = cuts.map((along) =>
    Array.from({ length: beam.count }, (_, index) =>
      tools.box(
        cut.long + cut.bear * 2,
        beam.tall,
        span,
        colors.rope,
        along,
        floor - beam.sink - beam.tall,
        -wide / 2 + span / 2 + (span + beam.gap) * index,
      ),
    ),
  )

  // 木欄：兩側每隔一段一根木柱，順著堤頂，柱頂與柱腰各一道橫木，連過缺口
  const fenceZ = wide / 2 - curb.wide - fence.inset
  const posts = bothSides(
    stepsAlong(length, Math.max(2, Math.round(length / fence.every))),
    fenceZ,
    (along, z) =>
      tools.box(fence.post, fence.tall, fence.post, colors.post, along, walk.topAt(along), z),
  )
  const rails = [-1, 1].flatMap((sign) =>
    [fence.tall, fence.mid].map((lift) =>
      bandOf(
        tools,
        length,
        walk,
        { lift, tall: fence.rail, depth: fence.rail, shift: sign * fenceZ },
        colors.post,
      ),
    ),
  )

  // 羽毛旗：沿堤每隔一段一根，避開缺口，兩側輪流，竿穿過路緣插進堤身，竿頂一束扇開的羽毛，竿旁一面朱紅的旗，旗心一面金盤
  const plumes = [tools.colors.teal, tools.colors.leaf1, colors.ornament]
  const poleZ = wide / 2 - curb.wide / 2
  const flagX = banner.flag[0] / 2 + banner.pole
  const flags = stepsAlong(length, Math.max(2, Math.round(length / banner.every)))
    .slice(1, -1)
    .filter(clear)
    .map((along, index) => {
      const z = (index % 2 === 0 ? 1 : -1) * poleZ
      const head = walk.topAt(along) + banner.tall
      const middle = head - banner.drop - banner.flag[1] / 2
      return tools.group(
        tools.cylinder(
          banner.pole,
          banner.pole,
          banner.tall + banner.sink,
          colors.post,
          along,
          head - banner.tall - banner.sink,
          z,
          6,
        ),
        tools.box(...banner.flag, colors.roof, along + flagX, middle - banner.flag[1] / 2, z),
        lyingOf(
          tools,
          banner.disc,
          banner.flag[2] * 3,
          colors.ornament,
          [along + flagX, middle, z],
          'z',
        ),
        Array.from({ length: banner.plume.count }, (_, feather) => {
          const one = tools.group(
            tools.cylinder(
              0,
              banner.plume.radius,
              banner.plume.long,
              plumes[feather % plumes.length] ?? colors.ornament,
              0,
              0,
              0,
              6,
            ),
          )
          one.rotation.z = (feather - (banner.plume.count - 1) / 2) * banner.plume.fan
          return tools.put(one, along, head, z)
        }),
      )
    })
  return [dikes, beams, posts, rails, flags]
}

/**
 * 徽派的碇步橋：兩岸的岸上一片石砌的平台，由平台一階一階的石階下到水面，石階之間的水面上兩排方的碇石橫過水面，高的一排在 -z 側，低的一排在 +z 側，錯開半個間距排在高的之間，一高一低交錯；石階頂的兩側各一座抱鼓石；石階共用快取的形狀。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 石階、碇石與鼓座、鼓面的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function dingbuBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { deck } = SCENE.bridge
  const { ramp, stair, stone, drum } = SIZES.dingbu
  const foot = SCENE.land.bottom
  const level = SCENE.water.level
  const mid = length / 2
  const [high, low] = [level + stone.high, level + stone.low]

  // 石階的頂與底沿橋的位置：照 dipOf 的坡，橋太短時不過橋的中間
  const { bends } = dipOf(length, high, ramp)
  const lower = Math.min(bends[1], mid)
  const upper = Math.min(bends[0], lower - stair.rise)

  // 石階的側面：岸上的平台在 deck，由 upper 起一階一階往下到 lower，最下一階和高的碇石一樣高，底在水底；由岸邊的底往右，沿著石階走回平台
  const steps = Math.max(1, Math.round((deck - high) / stair.rise))
  const [rise, tread] = [(deck - high) / steps, (lower - upper) / steps]
  const outline: Array<[number, number]> = [
    [0, foot],
    [lower, foot],
    [lower, high],
    ...Array.from({ length: steps }, (_, index): Array<[number, number]> => [
      [lower - tread * (index + 1), high + rise * index],
      [lower - tread * (index + 1), high + rise * (index + 1)],
    ]).flat(),
    [0, deck],
  ]

  // 石階：左岸的照輪廓，右岸的轉半圈接到另一端
  const key = `bridge-dingbu-stair:${upper.toFixed(3)}:${lower.toFixed(3)}:${steps}:${stair.wide}`
  const right = tools.put(tools.profile(key, outline, stair.wide, rise, colors.deck), length, 0, 0)
  right.rotation.y = Math.PI
  const stairs = [tools.profile(key, outline, stair.wide, rise, colors.deck), right]

  // 碇石：兩座石階之間，高的一排由一側排到另一側，水面窄時一塊置中；低的一排排在相鄰兩塊高的之間
  const first = lower + stone.room + stone.size / 2
  const reach = length - first * 2
  const count = reach > 0 ? Math.max(1, Math.round(reach / stone.pitch)) : 0
  const highs = count ? stepsAlong(reach, count).map((at) => first + at) : [mid]
  const lows = highs.slice(1).map((along, index) => (along + (highs[index] ?? along)) / 2)
  const rowZ = (stone.size + stone.gap) / 2
  const blocks = [
    highs.map((along) =>
      tools.box(stone.size, high - foot, stone.size, colors.deck, along, foot, -rowZ),
    ),
    lows.map((along) =>
      tools.box(stone.size, low - foot, stone.size, colors.deck, along, foot, rowZ),
    ),
  ]

  // 抱鼓石：石階頂的平台上、石階的兩側各一座，方座上立著一面圓鼓，鼓面朝著橋的兩側
  const drums = bothSides(
    [upper - drum.long / 2, length - upper + drum.long / 2],
    stair.wide / 2 - drum.wide / 2,
    (along, z) =>
      tools.group(
        tools.box(drum.long, drum.base, drum.wide, colors.deck, along, deck, z),
        lyingOf(
          tools,
          drum.radius,
          drum.wide * 0.9,
          colors.ornament,
          [along, deck + drum.base + drum.radius, z],
          'z',
          20,
        ),
      ),
  )
  return [stairs, blocks, drums]
}

/**
 * 韓屋的錦川橋：略為拱起的石橋身，水面上並排一對半圓的虹霓拱，拱外一圈深色的拱圈，兩拱之間的橋墩上方兩面各刻一張鬼面，圓的面板上白眼黑瞳、斜的濃眉、圓鼻、咧開的黑嘴與一對白牙，頂上一對短角；兩側的石欄是八角的望柱、柱頂的蓮苞、下面的地栿、上面的扶手與中間的托柱；兩端的岸上、橋的兩側各一隻蹲著的石獸朝著陸地，中間的橋墩兩面各一座由水底立起的台，台上一隻石獸朝外。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 石橋身、石欄與石獸、拱圈、鬼面的顏色，眼、牙與瞳取固定色
 * @returns 沿 x 軸建好的每一個部分
 */
function geumcheonBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { shore } = SCENE.bridge
  const { wide, pier, crown } = SCENE.bridge.stone
  const { rise, least, most, smallest, ring, face, rail, beast } = SIZES.geumcheon
  const level = SCENE.water.level
  const foot = SCENE.land.bottom
  const mid = length / 2
  const water = Math.max(length - shore * 2, 0)
  const hump = archOf(length, Math.min(Math.max(water * rise, least), most))

  // 拱：水面扣掉中間的橋墩分給並排的一對半圓拱，半徑至多是拱頂到水面的高，拱外一圈拱圈
  const radius = Math.max(Math.min((water - pier) / 4, hump.topAt(mid) - crown - level), smallest)
  const arches = [-1, 1].map((sign) => {
    const centre = mid + sign * (pier / 2 + radius)
    return archPathOf('round', centre - radius, centre + radius, hump.topAt(centre) - crown)
  })
  const rings = arches
    .filter(isCircle)
    .map((arch) => ringOf(tools, arch, ring.thick, wide + ring.out * 2, colors.ornament))

  // 鬼面的大小與高：面板的半徑取兩拱之間放得下的，中心在拱腳上方 at 倍的拱半徑，頂離橋面至少 room
  const spring = arches.find(isCircle)?.centre[1] ?? level
  const size = Math.min(face.most, (pier + radius * 0.6) * 0.42)
  const y = Math.min(spring + radius * face.at, hump.topAt(mid) - size - face.room)

  // 鬼面：兩面各一張，面板一半嵌進橋身，五官貼在面板前面
  const faces = [-1, 1].map((sign) => {
    const front = sign * (wide / 2 + face.thick)
    return tools.group(
      lyingOf(
        tools,
        size,
        face.thick,
        colors.roof,
        [mid, y, sign * (wide / 2 + face.thick / 2)],
        'z',
        24,
      ),
      [-1, 1].map((side) => {
        const eyeX = mid + side * size * 0.38
        const eyeY = y + size * 0.15
        const brow = tools.box(
          size * face.brow[0],
          size * face.brow[1],
          face.thick / 2,
          tools.colors.ink,
          eyeX,
          eyeY + size * face.eye * 1.3,
          front,
        )
        brow.rotation.z = side * face.brow[2]
        const horn = tools.cylinder(
          0,
          size * face.horn[0],
          size * face.horn[1],
          colors.roof,
          mid + side * size * 0.5,
          y + size * 0.78,
          sign * (wide / 2 + face.thick / 2),
          8,
        )
        horn.rotation.z = -side * face.horn[2]
        return [
          tools.ball(size * face.eye, tools.colors.wall, eyeX, eyeY, front, 1),
          tools.ball(
            size * face.pupil,
            tools.colors.ink,
            eyeX,
            eyeY,
            front + sign * size * face.eye * 0.8,
            1,
          ),
          brow,
          horn,
          tools.cylinder(
            size * face.fang[0],
            0,
            size * face.fang[1],
            tools.colors.wall,
            mid + side * size * 0.28,
            y - size * 0.5 - size * face.fang[1],
            front,
            6,
          ),
        ]
      }),
      tools.ball(size * face.nose, colors.roof, mid, y - size * 0.1, front, 1),
      tools.box(
        size * face.mouth[0],
        size * face.mouth[1],
        face.thick / 2,
        tools.colors.ink,
        mid,
        y - size * 0.5,
        front,
      ),
    )
  })

  // 石欄：兩側每隔一段一根八角的望柱，柱頂一顆蓮苞，柱與柱之間下面一道地栿、上面一道扶手，中間一根短的托柱撐著扶手
  const sideZ = wide / 2 - rail.post / 2
  const stops = stepsAlong(length, Math.max(2, Math.round(length / rail.every)))
  const posts = bothSides(stops, sideZ, (along, z) =>
    tools.group(
      tools.cylinder(
        rail.post / 2,
        rail.post / 2,
        rail.tall,
        colors.post,
        along,
        hump.topAt(along),
        z,
        8,
      ),
      tools.ball(
        rail.bud,
        colors.post,
        along,
        hump.topAt(along) + rail.tall + rail.bud * 0.6,
        z,
        1,
      ),
    ),
  )
  const bands = [-1, 1].flatMap((sign) => [
    bandOf(
      tools,
      length,
      hump,
      { lift: rail.base[1], tall: rail.base[1], depth: rail.base[0], shift: sign * sideZ },
      colors.post,
    ),
    bandOf(
      tools,
      length,
      hump,
      { lift: rail.top[1], tall: rail.top[0], depth: rail.top[0], shift: sign * sideZ },
      colors.post,
    ),
  ])
  const struts = bothSides(
    stops.slice(1).map((along, index) => (along + (stops[index] ?? along)) / 2),
    sideZ,
    (along, z) =>
      tools.box(
        rail.strut,
        rail.top[1] - rail.top[0] - rail.base[1],
        rail.strut,
        colors.post,
        along,
        hump.topAt(along) + rail.base[1],
        z,
      ),
  )

  // 一隻石獸：台座上蹲著，前腿立直，身體往後壓低，昂起的頭在 +x 那一端，頭後一圈鬃毛，頭頂一對短耳，一對黑眼；建在原點朝 +x，台座的底在 y = 0
  const stand = beast.plinth[1]
  const headX = beast.body[0] * 0.55
  const headY = stand + beast.leg[1] + beast.head * 0.9
  const beastOf = (): Group => {
    const body = tools.ball(1, colors.post, -beast.body[0] * 0.25, stand + beast.body[1], 0, 2)
    body.scale.set(...beast.body)
    return tools.group(
      tools.box(...beast.plinth, colors.post),
      body,
      [-1, 1].map((side) => [
        tools.cylinder(
          beast.leg[0],
          beast.leg[0] * 1.2,
          beast.leg[1],
          colors.post,
          beast.body[0] * 0.6,
          stand,
          side * beast.plinth[2] * 0.22,
          8,
        ),
        tools.cylinder(
          0,
          beast.ear[0],
          beast.ear[1],
          colors.post,
          headX - beast.head * 0.2,
          headY + beast.head * 0.7,
          side * beast.head * 0.45,
          6,
        ),
        tools.ball(
          beast.head * 0.14,
          tools.colors.ink,
          headX + beast.head * 0.82,
          headY + beast.head * 0.2,
          side * beast.head * 0.35,
          1,
        ),
        tools.ball(
          beast.mane,
          colors.post,
          headX - beast.head * 0.55,
          headY - beast.head * 0.2,
          side * beast.head * 0.55,
          1,
        ),
      ]),
      tools.ball(beast.head, colors.post, headX, headY, 0, 2),
      tools.ball(beast.mane, colors.post, headX - beast.head * 0.7, headY + beast.head * 0.3, 0, 1),
    )
  }

  // 石獸：兩端的岸上、橋的兩側各一隻，朝著陸地；中間的橋墩兩面各一座由水底立起的台，台上一隻朝外
  const heads = bothSides(
    [shore * beast.at, length - shore * beast.at],
    wide / 2 + beast.gap + beast.plinth[2] / 2,
    (along, z) => {
      const one = tools.put(beastOf(), along, hump.topAt(along), z)
      one.rotation.y = along < mid ? Math.PI : 0
      return one
    },
  )
  const seat = level + beast.above
  const guards = [-1, 1].map((sign) => {
    const z = sign * (wide / 2 + beast.gap + beast.plinth[0] / 2)
    const one = tools.put(beastOf(), mid, seat, z)
    one.rotation.y = (-sign * Math.PI) / 2
    return tools.group(
      tools.box(
        beast.plinth[2] + beast.gap * 2,
        seat - foot,
        beast.plinth[0] + beast.gap * 2,
        colors.deck,
        mid,
        foot,
        z,
      ),
      one,
    )
  })
  return [
    viaductOf(tools, length, hump, arches, colors.deck),
    rings,
    faces,
    posts,
    bands,
    struts,
    heads,
    guards,
  ]
}

/**
 * 印加的草繩吊橋：兩岸各一座石砌的橋台，往上微收，頂上退進一階；橋底幾根粗的草繩並排，由一座橋台後緣的石樑垂到另一座，上面鋪一層草蓆，兩側各一根扶手的草繩由橋台前緣的石柱垂到另一座，往外斜出，扶手與最外的草繩之間以細繩上下來回編成 V 形的網；草繩、草蓆與網是一次性的形狀，釋放時一併釋放。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 草蓆、石柱與石樑、草繩、橋台的顏色
 * @returns 沿 x 軸建好的每一個部分
 */
function qeswachakaBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { deck, shore } = SCENE.bridge
  const { sag, most, points, floor, mat, rail, net, abutment, post, anchor } = SIZES.qeswachaka
  const foot = SCENE.land.bottom
  const mid = length / 2

  // 橋台：兩岸各一座，頂面的前緣是草繩懸空的起點，橋太短時前緣收到橋長的 reach 倍
  const crest = (abutment.long * abutment.taper) / 2 - abutment.inset
  const left = Math.min(shore * abutment.at + crest, length * abutment.reach)
  const right = length - left
  const span = right - left
  const dip = Math.min(span * sag, most)

  // 草繩在一個位置垂下多少：兩座橋台的前緣之間是拋物線，最低處在中間，橋台上是 0
  const dropAt = (along: number): number =>
    along <= left || along >= right ? 0 : dip * (1 - ((along - mid) / (span / 2)) ** 2)

  // 沿橋取的點：由一座橋台後緣的石樑到另一座，兩座橋台的前緣一定在點裡
  const back = left - crest * 2 + anchor.back
  const xs = [
    ...new Set([...stepsAlong(length - back * 2, points).map((at) => back + at), left, right]),
  ].sort((one, other) => one - other)

  // 橋底的草繩：橫過橋並排，托著草蓆，頂比草蓆低一個蓆的厚
  const depth = floor.radius * 2 + mat.thick
  const spread = floor.wide / (floor.count - 1)
  const ropes = Array.from({ length: floor.count }, (_, index) =>
    tools.tube(
      undefined,
      xs.map((x): [number, number, number] => [
        x,
        deck - mat.thick - floor.radius - dropAt(x),
        -floor.wide / 2 + spread * index,
      ]),
      floor.radius,
      colors.rope,
      floor.sides,
    ),
  )

  // 草蓆：鋪在草繩上，由一座橋台的石樑到另一座，頂面是橋面
  const walkway = tools.profile(
    undefined,
    [
      ...xs.map((x): [number, number] => [x, deck - dropAt(x)]),
      ...[...xs].reverse().map((x): [number, number] => [x, deck - mat.thick - dropAt(x)]),
    ],
    mat.wide,
    mat.thick,
    colors.deck,
  )

  // 扶手：兩側各一條，由橋台前緣的石柱垂到另一座，比最外的草繩往外 out
  const railZ = floor.wide / 2 + rail.out
  const railXs = [
    left - post.wide / 2,
    ...xs.filter((x) => x > left && x < right),
    right + post.wide / 2,
  ]
  const handrails = [-1, 1].map((sign) =>
    tools.tube(
      undefined,
      railXs.map((x): [number, number, number] => [x, deck + rail.tall - dropAt(x), sign * railZ]),
      rail.radius,
      colors.rope,
      rail.sides,
    ),
  )

  // 網：兩側各一條細繩，在扶手與最外的草繩之間上下來回，每一格一個 V
  const cells = Math.max(2, Math.round(span / net.every))
  const nets = [-1, 1].map((sign) =>
    tools.tube(
      undefined,
      Array.from({ length: cells * 2 + 1 }, (_, index): [number, number, number] => {
        const x = left + (span * index) / (cells * 2)
        return index % 2 === 0
          ? [x, deck + rail.tall - dropAt(x), sign * railZ]
          : [x, deck - mat.thick - dropAt(x), (sign * floor.wide) / 2]
      }),
      net.radius,
      colors.rope,
      4,
    ),
  )

  // 橋台：石砌的方台由水底立起，往上微收，頂上退進一階，頂面比橋面低一層草繩與草蓆；前緣兩側各一根石柱繫著扶手，後緣一根橫躺的石樑繫著橋底的草繩
  const across = floor.wide + abutment.out * 2
  const head = deck - depth
  const abutments = [left - crest, right + crest].map((along) => {
    const face = along < mid ? 1 : -1
    return tools.group(
      taperOf(
        tools,
        [abutment.long, across],
        head - abutment.step - foot,
        abutment.taper,
        colors.wall,
        [along, foot, 0],
      ),
      tools.box(
        crest * 2,
        abutment.step,
        across * abutment.taper - abutment.inset * 2,
        colors.wall,
        along,
        head - abutment.step,
        0,
      ),
      bothSides([along + face * (crest - post.wide / 2)], railZ, (x, z) =>
        tools.box(post.wide, post.tall + depth, post.wide, colors.post, x, head, z),
      ),
      lyingOf(
        tools,
        anchor.radius,
        across * abutment.taper - abutment.inset * 2,
        colors.post,
        [along - face * (crest - anchor.back), head + anchor.radius, 0],
        'z',
      ),
    )
  })
  return [ropes, walkway, handrails, nets, abutments]
}

/**
 * 維多利亞的懸臂桁架橋：平的橋面，兩側的鑄鐵欄杆；水面上至多幾座紅色鋼管的懸臂塔，每一座的塔身由水裡的圓石墩立起，兩側各伸出一臂，上弦由塔頂直線降到臂端，下弦由塔腳順著弧升到臂端，側面是菱形，每一格一根直桿與一根斜桿，塔頂一對金球，塔身在橋面上下各一對交叉的斜撐；相鄰的臂端之間與岸邊到最外的臂端以短的桁架接起，上下弦平行，斜桿上下來回，岸邊的一端兩側各一座圓石墩承著；水面窄時塔少於 most 座；鋼管是一次性的形狀，釋放時一併釋放。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 橋面、鋼管、欄杆與金球的顏色，石墩取固定色
 * @returns 沿 x 軸建好的每一個部分
 */
function cantileverBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { deck, shore } = SCENE.bridge
  const {
    wide,
    thick,
    least,
    most,
    reach,
    arm,
    rise,
    tip,
    footing,
    panel,
    out,
    chord,
    web,
    sides,
    clear,
    brace,
    pier,
    seat,
    finial,
    rail,
  } = SIZES.cantilever
  const foot = SCENE.land.bottom
  const mid = length / 2
  const trussZ = wide / 2 + out
  const low = deck - thick
  const tipTop = deck + tip

  // 塔的位置：兩岸之間的水面依 least 分給至多 most 座，水面窄時一座置中；一臂的長取塔距的 reach 倍，最長 arm
  const water = Math.max(length - shore * 2, least)
  const count = Math.min(Math.max(Math.floor(water / least), 1), most)
  const gap = water / count
  const start = (length - water) / 2
  const towers = Array.from({ length: count }, (_, index) => start + gap * (index + 0.5))
  const span = Math.min(gap * reach, arm)
  const top = deck + span * rise
  const base = SCENE.water.level + footing

  // 一根鋼管：沿著依序的點，兩側的桁架各一根
  const pipeOf = (path: ReadonlyArray<readonly [number, number]>, radius: number): Mesh[] =>
    [-1, 1].map((sign) =>
      tools.tube(
        undefined,
        path.map(([x, y]): [number, number, number] => [x, y, sign * trussZ]),
        radius,
        colors.post,
        sides,
      ),
    )

  // 一臂的上弦與下弦在一個位置的高：u 是離塔心幾成的臂長，上弦直線，下弦在塔腳陡、到臂端平
  const highAt = (u: number): number => top + (tipTop - top) * u
  const lowAt = (u: number): number => base + (low - base) * (1 - (1 - u) ** 2)

  // 懸臂：塔身與兩臂，每一臂的上弦、彎的下弦、每一格一根直桿與一根斜桿，臂端之間的橋面下一根下弦
  const cells = Math.max(2, Math.round(span / panel))
  const nodes = stepsAlong(1, cells)
  const cantilevers = towers.map((centre) =>
    tools.group(
      pipeOf(
        [
          [centre, base],
          [centre, top],
        ],
        chord,
      ),
      [-1, 1].map((sign) => {
        const xAt = (u: number): number => centre + sign * span * u
        return [
          pipeOf(
            [
              [centre, top],
              [xAt(1), tipTop],
            ],
            chord,
          ),
          pipeOf(
            nodes.map((u): [number, number] => [xAt(u), lowAt(u)]),
            chord,
          ),
          nodes.slice(1).map((u, index) => {
            const prior = nodes[index] ?? 0
            return [
              pipeOf(
                [
                  [xAt(u), lowAt(u)],
                  [xAt(u), highAt(u)],
                ],
                web,
              ),
              pipeOf(
                [
                  [xAt(prior), highAt(prior)],
                  [xAt(u), lowAt(u)],
                ],
                web,
              ),
            ]
          }),
        ]
      }),
      pipeOf(
        [
          [centre - span, low],
          [centre + span, low],
        ],
        chord,
      ),
    ),
  )

  // 塔的撐與墩：塔頂與塔腳各一根橫過兩側的方樑，橋面之上與之下各一對交叉的斜撐，塔腳下兩側各一座圓石墩，塔頂兩側各一顆金球
  const frames = towers.map((centre) =>
    tools.group(
      [top - brace * 2, base].map((y) =>
        tools.bar(brace * 2, brace * 2, trussZ * 2, colors.post, centre, y, 0),
      ),
      [-1, 1].map((sign) => [
        tools.strut(
          [centre, deck + clear, -sign * trussZ],
          [centre, top - brace, sign * trussZ],
          brace,
          colors.post,
        ),
        tools.strut(
          [centre, base + brace * 2, -sign * trussZ],
          [centre, low - brace, sign * trussZ],
          brace,
          colors.post,
        ),
      ]),
      bothSides([centre], trussZ, (x, z) => [
        tools.cylinder(
          pier.radius,
          pier.radius * 1.15,
          base - pier.cap - foot,
          tools.colors.rock,
          x,
          foot,
          z,
          16,
        ),
        tools.cylinder(
          pier.radius * 1.2,
          pier.radius * 1.2,
          pier.cap,
          tools.colors.rock,
          x,
          base - pier.cap,
          z,
          16,
        ),
        tools.ball(finial, colors.ornament, x, top + finial * 0.6, z, 1),
      ]),
    ),
  )

  // 吊跨：相鄰的臂端之間與岸邊到最外的臂端，上下弦平行，斜桿上下來回；岸邊的一端兩側各一座圓石墩承著
  const marks = [
    start,
    ...towers.flatMap((centre) => [centre - span, centre + span]),
    length - start,
  ]
  const links = Array.from({ length: count + 1 }, (_, index): [number, number] => [
    marks[index * 2] ?? start,
    marks[index * 2 + 1] ?? start,
  ]).filter(([from, to]) => to - from > web * 4)
  const hung = links.map(([from, to]) => {
    const steps = Math.max(1, Math.round((to - from) / panel))
    const zigzag = Array.from({ length: steps * 2 + 1 }, (_, index): [number, number] => [
      from + ((to - from) * index) / (steps * 2),
      index % 2 === 0 ? low : tipTop,
    ])
    return tools.group(
      pipeOf(
        [
          [from, tipTop],
          [to, tipTop],
        ],
        chord,
      ),
      pipeOf(
        [
          [from, low],
          [to, low],
        ],
        chord,
      ),
      zigzag.slice(1).map((point, index) => pipeOf([zigzag[index] ?? point, point], web)),
    )
  })
  const seats = bothSides([start, length - start], trussZ, (along, z) =>
    tools.cylinder(seat, seat * 1.15, low - foot, tools.colors.rock, along, foot, z, 16),
  )

  // 橋面與兩側的鑄鐵欄杆：每隔一段一根細柱，柱頂一道扶手
  const railZ = wide / 2 - rail.post
  return [
    tools.box(length, thick, wide, colors.deck, mid, low, 0),
    bothSides(stepsAlong(length, Math.max(2, Math.round(length / rail.every))), railZ, (along, z) =>
      tools.bar(rail.post, rail.tall, rail.post, colors.rope, along, deck, z),
    ),
    [-1, 1].map((sign) =>
      tools.bar(
        length,
        rail.bar,
        rail.bar,
        colors.rope,
        mid,
        deck + rail.tall - rail.bar,
        sign * railZ,
      ),
    ),
    cantilevers,
    frames,
    hung,
    seats,
  ]
}

/**
 * 新藝術的斜柱石廊：兩端由陸地爬上坡，坡下是粗石砌的坡堤，水面上一段平的步道板由兩側的拱廊托著，拱廊的牆在柱頭之間一個一個低拱，柱頭下一根一根往外斜撐的柱，粗糙的石塊一塊一塊疊成，兩色相間，每一塊大小與轉角略有不同，柱腳落在水底；步道兩側一道粗石的矮牆，牆頂每隔一段一座碎瓷的花缽，金邊，缽裡一叢龍舌蘭，牆內一排灌木；坡堤是一次性的形狀，釋放時一併釋放。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 步道板與石塊、粗石、花缽、金邊的顏色，粉紅的碎瓷與植物取固定色
 * @returns 沿 x 軸建好的每一個部分
 */
function guellBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { shore } = SCENE.bridge
  const { wide } = SCENE.bridge.stone
  const { lift, ramp, every, slab, tilt, column, arcade, parapet, pot, agave, shrub } = SIZES.guell
  const foot = SCENE.land.bottom
  const mid = length / 2
  const hump = rampOf(length, lift, shore * ramp)

  // 柱的位置：兩岸之間的水面平均分成幾格，格與格的交界與水面的兩端各一對
  const reach = Math.max(length - shore * 2, every)
  const cells = Math.max(1, Math.round(reach / every))
  const stops = stepsAlong(reach, cells).map((at) => (length - reach) / 2 + at)
  const [first = mid, last = mid] = [stops[0], stops.at(-1)]

  // 拱廊的高：頂貼著步道板的底，柱頭在頂下 drop
  const ceiling = hump.topAt(mid) - slab
  const capital = ceiling - arcade.drop
  const wallZ = wide / 2 - arcade.depth / 2

  // 拱廊的側面：上緣是步道板的底，由左上角往右，再由右下角往左，每一格一個低拱，拱腳在相鄰的柱頭
  const outline = new Shape()
  outline.moveTo(first - arcade.head, ceiling)
  outline.lineTo(last + arcade.head, ceiling)
  outline.lineTo(last + arcade.head, capital)
  for (let index = stops.length - 1; index > 0; index -= 1) {
    const from = (stops[index - 1] ?? first) + arcade.head
    const to = (stops[index] ?? last) - arcade.head
    const half = (to - from) / 2
    const rise = Math.min(half, arcade.drop - arcade.crown)
    const radius = (half * half + rise * rise) / (2 * rise)
    const end = Math.atan2(radius - rise, half)
    outline.lineTo(to, capital)
    outline.absarc(from + half, capital + rise - radius, radius, end, Math.PI - end, false)
  }
  outline.lineTo(first - arcade.head, capital)
  outline.closePath()
  const key = `bridge-guell-arcade:${length.toFixed(3)}:${cells}:${ceiling.toFixed(3)}:${arcade.drop}:${arcade.crown}:${arcade.head}:${arcade.depth}`
  const arcades = [-1, 1].map((sign) =>
    tools.put(
      tools.profile(key, outline, arcade.depth, arcade.depth, colors.post),
      0,
      0,
      sign * wallZ,
    ),
  )

  // 坡堤：兩端岸上的一段由水底砌到步道板的底，順著坡往上，接到最外的柱頭
  const bankOf = (from: number, to: number): Mesh =>
    tools.profile(
      undefined,
      [
        ...stepsAlong(to - from, 8).map((at): [number, number] => [
          from + at,
          hump.topAt(from + at) - slab,
        ]),
        [to, foot],
        [from, foot],
      ],
      wide,
      1,
      colors.post,
    )
  const banks = [bankOf(0, first - arcade.head), bankOf(last + arcade.head, length)]

  // 每一塊石頭的大小差：依位置算出 -0.5 到 0.5 之間的一個數，同一個位置每次相同
  const jitter = (seed: number): number => {
    const value = Math.sin(seed * 12.9898) * 43758.5453
    return value - Math.floor(value) - 0.5
  }

  // 斜柱：每一個位置兩側各一根，柱腳在水底，往外斜到拱廊的柱頭，粗糙的石塊一塊一塊疊成，兩色相間，頂上一圈往外張的柱頭；柱立著建好，以柱腳為支點繞 x 軸轉向外側
  const height = capital - foot
  const long = height / Math.cos(tilt)
  const drum = long / column.drums
  const columns = bothSides(stops, wallZ, (along, z) => {
    const sign = Math.sign(z)
    const one = tools.group(
      Array.from({ length: column.drums }, (_, index) => {
        const radius = column.radius * (1 + column.wobble * jitter(along * 7 + z + index))
        const block = tools.cylinder(
          radius,
          radius * 1.06,
          drum * 1.04,
          index % 2 ? colors.deck : colors.post,
          0,
          drum * index,
          0,
          column.sides,
        )
        block.rotation.y = index * 1.7 + along
        return block
      }),
      tools.cylinder(
        column.radius * column.cap,
        column.radius,
        column.flare,
        colors.post,
        0,
        long - column.flare,
        0,
        column.sides,
      ),
    )
    one.rotation.x = sign * tilt
    return tools.put(one, along, foot, z - sign * height * Math.tan(tilt))
  })

  // 花缽：矮牆頂上每隔一段一座，碎瓷的三色輪流，缽口一圈金邊，缽裡一叢龍舌蘭，葉子往四周斜出，中間一片立著
  const parapetZ = wide / 2 - parapet.wide / 2
  const hues = [colors.roof, colors.wall, tools.colors.coral]
  const pots = bothSides(
    stepsAlong(length, Math.max(2, Math.round(length / pot.every))).slice(1, -1),
    parapetZ,
    (along, z) => {
      const rim = hump.topAt(along) + parapet.tall + pot.tall
      const edge = tools.put(tools.ring(pot.radius, pot.rim, colors.ornament), along, rim, z)
      edge.rotation.x = Math.PI / 2
      return tools.group(
        tools.cylinder(
          pot.radius,
          pot.radius * 0.75,
          pot.tall,
          hues[Math.round(along / pot.every) % hues.length] ?? colors.roof,
          along,
          rim - pot.tall,
          z,
          12,
        ),
        edge,
        Array.from({ length: agave.count }, (_, leaf) => {
          const one = tools.group(
            tools.cylinder(
              0,
              agave.radius,
              agave.long,
              leaf % 2 ? tools.colors.leaf1 : tools.colors.leaf2,
              0,
              0,
              0,
              5,
            ),
          )
          one.rotation.set(0, (Math.PI * 2 * leaf) / agave.count, agave.fan, 'YXZ')
          return tools.put(one, along, rim - pot.tall * 0.2, z)
        }),
        tools.cylinder(
          0,
          agave.radius * 1.2,
          agave.long * 1.2,
          tools.colors.leaf2,
          along,
          rim - pot.tall * 0.2,
          z,
          5,
        ),
      )
    },
  )

  // 灌木：矮牆內側每隔一段一團
  const shrubs = bothSides(
    stepsAlong(length, Math.max(2, Math.round(length / shrub.every))).slice(1, -1),
    parapetZ - parapet.wide / 2 - shrub.radius * 0.8,
    (along, z) =>
      tools.ball(
        shrub.radius,
        tools.colors.leaf3,
        along,
        hump.topAt(along) + shrub.radius * 0.5,
        z,
        1,
      ),
  )
  return [
    bandOf(tools, length, hump, { lift: 0, tall: slab, depth: wide }, colors.deck),
    parapetsOf(tools, length, hump, parapet, colors.post),
    arcades,
    banks,
    columns,
    pots,
    shrubs,
  ]
}

/**
 * 包浩斯的細柱平板橋：白色的薄平板由一端架到另一端，板底一層淺灰的薄板退進一點，兩岸之間的水面上橋的中線一排白色的細圓柱撐著；兩側的細鋼管欄杆，細柱之間幾道橫管；兩岸的岸上各一面白色的薄牆，一岸的在 -z 側、另一岸的在 +z 側，朝外的一面由上往下一個紅的方、一個黃的圓與一個藍的三角。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 平板、細柱、欄杆、板底、薄牆與黃圓的顏色，紅與藍取固定色
 * @returns 沿 x 軸建好的每一個部分
 */
function pierslabBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { deck, shore } = SCENE.bridge
  const { wide, thick, soffit, every, column, rail, sign } = SIZES.pierslab
  const foot = SCENE.land.bottom
  const mid = length / 2
  const under = deck - thick - soffit.thick

  // 細柱：兩岸之間的水面上平均排，橋的中線上一根一根，由水底立到板底
  const { piers } = baysOf(length, every)
  const columns = piers.map((along) =>
    tools.cylinder(
      column.radius,
      column.radius,
      under - foot,
      colors.post,
      along,
      foot,
      0,
      column.sides,
    ),
  )

  // 欄杆：兩側每隔一段一根細鋼管柱，柱間幾道橫的細鋼管
  const railZ = wide / 2 - rail.inset
  const railing = [
    bothSides(stepsAlong(length, Math.max(2, Math.round(length / rail.every))), railZ, (along, z) =>
      tools.cylinder(rail.post, rail.post, rail.tall, colors.rope, along, deck, z, 8),
    ),
    [-1, 1].flatMap((side) =>
      rail.rows.map((y) =>
        lyingOf(tools, rail.bar, length, colors.rope, [mid, deck + y, side * railZ], 'x', 8),
      ),
    ),
  ]

  // 橋頭的牌：兩岸各一面白色的薄牆，朝外的一面貼著三原色的形狀，三角形的底在 y = 0
  const banks: Array<[number, number]> = [
    [shore * sign.at, -1],
    [length - shore * sign.at, 1],
  ]
  const triangle: Array<[number, number]> = [
    [-sign.triangle / 2, 0],
    [sign.triangle / 2, 0],
    [0, (sign.triangle * Math.sqrt(3)) / 2],
  ]
  const signs = banks.map(([along, side]) => {
    const z = side * (wide / 2 + sign.gap + sign.thick / 2)
    const face = z + side * (sign.thick / 2 + sign.proud / 2)
    return tools.group(
      tools.box(sign.wide, sign.tall, sign.thick, colors.wall, along, deck, z),
      tools.bar(
        sign.square,
        sign.square,
        sign.proud,
        tools.colors.coral,
        along,
        deck + sign.tall * 0.68,
        face,
      ),
      lyingOf(
        tools,
        sign.disc,
        sign.proud,
        colors.ornament,
        [along, deck + sign.tall * 0.5, face],
        'z',
        24,
      ),
      tools.put(
        tools.profile(
          `bridge-pierslab-triangle:${sign.triangle}:${sign.proud}`,
          triangle,
          sign.proud,
          sign.proud,
          tools.colors.blue,
        ),
        along,
        deck + sign.tall * 0.12,
        face,
      ),
    )
  })
  return [
    tools.box(length, thick, wide, colors.deck, mid, deck - thick, 0),
    tools.box(length, soffit.thick, wide - soffit.inset * 2, colors.roof, mid, under, 0),
    columns,
    railing,
    signs,
  ]
}

/**
 * 粗獷主義的箱型梁橋：兩端由陸地爬上坡，坡下是混凝土的坡堤，水面上一段厚的灰色箱型梁，頂板兩側伸出翼板，往下斜收成較窄的箱底；兩岸之間的水面上每隔一段一座 V 形的粗墩，水裡一塊墩座，往上分成兩隻斜腿撐著箱底，腿頂各一塊鏽紅的支承；兩側一道混凝土的欄板，頂上一道鏽紅的扶手，坡頂與每一座墩的上方，欄板頂上各一個花槽，槽裡幾團苔綠的灌木；坡堤是一次性的形狀，釋放時一併釋放。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 箱型梁、墩、欄板與坡堤、鏽紅的鋼的顏色，灌木取固定色
 * @returns 沿 x 軸建好的每一個部分
 */
function boxgirderBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { shore } = SCENE.bridge
  const { lift, ramp, every, section, pier, parapet, planter } = SIZES.boxgirder
  const { half, flange, wing, web, depth, base } = section
  const foot = SCENE.land.bottom
  const mid = length / 2
  const hump = rampOf(length, lift, shore * ramp)
  const top = hump.topAt(mid)

  // 箱型梁的斷面：頂板兩側伸出翼板，翼板往下斜到箱的兩壁，兩壁往下斜收成較窄的箱底，頂在 y = 0
  const outline: Array<[number, number]> = [
    [-half, 0],
    [half, 0],
    [half, -flange],
    [half - wing, -web],
    [base, -depth],
    [-base, -depth],
    [-(half - wing), -web],
    [-half, -flange],
  ]

  // 箱型梁：由一岸的坡頂架到另一岸，斷面畫在 xy 平面、沿 z 擠出，轉四分之一圈讓擠出的方向沿著橋
  const [from, to] = [Math.min(shore, mid), Math.max(length - shore, mid)]
  const long = Math.max(to - from, 1)
  const girder = tools.profile(
    `bridge-boxgirder:${long.toFixed(3)}:${half}:${flange}:${wing}:${web}:${depth}:${base}`,
    outline,
    long,
    flange,
    colors.deck,
  )
  girder.rotation.y = Math.PI / 2

  // 坡堤：兩端岸上的一段由水底砌到坡頂，順著坡往上，接到箱型梁的端頭，寬和頂板一樣
  const bankOf = (start: number, stop: number): Mesh =>
    tools.profile(
      undefined,
      [
        ...stepsAlong(stop - start, 8).map((at): [number, number] => [
          start + at,
          hump.topAt(start + at),
        ]),
        [stop, foot],
        [start, foot],
      ],
      half * 2,
      1,
      colors.wall,
    )

  // V 形墩的側面：水裡的墩座往上分成兩隻斜腿，腿頂比箱底低一塊支承，兩腿在 crotch 的深處交會，沿橋寬擠出
  const seat = top - depth - pier.bearing
  const crotch = seat - pier.crotch
  const plinth = SCENE.water.level + pier.base[1]
  const [sole, spread, leg] = [pier.base[0] / 2, pier.spread, pier.leg / 2]
  const vee: Array<[number, number]> = [
    [-sole, foot],
    [sole, foot],
    [sole, plinth],
    [spread + leg, seat],
    [spread - leg, seat],
    [0, crotch],
    [-(spread - leg), seat],
    [-(spread + leg), seat],
    [-sole, plinth],
  ]

  // V 形墩：兩岸之間的水面上平均排，水面窄時也至少一座置中，腿頂各一塊鏽紅的支承
  const water = Math.max(length - shore * 2, every / 2)
  const { piers } = baysOf(length, water / Math.max(2, Math.round(water / every)))
  const veeKey = `bridge-boxgirder-pier:${seat.toFixed(3)}:${pier.base.join(':')}:${spread}:${pier.leg}:${pier.crotch}:${pier.wide}`
  const vees = piers.map((along) =>
    tools.group(
      tools.put(tools.profile(veeKey, vee, pier.wide, pier.leg, colors.post), along, 0, 0),
      [-1, 1].map((sign) =>
        tools.bar(
          pier.leg + pier.lip,
          pier.bearing,
          pier.wide + pier.lip,
          colors.rope,
          along + sign * spread,
          seat,
          0,
        ),
      ),
    ),
  )

  // 欄板與扶手：兩側各一道混凝土的欄板順著坡，頂上一道鏽紅的扶手
  const parapetZ = half - parapet.wide / 2
  const parapets = [-1, 1].flatMap((sign) => [
    bandOf(
      tools,
      length,
      hump,
      { lift: parapet.tall, tall: parapet.tall, depth: parapet.wide, shift: sign * parapetZ },
      colors.wall,
    ),
    bandOf(
      tools,
      length,
      hump,
      {
        lift: parapet.tall + parapet.rail[0],
        tall: parapet.rail[0],
        depth: parapet.rail[1],
        shift: sign * parapetZ,
      },
      colors.rope,
    ),
  ])

  // 花槽：坡頂與每一座墩的上方，兩側的欄板頂上各一個混凝土的槽，槽裡幾團苔綠的灌木
  const planters = bothSides([from, ...piers, to], parapetZ, (along, z) => {
    const y = hump.topAt(along) + parapet.tall + parapet.rail[0]
    return tools.group(
      tools.box(planter.long, planter.tall, planter.wide, colors.wall, along, y, z),
      Array.from({ length: planter.shrubs }, (_, index) =>
        tools.ball(
          planter.shrub,
          index % 2 ? tools.colors.leaf2 : tools.colors.leaf3,
          along + (index - (planter.shrubs - 1) / 2) * planter.shrub * 1.5,
          y + planter.tall + planter.shrub * 0.35,
          z,
          1,
        ),
      ),
    )
  })
  return [
    tools.put(girder, (from + to) / 2, top, 0),
    bankOf(0, from),
    bankOf(to, length),
    vees,
    parapets,
    planters,
  ]
}

/**
 * 未來城的雙螺旋橋：一對白色的鋼管差半圈繞著橋的軸互相纏繞成管，兩端各一道白色的圓環接起它們；管中間一道步道，玻璃的步道板兩側一根白色的邊樑，邊樑上一道半透明的玻璃欄板，鋼管每一次繞到步道兩側的下方時一根吊桿撐著邊樑；沿著每一條鋼管的內側一道發光的光帶與一盞一盞的燈，兩岸之間的水面上每隔一段一根白色的細柱，柱頂一道圓環承著鋼管；圓環共用快取的形狀，鋼管、光帶與烘成一組的燈是一次性的形狀，釋放時一併釋放。
 * @param tools 黏土工具
 * @param length 橋長
 * @param colors 邊樑、鋼管與吊桿、燈的顏色，玻璃取固定色
 * @returns 沿 x 軸建好的每一個部分
 */
function helixBridge(tools: ClayTools, length: number, colors: BridgeColors): ClayKid[] {
  const { deck, shore } = SCENE.bridge
  const { at, radius, axis, pitch, points, tube, sides, hoop, light, walk, post, pier } =
    SIZES.helix
  const foot = SCENE.land.bottom
  const mid = length / 2
  const centre = deck + axis
  const from = Math.min(shore * at, mid - pitch / 8)
  const reach = length - from * 2

  // 螺旋上的一點：沿橋走到 along，相位 phase，離軸 distance
  const helixAt = (along: number, phase: number, distance: number): [number, number, number] => {
    const angle = (Math.PI * 2 * (along - from)) / pitch + phase
    return [along, centre + distance * Math.cos(angle), distance * Math.sin(angle)]
  }

  // 鋼管與光帶：一對鋼管差半圈，沿橋每一圈取 points 點；光帶在鋼管的內側，不受光
  const stations = stepsAlong(reach, Math.max(points, Math.round((reach / pitch) * points))).map(
    (step) => from + step,
  )
  const strands = [0, Math.PI].map((phase) =>
    tools.tube(
      undefined,
      stations.map((along) => helixAt(along, phase, radius)),
      tube,
      colors.post,
      sides,
    ),
  )
  const strips = [0, Math.PI].map((phase) => {
    const one = tools.tube(
      undefined,
      stations.map((along) => helixAt(along, phase, radius - light.inset)),
      light.strip,
      colors.ornament,
      5,
    )
    one.material = tools.flat(colors.ornament)
    return one
  })

  // 圓環：繞著軸的一圈，畫在 x = 0 的平面，頭尾相接；螺旋的兩端各一道，兩岸之間的細柱頂上各一道
  const { piers } = baysOf(length, pier.every)
  const circle = Array.from({ length: hoop.points + 1 }, (_, index): [number, number, number] => {
    const angle = (Math.PI * 2 * index) / hoop.points
    return [0, centre + radius * Math.cos(angle), radius * Math.sin(angle)]
  })
  const hoopKey = `bridge-helix-hoop:${radius}:${centre}:${hoop.points}:${hoop.thick}`
  const hoops = [from, length - from, ...piers].map((along) =>
    tools.put(tools.tube(hoopKey, circle, hoop.thick, colors.post, sides), along, 0, 0),
  )

  // 燈：沿著每一條鋼管的內側每隔一段一盞，不受光，烘成一組
  const lamps = tools.group(
    [0, Math.PI].flatMap((phase) =>
      stepsAlong(reach, Math.max(8, Math.round(reach / (pitch * light.every)))).map((step) => {
        const [x, y, z] = helixAt(from + step, phase, radius - light.inset)
        const one = tools.ball(light.radius, colors.ornament, x, y, z, 1)
        one.material = tools.flat(colors.ornament)
        return one
      }),
    ),
  )

  // 步道：玻璃的步道板兩側各一根白色的邊樑，邊樑上一道半透明的玻璃欄板
  const edgeZ = walk.wide / 2 - walk.edge / 2
  const glass = tools.clay(tools.colors.glass, { transparent: true, opacity: walk.opacity })
  const panes = [-1, 1].map((sign) => {
    const one = tools.box(
      length,
      walk.glass[1],
      walk.glass[0],
      tools.colors.glass,
      mid,
      deck + walk.lip,
      sign * edgeZ,
    )
    one.material = glass
    return one
  })

  // 吊桿：每一條鋼管繞到邊樑正下方的相位時一根，由鋼管撐到邊樑的底；第一根離螺旋的起點 offset，之後每一圈一根
  const lean = Math.asin(edgeZ / radius)
  const hangers = [0, Math.PI].flatMap((phase) =>
    [Math.PI - lean, Math.PI + lean].flatMap((angle) => {
      const offset = ((((angle - phase) / (Math.PI * 2)) % 1) + 1) % 1
      const count = Math.max(Math.floor(reach / pitch - offset) + 1, 0)
      return Array.from({ length: count }, (_, turn) => {
        const [x, y, z] = helixAt(from + pitch * (offset + turn), phase, radius)
        return tools.bar(post, deck - walk.thick - y, post, colors.post, x, y, z)
      })
    }),
  )

  // 細柱：兩岸之間的水面上由水底立到圓環的下緣
  const columns = piers.map((along) =>
    tools.cylinder(
      pier.radius,
      pier.radius * 1.3,
      centre - radius - foot,
      colors.post,
      along,
      foot,
      0,
      16,
    ),
  )
  return [
    tools.box(
      length,
      walk.thick,
      walk.wide - walk.edge * 2,
      tools.colors.glass,
      mid,
      deck - walk.thick,
      0,
    ),
    [-1, 1].map((sign) =>
      tools.box(
        length,
        walk.thick + walk.lip,
        walk.edge,
        colors.deck,
        mid,
        deck - walk.thick,
        sign * edgeZ,
      ),
    ),
    panes,
    strands,
    strips,
    hoops,
    hangers,
    columns,
    tools.bake(lamps, light.bake),
  ]
}

/**
 * 依造型建一座橋，轉到兩端的方向、移到起點：繞 y 軸轉負的方位角，x 軸才對到兩端的方向。
 * @param pack 造型
 * @param from 一端在平面上的 x 與 y
 * @param to 另一端在平面上的 x 與 y
 * @param tools 黏土工具
 * @param colors 風格給的顏色
 * @returns 已經擺到位的一座橋
 */
export function bridgeOf(
  pack: BridgePack,
  from: readonly [number, number],
  to: readonly [number, number],
  tools: ClayTools,
  colors: BridgeColors,
): Group {
  const { length, angle } = spanOf(from, to)
  const holder = tools.group(PACKS[pack](tools, length, colors))
  holder.rotation.y = -angle
  holder.position.set(from[0], 0, from[1])
  return holder
}
