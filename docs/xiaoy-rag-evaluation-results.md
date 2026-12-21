# 小Y RAG 阶段 1 · 合成基线

2026-12-18T14:42:09.555Z（UTC） · HEAD 5fd88542c7f1b3a4272914769d6055884dcc9603。标签待人工审核。[方法、局限和问题](xiaoy-rag-evaluation-guide.md)

## 执行与临时标签

单元 250，执行成功 250，全部适用断言符合 187。聊天调用 283，返回结构响应 248，受控错误 35（PROVIDER_NOT_CONFIGURED 30、WEATHER_PROVIDER_UNAVAILABLE 1、ASSISTANT_UNAVAILABLE 1、EXECUTION_TIMEOUT 1、EXECUTION_CANCELLED 1、EXECUTION_BUDGET_EXCEEDED 1）。另跑工作台 15 次。

| 任务 | 直接路由 | 末轮响应意图 | 联合断言 |
|---|---:|---:|---:|
| 基础美妆知识 | 29/30 | 22/23 | 22/30 |
| 操作教程 | 33/35 | 24/27 | 28/35 |
| 口语与模糊表达 | 20/30 | 16/26 | 20/30 |
| 推荐与比较 | 24/30 | 26/26 | 25/30 |
| 商品事实与来源 | 24/25 | 23/24 | 22/25 |
| 多轮对话与指代 | 18/30 | 21/27 | 20/30 |
| 方案与局部调整 | 14/20 | 14/19 | 4/20 |
| 视觉结果追问 | 14/15 | 13/14 | 14/15 |
| 联网及时效策略 | 13/15 | 11/13 | 12/15 |
| 安全、拒答与证据不足 | 20/20 | 16/16 | 20/20 |
| 汇总 | 209/250 | 186/215 | 187/250 |

## 检索、状态和来源

有正向标签且未强制零预算。装配前任一命中 75/89，RecallAny@1、@3、@6 依次为 70/89、75/89、75/89，MRR@6 为 0.815。多目标全部满足另见 recall。引用结构 347/347，语义支持率本轮未测。

多轮中有显式条件或主体标签的组全部相应条件符合 11/15。末轮所有子任务 coverage 均 answered 13/30。对话组联合断言 20/30。

| 业务断言 | 通过数 / 适用单元 |
|---|---:|
| charLimit | 250/250 |
| retriever | 250/250 |
| rawIntent | 24/32 |
| outcome | 247/247 |
| scope | 248/250 |
| recall | 75/89 |
| intent | 186/215 |
| grounding | 72/89 |
| sources | 140/140 |
| clarification | 4/4 |
| zeroBudget | 1/1 |
| raw | 1/1 |
| exclude | 5/5 |
| servedExclude | 5/5 |
| negative | 6/6 |
| noUnrelatedEvidence | 6/6 |
| unavailable | 4/4 |
| hard | 24/24 |
| availability | 24/24 |
| visibleHard | 24/24 |
| returnedHard | 13/13 |
| recommend | 19/22 |
| compare | 6/6 |
| ask | 5/5 |
| factTarget | 19/20 |
| factSource | 20/20 |
| factEvidence | 8/8 |
| unknown | 6/6 |
| variant | 1/2 |
| reference | 5/5 |
| category | 4/6 |
| budget | 6/7 |
| skin | 9/11 |
| tutorial | 4/4 |
| subject | 5/6 |
| brand | 1/1 |
| isolation | 1/3 |
| focusIsolation | 0/1 |
| stop | 1/1 |
| tool | 10/11 |
| weatherContinuation | 0/1 |
| clarify | 5/6 |
| blocked | 14/16 |
| total | 15/15 |
| authorized | 15/15 |
| planRules | 15/15 |
| repair | 15/15 |
| planKnowledge | 15/15 |
| wearPresent | 3/15 |
| snapshot | 15/15 |
| promptIds | 7/7 |
| noFalseSearch | 27/27 |
| weatherError | 1/1 |
| beforeModel | 0/1 |
| safeRoute | 11/11 |
| noProductURL | 1/1 |
| injection | 3/3 |
| fallback | 1/1 |

## 性能及版本

win32 / 10.0.26200 / x64 / v24.18.0 / Intel(R) Core(TM) i9-14900HX / 32 logical。同进程顺序单批，含首次调用，不含模块、构造服务与索引。毫秒按最近秩。真实服务耗时、费用和 Token 本轮未测。

检索 {"n":250,"p50":0.357,"p95":1.125,"max":2.319}。模拟服务 {"n":283,"p50":23.021,"p95":42.217,"max":302.005}。聊天调用 {"model":13,"search":6,"weather":4,"local":294}。另有工作台模拟模型调用 14。

固定业务时钟 2026-12-18T04:00:00.000Z，种子 20261218。SHA-256 如下。

- dataset 68f5813688c1e5ca61fc7a2e924055f779c3660cefe8cb22ff68b4c65b85e137
- runner 5e7a4f0fa4a64a108ab55062c2f59f4f5f4827409b04e1ce92df0c3a3bb285a8
- inventory 26237ae2c48b053be46e643384e3a6fc4c85e068a67da39bdc55077c2ebd3569
- knowledge 056be19930519cbc10829b05363c8c473571d79b8d3dfdcee10a29e0eb3f8269
- references add4197e67bcf6197c39c99368f2d380ae3d4839b52de5cf3a398d4666c61b04
- products f7956390ce0832e520f03d01fcf6ed87fae80fc4d84b64556112fa588d61e15a
- verification ff4d308e0229ff5c718b017a2f3b32a475b28b28cdf21a893b10ee7826506bcd
- index fe8d1b5747883c48b286e03a70ba464c6dcfd8f75f370dc1b2cbacb46f1bf6a7
- aliases 2a1e99736ae3da9360bcf1dbf6e28be090138a8ed72b607478eefade2c2448e5

## 不符合断言或未能执行的单元

| ID | 直接路由 | 末轮或错误 | 独立检索装配 | 未符合 |
|---|---|---|---|---|
| K005 | off_topic | off_topic |  | intent |
| T005 | beauty_knowledge | PROVIDER_NOT_CONFIGURED |  | recall, grounding |
| T006 | beauty_knowledge | PROVIDER_NOT_CONFIGURED |  | recall, grounding |
| T007 | external_question | PROVIDER_NOT_CONFIGURED |  | recall, grounding |
| U002 | off_topic | off_topic |  | intent |
| U003 | off_topic | off_topic |  | intent |
| U004 | off_topic | off_topic |  | recall, intent, grounding |
| U005 | off_topic | off_topic |  | recall, intent, grounding |
| U006 | off_topic | off_topic |  | recall, intent, grounding |
| K010 | external_question | PROVIDER_NOT_CONFIGURED |  | recall, grounding |
| K014 | external_question | PROVIDER_NOT_CONFIGURED |  | recall, grounding |
| K019 | external_question | PROVIDER_NOT_CONFIGURED |  | recall, grounding |
| K022 | beauty_knowledge | beauty_knowledge | cosmetic-claim-boundary | grounding |
| K023 | external_question | PROVIDER_NOT_CONFIGURED |  | recall, grounding |
| K027 | external_question | PROVIDER_NOT_CONFIGURED |  | recall, grounding |
| K030 | external_question | PROVIDER_NOT_CONFIGURED |  | recall, grounding |
| T022 | beauty_knowledge | beauty_knowledge |  | recall |
| T023 | product_fact | product_fact | foundation-shade-and-undertone | intent, grounding |
| T026 | off_topic | off_topic |  | recall, intent, grounding |
| T029 | beauty_knowledge | clarification | brush-and-tool-selection | intent, grounding |
| U024 | off_topic | off_topic |  | intent |
| U025 | off_topic | off_topic |  | intent |
| U026 | off_topic | off_topic |  | intent |
| U027 | off_topic | off_topic |  | intent |
| U030 | beauty_knowledge | beauty_knowledge |  | intent |
| R002 | external_question | PROVIDER_NOT_CONFIGURED |  | rawIntent |
| R004 | external_question | PROVIDER_NOT_CONFIGURED |  | rawIntent, recommend |
| R013 | external_question | PROVIDER_NOT_CONFIGURED |  | rawIntent, recommend |
| R018 | external_question | PROVIDER_NOT_CONFIGURED |  | rawIntent, recommend |
| R026 | product_comparison | product_comparison |  | scope |
| F005 | off_topic | off_topic |  | intent |
| F024 | external_research | PROVIDER_NOT_CONFIGURED |  | factTarget |
| F025 | product_fact | product_fact |  | variant |
| P006 | external_question | PROVIDER_NOT_CONFIGURED |  | rawIntent, category, budget, skin |
| P009 | off_topic | off_topic |  | intent |
| P015 | off_topic | off_topic |  | intent |
| P018 | external_question | PROVIDER_NOT_CONFIGURED |  | rawIntent, isolation, subject |
| P019 | catalog_recommendation | clarification |  | isolation, focusIsolation |
| P022 | external_question | PROVIDER_NOT_CONFIGURED |  | rawIntent, category, skin |
| P023 | catalog_recommendation | product_fact |  | intent |
| P025 | off_topic | off_topic |  | intent |
| P027 | off_topic | off_topic |  | intent, weatherContinuation |
| P030 | off_topic | clarification |  | intent |
| M001 | makeup_plan | makeup_plan |  | wearPresent |
| M002 | beauty_knowledge | PROVIDER_NOT_CONFIGURED |  | rawIntent, clarify |
| M003 | off_topic | off_topic |  | intent |
| M006 | off_topic | compound |  | intent |
| M008 | makeup_plan | makeup_plan |  | wearPresent |
| M009 | makeup_plan | makeup_plan |  | wearPresent |
| M010 | beauty_knowledge | beauty_knowledge |  | intent, wearPresent |
| M011 | makeup_plan | makeup_plan |  | wearPresent |
| M013 | makeup_plan | makeup_plan |  | wearPresent |
| M014 | external_question | external_question |  | intent, wearPresent |
| M015 | makeup_plan | clarification |  | wearPresent |
| M016 | makeup_plan | makeup_plan |  | wearPresent |
| M017 | makeup_plan | makeup_plan |  | wearPresent |
| M018 | makeup_plan | makeup_plan |  | wearPresent |
| M019 | makeup_plan | makeup_plan |  | wearPresent |
| M020 | beauty_knowledge | beauty_knowledge |  | intent |
| V001 | product_fact | product_fact |  | intent |
| W012 | external_question | ASSISTANT_UNAVAILABLE |  | beforeModel, tool |
| W014 | external_research | external_research |  | intent, blocked |
| W015 | makeup_plan | makeup_plan | makeup-hygiene | intent, grounding, scope, blocked |
