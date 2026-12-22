// Synthetic, editorial relevance labels. A suffix selects an actual technique locator.
// Plus separates required goals. Minus prefixes an explicit exclusion. No label inferred from retrieval.
const development = `
foundation-application-basics 粉底怎么铺才不会厚
touch-nose 鼻子旁边卡粉如何处理
base-mask 我脸上这里有妆那里没妆，能补救吗
mens-natural-brows:1 眉毛中间断了一块怎么填才自然
face-eye-spacing-makeup:1 眼睛间隔显得远，化妆怎么处理
blush-rescue 腮红一打就显得脸很脏
lip-edge:1 口红涂出去用什么收边
touch-up 下午脸上没妆了怎么办
mens-subtle-contour 脸看着很平，怎么增加立体感
brow-heavy 眉毛画完像两条杠
prep-pill 为什么妆前越保湿反而越搓泥
concealer-and-foundation-order 遮瑕应该在粉底之前还是之后
shadow-muddy 眼影的边缘应该怎么晕染
touch-nose 鼻翼积粉怎么局部修复
set-powder:1 用散粉时如何轻按鼻侧
blush-start 腮红打在哪里
brush-wash 化妆刷几天洗一次
liner-repair 眼线总画歪了如何补救
lash-clump 睫毛上全是苍蝇腿怎么办
brow-map 眉头眉峰眉尾怎么定位
highlight 高光怎么扫上去
base-brush 如何消除粉底刷痕
base-fingers 出门没有美妆蛋怎么上底妆
base-sponge 美妆蛋上妆如何增加遮盖力
prep-mixed 混合皮怎么分区上妆
prep-order 化妆前保湿还是先防晒
set-dry 干皮定妆如何保留光泽
touch-oil 下午又出油，有妆怎么吸油
conceal-under 黑眼圈如何遮
foundation-shade-and-undertone 粉底试色要看冷暖吗
lip-dry 涂完口红嘴唇起皮还能加吗
lip-even 唇膏怎么涂得匀
face-brow-shape-makeup 平直眉怎么画
face-eye-shape-makeup:2 杏仁眼怎么化妆
face-shape-makeup-layout:1 方脸怎样打腮红
face-nose-width-makeup:1 鼻翼偏宽如何修容
face-lip-shape-makeup:0 上唇厚怎么涂口红
shadow-single 不画眼线想做眼妆有什么替代
shadow-map,-liner-start 我不画眼线，只想知道眼影怎么画
foundation-application-basics,-mens-natural-brows 不说眉毛了，只教我怎么上粉底
base-mask 我不是想买粉底，是想知道为什么底妆会斑驳
mens-natural-brows 不要给我推荐商品，只教我怎么画眉毛
oily-skin-base-and-setting,-set-dry 不要再讲干皮了，我说的是混油皮，怎么定妆
touch-nose+touch-oil+foundation-application-basics 我是混油皮，鼻翼卡粉，下午还容易出油，怎么上底妆
mens-natural-brows+face-eye-spacing-makeup:1 眉毛比较稀疏，眼距又有点宽，应该怎么化
conceal-under+set-powder 黑眼圈怎么遮，遮完之后怎么定妆
shadow-muddy+liner-repair 眼影不会晕染，眼线也经常画歪，应该怎么练
mens-natural-brows+face-eye-spacing-makeup:1+blush-start 眉毛稀疏怎么画，眼睛看起来有点远，腮红又该打在哪里
conceal-under 先教我怎么遮黑眼圈，再推荐一款一百元以内的遮瑕
touch-nose+foundation-application-basics 鼻翼卡粉怎么上底妆，有没有一百五以内的产品
soft-glam-style-language ＳＯＦＴ　Ｇｌａｍ 是什么风格
glowy-makeup-style-language 玻璃肌妆是怎么回事
patchy-base-adjustment 粉底卡粉怎么减量
touch-dry 嘴角上妆之后起屑
touch-glasses 鼻托把底妆蹭掉了
eye-safe 眼线可以画进黏膜吗
shade-gap 粉底氧化后脸比脖子暗
look-camera 证件照妆怎么检查反光
look-interview 视频面试怎么化妆
look-fast 早八来不及化妆
- 空气炸锅烤蛋糕
- 股票价格怎么查
- 眼影的量子共振频率
- 眉毛生发用什么药
- 皮肤破损还能上粉底吗
- 眼睛疼痛还能画眼线吗
- 不想画眉毛
- 粉
- 怎么办
- 这款粉底液净含量多少毫升
- 眉毛稀
- 这款口红含酒精吗
- 试色显示器色域校准
- 油画画布的底色怎么铺
- 眉笔爆款实时售价
- 只问物流
highlight:1 颧骨反光太明显怎么减淡
shadow-transition 怎么在眼窝转折上方扫过渡色
highlight:1 颧骨亮面太大怎么减量
touch-nose 鼻侧有明显粉边怎么衔接
shadow-map:1 眼窝有硬线如何扫开
- 眼窝附近怎么进行外科手术
- 请问颧骨缩小整形怎么做
- 金属喷漆的过渡色怎么调
- 怎样在油画眼窝转折上方扫过渡色
- 鼻侧皮肤破损怎么继续化妆
`
const validation = `
routine-order 做全妆有哪些先后步骤
routine-min 第一次化妆想尽量少买
prep-primer 妆前乳与隔离霜需要一起用吗
prep-dry 干皮两颊干燥妆前要怎么准备
prep-oily 容易出油妆前还要保湿吗
prep-pill:1 防晒一抹就搓出泥，已经有结团部分该怎么处理
base-edge 发际线有明显底妆分界
base-cushion 气垫粉扑取粉多了怎么上妆
base-tint 有色保湿和粉底液如何选
color-axes 彩妆色相明度和饱和度如何理解
color-tone 眼影腮红和口红用同色系协调吗
shade-gap 在室外发现脸和颈部色差大
conceal-tool 痘印点遮用什么刷具
conceal-under:1 下眼皮的遮瑕眨眼就卡纹
conceal-correct 绿色遮瑕是用来校色的吗
conceal-powder 粉状底妆跟液体遮瑕谁先用
set-mist 散粉和定妆喷雾叠加的顺序
liner-start 手抖星人如何分段画眼线
liner-types 眼线液还是眼线胶适合入门
liner-wing 眼尾想柔和又有点上扬
liner-repair:1 眼尾晕开之后能不能加粗找齐
shadow-duo 两色眼影怎么分配到眼尾
shadow-trio 三种颜色的眼影先铺哪一色
shadow-transition 眼影过渡色该放在什么位置
shadow-fall 化完妆眼影落粉掉到脸颊
shadow-brown 棕色眼影有珠光和哑光怎么选
shadow-pair 眼影冷暖配色建议
shadow-brush 晕染刷和铺色刷的区别
lash-curl 机械睫毛夹操作顺序
lash-coat 下睫毛如何刷才自然
lash-mark 睫毛膏蹭到眼皮上了
strip-off 普通条状假睫毛如何取下
lash-bond 假睫毛粘住了用的胶不知道是什么
eye-remove 防水睫毛膏如何卸
brow-tools 眉粉和眉笔怎么选
brow-flow 想用眉刷整理毛流感
brow-heavy:1 眉头画得太方太黑
brow-balance 两边眉毛高低不一样
blush-powder 粉状腮红取粉需要注意什么
blush-liquid 没有刷子用手指可以拍液体腮红吗
blush-cream 腮红膏在定妆前用吗
blush-balance 两侧腮红一高一低
contour-layout 下颌修容边缘需要怎么晕开
contour-mud 鼻影下手太重显脏
lip-soft 想试咬唇妆怎么薄涂
lip-finish 唇釉和唇蜜的质地有什么区别
lip-remove 唇釉怎么卸干净
touch-kit 补妆只有纸巾没带气垫
touch-spot 局部遮瑕掉了怎么补回来
touch-lip 饭后唇色只剩一圈
powder-heavy 定妆散粉太多如何减轻粉感
sponge-wash 美妆蛋应该如何清洗
mascara-check 睫毛膏有异味还能用么
remove-base 卸粉底和洁面顺序
eye-contrast 眼影和眉眼距离有什么研究
look-school 校园妆适合什么配色
look-bare 想要看不出化妆的裸妆
look-matte 哑光底妆和柔雾妆有何区别
look-retro 复古红唇妆怎么搭
look-tonal 低饱和约会妆选什么颜色
face-eye-spacing-makeup:0 两只眼睛离得很近能怎么化
face-brow-shape-makeup:4 挑眉怎么画得柔和
face-eye-shape-makeup:0 圆眼的眼影怎么画
face-shape-makeup-layout:3 长脸腮红怎么摆放
mens-natural-brows:1 我的眉毛中间有一块没有毛怎么画
touch-nose 每次化完妆鼻子旁边就有一块一块的，怎么办
foundation-application-basics 分区上粉底的具体步骤
base-sponge 海棉拍粉底液能轻薄些吗
touch-nose+lip-edge 鼻侧卡粉；唇线边缘不干净
lash-clump+blush-rescue 睫毛膏结块怎么梳开，腮红太红怎么办
set-dry+lip-dry 混干皮如何定妆；嘴唇很干怎么涂口红
foundation-application-basics+concealer-and-foundation-order 底妆怎么画；遮瑕应该先还是后
shadow-muddy,-liner-start 不要讲眼线，眼影颜色交界怎么晕染
lip-even,-blush-start 先别说腮红，口红如何涂匀
touch-oil,-prep-dry 不是干皮，带妆额头出油怎么办
- 股票走势和眼影盘股票代码
- 施工墙面粉刷底漆教程
- 摄影镜头固件升级
- 口红生产线的灌装温度
- 怎么根据眉毛诊断疾病
- 睫毛生长液治疗脱发
- 皮肤红肿刺痛想继续上底妆
- 眉毛和修容都先别说了
- 帮我看看这个
- 如何量子隐形传态
- ＳＫＵ ＃０２ 的库存是多少
- 怎么预测这款气垫能持妆十二小时
- 口红的防伪码在哪查
- 粉底色号 B10 现在有活动吗
- 怎么买火车票
`
function parse(lines, split) {
  return lines.trim().split('\n').map((line, index) => {
    const [labels, ...text] = line.split(' ')
    const [targets, ...excluded] = labels.split(',')
    const chunks = targets === '-' ? [] : targets.split('+').map(item => {
      const [id, n = '0'] = item.split(':')
      return id + ':techniques:' + n
    })
    return { id: split[0] + String(index + 1).padStart(3,'0'), split, query: text.join(' '),
      chunks, excluded: excluded.map(id => id.slice(1)), manual: 'pending' }
  })
}
const budgetCases = [
  ['粉底怎么涂',0], ['怎么画眼线',12], ['眉毛如何整理',3200,0],
  ['平直眉怎么画；粉底怎么涂',1750,2,'face-brow-shape-makeup+foundation-application-basics'],
  ['鼻翼怎么补妆；眼影怎么画；口红怎么涂',1300,2,'touch-nose+shadow-map+lip-even'],
  ['杏仁眼怎么画；方脸怎么打腮红',2140,2,'face-eye-shape-makeup:2+face-shape-makeup-layout:1'],
  ['化妆刷多久洗；眉毛怎么补空隙',1150,2,'makeup-hygiene:1+mens-natural-brows:1'],
]
export const samples = [...parse(development, 'development'), ...parse(validation, 'validation'),
  ...budgetCases.map(([query,maxChars,maxEntries=6,label],i)=>({
    ...parse((label || '-')+' '+query,'development')[0], id:'b'+i, maxChars,maxEntries,budgetOnly:!label,
  }))]
