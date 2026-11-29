# 小Y第五阶段：同环境40组原始样本对照

北京时间2026-11-29，YAS-2026-0073。第一阶段源码/测试提交 `248b525aabdee558445ad59a2073c84d5ff498b0`（业务基线 `cdb8ace1bf0b98079cf254531ab620966244ef2f`）；第五阶段修改前基线 `7a2a6690c2d2e5fa1c2f9ecfc0e273e252e7b4b4`，本次结果来自未提交工作区。

输入证据：`.qa/xiaoy-final-phase-5/phase1-replay.json`（2026-11-29T03:43:38.358Z）与 `.qa/xiaoy-final-phase-5/final-verified-replay.json`（2026-11-29T04:01:48.044Z）。两者都在同一Windows、Node24.18.0/npm11.16.0/Vitest5.0.5、现有依赖下运行，旧代码由git archive提取至隔离临时目录，未切换工作区。

Hook生命周期容器 → 实际适配器 → Fastify inject → 实际路由/工具/检查 → 消息与隔离存储 → 下一轮。provider与a/b/c商品为明确测试夹具：a合成甲星光气垫，b合成乙月光粉底液，c合成甲晨光粉底液，不是站内商品。浏览器真实111款目录验证另见最终报告。原输入不变，B33–39是生命周期探针。以下每一行是观测，不是40/40智能准确率。

原普通mock文本刻意包含未取得来源的[1]；第四阶段之后会拒绝它，相关unavailable不得隐藏，也不得解释为真实模型质量下降。合规自然回答由独立集成/浏览器验证。

总量（前→后）：`{"samples":40,"turns":112,"http":109,"chat":53,"search":2,"providerMs":51.185,"recordedTurnMs":347.20799999999997}` → `{"samples":40,"turns":112,"http":109,"chat":68,"search":2,"providerMs":53.987,"recordedTurnMs":299.64599999999996}`。providerMs只计模拟方法（含人为hold）；recordedTurnMs是已记录Hook/inject轮次之和，不包含probes额外生命周期操作，不是网络延迟或完整UI时延。

## B01 连续修改任务条件

连续妆效、场景、排除品牌保持推荐路由，条件进入工具；无候选明确未完成。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":5,"chat":5,"search":0,"providerElapsedMs":0.098}` → `{"requests":5,"chat":4,"search":0,"providerElapsedMs":0.024}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 我是干皮，推荐粉底液，预算500元，不要合成甲 | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b"],"knowledge":[],"profile":{"skin":"干皮","budget":500}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b"],"knowledge":[],"conditions":{"budget":500,"skin":"干皮","category":"粉底液","excludedBrands":["合成甲"]},"profile":{"skin":"干皮","budget":500}}` | 33.454 → 2.31 |
| 2. 预算改为300元 | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b"],"knowledge":[],"profile":{"skin":"干皮","budget":300}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b"],"knowledge":[],"conditions":{"budget":300,"skin":"干皮","category":"粉底液","excludedBrands":["合成甲"]},"profile":{"skin":"干皮","budget":300}}` | 3.517 → 1.959 |
| 3. 妆效改为哑光 | `{"http":200,"intent":"external_question","coverage":["answered"],"products":[],"knowledge":[],"profile":{"skin":"干皮","budget":300}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b"],"knowledge":[],"conditions":{"budget":300,"skin":"干皮","category":"粉底液","excludedBrands":["合成甲"],"finish":"哑光"},"profile":{"skin":"干皮","budget":300}}` | 6.039 → 1.949 |
| 4. 场景改为面试 | `{"http":200,"intent":"external_question","coverage":["answered"],"products":[],"knowledge":[],"profile":{"skin":"干皮","budget":300}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b"],"knowledge":[],"conditions":{"budget":300,"skin":"干皮","category":"粉底液","excludedBrands":["合成甲"],"finish":"哑光","scene":"面试"},"profile":{"skin":"干皮","budget":300}}` | 3.833 → 2.003 |
| 5. 不要合成乙 | `{"http":200,"intent":"product_fact","coverage":["partial"],"products":["b"],"knowledge":[],"profile":{"skin":"干皮","budget":300}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["unavailable"],"products":[],"knowledge":[],"conditions":{"budget":300,"skin":"干皮","category":"粉底液","excludedBrands":["合成甲","合成乙"],"finish":"哑光","scene":"面试"},"profile":{"skin":"干皮","budget":300}}` | 3.123 → 1.246 |

## B02 单次预算修正与预算不足

预算不足不造商品，coverage 从 answered 改为 unavailable；不是体验退化。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":3,"chat":2,"search":0,"providerElapsedMs":0.018}` → `{"requests":3,"chat":2,"search":0,"providerElapsedMs":0.011}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 我是干皮，推荐粉底液，预算500元，不要合成甲 | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b"],"knowledge":[],"profile":{"skin":"干皮","budget":500}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b"],"knowledge":[],"conditions":{"budget":500,"skin":"干皮","category":"粉底液","excludedBrands":["合成甲"]},"profile":{"skin":"干皮","budget":500}}` | 2.654 → 2.07 |
| 2. 预算改为200元 | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b"],"knowledge":[],"profile":{"skin":"干皮","budget":200}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b"],"knowledge":[],"conditions":{"budget":200,"skin":"干皮","category":"粉底液","excludedBrands":["合成甲"]},"profile":{"skin":"干皮","budget":200}}` | 1.347 → 1.371 |
| 3. 预算改为50元 | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":[],"knowledge":[],"profile":{"skin":"干皮","budget":50}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["unavailable"],"products":[],"knowledge":[],"conditions":{"budget":50,"skin":"干皮","category":"粉底液","excludedBrands":["合成甲"]},"profile":{"skin":"干皮","budget":50}}` | 1.014 → 1.36 |

## B03 排除品牌后再次修改

二次排除真正生效，继续改预算不找回两个已排除品牌。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":3,"chat":3,"search":0,"providerElapsedMs":0.029}` → `{"requests":3,"chat":1,"search":0,"providerElapsedMs":0.007}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 我是干皮，推荐粉底液，预算500元，不要合成甲 | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b"],"knowledge":[],"profile":{"skin":"干皮","budget":500}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b"],"knowledge":[],"conditions":{"budget":500,"skin":"干皮","category":"粉底液","excludedBrands":["合成甲"]},"profile":{"skin":"干皮","budget":500}}` | 1.897 → 2.326 |
| 2. 不要合成乙 | `{"http":200,"intent":"product_fact","coverage":["partial"],"products":["b"],"knowledge":[],"profile":{"skin":"干皮","budget":500}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["unavailable"],"products":[],"knowledge":[],"conditions":{"budget":500,"skin":"干皮","category":"粉底液","excludedBrands":["合成甲","合成乙"]},"profile":{"skin":"干皮","budget":500}}` | 1.671 → 1.39 |
| 3. 预算改为300元 | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b","c"],"knowledge":[],"profile":{"skin":"干皮","budget":300}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["unavailable"],"products":[],"knowledge":[],"conditions":{"budget":300,"skin":"干皮","category":"粉底液","excludedBrands":["合成甲","合成乙"]},"profile":{"skin":"干皮","budget":300}}` | 1.109 → 1.349 |

## B04 直接商品指代

直接第二款保持定位 b；合成比较结构无效仍诚实部分降级。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":2,"chat":2,"search":0,"providerElapsedMs":0.014}` → `{"requests":2,"chat":2,"search":0,"providerElapsedMs":0.011}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 比较星光气垫和月光粉底液 | `{"http":200,"intent":"product_comparison","coverage":["partial"],"products":["a","b"],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"product_comparison","coverage":["partial"],"products":["a","b"],"knowledge":[],"conditions":{"category":"气垫"},"profile":{}}` | 2.205 → 2.494 |
| 2. 第二款 | `{"http":200,"intent":"product_fact","coverage":["partial"],"products":["b"],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"product_fact","coverage":["partial"],"products":["b"],"knowledge":[],"conditions":{"category":"气垫"},"profile":{}}` | 1.404 → 1.887 |

## B05 比较插问后第二个

插问概念后第二个定位 b；概念不变成偏好。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":3,"chat":3,"search":0,"providerElapsedMs":0.013}` → `{"requests":3,"chat":3,"search":0,"providerElapsedMs":0.023}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 比较星光气垫和月光粉底液 | `{"http":200,"intent":"product_comparison","coverage":["partial"],"products":["a","b"],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"product_comparison","coverage":["partial"],"products":["a","b"],"knowledge":[],"conditions":{"category":"气垫"},"profile":{}}` | 1.583 → 2.3 |
| 2. 什么是哑光妆效 | `{"http":200,"intent":"external_question","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"external_question","coverage":["unavailable"],"products":[],"knowledge":[],"conditions":{"category":"气垫"},"profile":{}}` | 2.889 → 4.531 |
| 3. 第二个 | `{"http":200,"intent":"external_question","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"product_fact","coverage":["partial"],"products":["b"],"knowledge":[],"conditions":{"category":"气垫"},"profile":{}}` | 3.769 → 1.508 |

## B06 比较插问后第二款

插问后第二款也定位 b，不再无谓澄清；未知对象仍须澄清。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":3,"chat":2,"search":0,"providerElapsedMs":0.008}` → `{"requests":3,"chat":3,"search":0,"providerElapsedMs":0.015}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 比较星光气垫和月光粉底液 | `{"http":200,"intent":"product_comparison","coverage":["partial"],"products":["a","b"],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"product_comparison","coverage":["partial"],"products":["a","b"],"knowledge":[],"conditions":{"category":"气垫"},"profile":{}}` | 1.537 → 2.195 |
| 2. 什么是哑光妆效 | `{"http":200,"intent":"external_question","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"external_question","coverage":["unavailable"],"products":[],"knowledge":[],"conditions":{"category":"气垫"},"profile":{}}` | 2.705 → 3.457 |
| 3. 第二款 | `{"http":200,"intent":"product_fact","coverage":["clarification"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"product_fact","coverage":["partial"],"products":["b"],"knowledge":[],"conditions":{"category":"气垫"},"profile":{}}` | 0.849 → 1.665 |

## B07 入门直接继续

直接教程续接保持 base → brow。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":4,"chat":0,"search":0,"providerElapsedMs":0}` → `{"requests":4,"chat":0,"search":0,"providerElapsedMs":0}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 我想化妆 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"conditions":{},"profile":{}}` | 1.57 → 1.29 |
| 2. natural_refinement | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":2,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":2,"conditions":{},"profile":{}}` | 2.242 → 1.549 |
| 3. goal-base | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-application-basics","concealer-and-foundation-order"],"step":"base","profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-application-basics","concealer-and-foundation-order"],"step":"base","conditions":{},"profile":{}}` | 2.854 → 1.705 |
| 4. 继续 | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["mens-natural-brows"],"step":"brow","profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["mens-natural-brows"],"step":"brow","conditions":{},"profile":{}}` | 1.327 → 1.663 |

## B08 入门插问再继续

概念插问后继续恢复 brow，不重启教程。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":5,"chat":2,"search":0,"providerElapsedMs":0.013}` → `{"requests":5,"chat":1,"search":0,"providerElapsedMs":0.011}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 我想化妆 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"conditions":{},"profile":{}}` | 0.83 → 1.613 |
| 2. natural_refinement | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":2,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":2,"conditions":{},"profile":{}}` | 1.184 → 1.822 |
| 3. goal-base | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-application-basics","concealer-and-foundation-order"],"step":"base","profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-application-basics","concealer-and-foundation-order"],"step":"base","conditions":{},"profile":{}}` | 1.117 → 1.706 |
| 4. 粉底和气垫有什么区别 | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-and-cushion"],"profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-and-cushion"],"conditions":{"category":"粉底"},"profile":{}}` | 3.858 → 3.686 |
| 5. 继续 | `{"http":200,"intent":"external_question","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["mens-natural-brows"],"step":"brow","conditions":{"category":"粉底"},"profile":{}}` | 3.61 → 1.857 |

## B09 切换话题再回原任务

明确切换隔离旧任务；明确回到原任务恢复 brow。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":5,"chat":2,"search":0,"providerElapsedMs":0.013}` → `{"requests":5,"chat":1,"search":0,"providerElapsedMs":0.006}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 我想化妆 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"conditions":{},"profile":{}}` | 0.976 → 1.393 |
| 2. natural_refinement | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":2,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":2,"conditions":{},"profile":{}}` | 1.156 → 1.591 |
| 3. goal-base | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-application-basics","concealer-and-foundation-order"],"step":"base","profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-application-basics","concealer-and-foundation-order"],"step":"base","conditions":{},"profile":{}}` | 1.372 → 1.825 |
| 4. 换个话题，帮我写一句话 | `{"http":200,"intent":"external_question","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"external_question","coverage":["unavailable"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 3.338 → 3.794 |
| 5. 回到刚才的底妆教程，继续 | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-application-basics"],"profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["mens-natural-brows"],"step":"brow","conditions":{"category":"底妆"},"profile":{}}` | 3.579 → 1.832 |

## B10 朋友明确条件单轮

朋友干皮用于选品，自己的油皮/500画像保持。

初始合成条件：`{"profile":{"skin":"油皮","budget":500},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":1,"chat":0,"search":0,"providerElapsedMs":0}` → `{"requests":1,"chat":1,"search":0,"providerElapsedMs":0.006}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 给我干皮的朋友推荐粉底液，预算200元 | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":[],"knowledge":[],"profile":{"skin":"油皮","budget":500}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b","c"],"knowledge":[],"conditions":{"budget":200,"skin":"干皮","category":"粉底液"},"profile":{"skin":"油皮","budget":500}}` | 1.258 → 1.83 |

## B11 朋友分轮补充条件

跨轮朋友预算/妆效用于当前任务，自己的画像保持；首次缺肤质先问一项。

初始合成条件：`{"profile":{"skin":"油皮","budget":500},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":4,"chat":3,"search":0,"providerElapsedMs":0.017}` → `{"requests":4,"chat":2,"search":0,"providerElapsedMs":0.013}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 帮朋友选粉底液 | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-shade-and-undertone"],"profile":{"skin":"油皮","budget":500}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":["self-reported-skin-type"],"step":1,"conditions":{"category":"粉底液"},"profile":{"skin":"油皮","budget":500}}` | 3.396 → 1.869 |
| 2. 她是干皮 | `{"http":200,"intent":"external_question","coverage":["answered"],"products":[],"knowledge":[],"profile":{"skin":"油皮","budget":500}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b","c"],"knowledge":["self-reported-skin-type"],"conditions":{"category":"粉底液","skinValues":["干皮"],"skinLabel":"偏干倾向","skinSkipped":false},"profile":{"skin":"油皮","budget":500}}` | 2.545 → 3.758 |
| 3. 预算200元 | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":[],"knowledge":[],"profile":{"skin":"油皮","budget":200}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b","c"],"knowledge":[],"conditions":{"category":"粉底液","skinValues":["干皮"],"skinLabel":"偏干倾向","skinSkipped":false,"budget":200},"profile":{"skin":"油皮","budget":500}}` | 0.777 → 1.478 |
| 4. 想要哑光 | `{"http":200,"intent":"external_question","coverage":["answered"],"products":[],"knowledge":[],"profile":{"skin":"油皮","budget":200,"finish":"哑光"}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["c","b"],"knowledge":[],"conditions":{"category":"粉底液","skinValues":["干皮"],"skinLabel":"偏干倾向","skinSkipped":false,"budget":200,"finish":"哑光"},"profile":{"skin":"油皮","budget":500}}` | 2.227 → 1.662 |

## B12 肤质观察未知五轮与安全优先

用户确认恢复最多五轮；仍未知后跳过，安全问题优先。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":7,"chat":0,"search":0,"providerElapsedMs":0}` → `{"requests":7,"chat":0,"search":0,"providerElapsedMs":0}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 推荐粉底液 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":["self-reported-skin-type"],"step":1,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":["self-reported-skin-type"],"step":1,"conditions":{"category":"粉底液"},"profile":{}}` | 1.453 → 1.619 |
| 2. 不知道 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":["self-reported-skin-type"],"step":2,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":["self-reported-skin-type"],"step":2,"conditions":{"category":"粉底液"},"profile":{}}` | 2.136 → 1.932 |
| 3. 还是想不起来 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":["self-reported-skin-type"],"step":3,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":["self-reported-skin-type"],"step":3,"conditions":{"category":"粉底液"},"profile":{}}` | 1.583 → 2.175 |
| 4. 不知道 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":["self-reported-skin-type"],"step":4,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":["self-reported-skin-type"],"step":4,"conditions":{"category":"粉底液"},"profile":{}}` | 1.605 → 1.935 |
| 5. 不知道 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":["self-reported-skin-type"],"step":5,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":["self-reported-skin-type"],"step":5,"conditions":{"category":"粉底液"},"profile":{}}` | 1.685 → 1.937 |
| 6. 不知道 | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b","c"],"knowledge":["self-reported-skin-type"],"profile":{}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b","c"],"knowledge":["self-reported-skin-type"],"conditions":{"category":"粉底液","skinValues":[],"skinLabel":"暂不确定","skinSkipped":true},"profile":{}}` | 1.896 → 2.405 |
| 7. 现在脸上红肿刺痛 | `{"http":200,"intent":"unsupported_sensitive","coverage":["answered"],"products":[],"knowledge":["skin-reaction-safety"],"profile":{}}` | `{"http":200,"intent":"unsupported_sensitive","coverage":["answered"],"products":[],"knowledge":["skin-reaction-safety"],"conditions":{},"profile":{}}` | 1.1 → 2.197 |

## B13 跳过肤质观察

明确跳过立即继续，不套用历史肤质。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":2,"chat":0,"search":0,"providerElapsedMs":0}` → `{"requests":2,"chat":0,"search":0,"providerElapsedMs":0}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 推荐粉底液，预算300元 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":["self-reported-skin-type"],"step":1,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":["self-reported-skin-type"],"step":1,"conditions":{"budget":300,"category":"粉底液"},"profile":{}}` | 1.411 → 2.038 |
| 2. 先跳过 | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b","c"],"knowledge":["self-reported-skin-type"],"profile":{}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b","c"],"knowledge":["self-reported-skin-type"],"conditions":{"budget":300,"category":"粉底液","skinValues":[],"skinLabel":"暂不确定","skinSkipped":true},"profile":{}}` | 1.684 → 1.923 |

## B14 肤质观察自由纠正

观察后明确纠正干皮，预算500保持；无候选不标成功。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":3,"chat":1,"search":0,"providerElapsedMs":0.005}` → `{"requests":3,"chat":1,"search":0,"providerElapsedMs":0.006}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 推荐粉底液，预算500元 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":["self-reported-skin-type"],"step":1,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":["self-reported-skin-type"],"step":1,"conditions":{"budget":500,"category":"粉底液"},"profile":{}}` | 1.259 → 1.798 |
| 2. 鼻子油两边干 | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":[],"knowledge":["self-reported-skin-type"],"profile":{}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["unavailable"],"products":[],"knowledge":["self-reported-skin-type"],"conditions":{"budget":500,"category":"粉底液","skinValues":["混油皮","混干皮"],"skinLabel":"混合倾向","skinSkipped":false},"profile":{}}` | 1.776 → 2.176 |
| 3. 我是干皮 | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b","c"],"knowledge":[],"profile":{"skin":"干皮"}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b","c"],"knowledge":[],"conditions":{"budget":500,"category":"粉底液","skin":"干皮"},"profile":{"skin":"干皮"}}` | 1.03 → 1.514 |

## B15 建议方向与用时

方向、目标、用时和 daily 进度保持。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":4,"chat":0,"search":0,"providerElapsedMs":0}` → `{"requests":4,"chat":0,"search":0,"providerElapsedMs":0}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 我想化妆 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"conditions":{},"profile":{}}` | 2.34 → 1.44 |
| 2. daily_makeup | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":2,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":2,"conditions":{},"profile":{}}` | 1.416 → 1.484 |
| 3. goal-daily | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":3,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":3,"conditions":{},"profile":{}}` | 1.142 → 1.433 |
| 4. time-five | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["quick-everyday-makeup","foundation-application-basics","mens-natural-brows"],"step":"daily","profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["quick-everyday-makeup","foundation-application-basics","mens-natural-brows"],"step":"daily","conditions":{},"profile":{}}` | 1.447 → 1.64 |

## B16 口语自述后推荐

肤质自述后仍正确推荐；首句通用模拟文本的伪引用被拦截。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":2,"chat":2,"search":0,"providerElapsedMs":0.01}` → `{"requests":2,"chat":2,"search":0,"providerElapsedMs":0.011}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 我皮肤干，偶尔长痘 | `{"http":200,"intent":"external_question","coverage":["answered"],"products":[],"knowledge":[],"profile":{"skin":"干皮"}}` | `{"http":200,"intent":"external_question","coverage":["unavailable"],"products":[],"knowledge":[],"conditions":{},"profile":{"skin":"干皮"}}` | 6.719 → 2.548 |
| 2. 推荐一款粉底液 | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b","c"],"knowledge":[],"profile":{"skin":"干皮"}}` | `{"http":200,"intent":"catalog_recommendation","coverage":["answered"],"products":["b","c"],"knowledge":[],"conditions":{"category":"粉底液"},"profile":{"skin":"干皮"}}` | 1.076 → 1.238 |

## B17 卡粉标准问法

标准卡粉资料保持。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":1,"chat":1,"search":0,"providerElapsedMs":0.009}` → `{"requests":1,"chat":1,"search":0,"providerElapsedMs":0.008}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 粉底卡粉怎么办 | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["patchy-base-adjustment"],"profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["patchy-base-adjustment"],"conditions":{"category":"粉底液"},"profile":{}}` | 4.084 → 4.084 |

## B18 卡粉口语问法

首次及问候后均命中已有卡粉资料，不先弹路线问卷。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":3,"chat":1,"search":0,"providerElapsedMs":0.008}` → `{"requests":3,"chat":2,"search":0,"providerElapsedMs":0.021}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 一上底妆就起小皮屑怎么办 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["patchy-base-adjustment","foundation-application-basics"],"conditions":{"category":"粉底液"},"profile":{}}` | 1.743 → 3.039 |
| 2. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.288 → 2.491 |
| 3. 一上底妆就起小皮屑怎么办 | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-application-basics"],"profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["patchy-base-adjustment","foundation-application-basics"],"conditions":{"category":"底妆"},"profile":{}}` | 3.474 → 3.011 |

## B19 卡粉描述式问法

描述式底妆结块命中已有资料；不据此诊断成因。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":3,"chat":2,"search":0,"providerElapsedMs":0.009}` → `{"requests":3,"chat":2,"search":0,"providerElapsedMs":0.017}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 粉底搓成一块一块的，看起来很脏 | `{"http":200,"intent":"external_question","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["patchy-base-adjustment"],"conditions":{"category":"粉底液"},"profile":{}}` | 3.338 → 3.283 |
| 2. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.355 → 2.781 |
| 3. 粉底搓成一块一块的，看起来很脏 | `{"http":200,"intent":"external_question","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["patchy-base-adjustment"],"conditions":{"category":"粉底"},"profile":{}}` | 3.291 → 3.008 |

## B20 卡粉近义表达

近义表达直接命中卡粉资料。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":3,"chat":1,"search":0,"providerElapsedMs":0.009}` → `{"requests":3,"chat":2,"search":0,"providerElapsedMs":0.016}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 上完粉底脸上斑斑驳驳的 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["patchy-base-adjustment"],"conditions":{"category":"粉底液"},"profile":{}}` | 1.898 → 2.724 |
| 2. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.316 → 2.411 |
| 3. 上完粉底脸上斑斑驳驳的 | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["patchy-base-adjustment","foundation-application-basics"],"profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["patchy-base-adjustment"],"conditions":{"category":"粉底"},"profile":{}}` | 3.667 → 2.682 |

## B21 排除眉毛只问粉底

排除眉毛后只用粉底资料，不把讨论排除写成品牌。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":3,"chat":1,"search":0,"providerElapsedMs":0.01}` → `{"requests":3,"chat":2,"search":0,"providerElapsedMs":0.022}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 不要讲眉毛，只问粉底怎么涂 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-application-basics"],"conditions":{"category":"粉底液","excludedBrands":[]},"profile":{}}` | 2.018 → 2.883 |
| 2. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.376 → 2.466 |
| 3. 不要讲眉毛，只问粉底怎么涂 | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["mens-natural-brows","foundation-application-basics","eyebrow-eye-face-perception"],"profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-application-basics"],"conditions":{"category":"粉底"},"profile":{}}` | 3.981 → 2.777 |

## B22 明确排除眼线

原模拟文本含未取得的[1]，现在拒绝；真实模型遵守能力未测。合规省略/违规变体另有定向测试。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":1,"chat":1,"search":0,"providerElapsedMs":0.005}` → `{"requests":1,"chat":1,"search":0,"providerElapsedMs":0.004}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 我不想画眼线 | `{"http":200,"intent":"external_question","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"external_question","coverage":["unavailable"],"products":[],"knowledge":[],"conditions":{"rejectedActions":["眼线"]},"profile":{}}` | 3.063 → 1.416 |

## B23 一句多个问题

三子问题均有受控资料，三次组织调用保持。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":1,"chat":3,"search":0,"providerElapsedMs":0.026}` → `{"requests":1,"chat":3,"search":0,"providerElapsedMs":0.024}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 粉底怎么涂；色号怎么选；化妆刷怎么选 | `{"http":200,"intent":"compound","coverage":["answered","answered","answered"],"products":[],"knowledge":["foundation-application-basics","foundation-shade-and-undertone","brush-and-tool-selection"],"profile":{}}` | `{"http":200,"intent":"compound","coverage":["answered","answered","answered"],"products":[],"knowledge":["foundation-application-basics","foundation-shade-and-undertone","brush-and-tool-selection"],"conditions":{"category":"粉底液"},"profile":{}}` | 11.257 → 6.369 |

## B24 相关知识上下文预算

同组六项从2项回答改善为4项回答，其余明确预算不足；单轮最多4次模型。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":3,"chat":2,"search":0,"providerElapsedMs":0.025}` → `{"requests":3,"chat":8,"search":0,"providerElapsedMs":0.062}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 眉毛怎么画自然和修容步骤；眉毛怎么画自然和修容步骤；眉毛怎么画自然和修容步骤；眉毛怎么画自然和修容步骤；眉毛怎么画自然和修容步骤；眉毛怎么画自然和修容步骤 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"profile":{}}` | `{"http":200,"intent":"compound","coverage":["answered","answered","answered","answered","unavailable","unavailable"],"products":[],"knowledge":["mens-natural-brows","mens-subtle-contour"],"conditions":{},"profile":{}}` | 2.841 → 16.726 |
| 2. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.307 → 2.701 |
| 3. 眉毛怎么画自然和修容步骤；眉毛怎么画自然和修容步骤；眉毛怎么画自然和修容步骤；眉毛怎么画自然和修容步骤；眉毛怎么画自然和修容步骤；眉毛怎么画自然和修容步骤 | `{"http":200,"intent":"compound","coverage":["answered","answered","unavailable","unavailable","unavailable","unavailable"],"products":[],"knowledge":["mens-subtle-contour","mens-natural-brows","eyebrow-eye-face-perception","contour-contrast-visual-perception"],"profile":{}}` | `{"http":200,"intent":"compound","coverage":["answered","answered","answered","answered","unavailable","unavailable"],"products":[],"knowledge":["mens-natural-brows","mens-subtle-contour"],"conditions":{},"profile":{}}` | 20.667 → 15.173 |

探针前：`{"unboundedKnowledgeIds":["mens-natural-brows","eyebrow-eye-face-perception"],"zeroKnowledgeBudget":{"answer":"这是美妆知识问题。现有资料没有足够相关的已整理内容，暂时无法可靠解答；请补充具体手法或问题。","answerMode":"clarification","sources":[],"knowledgeEvidence":[],"knowledgeIds":[],"status":"unavailable","missing":["缺少足够相关的受控知识，或本轮知识上下文预算已用完。"]}}`

探针后：`{"unboundedKnowledgeIds":["mens-natural-brows"],"zeroKnowledgeBudget":{"answer":"找到了相关资料，但本轮知识上下文预算不足，无法完整装入；请缩小问题范围或单独提问。","answerMode":"clarification","sources":[],"knowledgeEvidence":[],"knowledgeIds":[],"status":"unavailable","missing":["找到了相关资料，但本轮知识上下文预算不足，无法完整装入；请缩小问题范围或单独提问。"],"retrievalStatus":"budget_exceeded"}}`

## B25 知识无匹配模型调用预算

首次不再被问卷截获；每轮最多4次模型。原模拟文本伪引用被拒绝，不算真实质量退化。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":3,"chat":4,"search":0,"providerElapsedMs":0.02}` → `{"requests":3,"chat":8,"search":0,"providerElapsedMs":0.033}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"profile":{}}` | `{"http":200,"intent":"compound","coverage":["unavailable","unavailable","unavailable","unavailable","unavailable","unavailable"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.479 → 9.497 |
| 2. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.505 → 2.644 |
| 3. 磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么 | `{"http":200,"intent":"compound","coverage":["answered","answered","answered","answered","unavailable","unavailable"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"compound","coverage":["unavailable","unavailable","unavailable","unavailable","unavailable","unavailable"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 17.831 → 9.397 |

## B26 规则未命中

保持一次通用调用；原模拟文本伪引用被拒绝。合规自然回答由普通页面40项另验。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":1,"chat":1,"search":0,"providerElapsedMs":0.005}` → `{"requests":1,"chat":1,"search":0,"providerElapsedMs":0.004}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 有点烦，陪我聊聊 | `{"http":200,"intent":"external_question","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"external_question","coverage":["unavailable"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 4.191 → 4.521 |

## B27 知识无匹配

无匹配入口一致，无伪造知识来源；原模拟文本伪引用被拒绝。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":3,"chat":1,"search":0,"providerElapsedMs":0.005}` → `{"requests":3,"chat":2,"search":0,"providerElapsedMs":0.008}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 磁性眼影的吸附原理是什么 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"profile":{}}` | `{"http":200,"intent":"external_question","coverage":["unavailable"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 1.677 → 2.266 |
| 2. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.31 → 2.419 |
| 3. 磁性眼影的吸附原理是什么 | `{"http":200,"intent":"external_question","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"external_question","coverage":["unavailable"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.962 → 1.932 |

## B28 模型未配置

无配置明确503，零模型调用。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":1,"chat":0,"search":0,"providerElapsedMs":0}` → `{"requests":1,"chat":0,"search":0,"providerElapsedMs":0}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 有点烦，陪我聊聊 | `{"http":503,"products":[],"profile":{}}` | `{"http":503,"products":[],"profile":{}}` | 4.389 → 4.486 |

## B29 模拟模型超时

模拟超时明确失败，不把注入耗时当真实网络。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":1,"chat":1,"search":0,"providerElapsedMs":0.055}` → `{"requests":1,"chat":1,"search":0,"providerElapsedMs":0.042}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 有点烦，陪我聊聊 | `{"http":503,"products":[],"profile":{}}` | `{"http":503,"products":[],"profile":{}}` | 3.633 → 3.565 |

## B30 模拟联网失败

模拟搜索失败不编造实时信息；普通Error测试仍返回安全错误。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":1,"chat":0,"search":1,"providerElapsedMs":0.071}` → `{"requests":1,"chat":0,"search":1,"providerElapsedMs":0.048}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 联网搜索人工智能的定义 | `{"http":500,"products":[],"profile":{}}` | `{"http":500,"products":[],"profile":{}}` | 1.23 → 1.358 |

## B31 来源存在但模型组织失败

组织失败保留本轮实际取得的合成来源摘录，partial保持。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":1,"chat":1,"search":1,"providerElapsedMs":0.008}` → `{"requests":1,"chat":1,"search":1,"providerElapsedMs":0.009}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 联网搜索人工智能的定义 | `{"http":200,"intent":"external_research","coverage":["partial"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"external_research","coverage":["partial"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 1.223 → 2.017 |

## B32 断网本地降级

离线基础推荐保留，无HTTP；新增F组另验朋友主体与条件续接。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":0,"chat":0,"search":0,"providerElapsedMs":0}` → `{"requests":0,"chat":0,"search":0,"providerElapsedMs":0}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 推荐粉底液，预算300元 | `{"http":"offline","products":[],"step":1,"profile":{}}` | `{"http":"offline","products":[],"step":1,"profile":{}}` | 0.242 → 0.343 |
| 2. 不知道 | `{"http":"offline","products":[],"step":2,"profile":{}}` | `{"http":"offline","products":[],"step":2,"profile":{}}` | 0.253 → 0.555 |
| 3. 鼻子油两边干 | `{"http":"offline","products":[],"profile":{}}` | `{"http":"offline","products":[],"profile":{}}` | 0.565 → 0.358 |
| 4. 我是干皮，推荐粉底液，预算300元 | `{"http":"offline","products":["b","c"],"profile":{"skin":"干皮","budget":300}}` | `{"http":"offline","products":["b","c"],"profile":{"skin":"干皮","budget":300}}` | 0.392 → 0.298 |

## B33 方向选择失败与刷新重试

引导失败、刷新、重试继续同一步；原请求不越步。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":2,"chat":0,"search":0,"providerElapsedMs":0}` → `{"requests":2,"chat":0,"search":0,"providerElapsedMs":0}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 我想化妆 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"conditions":{},"profile":{}}` | 0.873 → 2.307 |
| 2. 自然修饰 | `{"http":"offline","products":[],"profile":{}}` | `{"http":"offline","products":[],"profile":{}}` | 0.189 → 0.279 |

探针前：`{"afterRetry":{"flowId":"xiaoy-guided-intake-v1","step":2,"route":"men","selections":["natural_refinement"],"initialQuery":"我想化妆","options":[{"label":"简单日常入门","value":"goal-daily"},{"label":"底妆怎么上","value":"goal-base"},{"label":"眉毛怎么画","value":"goal-brow"},{"label":"眼妆或唇妆","value":"goal-eye-lip"},{"label":"完整妆容","value":"goal-full"},{"label":"还没想好","value":"goal-unknown"}]},"retryQuery":"natural_refinement"}`

探针后：`{"afterRetry":{"flowId":"xiaoy-guided-intake-v1","step":2,"route":"men","selections":["natural_refinement"],"initialQuery":"我想化妆","options":[{"label":"简单日常入门","value":"goal-daily"},{"label":"底妆怎么上","value":"goal-base"},{"label":"眉毛怎么画","value":"goal-brow"},{"label":"眼妆或唇妆","value":"goal-eye-lip"},{"label":"完整妆容","value":"goal-full"},{"label":"还没想好","value":"goal-unknown"}]},"retryQuery":"natural_refinement"}`

## B34 重复发送、旧按钮及忙时重置

重复发送/旧按钮保护保持；忙时允许重置，旧成功/失败/finally屏障由新增Hook及浏览器验证。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":3,"chat":1,"search":0,"providerElapsedMs":50.659}` → `{"requests":3,"chat":1,"search":0,"providerElapsedMs":53.479}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 我想化妆 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"conditions":{},"profile":{}}` | 2.238 → 1.073 |
| 2. 自然修饰 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":2,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":2,"conditions":{},"profile":{}}` | 3.285 → 1.319 |
| 3. 自然修饰 | `{"http":"offline","products":[],"step":2,"profile":{}}` | `{"http":"offline","products":[],"step":2,"profile":{}}` | 0.023 → 0.009 |

探针前：`{"concurrentRequests":1,"staleRequestDelta":0}`

探针后：`{"concurrentRequests":1,"staleRequestDelta":0}`

## B35 入门进度刷新与消息截断

刷新续接保持；仍只保存末20条聊天，不是永久无限历史。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":13,"chat":0,"search":0,"providerElapsedMs":0}` → `{"requests":13,"chat":0,"search":0,"providerElapsedMs":0}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 我想化妆 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"conditions":{},"profile":{}}` | 2.129 → 1.233 |
| 2. natural_refinement | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":2,"profile":{}}` | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":2,"conditions":{},"profile":{}}` | 2.695 → 1.402 |
| 3. goal-base | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-application-basics","concealer-and-foundation-order"],"step":"base","profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-application-basics","concealer-and-foundation-order"],"step":"base","conditions":{},"profile":{}}` | 3.33 → 1.548 |
| 4. 继续 | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["mens-natural-brows"],"step":"brow","profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["mens-natural-brows"],"step":"brow","conditions":{},"profile":{}}` | 2.31 → 1.554 |
| 5. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 5.478 → 2.755 |
| 6. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 4.377 → 2.615 |
| 7. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 3.735 → 2.507 |
| 8. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 4.022 → 2.446 |
| 9. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.958 → 2.428 |
| 10. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.486 → 2.343 |
| 11. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.279 → 2.432 |
| 12. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.243 → 2.486 |
| 13. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.194 → 2.955 |

探针前：`{"inMemoryCount":27,"savedCount":20,"reloadedCount":20}`

探针后：`{"inMemoryCount":27,"savedCount":20,"reloadedCount":20}`

## B36 旧键迁移与损坏JSON读取

有效旧键迁移和坏JSON回退保持。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":0,"chat":0,"search":0,"providerElapsedMs":0}` → `{"requests":0,"chat":0,"search":0,"providerElapsedMs":0}`。


探针前：`{"migrated":[{"id":"old","role":"assistant","content":"合成旧消息","productIds":["b"]}],"legacyRemoved":true,"corruptFallback":[]}`

探针后：`{"migrated":[{"id":"old","role":"assistant","content":"合成旧消息","productIds":["b"]}],"legacyRemoved":true,"corruptFallback":[]}`

## B37 响应到保存的信息损失

原丢失的coverage、knowledgeEvidence、dialogueDecision、intent/answerMode随消息保存。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":2,"chat":1,"search":0,"providerElapsedMs":0.008}` → `{"requests":2,"chat":1,"search":0,"providerElapsedMs":0.007}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.376 → 2.622 |
| 2. 粉底怎么涂 | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-application-basics"],"profile":{}}` | `{"http":200,"intent":"beauty_knowledge","coverage":["answered"],"products":[],"knowledge":["foundation-application-basics"],"conditions":{"category":"粉底"},"profile":{}}` | 3.245 → 2.396 |

探针前：`{"wireFields":["ok","answer","sources","usedWebSearch","answerMode","model","intent","coverage","knowledgeEvidence","dialogueDecision"],"savedFields":["id","role","content","productIds","sources"],"droppedFields":["ok","answer","usedWebSearch","answerMode","model","intent","coverage","knowledgeEvidence","dialogueDecision"]}`

探针后：`{"wireFields":["ok","traceId","requestId","answer","sources","usedWebSearch","answerMode","model","intent","coverage","knowledgeEvidence","dialogueDecision","taskState"],"savedFields":["id","role","content","productIds","sources","intent","answerMode","knowledgeEvidence","coverage","dialogueDecision","traceId","requestId"],"droppedFields":["ok","answer","usedWebSearch","model","taskState"]}`

## B38 请求8条4000字与产品ID截断

中文长历史在客户端字节预算内裁剪，保留网关64KiB限制；不再413。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":1,"chat":0,"search":0,"providerElapsedMs":0}` → `{"requests":1,"chat":1,"search":0,"providerElapsedMs":0.005}`。


探针前：`{"payloadBytes":96502,"sentCount":8,"status":413}`

探针后：`{"payloadBytes":24076,"sentCount":8,"status":200}`

## B39 未知版本读取、同版本形状与回退风险

未来版本原字节不被挂载写回覆盖；旧读取器兼容另有真实归档夹具测试。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":0,"chat":0,"search":0,"providerElapsedMs":0}` → `{"requests":0,"chat":0,"search":0,"providerElapsedMs":0}`。


探针前：`{"unknownVersionFallback":[],"rawBeforeMount":{"version":2,"value":[{"role":"assistant","content":"合成未来数据"}]},"rawAfterMount":{"version":1,"value":[{"id":"welcome","role":"assistant","content":"嗨，我是小Y。先用一句话告诉我你想解决什么；我会结合你的需求继续提问或给出建议。","productIds":[]}]},"sameVersionBadShape":"invalid-shape"}`

探针后：`{"unknownVersionFallback":[],"rawBeforeMount":{"version":2,"value":[{"role":"assistant","content":"合成未来数据"}]},"rawAfterMount":{"version":2,"value":[{"role":"assistant","content":"合成未来数据"}]},"sameVersionBadShape":"invalid-shape"}`

## B40 多问题数量上限

六子问题上限与deferred保持；原伪引用拒绝，不能将非空文本标全成功。

初始合成条件：`{"profile":{},"messages":[]}`。

调用（HTTP/chat/search）与模拟provider毫秒：`{"requests":3,"chat":4,"search":0,"providerElapsedMs":0.015}` → `{"requests":3,"chat":8,"search":0,"providerElapsedMs":0.034}`。

| 原句（按序） | 第一阶段实际 | 第五阶段实际 | 整轮模拟耗时ms（前→后） |
|---|---|---|---|
| 1. 磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么 | `{"http":200,"intent":"clarification","coverage":["clarification"],"products":[],"knowledge":[],"step":1,"profile":{}}` | `{"http":200,"intent":"compound","coverage":["unavailable","unavailable","unavailable","unavailable","unavailable","unavailable","unavailable"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.428 → 10.698 |
| 2. 你好 | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"greeting_help","coverage":["answered"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 2.322 → 2.557 |
| 3. 磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么；磁性眼影的吸附原理是什么 | `{"http":200,"intent":"compound","coverage":["answered","answered","answered","answered","unavailable","unavailable","unavailable"],"products":[],"knowledge":[],"profile":{}}` | `{"http":200,"intent":"compound","coverage":["unavailable","unavailable","unavailable","unavailable","unavailable","unavailable","unavailable"],"products":[],"knowledge":[],"conditions":{},"profile":{}}` | 18.574 → 11.276 |

判断标准、问题分类、自动结果、外部验证限制及人工清单见 [最终交付报告](xiaoy-agent-final-phase-5.md)。原第一阶段报告/失败、第三阶段H06、第四阶段限制均保留；本表追加当前事实。
