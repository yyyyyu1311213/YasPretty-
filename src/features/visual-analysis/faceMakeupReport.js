import { FEATURE_OPTIONS } from './faceFeatures'

// Optional application techniques, not corrective beauty standards or product claims.
const techniques = {
  brow: {
    straight: ['顺着平直线条补眉毛空隙，眉尾略收细，眉头用余粉晕淡。', '保留原有平直走向，轻重变化比重新画出明显眉峰更自然。'],
    curved: ['沿原有弧线少量补色，眉峰附近轻描，眉头与眉尾边缘晕柔。', '顺应眉部弧度，避免反复描深眉峰形成生硬折角。'],
    rising: ['顺着眉尾走向轻补，眉头保持柔和，眉尾不必额外拔高。', '利用已有上扬线条表达精神感，可减少额外角度叠加。'],
  },
  eyes: {
    round: ['睫毛根部画细线，眼影在外眼角少量横向晕开；想保留圆润感时减少眼尾延长。', '横向晕染可选择性增加延展感，不必把整个眼圈加深。'],
    almond: ['先用浅棕眼影薄铺上眼皮，再把深一度的颜色从外眼角向内晕入外侧三分之一。眼线从瞳孔上方贴睫毛根部画到眼尾，顺原有走向收尖。', '杏仁眼通常中段较饱满、两端自然收窄。把深色留在睫毛根部与外眼角，能衬出收尖的眼尾，也能保留眼皮中央的明亮感。'],
    elongated: ['眼影薄铺，睫毛在中央适度提翘，睁眼检查眼线是否遮住可见眼皮。', '中央提翘可增加开合感，细线更容易保留眼部留白。'],
    elongatedUp: ['沿自然上扬眼尾画细线，外眼角少量叠色，避免继续大幅拉高。', '已有细长上扬走向，轻量强调即可保留线条特点。'],
  },
  eyeSpacing: {
    narrow: ['内眼角保持轻盈、外眼角横向展开的眼妆', '内眼角少量提亮，眼线和眼影重点向外侧延展；避免把深色集中在眼头。'],
    balanced: ['顺着眼型平衡铺色的日常眼妆', '从睫毛根部少量加深，眼头与眼尾按喜欢的妆感调整，不必刻意改变间距。'],
    wide: ['眼头轻度加深、眼尾收短的集中感眼妆', '较深眼影从内眼角附近贴近睫毛根部晕开，眼线保持短而细；避免只把颜色拉向外眼角。'],
  },
  nose: {
    narrow: ['鼻侧阴影少量或跳过，高光用小范围点涂，先在自然光下观察。', '鼻翼相对偏窄时，无需叠加明显收窄线条。'],
    balanced: ['鼻部修容可从少量开始，高光与阴影分别晕开，不画两条贯通直线。', '鼻翼宽与内眼角间距接近时，分区提亮便能带出起伏，无需沿鼻侧贯穿加深。'],
    wide: ['若希望鼻翼更收拢，可在两侧边缘少量点涂阴影，向外晕柔，避免鼻尖整片提亮。', '局部明暗比大面积涂深更容易控制鼻翼的视觉边界。'],
  },
  lips: {
    upperFull: ['沿上唇轮廓少量描线、唇峰轻柔修整', '从正面观察上下唇边缘是否自然，不适时用棉签淡化唇线。'],
    balanced: ['按原唇形薄涂唇色', '确认上下唇色彩均匀即可，不必刻意扩大唇线。'],
    lowerFull: ['上唇中央少量提亮、下唇保留原有饱满感', '抿唇后检查边缘是否对称，避免下唇颜色向外晕出。'],
  },
  cheeks: {
    round: ['腮红从面颊偏外处向外上方轻扫，边缘晕散；喜欢圆润感也可保留中央少量点色。', '斜向铺色可增加延伸感，位置可按你想保留的圆润程度调整。'],
    square: ['腮红在面颊用柔和弧形晕开，边界保持轻薄，避免画出硬直块面。', '柔和的颜色过渡可与较明显的下颌转折形成呼应。'],
    oval: ['腮红顺面颊自然向外晕开，先少量铺色，再根据妆面重心调整范围。', '可沿现有椭圆轮廓安排颜色，无需固定改变脸部比例。'],
    long: ['腮红在面颊中部轻轻横向晕染，先控制在小范围，避免一路拉向太阳穴。', '横向颜色分布可以选择性平衡纵向延伸感。'],
  },
  contour: {
    round: ['想增加层次时，在脸侧与下颌外缘少量扫阴影，向内晕开，保留面中自然亮度。', '用轻薄明暗增加轮廓层次，圆润本身不需要被修正。'],
    square: ['想柔化转折时，在下颌外角薄扫阴影并晕开，不画一条深色下颌线。', '局部柔化可以调整转折的视觉强度，同时保留轮廓特点。'],
    oval: ['先观察自然阴影，修容可省略；需要时仅在希望强调的脸侧少量叠加。', '椭圆轮廓从颧部到下颌过渡平缓，小范围加深就能带出层次。'],
    long: ['脸侧修容从少量开始，避免把两侧大面积压暗；面中高光分区点涂。', '减少纵向贯通的明暗线条，避免进一步强化长度感。'],
  },
}
const general = {
  brow: '先梳理眉毛，只补看得清的空隙，眉头比眉尾更轻。',
  eyes: '眼影少量晕染，眼线贴近睫毛根部，睁眼确认可见范围。',
  eyeSpacing: '顺着眼型少量铺色；若想调整视觉重心，可在眼头或眼尾局部增减颜色。',
  nose: '先观察自然光下的阴影，修容可省略；需要时少量点涂并晕开。',
  lips: '沿唇部自然边缘薄涂颜色，再按喜好叠加。',
  cheeks: '在自然微笑时的面颊轻扫少量腮红，左右对照后再加深。',
  contour: '先保持自然轮廓，仅在本人想强调的位置少量调整明暗。',
}
// Pair a look with a mirror check: the same technique can read differently after blending.
const looks = {
  brow: {
    straight: ['清淡通勤平眉', '梳顺眉头后退开半步。若眉头比眉尾深，用干净眉刷顺毛往后带走余粉。'],
    curved: ['柔雾弧眉，搭配低对比眼妆', '正视镜子，看眉峰有没有单独凸出一块深色；用眉刷沿弧线向两侧梳开。'],
    rising: ['利落的上扬线条眉', '先平视确认两侧眉尾方向，再决定是否延长。想要柔和些时只淡化边缘。'],
  },
  eyes: {
    round: ['横向晕染的柔长眼妆', '睁眼看正面，最深处应停在外眼角；想保留圆润感时，把延伸线缩短。'],
    almond: ['日常可选柔棕渐层；晚妆可在外眼角叠深一层', '睁眼平视，检查眼线有没有盖住眼皮中央。想更有神，可只刷上睫毛外侧，保留内眼角的轻盈。'],
    elongated: ['中央提亮、睫毛上扬的轻透眼妆', '正面看中央睫毛是否清晰；若深色遮住中央留白，用干净小刷晕淡上缘。'],
    elongatedUp: ['顺着眼尾走向的轻猫眼妆', '睁眼检查眼线末端是否与自然眼尾连贯；若折角太硬，用余粉轻晕末端。'],
  },
  eyeSpacing: {
    narrow: ['外侧轻延展的清透眼妆', '正面看两侧眼尾是否自然连贯；眼头提亮保持小范围，避免晕入鼻梁。'],
    balanced: ['轻柔渐层日常眼妆', '正面检查左右用色是否均衡，保留你希望呈现的眼型特点。'],
    wide: ['内侧柔和聚焦的眼妆', '确认眼头颜色边缘柔和不显脏；眼线末端停在自然眼尾附近。'],
  },
  nose: {
    narrow: ['小范围提亮的清透底妆', '在正面光下转动脸，鼻尖还有一个小亮点即可，不必在两侧补深色。'],
    balanced: ['轻立体的日常裸妆', '侧转脸再回到正面，若能看清两条线，用干净刷子向面颊方向扫开。'],
    wide: ['鼻翼局部收影的柔雾底妆', '正面看鼻翼沟，若颜色积在线内，用干净海绵轻按，保留自然弧线。'],
  },
  cheeks: {
    round: ['外上方浅扫的斜向腮红', '放松表情再看，颜色应从外侧向面中渐淡。'],
    square: ['柔边椭圆腮红', '用干净的刷面绕边缘轻扫一圈，让腮红与底妆自然衔接。'],
    oval: ['顺颧骨延伸的自然红晕', '两边交替少量叠色，先确认位置，再增加浓度。'],
    long: ['面中横扫的短幅腮红', '正面看两侧颜色是否停在颧部，想保留横向重心时不要一路扫向发际线。'],
  },
  contour: {
    round: ['保留面中亮度的脸侧修容', '侧脸看颧下与下颌的交界，用刷上余粉把最深处往外带。'],
    square: ['柔化下颌转折的局部修容', '放松下颌，用自然光检查外角处是否出现色块，再向颈侧晕开。'],
    oval: ['保留轮廓的轻修容', '与未上妆的一侧对比，仅保留想强调的阴影即可。'],
    long: ['横向铺展的分区明暗妆', '退开一步检查脸侧；如果两侧连成窄长暗带，用海绵轻按断开。'],
  },
  lips: {
    upperFull: ['轻描上唇峰的柔雾唇妆', '自然光下检查唇峰左右是否协调，边缘柔和即可。'],
    balanced: ['薄涂自然唇妆', '先看整体颜色均匀度，再决定是否叠涂。'],
    lowerFull: ['上唇中央提气色的轻透唇妆', '抿唇后确认上下颜色衔接自然，不需扩大唇线。'],
  },
}
const sections = [['brow', '眉妆', 'brow'], ['eyes', '眼型眼妆', 'eyes'], ['eyeSpacing', '眼距眼妆', 'eyeSpacing'], ['nose', '鼻翼修容', 'nose'], ['lips', '唇妆', 'lips'], ['cheeks', '腮红布局', 'contour'], ['contour', '脸部修容', 'contour']]

// Generic optional routes used only when a feature is unavailable.
const methodVariants = {
  brow: [
    { id: 'soft-fill', label: '轻雾补空', technique: null, reason: null },
    { id: 'hair-strokes', label: '根根描绘', technique: '用细眉笔从眉中向眉尾画短线，顺着毛流一根一根补齐，眉头只用余色带过。', reason: '短线比整片填满更容易保留眉毛的空气感。' },
    { id: 'powder-blur', label: '眉粉晕染', technique: '用斜角刷蘸取少量眉粉，先定眉尾，再把余粉向眉头晕开，最后用眉刷梳顺。', reason: '粉体边缘更柔和，适合想要低对比眉妆的日子。' },
  ],
  eyes: [
    { id: 'soft-gradient', label: '柔棕渐层', technique: null, reason: null },
    { id: 'root-definition', label: '根部加深', technique: '用深棕色贴着睫毛根部点按，眼影只叠在外侧三分之一，睁眼确认深色没有压住眼皮。', reason: '把明暗集中在睫毛根部，眼睛有神但不会显得妆感过重。' },
    { id: 'halo-light', label: '中央提亮', technique: '眼皮大面积铺浅色，在瞳孔上方点一层细闪或亮色，眼尾只保留一小块阴影。', reason: '中央留白能让眼妆更轻盈，适合日常或近距离拍照。' },
  ],
  eyeSpacing: [
    { id: 'balanced-wash', label: '平衡铺色', technique: null, reason: null },
    { id: 'outer-stretch', label: '外侧延展', technique: '眼影和眼线都从瞳孔外侧开始向眼尾延伸，内眼角只做小范围提亮。', reason: '把视觉重心放在外侧，线条更连贯，也更容易控制浓淡。' },
    { id: 'inner-focus', label: '内侧聚焦', technique: '内眼角到睫毛根部轻轻加深，眼尾线条缩短并保持细，避免两端同时拉长。', reason: '局部聚焦可以改变眼妆重心，避免为了修饰眼距而整条画重。' },
  ],
  nose: [
    { id: 'point-shadow', label: '点涂晕影', technique: null, reason: null },
    { id: 'section-sculpt', label: '分段修容', technique: '只在眉头下方、鼻翼沟和鼻尖下方分段点涂阴影，段与段之间用干净刷子连接。', reason: '分段比从眉头画到鼻尖更自然，也方便随时停手。' },
    { id: 'highlight-only', label: '高光留白', technique: '跳过明显阴影，只在鼻梁中段和鼻尖点少量提亮，边缘用海绵按开。', reason: '保留自然明暗，适合清透底妆或不想强调修容的妆面。' },
  ],
  lips: [
    { id: 'thin-wash', label: '薄涂晕染', technique: null, reason: null },
    { id: 'edge-definition', label: '边缘勾勒', technique: '先用接近唇色的唇线笔轻描唇峰和嘴角，再从唇中央向边缘叠涂颜色。', reason: '边缘有轻微界线，唇色更整齐，但仍保留原本唇形。' },
    { id: 'gradient-bite', label: '咬唇叠色', technique: '把深色放在上下唇中央，向外用指腹或棉签晕开，再用透明润唇产品压住边缘。', reason: '颜色从内向外变淡，适合想要轻盈、低饱和唇妆的搭配。' },
  ],
  cheeks: [
    { id: 'soft-lift', label: '外上方提气', technique: null, reason: null },
    { id: 'center-flush', label: '面中红润', technique: '把腮红落在自然微笑时的面颊中央，少量点开后向外扩散，边缘一定要薄。', reason: '面中点色会保留亲和的红润感，适合轻妆和日常光线。' },
    { id: 'temple-sweep', label: '颧骨横扫', technique: '从颧骨中段向太阳穴方向横向扫开，颜色由面中向外渐淡，不要越过发际线。', reason: '横向铺色能让面部色彩与眼尾线条形成连续的方向感。' },
  ],
  contour: [
    { id: 'light-sculpt', label: '轻扫轮廓', technique: null, reason: null },
    { id: 'boundary-soften', label: '边缘柔化', technique: '只在脸侧或下颌转折处点少量阴影，再用大刷子向外侧晕开，面中保持干净。', reason: '阴影停在轮廓边缘，能增加层次而不制造明显色块。' },
    { id: 'highlight-balance', label: '明暗分区', technique: '先用少量阴影确定脸侧范围，再在面中需要的位置点提亮，最后用海绵把交界压平。', reason: '先阴影、后提亮的分区做法更容易控制妆面重心。' },
  ],
}

// Shape-specific routes. Keeping these in the same local rule layer means a
// correction immediately changes the available hand movements and placement,
// instead of only changing an explanatory sentence.
const shapeMethodVariants = {
  brow: {
    straight: [
      { id: 'soft-fill', label: '平眉轻填', technique: '沿眉头到眉尾保持近乎水平的走向，只补空隙，眉峰不额外抬高。', reason: '平直眉保留横向线条会更松弛，眉尾收细即可避免眉妆变重。' },
      { id: 'hair-strokes', label: '眉尾收窄', technique: '用短笔触从眉中向眉尾补线，最后两三笔逐渐收细，眉头用余粉带过。', reason: '把重心留在眉中和眉尾，能保留平眉的干净边界。' },
      { id: 'powder-blur', label: '眉头留白', technique: '眉粉先落在眉中，向眉头只带一层薄色，边缘用眉刷横向梳开。', reason: '眉头留白能减少平眉的压迫感。' },
    ],
    curved: [
      { id: 'soft-fill', label: '沿弧补色', technique: '顺着原有弧线分段补色，眉峰只用一两笔确认位置，眉头向下晕淡。', reason: '沿弧线补色能避免眉峰被画成单独的硬折角。' },
      { id: 'hair-strokes', label: '弧峰描线', technique: '用细笔在眉峰到眉尾画短线，线条跟着弧度向外收，不横向拉直。', reason: '短线会保留弯眉的起伏，不会把眉形画平。' },
      { id: 'powder-blur', label: '低对比雾眉', technique: '用眉粉从眉尾向眉中晕染，眉峰边缘用干净刷子扫开，眉头不落点。', reason: '低对比边缘能让弧眉更柔和。' },
    ],
    rising: [
      { id: 'soft-fill', label: '顺势上扬', technique: '沿眉尾自然上扬方向补色，眉头保持轻，眉尾只延长到原有折线处。', reason: '顺势强调已有方向，比重新抬高眉尾更自然。' },
      { id: 'hair-strokes', label: '上扬线条', technique: '用细眉笔在眉中至眉尾画向外上方的短线，眉尾末端收成细尖。', reason: '线条感能保留上扬眉的利落气质。' },
      { id: 'powder-blur', label: '柔化眉尾', technique: '眉粉落在眉中，向上扬眉尾晕开后用眉刷把下缘扫柔，避免下缘变直。', reason: '柔化下缘可以减弱上扬眉的锋利感。' },
    ],
  },
  eyes: {
    round: [
      { id: 'soft-gradient', label: '横向柔棕', technique: '浅棕铺在眼皮中外侧，深色沿睫毛根部横向晕开，中央不堆高亮片。', reason: '横向分布会拉长视觉线条，同时保留圆眼的开合感。' },
      { id: 'root-definition', label: '短尾拉长', technique: '眼线从瞳孔上方开始贴根向外延伸，眼尾只拉出一小段并向后收尖。', reason: '短尾能增加横向延展，又不会把圆眼画成过度上挑。' },
      { id: 'halo-light', label: '眼尾叠深', technique: '中央用哑光浅色留出亮度，最深色放在外眼角三角区，向外平行晕开。', reason: '外侧叠深让眼妆重心向外移动。' },
    ],
    almond: [
      { id: 'soft-gradient', label: '杏仁渐层', technique: '浅色铺满上眼皮，深棕集中在外侧三分之一，沿眼型收尖。', reason: '明暗顺着两端收窄的眼型走，最容易保留杏仁眼的平衡。' },
      { id: 'root-definition', label: '根部精描', technique: '只在睫毛根部填空，眼线中段最细，眼尾顺原有角度收尾。', reason: '根部精描能放大眼神，同时不遮住眼皮留白。' },
      { id: 'halo-light', label: '中央留光', technique: '瞳孔上方保留一小块亮色，眼头和眼尾用相近深度的棕色轻轻连接。', reason: '中央留光能让杏仁眼看起来更清透。' },
    ],
    elongated: [
      { id: 'soft-gradient', label: '纵向开眼', technique: '浅色铺在中央并向上晕，深色只压在睫毛根部，眼尾不继续拉长。', reason: '把亮度放在中央能增加开合感。' },
      { id: 'root-definition', label: '中央睫根', technique: '上眼线只填瞳孔上方根部，睫毛重点夹翘中央，外眼角保持轻。', reason: '中央提翘比延长眼线更适合细长眼型。' },
      { id: 'halo-light', label: '中央提亮', technique: '用浅亮色点在瞳孔上方，眼影边缘向上晕开，避免上下眼皮同时加深。', reason: '纵向提亮可以减少眼妆的横向压缩感。' },
    ],
    elongatedUp: [
      { id: 'soft-gradient', label: '顺势猫眼', technique: '沿自然上扬方向铺色，外眼角颜色轻轻抬起，眼线末端与眼尾连成一线。', reason: '顺势加深会让上扬眼尾更完整，不需要额外拉高。' },
      { id: 'root-definition', label: '细尾提神', technique: '眼线贴根画细，尾端只延长两三毫米并保持上扬，眼影深色停在外侧。', reason: '细尾比粗线更容易保留轻盈的上扬感。' },
      { id: 'halo-light', label: '内亮外收', technique: '眼头和中央用浅色提亮，眼尾用一小块阴影收住，不把亮色带到眼尾外。', reason: '内亮外收能平衡上扬方向，让妆面更柔和。' },
    ],
  },
  eyeSpacing: {
    narrow: [
      { id: 'balanced-wash', label: '眼头留白', technique: '眼头保持干净，浅色从瞳孔上方开始铺，眼尾用中浅棕顺势展开。', reason: '眼头留白可以避免视觉中心继续向内聚集。' },
      { id: 'outer-stretch', label: '外侧拉开', technique: '眼线从瞳孔外侧向眼尾延长，眼影沿睫毛根部向外平铺，内眼角不画深线。', reason: '外侧延展会把两眼的视觉重心拉开。' },
      { id: 'inner-focus', label: '轻提眉眼', technique: '内眼角只用高光点一下，眉尾和睫毛外侧加一点长度，眼头不叠深色。', reason: '用眉尾和睫毛长度做平衡，比加重眼头更自然。' },
    ],
    wide: [
      { id: 'balanced-wash', label: '内侧铺色', technique: '浅棕从内眼角上方开始铺，颜色向瞳孔处渐淡，眼尾保持短。', reason: '内侧铺色可以把视觉重心带回面中。' },
      { id: 'outer-stretch', label: '短尾收束', technique: '眼线贴根画到自然眼尾即停，外眼角不额外延长，深色集中在内侧根部。', reason: '缩短眼尾比继续外拉更适合偏宽眼距。' },
      { id: 'inner-focus', label: '眼头聚焦', technique: '用细棕线填内侧睫毛根部，眼头上方压少量阴影，眼尾用余粉晕淡。', reason: '小范围眼头聚焦能改变间距感而不显脏。' },
    ],
  },
  nose: {
    narrow: [
      { id: 'point-shadow', label: '鼻梁留白', technique: '跳过鼻侧阴影，只在鼻梁中段和鼻尖点少量高光，边缘用海绵按开。', reason: '鼻翼偏窄时减少收窄线条，整体会更轻。' },
      { id: 'section-sculpt', label: '鼻尖立体', technique: '只在鼻尖下方和鼻翼沟点一点阴影，鼻梁保持底妆原色，不画贯通线。', reason: '局部塑形比两侧压深更能保留自然比例。' },
      { id: 'highlight-only', label: '清透提亮', technique: '用接近肤色的提亮色轻拍鼻梁中段，鼻尖只留一个小亮点。', reason: '小范围提亮适合清透妆，不会把鼻部变成视觉中心。' },
    ],
    wide: [
      { id: 'point-shadow', label: '鼻翼收影', technique: '阴影落在鼻翼外缘和鼻翼沟，向面颊方向晕开，鼻梁高光保持窄而短。', reason: '把暗部停在边缘可以收拢鼻翼而不显两条直线。' },
      { id: 'section-sculpt', label: '分段收窄', technique: '眉头下方、鼻梁中段、鼻尖下方分三段点涂，段间留空后再用刷子连接。', reason: '分段修容更容易控制宽鼻的视觉边界。' },
      { id: 'highlight-only', label: '哑光留面', technique: '鼻梁不做大面积提亮，只在鼻尖上方点一小块，鼻翼用底妆按平。', reason: '减少高光面积可以避免鼻翼宽度被反光放大。' },
    ],
  },
  lips: {
    upperFull: [
      { id: 'thin-wash', label: '上唇薄涂', technique: '唇色先落在下唇和上下唇中央，上唇边缘用棉签向外晕淡。', reason: '上唇减少边缘浓度后，唇部比例会更轻盈。' },
      { id: 'edge-definition', label: '唇峰柔化', technique: '只描唇峰两侧，不把线条画到轮廓外，嘴角颜色向内收。', reason: '保留唇峰结构，同时避免上唇显得更厚。' },
      { id: 'gradient-bite', label: '下唇聚色', technique: '把深色放在下唇中央，上唇用同色余粉轻拍，最后用透明润唇膏融合。', reason: '下唇聚色能把视觉重量往下唇平衡。' },
    ],
    balanced: [
      { id: 'thin-wash', label: '原唇薄涂', technique: '沿自然唇线薄涂一层，再从中央向外按开，先确认颜色再决定是否叠加。', reason: '上下比例接近时，保留原轮廓最容易协调。' },
      { id: 'edge-definition', label: '轻线定形', technique: '用接近唇色的线笔只补嘴角和唇峰，唇中央用口红叠出饱和度。', reason: '轻线定形能增加整齐度，又不会放大唇形。' },
      { id: 'gradient-bite', label: '中央渐变', technique: '上下唇中央叠深色，边缘用指腹拍开，唇峰和嘴角保持低饱和。', reason: '中央渐变能让平衡唇形更有层次。' },
    ],
    lowerFull: [
      { id: 'thin-wash', label: '上唇提气', technique: '上唇先薄涂一层接近唇色的颜色，下唇只在中央叠色，边缘保持柔和。', reason: '上唇提气可以让上下唇的视觉重量更接近。' },
      { id: 'edge-definition', label: '上唇定形', technique: '轻描上唇唇峰和嘴角，下唇不扩线，口红从上唇中央向外推开。', reason: '把边缘重点放在上唇，能避免下唇继续膨胀。' },
      { id: 'gradient-bite', label: '上深下透', technique: '深色集中在上唇中央，下唇用透明或浅色润唇产品带过。', reason: '上下材质和浓度错开后，唇部更有轻重层次。' },
    ],
  },
  cheeks: {
    round: [
      { id: 'soft-lift', label: '外上提拉', technique: '腮红从颧骨外侧向太阳穴上方扫，面中只留很薄的余色。', reason: '外上方向可以延伸圆润面颊的视觉边界。' },
      { id: 'center-flush', label: '小范围红润', technique: '只在笑肌外上方点两下，立即向外晕开，不把颜色铺成圆块。', reason: '控制落点能保留红润感又不增加圆度。' },
      { id: 'temple-sweep', label: '斜向腮红', technique: '沿颧骨斜向上扫，颜色由面中向发际线渐淡，范围保持窄。', reason: '窄幅斜扫会比横向大面积更有提拉感。' },
    ],
    square: [
      { id: 'soft-lift', label: '转折柔化', technique: '腮红落在颧骨上方，用圆刷绕开下颌转角，边缘向外晕。', reason: '颜色放在颧部上方能避开方脸的硬转折。' },
      { id: 'center-flush', label: '柔边椭圆', technique: '面中轻点腮红后向四周晕成椭圆，边界不画直线。', reason: '椭圆边缘可以给下颌转折增加柔和过渡。' },
      { id: 'temple-sweep', label: '颧骨横带', technique: '从颧骨中段向外平扫，颜色到太阳穴前停住，不拉到下颌。', reason: '横向带状颜色有助于平衡方脸的纵向硬朗感。' },
    ],
    oval: [
      { id: 'soft-lift', label: '顺颧轻扫', technique: '沿颧骨自然弧线向外上方扫，先少量铺色，再根据妆面重心调整。', reason: '椭圆脸适合顺着现有轮廓，不需要额外改变比例。' },
      { id: 'center-flush', label: '自然红晕', technique: '在面颊中央轻点腮红，再向外晕成柔边，左右交替叠加。', reason: '自然红晕能保持椭圆脸的平衡感。' },
      { id: 'temple-sweep', label: '颧侧延展', technique: '从颧侧向太阳穴扫一小段，中央不重复叠深，保持面中干净。', reason: '适度延展能让妆容更有编辑感，但不会改变脸部比例。' },
    ],
    long: [
      { id: 'soft-lift', label: '短幅提气', technique: '腮红横向落在颧部中段，外侧只带少量余色，不向太阳穴拉长。', reason: '短幅横向色块能减弱纵向延伸感。' },
      { id: 'center-flush', label: '面中横晕', technique: '把腮红落在面中偏外的位置，向左右横向拍开，避免向上堆叠。', reason: '横向晕染可以让面部重心更居中。' },
      { id: 'temple-sweep', label: '颧骨平扫', technique: '沿颧骨水平扫开，颜色停在外眼角下方，不拉到发际线。', reason: '水平边界能避免脸部被进一步拉长。' },
    ],
  },
  contour: {
    round: [
      { id: 'light-sculpt', label: '脸侧纵向', technique: '从耳前脸侧向下颌外缘少量扫，面中和颧部保持明亮，阴影不向内压。', reason: '脸侧少量纵向阴影可以增加层次，同时保留圆润。' },
      { id: 'boundary-soften', label: '下颌外缘', technique: '只在下颌外缘点涂阴影，向颈侧晕开，不画到下巴中央。', reason: '外缘柔化比整圈修容更自然。' },
      { id: 'highlight-balance', label: '中部提亮', technique: '先扫脸侧阴影，再在额头中部、鼻梁和下巴中央点提亮，边界压平。', reason: '面中提亮能和脸侧阴影形成纵向层次。' },
    ],
    square: [
      { id: 'light-sculpt', label: '转角轻扫', technique: '阴影只落在下颌外角和颧骨下方，沿转折边缘向外晕开。', reason: '局部处理可以柔化方脸转角，不抹平轮廓特点。' },
      { id: 'boundary-soften', label: '下颌柔边', technique: '在下颌转角用大刷轻点，再往颈侧扫开，避免画出一条硬线。', reason: '柔边可以降低转折对比，妆面仍然干净。' },
      { id: 'highlight-balance', label: '颧下分区', technique: '颧下少量加深、颧骨上方点亮，两块颜色之间用海绵按平。', reason: '上下分区能让方脸的面部层次更柔和。' },
    ],
    oval: [
      { id: 'light-sculpt', label: '保留原轮廓', technique: '先跳过大面积修容，只在想强调的脸侧轻扫一层余粉。', reason: '椭圆脸本身过渡平缓，少量修容就足够。' },
      { id: 'boundary-soften', label: '局部加深', technique: '在颧下或下颌外缘二选一做局部加深，另一处保持干净。', reason: '只选一个位置可以避免轮廓被多处阴影切断。' },
      { id: 'highlight-balance', label: '自然明暗', technique: '以底妆原色为主，鼻梁、颧骨和下巴少量提亮，阴影仅作衔接。', reason: '自然明暗比明显雕刻更适合椭圆脸的平衡比例。' },
    ],
    long: [
      { id: 'light-sculpt', label: '横向修容', technique: '阴影集中在发际线、颧骨下方和下巴边缘，避免两侧形成纵向暗带。', reason: '横向分区可以平衡偏长脸的纵向比例。' },
      { id: 'boundary-soften', label: '上下收边', technique: '发际线和下巴边缘少量晕影，脸侧中段保持明亮，不做贯通修容。', reason: '上下收边比脸侧加深更适合缩短视觉长度。' },
      { id: 'highlight-balance', label: '面中留亮', technique: '阴影停在上下边缘，面中高光做短幅点涂，交界用海绵断开。', reason: '面中留亮可以避免纵向暗线继续拉长脸部。' },
    ],
  },
}

const mirrorChecks = {
  brow: '平视镜子，检查眉头是否比眉尾轻，眉峰与眉尾有没有突然变深的边缘。',
  eyes: '睁眼平视，确认深色没有盖住眼皮留白，眨眼后边缘仍然连贯。',
  eyeSpacing: '正面退开一步，确认颜色重心在预期位置，眼头和眼尾没有同时画重。',
  nose: '转头再回到正面，用自然光检查鼻翼边缘，不应留下明显阴影线。',
  lips: '放松嘴唇，检查唇峰、嘴角和上下唇边缘，颜色不要晕到自然轮廓外。',
  cheeks: '放松表情，检查腮红落点与边缘，左右交替少量叠色。',
  contour: '正面和侧面交替观察，让阴影与发际线、颈侧自然衔接。',
}

function buildMethodOptions(id, specific, code) {
  const variants = shapeMethodVariants[id]?.[code] || methodVariants[id] || []
  return variants.map((variant) => ({
    ...variant,
    id: `${id}-${code}-${variant.id}`,
    technique: variant.technique || (specific ? specific[0] : general[id]),
    reason: variant.reason || (specific ? specific[1] : '目前未采用形态结论，这是一种可自选的通用手法。'),
    finish: mirrorChecks[id],
  }))
}

// Eye shape controls shading and opening. Eye spacing controls where colour
// carries weight. Resolve these together so a wide-set round eye is not also
// told to keep lengthening the outer corner.
function coordinateEyeMethods(id, methods, features) {
  const spacing = features.find((entry) => entry.id === 'eyeSpacing')
  const eyes = features.find((entry) => entry.id === 'eyes')
  if (id === 'eyes' && spacing?.code === 'wide' && !spacing.limited && !eyes?.limited && shapeMethodVariants.eyes[eyes?.code]) {
    const placements = {
      round: [
        ['圆眼短尾', '眼皮浅色薄铺，深棕压在内侧至中央的睫毛根部，外眼角沿自然边缘收住，不额外拉长。'],
        ['细线收尾', '从内侧可见睫毛根部到瞳孔上方断续填空，尾端逐渐减淡并停在自然眼尾，保持圆眼的开合感。'],
        ['眼中留白', '眼皮中央保留哑光浅色，内侧根部薄压中棕，外侧只用余粉连接，避免把深色向外拖长。'],
      ],
      almond: [
        ['内侧柔棕', '浅棕从内侧向眼中渐淡，深色贴根少量叠加，杏仁眼尾顺原轮廓收尖，不额外延长。'],
        ['短尾精描', '眼线从内侧可见根部细细连接到眼中，眼尾只补空隙，保留杏仁眼两端收窄的形状。'],
        ['内亮中透', '眼中点少量浅色，内侧睫毛根部薄压棕色，外眼角用干净刷子带开，眼头不涂成深色块。'],
      ],
      elongated: [
        ['中央开眼', '浅色在中央向上晕开，棕色只薄压内侧根部，眼尾保持短，避免继续横向延伸。'],
        ['中段提翘', '内侧至中央填细睫毛根部，重点夹翘中央睫毛，眼尾自然收住，不叠厚眼线。'],
        ['纵向留光', '瞳孔上方点少量浅亮色，边缘向上晕，内侧根部少量加深，保持中央的纵向开合。'],
      ],
      elongatedUp: [
        ['顺势短尾', '眼尾沿自然上扬走向收住，棕色重心放在内侧至眼中，避免继续向外上方拖长。'],
        ['上扬细线', '填满可见睫毛根部，顺着原有上扬角度收细，尾端停在自然边缘，内侧薄压棕色。'],
        ['中透尾轻', '眼皮中央用浅色留白，内侧根部轻压阴影，外上方只用余粉连接，眼尾保持轻。'],
      ],
    }
    return methods.map((method, index) => ({ ...method,
      id: `${method.id}-wide`, label: placements[eyes.code][index][0], technique: placements[eyes.code][index][1],
      reason: '眼型决定眼皮明暗，偏宽眼距将色彩重心留在内侧至眼中，眼尾保持短。',
    }))
  }
  if (id === 'eyeSpacing' && spacing?.code === 'narrow' && !spacing.limited && ['elongated', 'elongatedUp'].includes(eyes?.code) && !eyes.limited) {
    return methods.map((method, index) => ({ ...method, id: `${method.id}-${eyes.code}`,
      label: ['眼头减色', '外侧分量', '中央提翘'][index],
      technique: [
        '内眼角不叠深色，眼中保留浅色，外侧用余粉连接到自然眼尾即可。',
        '把中棕色分量放在外侧睫毛根部，眼尾长度保持原样，避免细长眼型继续拉长。',
        '夹翘中央睫毛，外侧只轻刷一层，内眼角保持干净，兼顾眼中开合与外侧重心。',
      ][index], reason: '眼距以外侧色彩分量平衡，细长眼型保留中央开合，眼尾无需继续延长。',
    }))
  }
  return methods
}

export function buildFaceMakeupReport(features = []) {
  return sections.map(([id, title, featureId]) => {
    const feature = features.find((entry) => entry.id === featureId)
    const supported = feature && !feature.limited && Object.hasOwn(FEATURE_OPTIONS[featureId], feature.code)
    const specific = supported && techniques[id][feature.code]
    const methods = coordinateEyeMethods(id, buildMethodOptions(id, specific, supported ? feature.code : 'general'), features)
    const primary = methods[0]
    return { id, title, featureId,
      basis: specific ? feature.value : '该部位未采用形态结论',
      source: specific ? feature.source === 'user' ? '依据你的选择' : '依据照片估算' : '通用建议',
      style: specific ? looks[id][feature.code][0] : '', finish: specific ? looks[id][feature.code][1] : '',
      technique: primary.technique,
      reason: primary.reason,
      methods,
    }
  })
}

/** @typedef {{id: string, label: string, description: string, palette: string, emphasis: string, colours: string[], colourNames: string[]}} FaceLook */

/** Editorial colour directions chosen by the user, independent of face shape. */
export const FACE_LOOK_OPTIONS = [
  { id: 'natural', label: '清透日常', description: '轻眉眼 · 唇颊低对比', palette: '浅棕眼妆、柔杏腮红、淡豆沙唇', emphasis: '眉眼轻描，唇颊薄涂，保留自然留白', colours: ['#96745d', '#d6a38b', '#b67b7b'], colourNames: ['浅棕', '柔杏', '淡豆沙'] },
  { id: 'rose', label: '柔和氛围', description: '柔雾眉眼 · 唇颊同色呼应', palette: '玫瑰棕眼妆、柔粉腮红、玫瑰豆沙唇', emphasis: '眉眼保留柔雾层次，唇颊用玫瑰色系呼应', colours: ['#987578', '#d6a0a7', '#a96b7e'], colourNames: ['玫瑰棕', '柔粉', '玫瑰豆沙'] },
  { id: 'lip', label: '唇色重点', description: '轻眼妆 · 腮红减量 · 唇色突出', palette: '米棕眼妆、淡玫瑰腮红、柔红唇', emphasis: '唇色做重点，眼影与腮红减量，眉尾保持清晰', colours: ['#b09a82', '#d7b1aa', '#ad4e5a'], colourNames: ['米棕', '淡玫瑰', '柔红'] },
]

/** Resolve once for both the feature rows and the complete look. */
export function resolveFaceMakeupMethods(report, selectedMethods = {}) {
  return report.map((step) => {
    const method = step.methods.find((option) => option.id === selectedMethods[step.id]) || step.methods[0]
    return { ...step, selectedMethod: method, technique: method.technique, reason: method.reason, finish: method.finish }
  })
}

/** Complete local plan using the exact techniques currently displayed below it. */
export function buildOverallMakeupPlan(features = [], report = buildFaceMakeupReport(features), selectedMethods = {}, lookId = 'natural') {
  const look = FACE_LOOK_OPTIONS.find((option) => option.id === lookId) || FACE_LOOK_OPTIONS[0]
  const steps = resolveFaceMakeupMethods(report, selectedMethods)
  const getStep = (id) => steps.find((step) => step.id === id)
  const knownFeatures = features.filter((entry) => !entry.limited && Object.hasOwn(FEATURE_OPTIONS[entry.id] || {}, entry.code))
  const code = (id) => knownFeatures.find((entry) => entry.id === id)?.code
  const shapeDirection = {
    round: '外上提气', square: '柔化转折', oval: '顺颧留白', long: '横向舒展',
  }[code('contour')] || {
    round: '柔和眼尾', almond: '顺形渐层', elongated: '中央开眼', elongatedUp: '顺势上扬',
  }[code('eyes')] || '轻描留白'
  const eyeRule = code('eyeSpacing') === 'wide'
    ? '眼型与眼距一起安排，颜色重心留在内侧至眼中，眼尾不额外拉长。'
    : code('eyeSpacing') === 'narrow'
      ? ['elongated', 'elongatedUp'].includes(code('eyes'))
        ? '眼头减色，以外侧色彩分量平衡眼距，中央提翘并保留原眼尾长度。'
        : '眼头留轻，颜色重心向外侧展开，眼型的深浅层次同时保留。'
      : '眼距暂不作形态调整，按当前眼型手法少量铺色。'
  const cheekRule = {
    long: '默认腮红在面中横向晕开，修容避免脸侧贯通暗带。',
    round: '默认腮红向外上方延伸，脸侧阴影少量晕开，面中保留亮度。',
    square: '默认腮红边缘柔和，下颌转折局部处理，避免两处都画成硬线。',
    oval: '默认腮红顺颧骨铺色，修容从少量开始，也可省略。',
  }[code('contour')] || '脸型尚未选择，腮红与修容使用通用位置，不推断脸部比例。'
  const pairings = [
    { title: '眉眼衔接', detail: code('brow') === 'rising' && code('eyes') === 'elongatedUp'
      ? '眉尾与眼尾已有上扬方向，保留一个清晰末端即可，两处都不用继续抬高。'
      : `眉妆采用${getStep('brow').selectedMethod.label}，眼妆采用${getStep('eyes').selectedMethod.label}，眉头浓度保持轻于眉尾。` },
    { title: '眼型与眼距', detail: eyeRule },
    { title: '腮红与轮廓', detail: `${cheekRule} 当前组合为${getStep('cheeks').selectedMethod.label}与${getStep('contour').selectedMethod.label}，按下方所选手法落笔。` },
    { title: '色彩与浓淡', detail: look.id === 'lip'
      ? '唇色突出后，眼妆只保留所选位置和轻量层次，腮红薄扫。无需把每个部位同时加深。'
      : look.id === 'rose' ? '眼、颊、唇保持玫瑰色系呼应，细闪只在眼部小范围使用，唇颊边缘保持柔和。'
        : '眼妆浅棕少量铺色，唇颊都先薄涂。喜欢更冷或更暖的颜色时，唇色与腮红一起调整。' },
  ]
  const baseStep = { id: 'base', title: '薄铺底妆', detail: '按自述肤质选择妆前与底妆，先薄铺，需要遮盖的位置再局部叠加。照片形态不用于判断肤质或选定色号。' }
  const finalStep = { id: 'setting', title: '按需定妆与退后检查', detail: '用干净工具检查眉头、鼻翼、腮红与唇边的过渡。易出油处少量按压定妆，干燥处减少用粉。' }
  const sequence = [baseStep, ...['brow', 'eyes', 'eyeSpacing', 'nose', 'contour', 'cheeks', 'lips'].map((id) => {
    const step = getStep(id)
    return { id, title: `${step.title} · ${step.selectedMethod.label}`, detail: step.technique }
  }), finalStep]
  return {
    title: `${shapeDirection} · ${look.label}妆`,
    subtitle: knownFeatures.length ? '按当前五官与所选手法整理，修正形态或切换手法后同步更新。' : '形态信息不足，先提供通用妆容组合，可继续修正或自主选择。',
    palette: look.palette, emphasis: look.emphasis, lookId: look.id,
    colours: look.colours, colourNames: look.colourNames,
    basis: knownFeatures.map((entry) => ({ id: entry.id, label: FEATURE_OPTIONS[entry.id][entry.code], source: entry.source === 'user' ? '自选' : '照片估算' })),
    balance: ['brow', 'eyes', 'eyeSpacing', 'nose', 'contour', 'cheeks', 'lips'].map((id) => `${getStep(id).title} · ${getStep(id).selectedMethod.label}`),
    sequence, pairings,
    checks: [
      eyeRule,
      look.id === 'lip' ? '退后一步，确认唇色是主要重点，眼影与腮红的颜色都较轻。' : '退后一步，确认眉眼、腮红和唇妆之间有浓淡变化，没有同时画重。',
      '自然光下检查边缘与左右差异，少量调整。这些是可选的编辑建议，实际协调效果需镜前确认。',
    ],
    limitation: '色彩为可选风格示意，未按照片推断肤色、冷暖或适配色号。手法由本地规则组合，未作专业实妆验证。',
  }
}
