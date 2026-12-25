# R.111 阶段 11 · 安全、删除与第三方资源

2026-12-24 北京时间，S11-07、10～14。范围为本机生产构建、应用测试、公开文档和少量公开来源。未访问个人凭据、真实照片、账户账单或生产控制台。

## 网关和失效边界

- 生产默认回环直连，无通配 CORS。有 Origin 时与 PUBLIC_ORIGIN 严格一致，未设时仅与 HTTP Host 组合值比较。无 Origin 的非浏览器请求仍可进入，Origin 不能认证用户。TRUST_PROXY 默认关闭，开启只允许回环绑定、规范 HTTPS 源及回环第一跳。代理必须覆盖转发头，禁止不可信进程直连 Node。同机其他进程仍在信任域内。回环契约已测，部署网络未测。
- 普通请求体 64 KiB，Zod 校验，异常正文 400、超限 413、不同源 403、限流 429、失效引用 409。Helmet 同源脚本和连接，允许本地 WASM、内联样式和约定图片源；检查 CSP、nosniff。仅 dist 供静态服务，缺失资源不回 SPA 假成功。默认构建检查扩展名、受限字符串、路径、权重和清单，不等于全面安全审计。
- 关默认请求日志，按路由模板、状态、随机 traceId、工具耗时和受控错误关联。用合成头、城市、异常哨兵检查日志和响应，未回显。网关不记录原文、Authorization、照片或可还原的方案引用。代理不得记录查询、请求体、完整路径或访问凭证。外部系统的日志未验证。
- 每 IP 全 API 240/分钟，小Y 20/分钟，健康、方案创建和调整各 60/分钟。小Y经 schema 后及启用模型的非站内方案消耗每日 200/IP 共享计数，最多 10000 个标识，UTC 换日。智谱搜索与生成按实际尝试另共用 500/进程/UTC 日，重试再次计入，取消不退款。天气不使用智谱计数。单次上游默认 20 秒，方案总截止取 44 秒与两倍配置的较小值，限制后续外呼，不能中断同步 CPU。搜索/天气执行范围分别 12/17 秒。HTTP 断开、空/坏响应、超时、截止、429、余额不足、5xx、上游重试受限均有合成验证。单实例重启清空计数，无分布式额度或人民币硬上限，公网付费能力继续关闭。
- 方案按随机 ID、会话、任务、主体、版本共同校验，只有 ID 返回 400，变更任一引用字段返回 409，同时提交一个成功、一个 409。完整引用应当保密，持有整套引用仍可能操作方案。匿名引用不提供账号身份或跨设备权限保证。最多 128 条，有效期 30 分钟，过期失效与物理回收分开，重启丢失。天气和来源缓存各 64 项，地理编码缓存 128 项、有效期 24 小时。无跨进程知识切换一致性保障。

## 用户能控制什么

1. 未启用逐项记忆时，三个引擎两个视口实测 localStorage 仍有 yaspretty-xiaoy-task-state-v1、yaspretty-xiaoy-profile-v1、yaspretty-xiaoy-messages-v1、base-archive-collection。该路径 sessionStorage 0 键、IndexedDB 0 库、Cache Storage 0 项。此结果仅针对新上下文，浏览器 HTTP 缓存另计。普通对话及自述可以留在本机，共享设备应清除本站数据。
2. 逐项同意后才加入单独记忆，白名单、30 天、读不续期、当前显式条件优先、他人任务隔离、暂停停止读取和发送、删除、过期、跨标签和迟到响应、导出与写入失败见[阶段九隐私说明](xiaoy-rag-stage-9-privacy.md)。重新开始清对话和任务，记忆需另删。存储拒写或损坏不承诺已保存。普通对话、收藏、主动导出文件和历史浏览器备份需分别处理。
3. 本机分析默认关闭。可选环境先同意，照片由浏览器处理。PRNet 另行同意才向本站临时发送。纠正后的有限摘要按需带入，撤回后停止继续使用。外部检索和语言服务不得收到照片、关键点或网格。合成空图、模拟特征、取消解码、WASM/拓扑失败重试和无 WebGL 回退已测，未启用真实摄像头或 PRNet。切换、删除或卸载释放预览、位图和相机，不能保证浏览器或系统立即覆写内存。
4. 取消可阻止迟到结果被应用，已发送的第三方请求不能撤回。本机删除不清服务器内存或第三方留存，缓存失效不保证物理清零。隔离目录不含真实运行知识或用户档案，候选与指针保存在静态根目录外的 .runtime/knowledge，模型与临时文件不得放入 dist。使用专属账户，限制 Windows ACL，POSIX 新目录 0700、锁 0600，现有目录需另核权限。

## 智谱契约与代表性来源记录

以下时间均为 2026-12-24 北京时间。21:06:00～21:06:04 按同一批公开文档请求记录，未进行付费 API 调用。

|官方依据|可支撑内容|仍未确认|
|---|---|---|
|[Web Search](https://docs.bigmodel.cn/api-reference/工具-api/网络搜索.md)、[工具指南](https://docs.bigmodel.cn/cn/guide/tools/web-search.md)|POST /api/paas/v4/web_search，基础 search_std、高阶 search_pro、搜狗 search_pro_sogou、夸克 search_pro_quark。项目称 web-search-pro 的高阶功能对应文档中的 search_pro，不能传连字符字面值|账户的实际开通产品、白名单、多域名语法、配额及响应质量|
|[对话](https://docs.bigmodel.cn/api-reference/模型-api/对话补全.md)|open.bigmodel.cn，Bearer，POST /api/paas/v4/chat/completions，model、messages、max_tokens，校验 choices 和消息。可见 glm-4-flash-250414|代码默认 glm-4-flash 的账户可用性、模型版本、token 价格及实际输出|
|[价格](https://docs.bigmodel.cn/cn/guide/start/pricing.md)、[错误](https://docs.bigmodel.cn/cn/api/api-code.md)|页面元/次 Std 0.01、Pro 0.03、搜狗及夸克各 0.05。区分鉴权、429、余额、服务失败|合同、折扣、取消是否计费、真实账单和重试成本|
|[隐私](https://docs.bigmodel.cn/cn/terms/privacy-policy.md)、[协议](https://docs.bigmodel.cn/cn/terms/service-agreement.md)|最短必要期限及法定例外，原则上未经单独同意不作训练或优化，存在法律与服务必要例外|不能承诺零留存或即时删除，需核实适用合同和数据处理范围|
|21:04:53 [美国 FDA 眼部化妆品安全](https://www.fda.gov/cosmetics/cosmetic-products/eye-cosmetic-safety)|200，支持眼部化妆品不要共用、试用用一次性工具|仅限该安全建议，不证明某商品安全、批次召回或在华状态|
|21:40:36 [美国 FDA 召回清单](https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts)|200，明确未收录全部召回，三年后归档，终止标记有特定含义|最初猜测的召回路径 404。此清单无法证明某版本未召回，终止不等于从未发布。具体批次、更正和撤销未取得真实成对样本|
|21:04:45 [权利人入口](https://github.com/yyyyyu1311213/YasPretty-/issues/new?title=Product%20image%20rights%20request)，约 21:06 [仓库元数据](https://api.github.com/repos/yyyyyu1311213/YasPretty-)|未登录跳转登录页，元数据 200、仓库公开、议题启用、未归档。页脚及商品详情标明公开议题|未提交议题、未验证收件处理。公开渠道不能接收私密凭证，值守与删除闭环待确认|

本地使用 search_query、search_engine、search_intent=false、recency 和 content_size。搜狗 count 固定 10，域名与时间同时限定时 count 可能无效，夸克省略 count 并拒绝域名限制，不放宽条件。解析 search_result 中 title、link、media、publish_date、content，保留访问时刻去重，最多五条、每段最多 650 字。medium 为摘要，high 也不能保证原页完整。缺日期、对象错配、冲突、撤回均须限制结论。早先两个英文文档路径 404，Google 页面超时，均未用来证明许可。

## 许可判断和处置

- 锁文件未改。锁内许可标记统计 MIT 178、Apache-2.0 8、BSD-3-Clause 6、ISC 14、BSD-2-Clause 1、BlueOak 5、GSAP Standard 1、MPL-2.0 12、Unlicense 1、0BSD 1，webgl-constants 另查 MIT 文件。含开发和可选平台包，非生产包授权清单。保留依赖版权、NOTICE、MPL 文件级义务，复查 GSAP 和 React Bits 的额外限制，见 [README](../README.md)。项目无 LICENSE，负责人可选自有代码 MIT（保留声明）、Apache-2.0（含专利与通知条款）或保留权利（不给公众再利用许可）。不覆盖第三方数据和媒体，本轮未代为授权。
- @mediapipe/tasks-vision 0.10.17 的包许可声明 Apache-2.0，JS/WASM 再分发需保留适用通知，Face Landmarker 权重与 canonical 拓扑须分别确认来源版本和再分发权。历史浮动来源停用，散列只识别本机文件。PRNet 上游代码 MIT，下载脚本浮动分支、具体 checkpoint 与训练数据研究用途限制未解除；默认不部署这些权重或 worker。CSS 移除 Google Fonts 外部加载，使用本机字体。首页、指南、3D 和商品素材仍按各自来源检查，未取得整套公开授权。
- 111 张商品图授权仍 pending，历史参赛风险决定保留。29/35 号的原始页面缺口、35 条分享短链及人工表导航例外详见[审计台账](product-data-accuracy-audit.md)。不以免责声明、购买字段可用或 GitHub 可访问替代授权、官方店证明及有效删除响应。公开使用维持 **NO-GO**。
