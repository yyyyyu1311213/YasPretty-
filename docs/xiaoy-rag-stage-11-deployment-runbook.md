# R.111 阶段 11 · 单实例运行与回退

2026-12-24 北京时间，S11-10～15。仅授权本机隔离演练。当前不建议公网开放。

## 从新目录启动

使用 Node 24.18.0 和 npm 11.16，锁文件安装，其他 Node 版本未测。以独立低权限账户运行。使用完整可信源码或以下候选构建输入包解压到新目录，不要把根目录直接作为静态目录。在没有私有 .env 的新环境中运行。

```powershell
npm ci --no-audit --no-fund
$env:YAS_BUILD_LOCAL_VISION='0'
npm run build
$env:NODE_ENV='production'
$env:YASPRETTY_HOST='127.0.0.1'
$env:FISHTALK_PORT='8787'
$env:TRUST_PROXY='false'
$env:FACE_RECONSTRUCTION_ENABLED='false'
Remove-Item Env:ZHIPU_API_KEY -ErrorAction SilentlyContinue
Remove-Item Env:PUBLIC_ORIGIN -ErrorAction SilentlyContinue
npm start
```

已缓存依赖时两目录实际使用 `npm ci --offline --no-audit --no-fund`，旧版 203 包 42 秒，候选 203 包 44 秒。没有缓存时需访问受信软件源。`npm start` 由 Fastify 同源提供页面与 API，不自动构建。另开终端运行 `Invoke-RestMethod http://127.0.0.1:8787/api/health`，期望 ok、ready 和 services.assistant=false。再打开首页和小Y，核对七步及预算，确认静态文件和知识都可用。true 也只表示配置存在。无 Key 可做站内业务，天气仍可能访问 Open-Meteo。要保证离线，隔离网络出口，勿仅依赖无 Key。测试脚本注入合成适配器。

- 配置见 [示例](../.env.example)。默认构建不连网准备模型。仅在许可明确的本地环境备好 public/models/mediapipe 下既有 task 和拓扑，用 `npm run setup:face-engines` 离线核验，再在构建进程设 YAS_BUILD_LOCAL_VISION=1。脚本使用 0.10.17 包内 WASM 与胶水，六件先统一校验大小、文件类型及固定 SHA-256，再逐文件临时写入并改名。缺失或不符即失败，不切换半成品。恢复 0 后重建。PRNet 为独立后端开关，保持 false。开发服务器不能用于公开托管。
- 在线能力另核合同与费控后才能通过服务端环境提供 ZHIPU_API_KEY。ZHIPU_MODEL 默认 glm-4-flash，ZHIPU_SEARCH_ENGINE 默认 search_std，ZHIPU_MAX_TOKENS 4096，UPSTREAM_TIMEOUT_MS 20000。WEATHER_PROXY_URL 留空时仍应核查系统代理和出口。每日上限、代理信任、隐私和各变量实际含义见[边界](xiaoy-rag-stage-11-security-privacy.md)。单实例、单进程，禁止依靠多实例扩容实现全局额度。
- 代码、锁文件和 dist 只读，运行知识单独持久化，不放在静态目录。服务账户只读已发布资料，维护账户受限写入 .runtime/knowledge，定期独立备份审核、阻断和历史记录。应用发布不打包或覆盖运行数据。记录版本、traceId、错误码、路由模板与耗时，限权短期保留，关闭代理明文访问日志。按小时复查 429、5xx、RSS、截止和上游尝试计数。启动失败停止自动重试，先核配置。重启前停流量、等待请求完成，再发 SIGTERM 或控制台 Ctrl+C，恢复后重验健康和业务。
- 未上线的同机 Nginx 示例。仅在域名、证书、网络和发布均获授权后替换 example.test 及证书路径，设 PUBLIC_ORIGIN=https://example.test 和 TRUST_PROXY=true。关闭直接公网 Node 端口，拒绝其他 Host，HTTP 转 HTTPS。外层另做持久额度和速率控制，不透传任意代理链。

```nginx
server {
    listen 443 ssl;
    server_name example.test;
    ssl_certificate /etc/ssl/yas/fullchain.pem;
    ssl_certificate_key /etc/ssl/yas/privkey.pem;
    access_log off;
    client_max_body_size 64k;
    location ^~ /models/ { return 404; }
    location / {
        proxy_pass http://127.0.0.1:8787;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header Forwarded "";
        proxy_cache off;
        proxy_read_timeout 50s;
    }
}
```

API 和错误 no-store，带散列的 JS/CSS 一年 immutable，其他静态资源 no-cache 重新验证。切换版本时保留旧指纹资源至旧页面退出或提示刷新。此代理配置未做现场 TLS 验证。

## 回退点与实际演练

发生引用串用、预算错误、撤回失效、意外外发、费用异常、连续健康或七步失败时先停止相关流量和外呼，记录北京时间、现用制品、受控错误、配置版本和影响范围。保留诊断证据。代码和运行数据分开恢复。

|本机 .qa/r111-11 下材料|身份与用途|
|---|---|
|stage10-75fc93e.zip|git archive 自 75fc93e25e4c815c9c8f6104384f09ed230faa25，239575293 字节，1990 条，SHA-256 f1e54209add27ce55dafeade3277bae1a2789ef61c5bf193d732f219d8f48645。正式回退点是该已归档提交|
|s11-acceptance-inputs.zip|587 项构建输入及 manifest-acceptance.json，12389040 字节，SHA-256 d54a8ccadb1e2cc56e945758240fabf784c5e44b0a498dc1d4f8b7b9afd35980。仅本机构建和运行所需范围，不含完整验收套件、历史、运行库或本轮文档，未经归档|
|old、candidate|独立安装和构建目录。默认候选 dist 共 232 文件、13415714 字节，与工作树逐件 SHA-256 相同。锁、输入、产物和回退证据见[结果](xiaoy-rag-stage-11-results.json)|

1. 先用 Get-FileHash 校验 ZIP，解压到独立新目录并按文件清单复核。初次 tar 解包遗漏 12 个 Unicode 路径，已改用 Python zipfile 完整性和逐项字节核验补齐。阶段十构建脚本可能联网，仅使用已备、已核对的本机资源和隔离制品。不要在生产临时执行旧下载脚本。
2. 备份当前有效配置和最新撤回状态，确保候选与旧版都可读同一份最新阻断记录。核查版本兼容与公开范围。如旧版不能落实撤回、代理、许可或额度，保持服务关闭。**旧版实际返回模型 200**，必须外层继续阻断 /models/ 并保持 PRNet 关闭，禁止把旧版直接切向公众。
3. 从仓库根目录复跑下列脚本。仅接受 .qa 内两个不同且无私有配置、无运行知识的已构建目录。使用同一个随机回环端口，逐个启动、验证并结束子进程。真实运营切换应以服务管理器切换工作目录和成套配置，停旧后启新，不能只覆盖 index.html。

```powershell
$env:YAS_RAG_OUTPUT_DIR=".qa/drill-$(Get-Date -Format yyyyMMddHHmmss)"
New-Item -ItemType Directory $env:YAS_RAG_OUTPUT_DIR
node scripts/stage11-rollback.mjs .qa/r111-11/old .qa/r111-11/candidate
```

|验证项|实际结果|
|---|---|
|配置错误恢复|端口 0 启动拒绝，退出 1，错误不带目录，恢复合法端口后正常|
|应用、重启、基线、恢复|候选 → 重启 → 阶段十 → 恢复候选，健康及 500 元内七步均 4/4，HTML SHA-256 前缀 cd5f01f4 → cd5f01f4 → 80c7f5cc → cd5f01f4|
|跨进程方案|上个进程的引用 3/3 返回 409，必须重新生成。重启重置内存额度|
|可选视觉|模型 HEAD 404 → 404 → 200 → 404。隔离无模型强开构建失败，恢复默认后构建成功。已备资源单独构建通过|
|知识中断和撤回|独立合成目录 37/37，含 atomic-failure、withdraw-live、rollback-live、no-revival。旧审核不复用，切换失败保留有效指针，回退仍排除永久撤回。未发布真实候选|
|本机旧数据|归档读取兼容测试 3/3，当前定向验证 10/10，无真实浏览器档案迁移|

代码回退不会找回已删浏览器数据、第三方网页、在途响应、配额账本或失效方案。未演练整机损坏、跨机器恢复、真实反向代理或真实付款账户。公共 Git 历史如需反向提交，先核依赖和授权，再用 `git revert <sha>` 从新到旧处理必要范围，记录原提交、原因、反向提交和复验；禁止强推或移动旧标签。
