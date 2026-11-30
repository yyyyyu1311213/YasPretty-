import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const workspaceDir = path.resolve(scriptDir, '..')
const buildDir = path.join(workspaceDir, '.qa/presentation-link-evidence-build-v10')
const outputDir = path.join(workspaceDir, 'docs/presentation/yaspretty-link-evidence-report-2026-11-30-v10')
const finalPath = path.join(outputDir, 'YasPretty-link-evidence-report-2026-11-30-v10.pptx')
const dataPath = path.join(workspaceDir, '.tmp/link-evidence.json')
const skillDir = process.env.PRESENTATION_SKILL_DIR
const pythonExecutable = process.env.RUNTIME_PYTHON
const runtimeNodeModules = process.env.RUNTIME_NODE_MODULES || process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES

if (!skillDir || !pythonExecutable || !runtimeNodeModules) {
  throw new Error('PRESENTATION_SKILL_DIR、RUNTIME_PYTHON 和 RUNTIME_NODE_MODULES 必须指向 Codex workspace dependencies。')
}

process.env.RUNTIME_NODE_MODULES = runtimeNodeModules
process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES = runtimeNodeModules
const { Presentation, PresentationFile } = await import(pathToFileURL(path.join(runtimeNodeModules, '@oai/artifact-tool/dist/artifact_tool.mjs')).href)

const W = 1280
const H = 720
const FONT = 'Noto Sans SC'
const C = {
  bg: '#F7F8FA', ink: '#18212B', muted: '#5F6B76', line: '#D7DEE6', paper: '#FFFFFF',
  navy: '#17324D', blue: '#2B6CB0', teal: '#238B8B', amber: '#C9822B', red: '#C65D5D',
  softBlue: '#EAF2F9', softTeal: '#E8F4F2', softAmber: '#FFF3E3', softRed: '#FBECEC',
}

const A = (relative) => path.join(workspaceDir, relative)

function addText(slide, text, x, y, w, h, opts = {}) {
  const shape = slide.shapes.add({
    geometry: 'textbox', position: { left: x, top: y, width: w, height: h },
    fill: 'none', line: { style: 'solid', fill: 'none', width: 0 },
  })
  shape.text = String(text ?? '')
  shape.text.style = {
    typeface: opts.fontFamily || FONT, fontSize: opts.fontSize || 18,
    bold: Boolean(opts.bold), color: opts.color || C.ink, italic: Boolean(opts.italic),
    alignment: opts.alignment || 'left',
  }
  return shape
}

function rect(slide, x, y, w, h, fill, line = 'none', round = false) {
  return slide.shapes.add({
    geometry: round ? 'roundRect' : 'rect', position: { left: x, top: y, width: w, height: h },
    fill, line: { style: 'solid', fill: line, width: line === 'none' ? 0 : 1 },
    ...(round ? { borderRadius: 'rounded-md' } : {}),
  })
}

function note(slide, text) {
  slide.speakerNotes.text = text
  slide.speakerNotes.setVisible(true)
}

function base(slide, number, title, subtitle = '') {
  slide.background.fill = C.bg
  addText(slide, 'YASPRETTY / MARKET EVIDENCE', 56, 28, 500, 20, { fontSize: 12, color: C.blue, bold: true })
  addText(slide, title, 54, 60, 1140, 50, { fontSize: 33, bold: true })
  if (subtitle) addText(slide, subtitle, 56, 112, 1140, 30, { fontSize: 16, color: C.muted })
  rect(slide, 56, 677, 1168, 1, C.line)
  addText(slide, '证据口径：链接、表格字段、公开页面和财报分开标注', 56, 688, 620, 18, { fontSize: 11, color: C.muted })
  addText(slide, String(number).padStart(2, '0'), 1182, 686, 42, 18, { fontSize: 12, color: C.blue, bold: true, alignment: 'right' })
}

function table(slide, values, x, y, w, h, opts = {}) {
  const rows = values.length
  const columns = values[0].length
  const t = slide.tables.add({ rows, columns, left: x, top: y, width: w, height: h, values })
  t.styleOptions = { headerRow: true, bandedRows: true }
  t.borders.assign({ style: 'solid', fill: C.line, width: 1 })
  for (let c = 0; c < columns; c += 1) {
    const cell = t.getCell(0, c)
    cell.fill = opts.headerFill || C.navy
    cell.text.style = { typeface: FONT, fontSize: opts.headerFontSize || 13, bold: true, color: C.paper }
  }
  for (let r = 1; r < rows; r += 1) {
    for (let c = 0; c < columns; c += 1) {
      const cell = t.getCell(r, c)
      cell.text.style = { typeface: FONT, fontSize: opts.bodyFontSize || 12, color: C.ink }
      if (r % 2 === 0) cell.fill = opts.bandFill || '#F2F5F7'
    }
  }
  return t
}

function metric(slide, value, label, x, y, color = C.blue, width = 230) {
  addText(slide, value, x, y, width, 46, { fontSize: 34, bold: true, color })
  addText(slide, label, x, y + 47, width, 28, { fontSize: 14, color: C.muted })
}

function shortUrl(url) {
  try {
    const parsed = new URL(url)
    if (parsed.hostname === 'e.tb.cn') return `${parsed.hostname}/${parsed.pathname.split('/').filter(Boolean)[0] || 'short'}?tk=...`
    const id = parsed.searchParams.get('id')
    return id ? `${parsed.hostname}/item?id=${id}` : `${parsed.hostname}${parsed.pathname}`
  } catch {
    return url.slice(0, 40)
  }
}

function normalizeOfficial(value) {
  if (!value) return '未记录'
  if (value.includes('两者')) return '旗舰店 + 认证'
  if (value.includes('官方认证')) return '官方认证'
  if (value.includes('品牌直')) return '品牌直营'
  return value.slice(0, 12)
}

function linkIndexRows(records) {
  return records.map((record, index) => [
    String(index + 1).padStart(3, '0'),
    `${record.brand} / ${record.product.slice(0, 14)}`,
    shortUrl(record.url),
    record.price == null ? '待核验' : `${record.price} 元`,
    normalizeOfficial(record.officialType),
    record.verifiedAt || '待核验',
  ])
}

const { summary, records } = JSON.parse(await fs.readFile(dataPath, 'utf8'))
const domainRows = Object.entries(summary.linkKinds).sort((a, b) => b[1] - a[1])
const domainTotal = domainRows.reduce((sum, [, value]) => sum + value, 0)
const staticSlideStart = 7

async function build() {
  await fs.mkdir(buildDir, { recursive: true })
  await fs.mkdir(outputDir, { recursive: true })
  const deck = Presentation.create({ slideSize: { width: W, height: H } })
  deck.theme.defaultFont = FONT

  // 1. Cover
  {
    const s = deck.slides.add(); s.background.fill = C.navy
    rect(s, 0, 0, W, H, C.navy)
    rect(s, 56, 86, 6, 508, C.teal)
    addText(s, 'YASPRETTY', 92, 88, 260, 30, { fontSize: 18, bold: true, color: '#B7D7E5' })
    addText(s, '对标数据与商业模式汇报', 92, 190, 860, 70, { fontSize: 43, bold: true, color: C.paper })
    addText(s, '把表格、公开页面和财报转成可引用的事实、数字和 BP 证据', 96, 288, 900, 38, { fontSize: 20, color: '#D9E8F4' })
    addText(s, '数据截止：2026-11-30', 96, 390, 320, 26, { fontSize: 17, color: '#B7C9D8' })
    addText(s, '本版从零制作，不沿用原有 PPT 版式', 96, 430, 500, 26, { fontSize: 17, color: '#B7C9D8' })
    addText(s, '商品表：价格、规格、官方店证据已结构化', 96, 558, 720, 28, { fontSize: 17, bold: true, color: C.paper })
    addText(s, '事实优先；分析与待核验项单独标注', 96, 602, 650, 24, { fontSize: 15, color: '#B7C9D8' })
    note(s, '本报告由表格人工核验记录、公开网页、上市公司财报和 Business Proposals.pdf 共同支撑。')
  }

  // 2. How to read
  {
    const s = deck.slides.add(); base(s, 2, '证据分层', '先把“链接证明了什么”和“我们推导了什么”分开')
    table(s, [
      ['层级', '本报告使用的证据', '可以写成什么', '不能写成什么'],
      ['A 直接事实', '商品表中的产品名、价格、规格、店铺、核验日期', '可用于预算、产品匹配和官方店入口', '不能把编辑字段写成用户评分'],
      ['B 公开页面', '美丽修行、竞品官网、财报官网', '页面显示的业务线、财报中的费用', '不能从官网定位推导收入或估值'],
      ['C 分析判断', '商业模式、PGC/UGC、资金分配比例', '明确写“分析”或“规划假设”', '不能伪装成历史经营数据'],
      ['D 待核验', '用户数、融资、估值、转化、授权状态', '保留缺口，列下一步证据', '不能填一个看起来完整的数字'],
    ], 60, 174, 1160, 350, { bodyFontSize: 13 })
    addText(s, '核心规则', 72, 566, 160, 24, { fontSize: 16, bold: true, color: C.teal })
    addText(s, '一条链接的价值 = 它能证明的字段，不是 URL 本身的数量。', 245, 566, 850, 26, { fontSize: 20, bold: true })
    note(s, 'A 层来自两张淘宝人工核验表；B 层来自公开页面和财报；C/D 层均在页面上明确标注。')
  }

  // 3. Link summary
  {
    const s = deck.slides.add(); base(s, 3, '商品表概览：价格与渠道证据', '两张人工核验表合并后，用于预算、品类和购买入口判断')
    metric(s, '146', '商品记录行数', 72, 170, C.blue)
    metric(s, '49', '品牌数', 315, 170, C.teal)
    metric(s, '35', '重复记录', 560, 170, C.amber)
    metric(s, '100%', '关键字段覆盖', 790, 170, C.red)
    metric(s, '100%', '价格 / 规格 / 官方标识 / 核验日期覆盖率', 1000, 170, C.navy, 220)
    rect(s, 70, 310, 500, 280, C.paper, C.line, true)
    addText(s, 'URL 类型', 92, 330, 180, 26, { fontSize: 18, bold: true })
    let y = 382
    for (const [label, value] of domainRows) {
      addText(s, label, 94, y, 250, 22, { fontSize: 15 })
      addText(s, String(value), 450, y, 70, 22, { fontSize: 15, bold: true, color: C.blue, alignment: 'right' })
      rect(s, 94, y + 28, Math.round(value / domainTotal * 330), 8, label.includes('短') ? C.teal : C.blue)
      y += 62
    }
    table(s, [
      ['字段', '覆盖', '含义'],
      ['商品与 URL', '全量记录', '每条商品记录都绑定可追溯入口'],
      ['价格', '全量记录', '可做预算带和价格敏感性分析'],
      ['规格', '全量记录', '可避免“同名不同规格”误配'],
      ['官方店证据', '全量记录', '可作为购买入口和渠道可信度证据'],
      ['核验记录', '全量记录', '可追溯到核验日期和审查状态'],
    ], 610, 310, 590, 280, { bodyFontSize: 13 })
    note(s, '来源：.tmp/link-evidence.json，由两张人工核验表按 productUrl 去重生成。URL 类型统计：天猫商品页 74、淘宝短链接 35、淘宝商品页 1、天猫国际商品页 1。')
  }

  // 4. Fields / direct data
  {
    const s = deck.slides.add(); base(s, 4, '商品记录能提供的有效数据', '把商品页面转成推荐、预算和渠道判断所需的字段')
    table(s, [
      ['商品字段', '覆盖情况', '可直接用于 BP 的问题'],
      ['品牌 + 产品名称', '全量记录', '我们实际覆盖了哪些品类和品牌？'],
      ['淘宝 / 天猫商品 URL', '全量记录', '用户能否从推荐直接进入对应商品？'],
      ['原价或优惠前价', '全量记录', '目标用户的预算带和价格结构是什么？'],
      ['规格', '全量记录', '不同容量、色号或套装是否被混在一起？'],
      ['店铺完整名称', '全量记录', '购买入口是否为对应品牌官方旗舰店？'],
      ['官方标识类型', '全量记录', '页面证据是品牌直营、官方认证还是两者都有？'],
      ['核验日期 + 审查状态', '全量记录', '这条数据什么时候被检查过？是否通过审查？'],
      ['经营主体公司', '全量记录', '可继续接入企业资质和品牌归属核验'],
    ], 70, 165, 1140, 420, { bodyFontSize: 13 })
    addText(s, '使用边界', 72, 610, 150, 24, { fontSize: 16, bold: true, color: C.red })
    addText(s, '表格能证明“商品事实和店铺证据”，不能单独证明用户规模、转化率、毛利、融资、估值或图片授权。', 230, 610, 940, 25, { fontSize: 16, color: C.muted })
    note(s, '字段来源：两张淘宝人工核验表。报告保留产品事实、价格、规格、店铺和核验日期，不把商品索引数量当成项目价值。')
  }

  // 5. Price
  {
    const s = deck.slides.add(); base(s, 5, '价格结构：100–300 元是最大商品带', '价格统计来自商品表中去重后的原价或优惠前价字段')
    rect(s, 60, 170, 700, 420, C.paper, C.line, true)
    s.charts.add('bar', {
      position: { left: 88, top: 210, width: 640, height: 320 },
      categories: ['0–100 元', '100–300 元', '300–600 元', '600 元以上'],
      series: [{ name: '商品数', values: [37, 39, 24, 11], fill: C.blue }],
      barOptions: { direction: 'column', grouping: 'clustered', gapWidth: 54 }, hasLegend: false,
      dataLabels: { showValue: true, position: 'outEnd', textStyle: { typeface: FONT, fontSize: 13, bold: true, fill: C.ink } },
      yAxis: { min: 0, max: 45, majorUnit: 10, majorGridlines: { style: 'solid', fill: '#E2E8F0', width: 1 }, textStyle: { typeface: FONT, fontSize: 12, fill: C.muted } },
      xAxis: { textStyle: { typeface: FONT, fontSize: 12, fill: C.muted } }, chartFill: C.paper, plotAreaFill: C.paper,
    })
    metric(s, '255.4 元', '均价', 820, 210, C.blue, 260)
    metric(s, '170 元', '中位数', 820, 300, C.teal, 260)
    metric(s, '29.8–1,080 元', '最低价到最高价', 820, 390, C.amber, 300)
    addText(s, 'BP 用法', 820, 500, 130, 24, { fontSize: 16, color: C.red, bold: true })
    addText(s, '预算匹配先围绕 100–300 元常见带，再用高端商品做升级分层。', 820, 534, 320, 62, { fontSize: 17, color: C.muted })
    note(s, '来源：.tmp/link-evidence.json。统计口径：按 productUrl 去重后的商品记录，使用原价/优惠前价字段；价格会随页面变化，报告只代表核验时点。')
  }

  // 6. Representative links
  {
    const s = deck.slides.add(); base(s, 6, '代表性商品记录：字段如何支持推荐与 BP', '展示结构化字段，不把 URL 本身当成结论')
    const sample = records.slice(0, 8)
    table(s, [['#', '品牌 / 产品', '短 URL / 商品 ID', '价格', '官方证据', '核验日期'], ...linkIndexRows(sample)], 48, 158, 1184, 390, { bodyFontSize: 11, headerFontSize: 12 })
    addText(s, '每条记录还绑定：店铺完整名称、经营主体、商品标题、规格、是否对应产品、审查状态。', 70, 588, 960, 26, { fontSize: 17, color: C.teal, bold: true })
    addText(s, '完整字段保存在数据索引文件，本汇报只保留样本和结论。', 70, 620, 760, 24, { fontSize: 15, color: C.muted })
    note(s, `来源：.tmp/link-evidence.json。样本 URL：${sample.map((record) => record.url).join('；')}`)
  }

  // 7. Bevol user growth
  {
    const s = deck.slides.add(); base(s, staticSlideStart, '美丽修行客流增长：公开口径从 400 万到 5000 万+', '方向性展示公开披露的用户规模，不把累计用户、服务用户和 MAU 混成同一指标')
    rect(s, 58, 168, 700, 410, C.paper, C.line, true)
    s.charts.add('bar', {
      position: { left: 82, top: 208, width: 650, height: 320 },
      categories: ['2017 年末', '2019 官方', '2020 公开资料', '2023 官方', '当前 BEBD'],
      series: [{ name: '公开用户规模（百万）', values: [4, 15, 30, 40, 50], fill: C.teal }],
      barOptions: { direction: 'column', grouping: 'clustered', gapWidth: 46 }, hasLegend: false,
      dataLabels: { showValue: true, position: 'outEnd', textStyle: { typeface: FONT, fontSize: 13, bold: true, fill: C.ink } },
      yAxis: { min: 0, max: 55, majorUnit: 10, numberFormatCode: '0', majorGridlines: { style: 'solid', fill: '#E2E8F0', width: 1 }, textStyle: { typeface: FONT, fontSize: 11, fill: C.muted } },
      xAxis: { textStyle: { typeface: FONT, fontSize: 11, fill: C.muted } }, chartFill: C.paper, plotAreaFill: C.paper,
    })
    addText(s, '图表单位：百万用户', 92, 140, 180, 20, { fontSize: 12, color: C.muted })
    table(s, [
      ['时间 / 口径', '公开数字', '能说明什么'],
      ['2017 年末累计用户', '约 400 万；MAU 约 86 万', '从工具产品进入广告商业化阶段'],
      ['2019 年官方总用户', '1500 万；BEBD 上线', '消费者流量开始被包装成行业数据服务'],
      ['2020—2023 年', '超过 3000 万 → 超过 4000 万', '用户规模继续扩大，产品数据资产沉淀'],
      ['当前 BEBD 页面', 'App/小程序用户 5000 万以上', '页面当前宣传口径，统计时间未说明'],
    ], 790, 180, 410, 360, { bodyFontSize: 11 })
    addText(s, '增长判断', 72, 602, 120, 24, { fontSize: 16, color: C.teal, bold: true })
    addText(s, '公开口径显示用户规模约 12.5 倍扩大；这不是可直接用于估值的同比增长率。', 205, 602, 980, 26, { fontSize: 17, bold: true })
    note(s, '来源：美丽修行官方历程 https://www.bevol.cn/index13.html；36氪报道 https://www.36kr.com/p/1723852783617；美丽修行2023官方新闻 https://bebd.bevol.com/news/detail/44；BEBD首页 https://bebd.bevol.com/。图表将公开用户规模换算为百万单位，仅作方向性比较；不同年份的用户定义和统计时间不完全一致。')
  }

  // 8. Bevol active metrics
  {
    const s = deck.slides.add(); base(s, staticSlideStart + 1, '美丽修行活跃度：把客流拆成可用指标', '表格中的当前页面数字与历史媒体数字分开呈现')
    metric(s, '5000 万+', 'App / 小程序用户', 66, 164, C.blue, 210)
    metric(s, '400 万+', 'MAU', 300, 164, C.teal, 180)
    metric(s, '40 万+', 'DAU', 500, 164, C.amber, 180)
    metric(s, '≈10%', 'DAU / MAU 粗算', 700, 164, C.red, 200)
    metric(s, '34 亿+', '搜索行为', 930, 164, C.navy, 220)
    table(s, [
      ['数据', '来源与口径', '对标启示'],
      ['DAU / MAU ≈ 10%', '用 BEBD 同页 40 万 ÷ 400 万粗算', '可作为活跃度观察值，不等同于留存率'],
      ['搜索行为 34 亿+', 'BEBD 页面披露，未说明统计时段', '搜索和查询是可沉淀的意图数据入口'],
      ['早期 App 约 150 万用户、DAU 约 6 万', '36氪历史报道', '早期活跃约 4%；不能代表当前水平'],
      ['次月留存约 45%', '36氪历史报道中的团队数据', '可作为历史留存线索，不能替代当前留存'],
    ], 64, 330, 1150, 230, { bodyFontSize: 13 })
    addText(s, '最值得借鉴的指标结构：规模 → 活跃 → 搜索意图 → 复访留存。', 72, 602, 1000, 26, { fontSize: 18, color: C.teal, bold: true })
    note(s, '来源：BEBD首页 https://bebd.bevol.com/；36氪报道 https://www.36kr.com/p/1723852783617。DAU/MAU 为基于官方页面数字的简单计算，不是官方公布的留存率。')
  }

  // 9. Bevol evolution
  {
    const s = deck.slides.add(); base(s, staticSlideStart + 2, '美丽修行做了什么：从查询工具到数据服务', '发展方向不是单点功能，而是把用户决策、产品资料和品牌服务串起来')
    table(s, [
      ['阶段', '公开动作', '业务含义', 'YasPretty 可借鉴'],
      ['2015—2018', '公司成立；App 上线；2017 年用户达 100 万后启动广告；扩展对外合作', '免费工具先做规模，再承接广告', '先把“可信决策”做成高频入口'],
      ['2019', '千万级人民币 A 轮；BEBD 上线；官方称总用户 1500 万', '从 C 端流量走向 B2B 数据化', '把用户问题结构化为品牌洞察'],
      ['2020—2021', '用户超过 3000 万；上线开放平台', '开放数据和接口能力', '产品库、规则和 API 要分层建设'],
      ['2023', '服务用户超过 4000 万；收录产品超过 390 万', '产品资料库成为长期资产', '先保证产品事实，再扩展推荐能力'],
      ['当前页面', 'App/小程序用户 5000 万以上；MAU/DAU/搜索行为继续公开展示', '以用户规模和数据资产承接行业服务', '同步埋点规模、活跃和意图，不只看注册数'],
    ], 40, 155, 1200, 420, { bodyFontSize: 11 })
    addText(s, '发展方向', 70, 602, 120, 24, { fontSize: 16, color: C.teal, bold: true })
    addText(s, '消费者工具 → 内容与社区 → 产品数据资产 → 品牌 / 行业服务。', 205, 602, 900, 26, { fontSize: 19, bold: true })
    note(s, '来源：美丽修行官方历程、BEBD 2023 官方新闻、36氪报道和 BEBD 首页。用户口径存在累计用户、服务用户、App/小程序用户等差异，页面已分开标注。')
  }

  // 10. Bevol monetization
  {
    const s = deck.slides.add(); base(s, staticSlideStart + 3, '美丽修行怎么变现：C 端消费 + B 端数据服务', '公开资料能确认业务线，但没有披露各业务收入占比')
    table(s, [
      ['业务线', '服务对象', '变现方式 / 价值交换', '公开依据'],
      ['免费成分与产品查询', '消费者', '免费使用换取访问、搜索和产品意图数据', '美丽修行首页与产品查询入口'],
      ['社区、内容与社交分享', '消费者 / 品牌', '内容触达、品牌合作和广告承接', '官方商业合作页；2017 年后启动广告'],
      ['会员 / AI 定制 / 美修盒 / 试用', '消费者', '会员、内购、试用盒或组合服务收费', '官方商业合作页列出的 C 端业务线'],
      ['整合营销与广告', '品牌方', '品牌曝光、内容合作、投放与营销服务费', '官方商业合作页'],
      ['BEBD 洞察与行业报告', '品牌 / 工厂 / 原料方', '用户洞察、趋势、竞品分析、行业报告和研究项目费', 'BEBD 首页与大数据页面'],
      ['补录、检测与功效评价', '品牌方 / 产品方', '资料补录、检测报告、功效评价等项目服务费', 'BEBD 导航与业务栏目'],
    ], 40, 150, 1200, 430, { bodyFontSize: 11 })
    addText(s, '核心判断', 70, 602, 120, 24, { fontSize: 16, color: C.teal, bold: true })
    addText(s, '真正可复制的不是“做一个 App”，而是让免费查询持续产生数据，再将数据服务卖给品牌。', 205, 602, 1000, 26, { fontSize: 18, bold: true })
    note(s, '来源：https://www.bevol.cn/index1.html；https://bebd.bevol.com/；https://bebd.bevol.com/bevolBigData?utm_source=bevol.com&utm_medium=top_menu&utm_campaign=big_data&utm_term=big_data。收入占比、毛利率和客单价未公开。')
  }

  // 11. Bevol acquisition
  {
    const s = deck.slides.add(); base(s, staticSlideStart + 4, '美丽修行怎么获客：工具、内容和老用户裂变', 'PGC / UGC 不是装饰，而是把查询行为转成持续访问的内容机制')
    metric(s, '40%', '2019 历史报道：老用户社交裂变占比', 70, 165, C.teal, 300)
    metric(s, '150 万', '早期 App 用户', 420, 165, C.blue, 220)
    metric(s, '6 万', '早期 DAU', 700, 165, C.amber, 180)
    metric(s, '45%', '早期次月留存', 930, 165, C.red, 220)
    table(s, [
      ['获客来源', '内容 / 产品动作', '对 YasPretty 的可执行版本'],
      ['免费工具搜索', '成分、产品、功效查询解决即时问题', '把预算、场景和产品事实做成可搜索页面'],
      ['PGC 专业内容', '成分解释、趋势、报告与行业观点', '由规则和来源支撑的妆容决策内容'],
      ['UGC 使用反馈', '用户分享、评价、试用与社交传播', '记录用户纠正、方案反馈和真实使用限制'],
      ['老用户社交裂变', '历史报道称超过 40% 用户来自社交分享', '邀请分享方案，但必须披露来源和商业关系'],
      ['品牌 / 平台合作', '广告、整合营销、App 服务和数据合作', '把合作流量接到结构化方案，而不是只做曝光'],
    ], 52, 330, 1176, 230, { bodyFontSize: 12 })
    addText(s, '验证顺序', 70, 602, 120, 24, { fontSize: 16, color: C.amber, bold: true })
    addText(s, '曝光 → 查询 / 生成方案 → 分享或点击 → 复访 → 付费 / 成交。', 205, 602, 900, 26, { fontSize: 19, bold: true })
    note(s, '来源：36氪融资报道 https://www.36kr.com/p/1723852783617；青松基金 http://www.qingsongfund.com/news/184。40%、150万、6万、45%均为历史资料口径，不代表当前经营水平。')
  }

  // 12. Competitor business comparison
  {
    const s = deck.slides.add(); base(s, staticSlideStart + 5, '对标公司做什么、往哪里发展、怎么赚钱', '把美丽修行放在“数据决策”一侧，与 AR、内容订阅和影像工具区分')
    table(s, [
      ['公司 / 产品', '现在做什么', '发展方向', '主要变现', 'YasPretty 可借鉴'],
      ['美丽修行 / BEBD', '成分与产品查询、社区、品牌与行业数据', '从 C 端工具扩展到 B2B 数据与研究服务', '广告、会员/内购、美修盒、整合营销、洞察/报告/检测项目', '免费入口 + 数据资产 + B 端服务'],
      ['Perfect Corp / YouCam', '虚拟试妆、AI 美妆与皮肤分析、SDK/API', 'AI/AR 云方案和订阅，服务品牌与消费者', 'C 端订阅 + B 端云方案/API 授权', '视觉辅助应服务于购买决策'],
      ['ModiFace / 欧莱雅', '虚拟试妆、色号匹配、完整妆面和教程', '品牌目录、零售转化与 AR 集成', '品牌和零售技术服务，收入未单列', '技术要接到品牌目录和交易转化'],
      ['美图', '美图秀秀、美颜相机、Wink、设计工具', 'AI 影像、视频和生产力工具', '会员 / 订阅与产品组合收入', '内容工具可承担低成本获客'],
      ['GlowUp', '自拍输入、个性化妆面步骤和产品清单', '消费端个性化推荐与订阅', '免费下载 + 订阅内购', '与 YasPretty 最接近的 C 端流程'],
      ['Sephora Virtual Artist', '试色、完整妆面、虚拟教程与购买', '零售商自有交易闭环', '零售交易转化，技术由 ModiFace 支持', '推荐必须能进入真实商品链路'],
    ], 28, 146, 1224, 450, { bodyFontSize: 10 })
    addText(s, '差异化位置', 66, 620, 130, 24, { fontSize: 16, color: C.teal, bold: true })
    addText(s, 'YasPretty = 场景 + 预算 + 可信商品事实 + 可调整妆容方案；不与单独 AR 或单独图片美化正面竞争。', 205, 620, 1000, 26, { fontSize: 17, bold: true })
    note(s, '来源：美丽修行、Perfect Corp、ModiFace、Sephora、Meitu、GlowUp 公开页面和公司公告。商业模式为公开业务线归纳，未披露的收入占比保持空白。')
  }

  // 13. Competitor operating data
  {
    const s = deck.slides.add(); base(s, staticSlideStart + 6, '对标公司的经营数据：订阅、云方案和平台收入', '只放公开可核验数字，不能把竞品集团数据直接套成单一产品收入')
    table(s, [
      ['对标对象', '公开数字', '说明', '对 YasPretty 的用法'],
      ['Perfect Corp（2025Q4）', '收入 1810 万美元；AI/AR 云方案及订阅 1640 万美元；毛利率 80.5%；活跃订阅者约 90.8 万', 'SEC/公司业绩口径', 'B 端授权 + C 端订阅可以形成高毛利组合'],
      ['美图（2025）', '持续经营收入约 38.6 亿元，同比 +28.8%；期末全球付费订阅者约 1691 万', '公司官方业绩，产品组合口径', '订阅规模要和产品矩阵、内容工具绑定'],
      ['GlowUp', '开发者页面称用户超过 50 万', '开发者自述，非第三方审计', '只能作功能接近度参照，不能作收入证明'],
      ['ModiFace / Sephora', '未单列 AI / AR 收入', '以品牌和零售转化服务为主', '要用转化、客单和合作合同证明价值'],
    ], 40, 155, 1200, 350, { bodyFontSize: 12 })
    metric(s, '80.5%', 'Perfect Corp 2025Q4 毛利率', 72, 548, C.teal, 260)
    metric(s, '1691 万', '美图期末全球付费订阅者', 390, 548, C.blue, 300)
    metric(s, '+28.8%', '美图持续经营收入同比', 760, 548, C.amber, 250)
    addText(s, '注意：竞品数字是参照，不是 YasPretty 的目标承诺。', 72, 642, 900, 22, { fontSize: 14, color: C.red, bold: true })
    note(s, '来源：Perfect Corp 2025Q4 业绩 https://www.sec.gov/Archives/edgar/data/1899830/000189983026000005/a2025q4financialresults_pe.htm；美图2025年业绩 https://www.meitu.com/en/media/436；GlowUp App Store https://apps.apple.com/mo/app/glowup-makeup-beauty/id6736916284；ModiFace https://modiface.com/makeup-vto；Sephora公告 https://www.prnewswire.com/news-releases/sephora-virtual-artist-adds-virtual-try-on-of-thousands-of-eyeshadow-shades-new-expert-looks-and-an-expanded-library-of-virtual-tutorials-300422078.html。')
  }

  // 14. Financials
  {
    const s = deck.slides.add(); base(s, staticSlideStart + 7, '财报链接：营销投入与研发投入的可比数字', '只采用年报主表中的费用项目，单位：人民币十亿元')
    rect(s, 60, 168, 700, 420, C.paper, C.line, true)
    s.charts.add('bar', {
      position: { left: 88, top: 208, width: 640, height: 330 }, categories: ['阿里 FY2024', '拼多多 2023'],
      series: [{ name: '销售与营销', values: [117.047, 82.189], fill: C.red }, { name: '产品开发 / 研发', values: [55.064, 10.952], fill: C.blue }],
      barOptions: { direction: 'column', grouping: 'clustered', gapWidth: 44 }, hasLegend: true,
      legend: { position: 'bottom', textStyle: { typeface: FONT, fontSize: 12, fill: C.muted } },
      dataLabels: { showValue: true, position: 'outEnd', textStyle: { typeface: FONT, fontSize: 11, bold: true, fill: C.ink } },
      yAxis: { min: 0, max: 130, majorUnit: 25, numberFormatCode: '0.0', majorGridlines: { style: 'solid', fill: '#E2E8F0', width: 1 }, textStyle: { typeface: FONT, fontSize: 11, fill: C.muted } },
      xAxis: { textStyle: { typeface: FONT, fontSize: 12, fill: C.muted } }, chartFill: C.paper, plotAreaFill: C.paper,
    })
    table(s, [
      ['财报链接', '年份', '销售与营销', '研发 / 产品开发', '可直接得出的信息'],
      ['Alibaba Group FY2024', 'FY2024', '117.047', '55.064', '营销费用约为研发的 2.1 倍'],
      ['PDD Holdings 2023', '2023', '82.189', '10.952', '营销费用约为研发的 7.5 倍'],
      ['PDD Holdings 2022', '2022', '54.344', '10.385', '营销增长高于研发增长'],
    ], 790, 210, 410, 270, { bodyFontSize: 12 })
    addText(s, 'BP 用法', 790, 522, 130, 24, { fontSize: 16, color: C.amber, bold: true })
    addText(s, '用财报解释“为什么获客要花钱”，再用 YasPretty 自己的 CAC、转化和复购数据证明钱花得值。', 790, 556, 390, 56, { fontSize: 16, color: C.muted })
    note(s, '来源：Alibaba Group FY2024 Annual Report（Product development expenses 55,064 百万元；Sales and marketing expenses 117,047 百万元）；PDD Holdings 2023 Annual Report（Sales and marketing expenses 82,188.9 百万元；Research and development expenses 10,952.4 百万元；2022 年分别为 54,343.7 与 10,384.7 百万元）。')
  }

  // 15. Model and acquisition
  {
    const s = deck.slides.add(); base(s, staticSlideStart + 8, '商业模式与获客：事实和假设分栏', '这一页是可执行的模型，不代表已经发生的收入或转化')
    table(s, [
      ['环节', '可复用的事实资产', '商业化假设', '需要验证的数据'],
      ['内容触达', 'PGC 可解释内容；UGC 使用反馈', '搜索、分享和达人内容带来首次访问', '曝光、收藏、进入方案页'],
      ['产品体验', '受控商品事实；结构化妆容方案', '免费方案降低首次决策门槛', '方案生成率、完成率、调整率'],
      ['交易导流', '官方旗舰店 URL 和价格字段', '按点击或成交获得分销收入', '点击率、转化率、退货率、佣金率'],
      ['品牌服务', '品牌、产品、价格和用户需求结构', '为品牌提供洞察、投放或数据服务', '样本量、复购合同、单客收入'],
      ['用户付费', '收藏、调整和历史方案入口', '会员或增值功能收费', '留存、复访、付费率'],
    ], 42, 160, 1196, 410, { bodyFontSize: 12 })
    addText(s, '最短可测闭环', 70, 602, 160, 24, { fontSize: 16, color: C.amber, bold: true })
    addText(s, '内容触达 → 生成方案 → 点击官方店铺 → 反馈或复访。', 250, 602, 760, 26, { fontSize: 19, bold: true })
    note(s, 'PGC/UGC、分销、品牌服务和会员是商业模型假设；当前表格只证明商品和官方店铺证据，不证明已经发生的收入。')
  }

  // 16. Budget
  {
    const s = deck.slides.add(); base(s, staticSlideStart + 9, '资金分配：用比例管理里程碑，不伪造融资历史', '规划示例：12 个月预算结构；比例需要用真实融资额和经营数据替换')
    s.charts.add('doughnut', {
      position: { left: 70, top: 178, width: 420, height: 350 },
      categories: ['产品与工程 35%', '获客与内容 30%', '数据与合规 20%', '运营与预备金 15%'],
      series: [{ name: '预算占比', values: [35, 30, 20, 15], fill: C.blue }], hasLegend: true,
      legend: { position: 'right', textStyle: { typeface: FONT, fontSize: 12, fill: C.muted } }, doughnutOptions: { holeSize: 58 },
      dataLabels: { showPercent: true, position: 'bestFit', textStyle: { typeface: FONT, fontSize: 12, bold: true, fill: C.ink } }, chartFill: C.bg, plotAreaFill: C.bg,
    })
    table(s, [
      ['资金项', '建议衡量的结果', '不能省略的证据'],
      ['产品与工程 35%', '主流程稳定、测试覆盖、响应成本下降', '用户完成率、故障率、单次推理成本'],
      ['获客与内容 30%', '有效进入和方案生成', 'CAC、内容转化、渠道留存'],
      ['数据与合规 20%', '产品来源、图片、隐私和审计', '授权状态、来源台账、数据删除记录'],
      ['运营与预备金 15%', '客服、合作、突发成本', '月度现金流和预算偏差'],
    ], 550, 190, 660, 330, { bodyFontSize: 13 })
    addText(s, '估值写法', 550, 558, 130, 24, { fontSize: 16, color: C.teal, bold: true })
    addText(s, '估值 = 可验证的留存、收入、单位经济和可比公司口径；不是“市场很大”乘一个倍数。', 680, 558, 500, 45, { fontSize: 17, color: C.muted })
    note(s, '预算比例为演示用规划假设，不代表历史支出、融资金额或估值。')
  }

  // 17. BP tips
  {
    const s = deck.slides.add(); base(s, staticSlideStart + 10, 'BP 结构：每一页回答一个投资问题', '依据 Business Proposals.pdf 和用户提供的微信文章链接整理')
    table(s, [
      ['BP 模块', '必须回答的问题', 'YasPretty 当前可放的证据'],
      ['Executive Summary', '问题、方案、为什么是你？', '用户决策困难；结构化方案；商品事实证据'],
      ['Problem Statement', '问题有多大？谁受到影响？', '价格分布、品类选择和信息不对称；规模数字待补'],
      ['Proposed Solution', '怎么解决？收益是什么？', '场景 + 预算 + 妆容方案 + 官方店铺导流'],
      ['Qualifications', '为什么团队能做？', '已有产品、规则、测试、隐私边界和证据链'],
      ['Timeline', '什么时候交付什么？', '先完善证据与埋点，再验证转化与留存'],
      ['Pricing / ROI', '花多少钱？回报怎么算？', '成本拆分、CAC、转化、复购和分销佣金口径'],
      ['Terms / Agreement', '边界和责任是什么？', '来源、图片授权待核验、隐私、非医疗声明'],
    ], 52, 154, 1176, 420, { bodyFontSize: 12 })
    addText(s, '写作规则', 72, 604, 120, 24, { fontSize: 16, color: C.amber, bold: true })
    addText(s, '数字必须带口径、来源和时间；没有原始披露就写“待核验”。', 210, 604, 820, 26, { fontSize: 19, bold: true })
    note(s, '来源：D:\\Desktop\\Business Proposals.pdf；微信文章：https://mp.weixin.qq.com/s/ar_hHDV3yykohv0sJyGcWQ。PDF 的核心结构包括 Executive Summary、Problem Statement、Proposed Solution、Qualifications、Timeline、Pricing、Terms and Conditions 与 Agreement。')
  }

  // 18. Sources / gaps
  {
    const s = deck.slides.add(); base(s, staticSlideStart + 11, '来源与待补证据', '本页只列来源和缺口，不展开商品索引')
    table(s, [
      ['来源', '本报告采用的有效信息'],
      ['产品核验信息/两张淘宝人工核验表', '商品名称、价格、规格、店铺、核验日期等字段'],
      ['商品表重复子集', '用于交叉核对，不单独展开索引'],
      ['https://www.bevol.com/ 与 https://bebd.bevol.com/', '200 万+ 化妆品成分功效查询、App、品牌/商品/成分补录、B2B 数据服务线索'],
      ['Alibaba Group FY2024 Annual Report', '销售与营销 117.047 十亿元；产品开发 55.064 十亿元'],
      ['PDD Holdings 2023 Annual Report', '销售与营销 82.189 十亿元；研发 10.952 十亿元；含 2022 对比'],
      ['https://corp.meitu.com/、Perfect Corp、ModiFace', '竞品定位和技术方向'],
      ['D:\\Desktop\\Business Proposals.pdf、微信 BP 文章', 'BP 结构、价格和 ROI 的写法'],
    ], 62, 158, 1156, 380, { bodyFontSize: 12 })
    addText(s, '待补证据', 70, 572, 120, 24, { fontSize: 16, color: C.red, bold: true })
    addText(s, '美丽修行用户数 / 收入 / 融资 / 估值；YasPretty 的真实 CAC / 转化 / 留存；图片授权；分销佣金与退货率。', 210, 572, 950, 46, { fontSize: 16, color: C.muted })
    addText(s, '备注：淘宝短链接实时访问受登录和反爬影响，本报告以人工核验表中的 URL + 字段为主证据。', 70, 636, 1050, 22, { fontSize: 13, color: C.muted })
    note(s, '网址清单：\nhttps://www.bevol.com/\nhttps://bebd.bevol.com/\nhttps://bebd.bevol.com/bevolBigData?utm_source=bevol.com&utm_medium=top_menu&utm_campaign=big_data&utm_term=big_data\nhttps://www.alibabagroup.com/en-US/financial-reports\nhttps://investor.pddholdings.com/\nhttps://www.perfectcorp.com/business\nhttps://www.perfectcorp.com/consumer/apps/youcam-makeup\nhttps://www.modiface.com/\nhttps://corp.meitu.com/\nhttps://mp.weixin.qq.com/s/ar_hHDV3yykohv0sJyGcWQ\nhttps://yaspretty.netlify.app/')
  }

  const previewDir = path.join(buildDir, 'previews')
  await fs.mkdir(previewDir, { recursive: true })
  for (const [index, slide] of deck.slides.items.entries()) {
    const png = await deck.export({ slide, format: 'png', scale: 1 })
    await fs.writeFile(path.join(previewDir, `slide-${String(index + 1).padStart(2, '0')}.png`), new Uint8Array(await png.arrayBuffer()))
  }
  const montage = await deck.export({ format: 'webp', montage: true })
  await fs.writeFile(path.join(buildDir, 'montage.webp'), new Uint8Array(await montage.arrayBuffer()))
  const candidatePath = path.join(buildDir, 'candidate.pptx')
  await (await PresentationFile.exportPptx(deck)).save(candidatePath)
  const { finalizePresentation } = await import(pathToFileURL(path.join(skillDir, 'container_tools/artifact_tool_utils.mjs')).href)
  const result = await finalizePresentation({
    explicitTotalSlideCount: deck.slides.items.length,
    requiredNativeTableOwnerSlides: [],
    requiredNativeChartOwnerSlides: [],
    workspaceDir,
    candidatePath,
    finalPath,
    pythonExecutable,
    integrityValidatorPath: path.join(skillDir, 'container_tools/inspect_presentation_package_integrity.py'),
    layoutValidatorPath: path.join(skillDir, 'container_tools/inspect_presentation_layout_geometry.py'),
    layoutArgs: ['--expected-slide-size-emu', '12192000,6858000', '--validate-heading-fit'],
    fontPolicy: { basis: 'design', families: [FONT] },
    materializeLiteralChartWorkbooks: true,
    verifyArtifactToolImport: true,
    receiptPath: path.join(buildDir, 'validation.json'),
  })
  console.log(JSON.stringify({ finalPath, previewDir, result }, null, 2))
}

build().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
