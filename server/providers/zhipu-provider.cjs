const { z } = require('zod')
const { AppError } = require('../errors.cjs')

const chatResponseSchema = z.object({
  choices: z.array(z.object({
    message: z.object({ content: z.string().trim().min(1) }).passthrough(),
  }).passthrough()).min(1),
}).passthrough()

const searchResponseSchema = z.object({
  search_result: z.array(z.object({
    title: z.string().optional(),
    link: z.string().optional(),
    content: z.string().optional(),
    media: z.string().optional(),
    publish_date: z.string().optional(),
  }).passthrough()).max(10).default([]),
}).passthrough()

const { readJsonLimited, publicUrl: safeUrl } = require('./external-policy.cjs')

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function retryDelay(response, fallbackMs) {
  const value = response.headers?.get?.('retry-after')
  if (value === null || value === undefined || value === '') return fallbackMs
  const seconds = Number(value)
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(2000, Math.round(seconds * 1000))
  return fallbackMs
}

async function upstreamErrorCode(response) {
  try {
    const body = await readJsonLimited(response)
    return String(body?.code || body?.error?.code || '')
  } catch {
    return ''
  }
}

function createZhipuProvider({
  apiKey,
  model,
  searchEngine = 'search_std',
  maxTokens = 4096,
  timeoutMs,
  consumeAttempt = () => {},
  fetchImpl = globalThis.fetch,
  waitImpl = wait,
  now = () => Date.now(),
}) {
  const quotaCooldowns = new Map()

  async function request(pathname, payload, responseSchema, requestOptions = {}) {
    if (!apiKey) {
      throw new AppError('PROVIDER_NOT_CONFIGURED', '智能服务暂未配置，请使用站内推荐或稍后再试。', 503)
    }

    const cooldownUntil = quotaCooldowns.get(pathname) || 0
    if (cooldownUntil > now()) {
      throw new AppError('PROVIDER_QUOTA_EXHAUSTED', '智能服务当前没有可用额度，请使用站内推荐或联系维护者补充额度。', 503)
    }

    const requestTimeoutMs = requestOptions.timeoutMs || timeoutMs
    const maxAttempts = requestOptions.maxAttempts || 2
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (requestOptions.signal?.aborted) throw new AppError('EXECUTION_CANCELLED', '本次请求已取消。', 499)
      const remaining = (requestOptions.deadline || Infinity) - now()
      if (remaining <= 0) throw new AppError('EXECUTION_TIMEOUT', '本轮处理已超时。', 504)
      requestOptions.beforeAttempt?.()
      consumeAttempt()
      const controller = new AbortController()
      const abort = () => controller.abort()
      requestOptions.signal?.addEventListener('abort', abort, { once: true })
      const timer = setTimeout(() => controller.abort(), Math.min(requestTimeoutMs, remaining))
      try {
        const response = await fetchImpl(`https://open.bigmodel.cn${pathname}`, {
          method: 'POST', redirect: 'error',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        })

        if (!response.ok) {
          const upstreamCode = await upstreamErrorCode(response)
          if (response.status >= 500 && attempt < maxAttempts - 1) {
            await waitImpl(retryDelay(response, 250))
            continue
          }
          if (response.status === 401 || response.status === 403) {
            throw new AppError('PROVIDER_AUTH_ERROR', '智能服务配置无效，请联系项目维护者。', 503)
          }
          if (response.status === 429) {
            if (upstreamCode === '1113') {
              quotaCooldowns.set(pathname, now() + 5 * 60 * 1000)
              throw new AppError('PROVIDER_QUOTA_EXHAUSTED', '智能服务当前没有可用额度，请使用站内推荐或联系维护者补充额度。', 503)
            }
            if (attempt < maxAttempts - 1) {
              await waitImpl(retryDelay(response, 500))
              continue
            }
            throw new AppError('PROVIDER_RATE_LIMITED', '智能服务当前繁忙，请稍后再试。', 503)
          }
          throw new AppError('PROVIDER_UNAVAILABLE', '智能服务暂时不可用，请稍后再试。', 502)
        }

        let data
        try {
          data = await readJsonLimited(response)
        } catch {
          throw new AppError('PROVIDER_INVALID_RESPONSE', '智能服务返回了无法解析的内容。', 502)
        }

        const parsed = responseSchema.safeParse(data)
        if (!parsed.success) {
          throw new AppError('PROVIDER_INVALID_RESPONSE', '智能服务返回格式异常。', 502)
        }
        if (controller.signal.aborted) throw new AppError('PROVIDER_TIMEOUT', '智能服务响应超时。', 502)
        quotaCooldowns.delete(pathname)
        return parsed.data
      } catch (error) {
        if (requestOptions.signal?.aborted) throw new AppError('EXECUTION_CANCELLED', '本次请求已取消。', 499)
        if (error instanceof AppError) throw error
        const timedOut = error?.name === 'AbortError'
        if (attempt < maxAttempts - 1) {
          await waitImpl(timedOut ? 300 : 250)
          continue
        }
        throw new AppError(
          timedOut ? 'PROVIDER_TIMEOUT' : 'PROVIDER_UNAVAILABLE',
          timedOut ? '智能服务响应超时，请稍后再试。' : '智能服务连接失败，请稍后再试。',
          502,
        )
      } finally {
        clearTimeout(timer)
        requestOptions.signal?.removeEventListener('abort', abort)
      }
    }

    throw new AppError('PROVIDER_UNAVAILABLE', '智能服务暂时不可用，请稍后再试。', 502)
  }

  return {
    executionControls: true,
    configured: Boolean(apiKey),
    modelName: model,

    async chat(messages, options = {}) {
      const data = await request('/api/paas/v4/chat/completions', {
        model,
        temperature: 1,
        top_p: 0.95,
        stream: false,
        max_tokens: maxTokens,
        messages,
      }, chatResponseSchema, options)
      const text = data.choices[0].message.content.trim()
      const reason = data.choices[0].finish_reason
      const finishReason = typeof reason === 'string' ? reason : null
      if (options.includeMetadata) return { text, finishReason }
      if (finishReason && finishReason !== 'stop') throw new AppError('PROVIDER_TRUNCATED', '智能回答没有完整结束。', 502)
      return text
    },

    async search(query, options = {}) {
      if (!z.string().trim().min(1).max(70).safeParse(query).success ||
          !['search_std','search_pro','search_pro_sogou','search_pro_quark'].includes(options.searchEngine || searchEngine))
        throw new AppError('TOOL_INPUT_INVALID', '检索请求无效。', 400)
      const domains = Array.isArray(options.domains) ? options.domains
        .map((domain) => String(domain || '').toLowerCase().replace(/^www\./, '').trim())
        .filter((domain) => /^[a-z0-9.-]+$/.test(domain) && !domain.startsWith('.') && !domain.endsWith('.'))
        .slice(0, 8) : []
      const engine = options.searchEngine || searchEngine
      if (engine === 'search_pro_quark' && domains.length)
        throw new AppError('TOOL_INPUT_INVALID', '当前引擎不支持指定搜索范围。', 400)
      const data = await request('/api/paas/v4/web_search', {
        search_query: String(query || '').trim().slice(0, 70),
        search_engine: options.searchEngine || searchEngine,
        // The assistant router has already decided this is a current-fact query.
        // Skip a second intent gate so explicit weather/news requests are searched.
        search_intent: false,
        ...(engine === 'search_pro_quark' ? {} : {
          count: engine === 'search_pro_sogou' ? 10 : Math.max(1, Math.min(10, options.count || 5)),
        }),
        search_recency_filter: options.recency || 'noLimit',
        content_size: options.contentSize || 'medium',
        ...(domains.length ? { search_domain_filter: domains.join(',') } : {}),
      }, searchResponseSchema, options)

      const seen = new Set()
      const accessedAt = new Date(now()).toISOString()
      const results = data.search_result.map((result) => {
        const title = String(result.title || '').replace(/（发布时间[^）]*）\s*$/, '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300)
        const url = safeUrl(result.link || '')
        const content = String(result.content || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 650)
        const publisher = String(result.media || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200)
        const rawUrl = result.link || ''
        const publishDate = String(result.publish_date || '').trim().slice(0, 30)
        return { title, url, rawUrl, content, publisher, publishDate, accessedAt, acquisition: 'search_summary' }
      }).filter((result) => {
        if (!result.title || !result.url || !result.content || seen.has(result.url)) return false
        seen.add(result.url)
        return true
      }).slice(0, 5)

      if (!results.length) {
        throw new AppError('SEARCH_EMPTY', '联网检索没有返回可用来源。', 502)
      }
      return results
    },
    searchEngineName: searchEngine,
  }
}

module.exports = { createZhipuProvider }
