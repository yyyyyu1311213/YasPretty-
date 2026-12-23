const { randomUUID, createHash } = require('node:crypto')
const { AppError } = require('../../errors.cjs')
const { sourceKey } = require('./tool-registry.cjs')

const ERROR_CODES = new Set(['EXECUTION_BUDGET_EXCEEDED', 'EXECUTION_TIMEOUT', 'EXECUTION_CANCELLED', 'UNPLANNED_TOOL',
  'TOOL_INPUT_INVALID', 'TOOL_OUTPUT_INVALID', 'PROVIDER_NOT_CONFIGURED', 'PROVIDER_TIMEOUT', 'PROVIDER_UNAVAILABLE',
  'PROVIDER_AUTH_ERROR', 'PROVIDER_RATE_LIMITED', 'PROVIDER_QUOTA_EXHAUSTED', 'PROVIDER_INVALID_RESPONSE',
  'PROVIDER_TRUNCATED', 'SEARCH_EMPTY', 'SEARCH_NO_CURRENT_SOURCES', 'WEATHER_PROVIDER_UNAVAILABLE',
  'ANSWER_CHECK_FAILED', 'ASSISTANT_UNAVAILABLE', 'KNOWLEDGE_RETRIEVAL_FAILED'])
const safeCode = (error) => ERROR_CODES.has(error?.code) ? error.code : 'EXECUTION_FAILED'
const traceId = () => `trace-${randomUUID()}`

// Compile only the route already chosen by intentRouter/intake. No text classification here.
function createExecutionPlan({ intent, guidance, weather = false, online = false, taskState, subtask = 1 }) {
  const path = guidance && ['ask', 'skin-knowledge', 'beginner', 'beginner-followup', 'knowledge', 'plan'].includes(guidance)
    ? guidance : ['greeting_help', 'clarification', 'unsupported_sensitive', 'off_topic', 'plan_adjustment', 'makeup_plan', 'catalog_recommendation', 'product_fact', 'product_comparison'].includes(intent)
      ? intent : weather && intent === 'beauty_knowledge' ? 'knowledge' : weather ? 'weather' : online ? 'research' : 'knowledge-or-direct'
  const steps = []
  const expected = { knowledge: 'retrieval_coverage', catalog: 'candidates', facts: 'fact_snapshot', model: 'validated_text', search: 'sources', weather: 'forecast', plan: 'makeup_plan', lesson: 'controlled_answer' }
  const add = (name, dependsOn = [], optional = false) => steps.push({ name, dependsOn, optional, expected: expected[name] })
  if (['ask', 'skin-knowledge', 'unsupported_sensitive', 'knowledge', 'catalog_recommendation'].includes(path)
    && !(path === 'knowledge' && weather)) add('knowledge', [], true)
  if (path === 'catalog_recommendation') { if (weather) add('weather', [], true); add('catalog'); add('model', ['catalog'], true) }
  else if (['product_fact', 'product_comparison'].includes(path)) { add('facts'); add('search', ['facts'], true); add('model', ['facts'], true) }
  else if (['plan', 'makeup_plan'].includes(path)) { if (weather) add('weather', [], true); add('plan'); add('model', ['plan'], true) }
  else if (path === 'weather') add('weather')
  else if (path === 'research') { add('search'); add('model', ['search'], true) }
  else if (['knowledge', 'knowledge-or-direct'].includes(path)) {
    if (weather) add('weather')
    add('knowledge', [], true)
    add('model', ['knowledge'], true)
  }
  // Guided lessons keep their existing local implementation; no model added.
  if (['beginner', 'beginner-followup'].includes(path)) add('lesson')
  else if (['knowledge', 'knowledge-or-direct'].includes(path) && intent === 'beauty_knowledge') add('lesson', ['knowledge'], true)
  if (!steps.some((s) => s.name === 'knowledge') && !['greeting_help', 'clarification', 'unsupported_sensitive', 'off_topic', 'plan_adjustment', 'weather', 'research'].includes(path)) add('knowledge', [], true)
  return Object.freeze({ path, intent, subtask, taskVersion: taskState?.schemaVersion || 1,
    revision: taskState?.revision || 0, steps: Object.freeze(steps),
    fallback: ['catalog_recommendation', 'product_fact', 'product_comparison', 'knowledge', 'plan', 'makeup_plan'].includes(path) ? 'controlled_local'
      : path === 'knowledge-or-direct' ? 'retrieved_knowledge_only' : path === 'research' ? 'retrieved_excerpt_only' : 'explicit_unavailable' })
}

function createExecution({ id = traceId(), requestId = '', signal, sink = () => {}, timeoutMs = 45000,
  limits = {}, now = Date.now, products = [], knowledge = [] } = {}) {
  const deadline = now() + timeoutMs
  const maximum = { model: 4, search: 3, weather: 6, total: 10, local: 64, ...limits }
  const counts = { model: 0, search: 0, weather: 0, total: 0, local: 0 }
  const productIds = new Set(products.map((p) => p.id))
  const knowledgeVersions = new Map(knowledge.map((entry) => [entry.id, entry.version]))
  let closed = false
  let denied = new Set()
  function emit(fields) {
    // Call sites supply only enumerated operations/codes and catalog-owned IDs.
    // Never serialize arguments, errors, task snapshots, URLs, or plan objects.
    try {
      const pending = sink({ event: 'assistant_execution', traceId: id, requestId, ...fields })
      pending?.catch?.(() => {})
    } catch { /* Observability must not affect answers. */ }
  }
  function check() {
    if (closed || signal?.aborted) throw new AppError('EXECUTION_CANCELLED', '本次请求已取消，尚未完成。', 499)
    if (now() >= deadline) throw new AppError('EXECUTION_TIMEOUT', '本轮处理已超时，未完成部分请稍后重试。', 504)
  }
  function consume(kind) {
    check()
    if (counts[kind] >= maximum[kind] || kind !== 'local' && counts.total >= maximum.total) {
      throw new AppError('EXECUTION_BUDGET_EXCEEDED', '本轮调用预算已用完，未完成部分请单独提问。', 503)
    }
    counts[kind] += 1
    if (kind !== 'local') counts.total += 1
  }
  function scope(plan, taskState) {
    const completed = new Set(), active = new Set(), statuses = new Map(), sourceKeys = new Set(), controllers = new Map()
    emit({ operation: 'plan', subtask: plan.subtask, intent: plan.intent, path: plan.path,
      taskRef: taskState?.taskId ? createHash('sha256').update(taskState.taskId).digest('hex').slice(0, 16) : null,
      taskVersion: plan.taskVersion, revision: plan.revision, steps: plan.steps.map((s) => s.name).filter(name=>!denied.has(name)), fallback: plan.fallback,
      limits: { ...maximum }, deadlineMs: Math.max(0, deadline - now()) })
    function begin(name) {
      check()
      if(denied.has(name)){
        emit({operation:'denied',tool:name,code:'USER_RESTRICTION'})
        throw new AppError('UNPLANNED_TOOL','本轮不使用该工具。',400)
      }
      const step = plan.steps.find((s) => s.name === name)
      if (!step || step.dependsOn.some((dep) => !completed.has(dep) && !active.has(dep))) throw new AppError('UNPLANNED_TOOL', '本轮执行步骤不符合计划。', 500)
      if (name === 'model' && statuses.get('knowledge') === 'failed') {
        throw new AppError('KNOWLEDGE_RETRIEVAL_FAILED', '资料处理失败，本轮不进入自由生成。', 503)
      }
      if (name === 'model' && statuses.get('knowledge') === 'budget_exceeded') {
        throw new AppError('EXECUTION_BUDGET_EXCEEDED', '相关资料未能装入，本轮不进入自由生成。', 503)
      }
      active.add(name)
      return now()
    }
    function finish(name, started, result, error, attempts) {
      active.delete(name)
      if (!error) completed.add(name)
      if (!error && result?.status) statuses.set(name, result.status)
      try {
        const ids = Array.isArray(result?.entries) ? result.entries.map((e) => e.id) : result?.knowledgeEvidence?.map((e) => e.id) || []
        const selected = Array.isArray(result) ? result.map((r) => r.product?.id) : result?.recommendedProductIds || (result?.productId ? [result.productId] : [])
        emit({ operation: 'tool', subtask: plan.subtask, tool: name, durationMs: Math.max(0, now() - started), attempts,
          status: error ? 'failed' : ['usable', 'partial', 'no_match', 'budget_exceeded', 'failed'].includes(result?.status) ? result.status : 'success',
          ...(error ? { code: safeCode(error) } : {}),
          productIds: selected.filter((value) => productIds.has(value)).slice(0, 12),
          knowledge: ids.filter((value) => knowledgeVersions.has(value)).slice(0, 8).map((value) => ({ id: value, version: knowledgeVersions.get(value) })) })
      } catch { /* Summary construction is also best effort. */ }
    }
    function parse(schema, value, code) {
      if (!schema.safeParse(value).success) throw new AppError(code, '本轮工具数据未通过校验。', 502)
      return value // Validation does not strip or rewrite domain data.
    }
    function accept(definition, result) {
      parse(definition.output, result, 'TOOL_OUTPUT_INVALID')
      if (definition.validate && !definition.validate(result)) throw new AppError('TOOL_OUTPUT_INVALID', '工具资料与受控版本不一致。', 502)
      for (const source of definition.sources?.(result) || []) sourceKeys.add(sourceKey(source))
      return result
    }
    return {
      plan, sourceKeys,
      sync(name, definition, input, invoke) {
        const started = begin(name)
        try {
          parse(definition.input, input, 'TOOL_INPUT_INVALID'); consume('local')
          const result = accept(definition, invoke())
          check(); finish(name, started, result, null, 1); return result
        } catch (error) { finish(name, started, null, error, 1); throw error }
      },
      async run(name, definition, input, invoke, { managedAttempts = false, timeoutMs: stepTimeout = 20000 } = {}) {
        const started = begin(name), controller = new AbortController()
        const parentSignals = [signal, ...plan.steps.find((step) => step.name === name).dependsOn.map((dep) => controllers.get(dep)?.signal)].filter(Boolean)
        controllers.set(name, controller)
        let attempts = 0, timer, onAbort
        try {
          parse(definition.input, input, 'TOOL_INPUT_INVALID')
          if (!definition.remote) consume('local')
          const beforeAttempt = () => { check(); if (controller.signal.aborted) throw new AppError('EXECUTION_TIMEOUT', '本步骤已超时。', 504); consume(name); attempts += 1 }
          if (definition.remote && !managedAttempts) beforeAttempt()
          const remaining = Math.min(stepTimeout, deadline - now())
          const cancelled = new Promise((_, reject) => {
            onAbort = () => { controller.abort(); reject(new AppError('EXECUTION_CANCELLED', '本次请求已取消。', 499)) }
            parentSignals.forEach((parent) => parent.addEventListener('abort', onAbort, { once: true }))
            timer = setTimeout(() => { controller.abort(); reject(new AppError('EXECUTION_TIMEOUT', '本步骤响应超时，尚未完成。', 504)) }, remaining)
          })
          const result = await Promise.race([Promise.resolve().then(() => invoke({ signal: controller.signal, deadline,
            timeoutMs: remaining, beforeAttempt })), cancelled])
          check()
          accept(definition, result)
          finish(name, started, result, null, attempts || 1)
          return result
        } catch (error) { finish(name, started, null, error, attempts); throw error }
        finally {
          clearTimeout(timer)
          parentSignals.forEach((parent) => parent.removeEventListener('abort', onAbort))
          controllers.delete(name)
        }
      },
      outcome(coverage, repaired = false, issues = [], metadata = {}) {
        emit({ operation: 'check', subtask: plan.subtask, status: coverage.status, repaired,
          issues: issues.filter((code) => ['EMPTY_ANSWER', 'INVALID_PRODUCT', 'INVALID_SOURCE', 'REJECTED_ACTION', 'MISSING_CURRENT_SOURCE', 'SEARCH_RESULT_NOT_RELEVANT', 'UNSAFE_RESEARCH_ROUTE', 'UNSUPPORTED_CLAIM'].includes(code)),
          answerMode: ['model', 'knowledge', 'search', 'weather', 'clarification', 'local'].includes(metadata.answerMode) ? metadata.answerMode : null,
          retrievalStatus: ['usable', 'partial', 'no_match', 'budget_exceeded', 'failed'].includes(metadata.retrievalStatus) ? metadata.retrievalStatus : null,
          missingKind: coverage.status === 'clarification' ? 'input_required' : coverage.missing.length ? 'evidence_or_result_incomplete' : null,
          fallback: repaired ? 'answer_check' : metadata.answerMode === 'local' ? 'controlled_local' : null,
          missingCount: coverage.missing.length, productIds: coverage.productIds.filter((value) => productIds.has(value)),
          knowledge: coverage.knowledgeIds.filter((value) => knowledgeVersions.has(value)).map((value) => ({ id: value, version: knowledgeVersions.get(value) })) })
      },
    }
  }
  return { restrict(names){denied=new Set(names);for(const tool of denied) emit({operation:'denied',tool,code:'USER_RESTRICTION'})}, id, requestId, scope, check, counts,
    failure(subtask, error) { emit({ operation: 'subtask', subtask, status: 'unavailable', code: safeCode(error) }) },
    result(result) { emit({ operation: 'result', status: result.coverage?.every((item) => item.status === 'answered') ? 'answered' : 'incomplete',
      coverage: (result.coverage || []).map((item, index) => ({ subtask: index + 1, status: item.status, missingCount: item.missing.length })),
      revision: result.taskState?.revision || 0 }) },
    close(error) { closed = true; emit({ operation: 'complete', status: error ? 'failed' : 'finished', ...(error ? { code: safeCode(error) } : {}), counts: { ...counts } }) } }
}

module.exports = { createExecutionPlan, createExecution, traceId, safeCode }
