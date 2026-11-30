import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const workspaceDir = path.resolve(scriptDir, '..')
const buildDir = path.join(workspaceDir, '.qa/presentation-data-report-build')
const outputDir = path.join(workspaceDir, 'docs/presentation/yaspretty-data-report-2026-11-30')
const finalPath = path.join(outputDir, 'YasPretty-data-report-2026-11-30.pptx')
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
const COLORS = {
  bg: '#F7F8FA', ink: '#18212B', muted: '#5F6B76', line: '#D9E0E7', paper: '#FFFFFF',
  navy: '#17324D', blue: '#2B6CB0', teal: '#238B8B', amber: '#C9822B', red: '#C65D5D',
  softBlue: '#EAF2F9', softTeal: '#E8F4F2', softAmber: '#FFF3E3', softRed: '#FBECEC',
}

const A = (relative) => path.join(workspaceDir, relative)
const assets = {
  evidence: A('产品核验信息/店铺首页截图/99 JUDYDOLL橘朵旗舰店（小奶泥唇泥）.jpg'),
  logo: A('public/assets/logo/yaspretty-wordmark-dark.png'),
}

async function bytes(file) {
  const value = await fs.readFile(file)
  return value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength)
}

function contentType(file) {
  if (/\.jpe?g$/i.test(file)) return 'image/jpeg'
  if (/\.webp$/i.test(file)) return 'image/webp'
  return 'image/png'
}

function addText(slide, text, x, y, w, h, opts = {}) {
  const shape = slide.shapes.add({
    geometry: 'textbox',
    position: { left: x, top: y, width: w, height: h },
    fill: 'none',
    line: { style: 'solid', fill: 'none', width: 0 },
  })
  shape.text = text
  shape.text.style = {
    typeface: opts.fontFamily || FONT,
    fontSize: opts.fontSize || 18,
    bold: Boolean(opts.bold),
    color: opts.color || COLORS.ink,
    italic: Boolean(opts.italic),
    alignment: opts.alignment || 'left',
  }
  return shape
}

function addRect(slide, x, y, w, h, fill, line = 'none', radius = false) {
  return slide.shapes.add({
    geometry: radius ? 'roundRect' : 'rect',
    position: { left: x, top: y, width: w, height: h },
    fill,
    line: { style: 'solid', fill: line, width: line === 'none' ? 0 : 1 },
    ...(radius ? { borderRadius: 'rounded-md' } : {}),
  })
}

async function addImage(slide, file, x, y, w, h, fit = 'contain', radius = false) {
  return slide.images.add({
    blob: await bytes(file),
    contentType: contentType(file),
    alt: path.basename(file),
    fit,
    position: { left: x, top: y, width: w, height: h },
    geometry: radius ? 'roundRect' : 'rect',
    ...(radius ? { borderRadius: 'rounded-md' } : {}),
  })
}

function note(slide, text) {
  slide.speakerNotes.text = text
  slide.speakerNotes.setVisible(true)
}

function base(slide, num, title, subtitle = '') {
  slide.background.fill = COLORS.bg
  addText(slide, 'YASPRETTY / DATA REPORT', 56, 30, 360, 20, { fontSize: 12, color: COLORS.blue, bold: true })
  addText(slide, title, 54, 62, 1120, 52, { fontSize: 34, bold: true })
  if (subtitle) addText(slide, subtitle, 56, 118, 1130, 32, { fontSize: 17, color: COLORS.muted })
  addRect(slide, 56, 677, 1168, 1, COLORS.line)
  addText(slide, '数据型汇报｜事实、分析与假设分开呈现', 56, 688, 500, 18, { fontSize: 11, color: COLORS.muted })
  addText(slide, String(num).padStart(2, '0'), 1182, 686, 42, 18, { fontSize: 12, color: COLORS.blue, bold: true, alignment: 'right' })
}

function addTable(slide, values, x, y, w, h, opts = {}) {
  const rows = values.length
  const columns = values[0].length
  const table = slide.tables.add({ rows, columns, left: x, top: y, width: w, height: h, values })
  table.styleOptions = { headerRow: true, bandedRows: true }
  table.borders.assign({ style: 'solid', fill: COLORS.line, width: 1 })
  for (let c = 0; c < columns; c += 1) {
    const cell = table.getCell(0, c)
    cell.fill = opts.headerFill || COLORS.navy
    cell.text.style = { typeface: FONT, fontSize: opts.headerFontSize || 14, bold: true, color: COLORS.paper }
  }
  for (let r = 1; r < rows; r += 1) {
    for (let c = 0; c < columns; c += 1) {
      const cell = table.getCell(r, c)
      cell.text.style = { typeface: FONT, fontSize: opts.bodyFontSize || 13, color: COLORS.ink }
      if (r % 2 === 0) cell.fill = opts.bandFill || '#F3F6F8'
    }
  }
  return table
}

function addMetric(slide, number, label, x, y, w, color = COLORS.blue) {
  addText(slide, number, x, y, w, 48, { fontSize: 34, bold: true, color })
  addText(slide, label, x, y + 50, w, 30, { fontSize: 15, color: COLORS.muted })
}

async function build() {
  await fs.mkdir(buildDir, { recursive: true })
  await fs.mkdir(outputDir, { recursive: true })
  const deck = Presentation.create({ slideSize: { width: W, height: H } })
  deck.theme.defaultFont = FONT

  // 1 cover
  {
    const s = deck.slides.add(); s.background.fill = COLORS.navy
    addRect(s, 0, 0, 1280, 720, COLORS.navy)
    addRect(s, 56, 82, 6, 510, COLORS.teal)
    await addImage(s, assets.logo, 92, 88, 240, 52, 'contain')
    addText(s, 'YasPretty 数据与商业模式汇报', 92, 188, 850, 72, { fontSize: 42, bold: true, color: COLORS.paper })
    addText(s, '用可核验的数据，看清产品基础、竞争位置和下一步资金使用逻辑', 96, 286, 860, 38, { fontSize: 20, color: '#D9E8F4' })
    addText(s, '数据截止：2026-11-30', 96, 382, 360, 28, { fontSize: 17, color: '#B7C9D8' })
    addText(s, '本报告不使用原有 PPT 版式，从零制作。', 96, 428, 520, 28, { fontSize: 17, color: '#B7C9D8' })
    addRect(s, 96, 548, 330, 46, COLORS.teal, COLORS.teal, true)
    addText(s, '事实 / 分析 / 假设分栏', 118, 560, 280, 22, { fontSize: 16, color: COLORS.paper, bold: true })
    addText(s, '人均180团队', 96, 650, 220, 22, { fontSize: 14, color: '#B7C9D8' })
    note(s, '本页为新建数据汇报封面。项目定位与名称来自 FINAL-PROMPT.md 和 README.md。')
  }

  // 2 current data
  {
    const s = deck.slides.add(); base(s, 2, '当前数据基础', '先看已经能被仓库和人工核验记录证明的事实')
    addMetric(s, '111', '商品与店铺证据', 72, 190, 210, COLORS.blue)
    addMetric(s, '49', '品牌数', 330, 190, 180, COLORS.teal)
    addMetric(s, '35', '受控彩妆资料', 548, 190, 210, COLORS.amber)
    addMetric(s, '73', 'Vitest 测试项', 800, 190, 210, COLORS.red)
    addMetric(s, '7', '妆容方案步骤', 1052, 190, 150, COLORS.navy)
    addTable(s, [
      ['数据项', '当前值', '可以支持的判断'],
      ['商品与店铺证据', '111 条，均已完成审查', '推荐可以建立在受控商品事实之上'],
      ['官方标识', '111 条均记录“两者都有”', '店铺身份证据链完整度较高'],
      ['价格记录', '111 条均有价格', '可做价格带、预算匹配和敏感性分析'],
      ['图片授权', '来源已披露，授权待核验', '可展示，但不能写成已授权素材'],
      ['编辑评价', '仅为项目资料字段', '不能替代真实用户评分或平台口碑'],
    ], 70, 315, 1135, 280, { bodyFontSize: 14 })
    note(s, '来源：产品核验信息/YasPretty-111款产品淘宝人工核验表.xlsx；产品核验信息/YasPretty-35款产品淘宝人工核验表.xlsx；README.md。图片授权边界来自 AGENTS.md 6.5。')
  }

  // 3 price distribution
  {
    const s = deck.slides.add(); base(s, 3, '商品价格分布', '111 条商品记录显示，中位数比平均价更能代表常见预算')
    addRect(s, 60, 170, 760, 420, COLORS.paper, COLORS.line, true)
    s.charts.add('bar', {
      position: { left: 92, top: 214, width: 694, height: 320 },
      categories: ['0–100 元', '100–300 元', '300–600 元', '600 元以上'],
      series: [{ name: '商品数', values: [37, 39, 24, 11], fill: COLORS.blue }],
      barOptions: { direction: 'column', grouping: 'clustered', gapWidth: 54 },
      hasLegend: false,
      dataLabels: { showValue: true, position: 'outEnd', textStyle: { typeface: FONT, fontSize: 13, bold: true, fill: COLORS.ink } },
      yAxis: { min: 0, max: 45, majorUnit: 10, majorGridlines: { style: 'solid', fill: '#E2E8F0', width: 1 }, textStyle: { typeface: FONT, fontSize: 12, fill: COLORS.muted } },
      xAxis: { textStyle: { typeface: FONT, fontSize: 12, fill: COLORS.muted } },
      chartFill: COLORS.paper, plotAreaFill: COLORS.paper,
    })
    addText(s, '均价 255.4 元', 875, 212, 250, 42, { fontSize: 28, bold: true, color: COLORS.blue })
    addText(s, '中位数 170 元', 875, 278, 250, 42, { fontSize: 28, bold: true, color: COLORS.teal })
    addText(s, '最低 29.8 元\n最高 1,080 元', 875, 358, 260, 82, { fontSize: 23, bold: true, color: COLORS.ink })
    addText(s, '解读', 875, 490, 100, 24, { fontSize: 14, color: COLORS.amber, bold: true })
    addText(s, '预算匹配应优先围绕 100–300 元常见带，\n再用高端商品承接升级需求。', 875, 520, 300, 60, { fontSize: 16, color: COLORS.muted })
    note(s, '来源：YasPretty-111款产品淘宝人工核验表.xlsx。统计口径：111 条价格字段；人民币；区间按报告中已核验分组。均价、 中位数、最小值、最大值均为当前表格统计结果。')
  }

  // 4 evidence chain
  {
    const s = deck.slides.add(); base(s, 4, '商品证据链', '从产品事实到购买入口，当前最可复用的资产是核验流程')
    addRect(s, 62, 168, 410, 418, COLORS.paper, COLORS.line, true)
    await addImage(s, assets.evidence, 82, 188, 370, 300, 'contain', true)
    addText(s, '示例：官方旗舰店截图', 90, 510, 310, 25, { fontSize: 16, bold: true })
    addText(s, '来源可追溯；授权状态仍为待核验', 90, 543, 330, 24, { fontSize: 14, color: COLORS.red })
    addText(s, '证据链', 548, 178, 200, 28, { fontSize: 18, color: COLORS.blue, bold: true })
    const stages = [
      ['1', '产品名称与品类', '稳定 ID、品牌、品类、规格'],
      ['2', '官方店铺身份', '淘宝 / 天猫官方旗舰店页面'],
      ['3', '价格与核验时间', '参考价格、访问日期、来源 URL'],
      ['4', '适用条件与限制', '妆效、质地、场景、注意事项'],
      ['5', '公开素材台账', '图片来源、权利人、授权状态'],
    ]
    stages.forEach(([n, t, d], i) => {
      const y = 220 + i * 69
      addRect(s, 548, y, 38, 38, i === 4 ? COLORS.red : COLORS.blue, 'none', true)
      addText(s, n, 559, y + 8, 18, 22, { fontSize: 15, bold: true, color: COLORS.paper, alignment: 'center' })
      addText(s, t, 610, y + 1, 210, 24, { fontSize: 17, bold: true })
      addText(s, d, 840, y + 3, 330, 24, { fontSize: 15, color: COLORS.muted })
      if (i < 4) addRect(s, 566, y + 38, 2, 31, COLORS.line)
    })
    addText(s, '可复制到商业化的部分：核验标准、来源披露和可解释推荐。', 550, 590, 650, 32, { fontSize: 19, color: COLORS.teal, bold: true })
    note(s, '来源：产品核验信息目录下的人工核验表和店铺首页截图；AGENTS.md 6.4、6.5。截图只作为证据链示例，不代表所有商品页面均已获得图片再利用授权。')
  }

  // 5 beauty exchange public history
  {
    const s = deck.slides.add(); base(s, 5, '美丽修行：公开可确认的业务链条', '本页只写公开定位与业务线索，不写未经核验的用户数、收入、融资或估值')
    const items = [
      ['产品信息入口', '成分、产品与基础资料查询', COLORS.softBlue, COLORS.blue],
      ['内容与用户决策', '内容社区、口碑和消费前的信息整理', COLORS.softTeal, COLORS.teal],
      ['品牌服务线索', '品牌投放、数据服务或营销合作的可能入口', COLORS.softAmber, COLORS.amber],
      ['本次报告边界', '未取得可核验的经营数字，因此不把“规模”写成事实', COLORS.softRed, COLORS.red],
    ]
    items.forEach(([title, body, fill, color], i) => {
      const x = 72 + i * 286
      addRect(s, x, 215, 250, 235, fill, color, true)
      addText(s, String(i + 1).padStart(2, '0'), x + 20, 235, 40, 22, { fontSize: 14, color, bold: true })
      addText(s, title, x + 20, 285, 210, 52, { fontSize: 22, bold: true })
      addText(s, body, x + 20, 355, 205, 70, { fontSize: 16, color: COLORS.muted })
      if (i < 3) addText(s, '→', x + 255, 310, 30, 30, { fontSize: 26, color: COLORS.line, bold: true, alignment: 'center' })
    })
    addTable(s, [
      ['需要进一步核验的数字', '本报告处理方式'],
      ['用户数 / 活跃用户', '不填数；后续查公司公告、采访或融资材料原文'],
      ['收入 / 毛利 / 客单价', '不填数；没有原始披露就保持空白'],
      ['融资 / 估值', '不填数；只作为待补证据项'],
    ], 180, 500, 920, 130, { bodyFontSize: 13 })
    note(s, '来源：美丽修行公开页面/公开资料的业务定位线索；美丽修行官网 https://www.bevol.com/。本页不把未找到原始披露的经营数字写成事实。')
  }

  // 6 business model
  {
    const s = deck.slides.add(); base(s, 6, '商业模式：先把“推荐”变成可验证的决策服务', '方向性拆解，不代表 YasPretty 已实现收入结构')
    const model = [
      ['用户需求', '场景、肤质、预算、妆效'],
      ['决策产品', '结构化妆容方案 + 站内商品匹配'],
      ['可收费价值', '品牌投放、数据洞察、分销佣金、会员增值'],
      ['核心资产', '受控商品库、证据链、推荐规则、用户反馈'],
    ]
    model.forEach(([t, d], i) => {
      const x = 72 + i * 286
      addRect(s, x, 218, 250, 184, i === 2 ? COLORS.softAmber : COLORS.softBlue, i === 2 ? COLORS.amber : COLORS.blue, true)
      addText(s, t, x + 20, 244, 210, 32, { fontSize: 21, bold: true })
      addText(s, d, x + 20, 298, 205, 58, { fontSize: 17, color: COLORS.muted })
      if (i < 3) addText(s, '→', x + 254, 285, 28, 28, { fontSize: 26, color: COLORS.line, bold: true, alignment: 'center' })
    })
    addText(s, '建议的收入优先级', 78, 468, 250, 28, { fontSize: 18, color: COLORS.teal, bold: true })
    addTable(s, [
      ['模式', '付款方', '需要先证明的指标'],
      ['分销 / 官方店铺导流', '品牌或平台', '点击率、转化率、退货率'],
      ['品牌数据服务', '品牌方', '样本质量、洞察可复现性'],
      ['内容与会员增值', '用户', '留存、复购、付费意愿'],
    ], 72, 508, 1135, 130, { bodyFontSize: 13 })
    note(s, '商业模式为基于项目定位和竞品公开商业化线索的方向性分析。不可表述为 YasPretty 当前已经产生收入。')
  }

  // 7 acquisition
  {
    const s = deck.slides.add(); base(s, 7, '获客路径：PGC 与 UGC 需要落到可测指标', '内容不是目的，用户从看到内容到完成一次方案生成才是关键漏斗')
    const stages = [
      ['PGC', '专家 / 品牌 / 测评内容', '可信度与搜索入口'],
      ['UGC', '真实妆容反馈与场景案例', '降低决策不确定性'],
      ['工具', '免费生成一套妆容方案', '把内容流量变成体验'],
      ['复访', '调整、收藏、分享、再推荐', '验证留存和口碑'],
    ]
    stages.forEach(([tag, title, body], i) => {
      const x = 70 + i * 286
      addRect(s, x, 198, 250, 175, i === 1 ? COLORS.softTeal : COLORS.softBlue, i === 1 ? COLORS.teal : COLORS.blue, true)
      addText(s, tag, x + 20, 220, 80, 24, { fontSize: 14, color: i === 1 ? COLORS.teal : COLORS.blue, bold: true })
      addText(s, title, x + 20, 262, 205, 48, { fontSize: 20, bold: true })
      addText(s, body, x + 20, 326, 205, 28, { fontSize: 15, color: COLORS.muted })
      if (i < 3) addText(s, '→', x + 254, 270, 28, 28, { fontSize: 26, color: COLORS.line, bold: true, alignment: 'center' })
    })
    addText(s, '建议每周追踪的最小指标', 72, 430, 300, 28, { fontSize: 18, color: COLORS.amber, bold: true })
    addTable(s, [
      ['阶段', '指标', '现状'],
      ['内容触达', '曝光、收藏、搜索进入', '待接入埋点'],
      ['首次体验', '落地页到方案生成转化率', '待采集基线'],
      ['方案价值', '方案查看完成率、调整率', '待采集基线'],
      ['商业化', '点击官方店铺、转化、复购', '待接入合作数据'],
    ], 72, 470, 1135, 160, { bodyFontSize: 13 })
    note(s, 'PGC/UGC 是商业模式分析与获客假设，不代表当前已有投放或真实转化数据。指标清单用于下一阶段埋点和合作谈判。')
  }

  // 8 financials
  {
    const s = deck.slides.add(); base(s, 8, '电商财报：营销投入明显高于研发投入', '主表口径，人民币十亿元；阿里巴巴 FY2024，拼多多 2023')
    addRect(s, 60, 168, 710, 430, COLORS.paper, COLORS.line, true)
    s.charts.add('bar', {
      position: { left: 90, top: 208, width: 650, height: 342 },
      categories: ['阿里 FY2024', '拼多多 2023'],
      series: [
        { name: '销售与营销', values: [117.047, 82.189], fill: COLORS.red },
        { name: '产品开发 / 研发', values: [55.064, 10.952], fill: COLORS.blue },
      ],
      barOptions: { direction: 'column', grouping: 'clustered', gapWidth: 45 },
      hasLegend: true,
      legend: { position: 'bottom', textStyle: { typeface: FONT, fontSize: 12, fill: COLORS.muted } },
      dataLabels: { showValue: true, position: 'outEnd', textStyle: { typeface: FONT, fontSize: 11, bold: true, fill: COLORS.ink } },
      yAxis: { min: 0, max: 130, majorUnit: 25, numberFormatCode: '0.0', majorGridlines: { style: 'solid', fill: '#E2E8F0', width: 1 }, textStyle: { typeface: FONT, fontSize: 11, fill: COLORS.muted } },
      xAxis: { textStyle: { typeface: FONT, fontSize: 12, fill: COLORS.muted } },
      chartFill: COLORS.paper, plotAreaFill: COLORS.paper,
    })
    addText(s, '拼多多 2022 → 2023', 820, 192, 300, 26, { fontSize: 17, color: COLORS.teal, bold: true })
    s.charts.add('line', {
      position: { left: 805, top: 230, width: 390, height: 230 },
      categories: ['2022', '2023'],
      series: [
        { name: '营销', values: [54.344, 82.189], line: { style: 'solid', fill: COLORS.red, width: 3 }, marker: { symbol: 'circle', size: 8, fill: COLORS.red } },
        { name: '研发', values: [10.385, 10.952], line: { style: 'solid', fill: COLORS.blue, width: 3 }, marker: { symbol: 'circle', size: 8, fill: COLORS.blue } },
      ],
      hasLegend: true,
      legend: { position: 'bottom', textStyle: { typeface: FONT, fontSize: 11, fill: COLORS.muted } },
      dataLabels: { showValue: true, position: 'top', textStyle: { typeface: FONT, fontSize: 10, fill: COLORS.ink } },
      yAxis: { min: 0, max: 90, majorUnit: 20, numberFormatCode: '0.0', majorGridlines: { style: 'solid', fill: '#E2E8F0', width: 1 }, textStyle: { typeface: FONT, fontSize: 10, fill: COLORS.muted } },
      xAxis: { textStyle: { typeface: FONT, fontSize: 11, fill: COLORS.muted } },
      chartFill: COLORS.bg, plotAreaFill: COLORS.bg,
    })
    addText(s, '可借鉴的结论', 818, 490, 200, 25, { fontSize: 15, color: COLORS.amber, bold: true })
    addText(s, '获客和销售通常需要更高预算，\n但研发投入决定长期差异化。', 818, 520, 340, 58, { fontSize: 16, color: COLORS.muted })
    note(s, '来源：Alibaba Group FY2024 Annual Report（主表：Product development expenses 55,064 百万元；Sales and marketing expenses 117,047 百万元；Revenue 943,070 百万元）；PDD Holdings 2023 Annual Report（Sales and marketing expenses 82,188.9 百万元；Research and development expenses 10,952.4 百万元；2022 年分别为 54,343.7 与 10,384.7 百万元）。JD 2024 年报未采用精确费用数字，避免不稳定解析。')
  }

  // 9 competitors
  {
    const s = deck.slides.add(); base(s, 9, '竞品分析：按赚钱方式和技术位置比较', '除美图外，其余案例更偏海外市场或全球品牌服务')
    addTable(s, [
      ['竞品', '市场重心', '赚钱模式线索', '技术 / 产品侧重点'],
      ['美图', '中国 + 全球消费者', '工具会员、广告、品牌合作', '图像处理、社区、AI 美颜'],
      ['Perfect Corp', '全球品牌服务', 'SaaS / 企业授权 / 消费者 App', 'AR 试妆、皮肤与脸部视觉分析'],
      ['ModiFace', '全球品牌与零售', '品牌技术授权 / 企业项目', 'AR 试妆、虚拟体验、品牌集成'],
      ['YouCam Makeup', '全球消费者', 'App 订阅、广告、品牌合作', '移动端 AR 试妆与内容工具'],
      ['美丽修行', '中国消费者与品牌', '内容 / 数据 / 品牌服务线索', '成分与产品资料、消费决策内容'],
    ], 52, 166, 1175, 392, { bodyFontSize: 12 })
    addText(s, 'YasPretty 可借鉴的空位', 72, 592, 240, 25, { fontSize: 16, color: COLORS.teal, bold: true })
    addText(s, '把“视觉体验”与“可信商品事实、预算和场景规划”放在同一个决策闭环里。', 320, 592, 780, 25, { fontSize: 16, color: COLORS.muted })
    note(s, '来源：美图 https://corp.meitu.com/；Perfect Corp https://www.perfectcorp.com/business；YouCam Makeup https://www.perfectcorp.com/consumer/apps/youcam-makeup；ModiFace https://www.modiface.com/；美丽修行 https://www.bevol.com/。商业模式列为公开定位下的比较性分析，不等同于各公司完整财务披露。')
  }

  // 10 differentiation
  {
    const s = deck.slides.add(); base(s, 10, 'YasPretty 当前可证明的差异化', '差异化要落在已有证据，不靠“更智能”这种空泛表述')
    addTable(s, [
      ['维度', '当前可证明事实', '对用户的直接价值'],
      ['商品可信度', '111 条官方店铺证据，价格字段齐全', '减少买错和信息不对称'],
      ['推荐可解释', '硬条件过滤 + 规则评分 + 方案 schema 校验', '知道为什么推荐，也能调整'],
      ['完整方案', '7 步妆容方案，不只推荐单品', '从购买选择走到使用方法'],
      ['降级能力', '外部服务失败时保留本地推荐', '弱网或服务中断仍能完成主流程'],
      ['隐私边界', '匿名会话，本地保存，不把照片设为必填', '降低首次使用门槛和隐私顾虑'],
    ], 68, 176, 1140, 360, { bodyFontSize: 14 })
    addText(s, '下一阶段必须补齐的证据', 72, 578, 270, 25, { fontSize: 16, color: COLORS.red, bold: true })
    addText(s, '用户留存、推荐点击与转化、UGC 反馈样本、真实图片授权、照片辅助体验', 350, 578, 760, 25, { fontSize: 16, color: COLORS.muted })
    note(s, '来源：README.md、FINAL-PROMPT.md、server/services/makeup-plan-service.cjs、server/schemas.cjs、产品核验信息目录。当前差异化仅引用已实现或已记录事实。')
  }

  // 11 budget and valuation
  {
    const s = deck.slides.add(); base(s, 11, '资金规划：用假设做预算，不把预算写成融资事实', '以下比例是演示用的 12 个月规划假设，需在真实融资或经营数据后更新')
    s.charts.add('doughnut', {
      position: { left: 72, top: 180, width: 420, height: 350 },
      categories: ['产品与工程', '获客与内容', '数据与合规', '运营与预备金'],
      series: [{ name: '预算占比', values: [35, 30, 20, 15], fill: COLORS.blue }],
      hasLegend: true,
      legend: { position: 'right', textStyle: { typeface: FONT, fontSize: 12, fill: COLORS.muted } },
      doughnutOptions: { holeSize: 58 },
      dataLabels: { showPercent: true, showCategoryName: false, position: 'bestFit', textStyle: { typeface: FONT, fontSize: 12, bold: true, fill: COLORS.ink } },
      chartFill: COLORS.bg, plotAreaFill: COLORS.bg,
    })
    addText(s, '估值与融资写法', 560, 184, 280, 28, { fontSize: 18, color: COLORS.teal, bold: true })
    addTable(s, [
      ['写什么', '用什么证据'],
      ['估值', '用户留存、收入或可比公司倍数，必须注明口径'],
      ['融资额', '明确本轮金额、阶段、里程碑和资金使用周期'],
      ['分销', '官方店铺导流、佣金率、转化率和退货约束'],
      ['资金用途', '按产品、获客、数据合规、运营拆分，不写空泛“扩大规模”'],
    ], 560, 230, 640, 230, { bodyFontSize: 13 })
    addText(s, '本页结论', 560, 500, 180, 25, { fontSize: 16, color: COLORS.amber, bold: true })
    addText(s, '先建立可追踪的单位经济模型，再讨论估值。', 560, 535, 560, 32, { fontSize: 22, bold: true })
    addText(s, '预算比例 = 规划假设，不代表已融资或真实支出。', 560, 584, 600, 25, { fontSize: 15, color: COLORS.red })
    note(s, '本页预算比例为本报告的规划假设，非历史财务数据。估值、融资和分销部分按 BP 常用结构给出证据要求，不替代正式财务模型。')
  }

  // 12 BP tips
  {
    const s = deck.slides.add(); base(s, 12, 'BP 写作技巧：让每一页都能回答一个投资问题', '参考用户提供的微信公众号文章；当前工作区未找到用户提到的 BP PDF 附件')
    const tips = [
      ['01', '问题', '谁在什么场景下做不好决策？'],
      ['02', '证据', '有多少真实样本、商品事实和使用反馈？'],
      ['03', '产品', '用户完成哪条最短闭环？'],
      ['04', '商业化', '谁付费，为什么现在付费？'],
      ['05', '指标', 'CAC、转化、留存、复购怎样被验证？'],
      ['06', '融资', '拿多少钱，买来什么里程碑？'],
    ]
    tips.forEach(([n, t, d], i) => {
      const x = 72 + (i % 3) * 380
      const y = 190 + Math.floor(i / 3) * 170
      addRect(s, x, y, 330, 132, i === 3 ? COLORS.softAmber : COLORS.paper, i === 3 ? COLORS.amber : COLORS.line, true)
      addText(s, n, x + 20, y + 18, 42, 22, { fontSize: 14, color: COLORS.blue, bold: true })
      addText(s, t, x + 78, y + 16, 220, 30, { fontSize: 22, bold: true })
      addText(s, d, x + 78, y + 60, 220, 45, { fontSize: 16, color: COLORS.muted })
    })
    addText(s, '写法原则：先写事实，再写推断；每个数字附口径、来源和时间。', 72, 560, 960, 32, { fontSize: 20, color: COLORS.teal, bold: true })
    note(s, '参考链接：https://mp.weixin.qq.com/s/ar_hHDV3yykohv0sJyGcWQ。用户提到的 BP PDF 不在当前工作区文件中，因此本页只根据链接和通用 BP 结构总结，不声称已使用 PDF 内容。')
  }

  // 13 sources
  {
    const s = deck.slides.add(); base(s, 13, '来源与数据边界', '需要补证据的地方，保留“待核验”比填一个漂亮数字更可靠')
    addTable(s, [
      ['来源', '用途'],
      ['产品核验信息/*.xlsx', '111 条商品、价格、品牌和官方店铺证据'],
      ['Alibaba Group FY2024 Annual Report', '收入、产品开发费用、销售与营销费用'],
      ['PDD Holdings 2023 Annual Report', '营销与研发费用，含 2022 对比'],
      ['美丽修行 https://www.bevol.com/', '公开业务定位线索，不用于填写经营数字'],
      ['Perfect Corp / YouCam / ModiFace / 美图官网', '竞品定位、商业化方式和技术方向'],
      ['微信 BP 文章', 'BP 写作结构参考'],
      ['YasPretty README / FINAL-PROMPT / 代码', '产品事实、隐私边界、推荐与降级能力'],
    ], 68, 170, 1140, 310, { bodyFontSize: 13 })
    addText(s, '未采用', 70, 520, 120, 24, { fontSize: 16, color: COLORS.red, bold: true })
    addText(s, '未核验的用户数、收入、融资、估值；JD 2024 精确费用数字；用户提到但工作区不存在的 BP PDF。', 200, 520, 950, 26, { fontSize: 15, color: COLORS.muted })
    addText(s, '下一步：补充原始披露、埋点、合作数据和图片授权记录，再更新估值与收入页。', 70, 590, 1000, 28, { fontSize: 18, color: COLORS.teal, bold: true })
    note(s, '公开网址清单：\nhttps://www.bevol.com/\nhttps://www.alibabagroup.com/en-US/financial-reports\nhttps://investor.pddholdings.com/\nhttps://www.perfectcorp.com/business\nhttps://www.perfectcorp.com/consumer/apps/youcam-makeup\nhttps://www.modiface.com/\nhttps://corp.meitu.com/\nhttps://mp.weixin.qq.com/s/ar_hHDV3yykohv0sJyGcWQ\nhttps://yaspretty.netlify.app/\n本地来源：产品核验信息/*.xlsx、.tmp/BABA2024.pdf、.tmp/PDD2023.pdf、README.md、FINAL-PROMPT.md。')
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
    explicitTotalSlideCount: 13,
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
