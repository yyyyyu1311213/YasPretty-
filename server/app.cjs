const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const Fastify = require('fastify')
const { LogController } = Fastify
const helmet = require('@fastify/helmet')
const rateLimit = require('@fastify/rate-limit')
const fastifyStatic = require('@fastify/static')
const { loadConfig } = require('./config.cjs')
const { AppError, publicError } = require('./errors.cjs')
const {
  assistantRequestSchema,
  assistantErrorResponseSchema,
  makeupPlanRequestSchema,
  makeupPlanResponseSchema,
} = require('./schemas.cjs')
const { createZhipuProvider } = require('./providers/zhipu-provider.cjs')
const { createExternalProvider } = require('./providers/external-provider.cjs')
const { createAssistantService } = require('./services/assistant-service.cjs')
const { traceId } = require('./services/assistant/execution.cjs')
const { createMakeupPlanService } = require('./services/makeup-plan-service.cjs')
const { createFaceReconstructionProvider } = require('./providers/face-reconstruction-provider.cjs')
const { registerFaceRoutes } = require('./face-reconstruction/routes.cjs')

const ROOT = path.resolve(__dirname, '..')
const DIST = path.join(ROOT, 'dist')

function parseInput(schema, value) {
  const result = schema.safeParse(value)
  if (result.success) return result.data
  throw new AppError('VALIDATION_ERROR', '请求参数不符合要求。', 400, {
    details: result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
  })
}

function createDailyQuota(limit) {
  let activeDate = ''
  const counts = new Map()
  return {
    consume(identifier) {
      const today = new Date().toISOString().slice(0, 10)
      if (today !== activeDate) {
        activeDate = today
        counts.clear()
      }
      const next = (counts.get(identifier) || 0) + 1
      if (next > limit || (next === 1 && counts.size >= 10000)) {
        throw new AppError('DAILY_QUOTA_EXCEEDED', '今日智能服务额度已用完，请明天再试。', 429)
      }
      counts.set(identifier, next)
    },
  }
}

async function loadProducts() {
  const moduleUrl = pathToFileURL(path.join(ROOT, 'src', 'data', 'products.js')).href
  const module = await import(moduleUrl)
  return module.publicProducts
}

async function buildApp(options = {}) {
  const config = options.config || loadConfig()
  const logger = options.logger === undefined ? {
    level: 'info',
    base: null,
    redact: {
      paths: ['req.headers.authorization', 'headers.authorization', 'ZHIPU_API_KEY', 'zhipuApiKey'],
      censor: '[REDACTED]',
    },
  } : options.logger

  const app = Fastify({
    logger,
    bodyLimit: 64 * 1024,
    trustProxy: config.trustProxy === true
      ? (ip, hop) => hop === 0 && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip)
      : false,
    logController: new LogController({ disableRequestLogging: true }),
  })
  app.decorateRequest('traceId', '')
  app.addHook('onRequest', async (request) => { request.traceId = traceId() })

  await app.register(helmet, {
    frameguard: { action: 'sameorigin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        frameAncestors: ["'self'"],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://images.unsplash.com'],
        mediaSrc: ["'self'", 'blob:'],
        objectSrc: ["'none'"],
        // MediaPipe compiles the bundled WebAssembly locally. JS eval remains disabled.
        scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        upgradeInsecureRequests: null,
      },
    },
  })
  await app.register(rateLimit, {
    global: false,
    keyGenerator: (request) => request.ip,
    errorResponseBuilder: () => new AppError(
      'RATE_LIMITED',
      '请求过于频繁，请稍后再试。',
      429,
    ),
  })

  const apiLimit = app.createRateLimit({ max:config.globalApiRateLimitMax ?? 240, timeWindow:'1 minute' })
  app.addHook('onRequest', async (request, reply) => {
    if (!request.url.startsWith('/api/')) return
    reply.header('Cache-Control', 'no-store')
    if ((await apiLimit(request)).isExceeded) throw new AppError('RATE_LIMITED','请求过于频繁，请稍后再试。',429)
    const origin = request.headers.origin
    if (config.nodeEnv === 'production' && origin !== undefined) {
      const expected = config.publicOrigin || 'http://' + request.raw.headers.host
      if (origin !== expected) throw new AppError('ORIGIN_DENIED','请从本站访问。',403)
    }
  })
  const providerQuota = createDailyQuota(config.providerDailyLimit ?? 500)
  const products = options.products || await loadProducts()
  const zhipuProvider = options.providers?.zhipu || createZhipuProvider({
    apiKey: config.zhipuApiKey,
    consumeAttempt: () => providerQuota.consume('zhipu'),
    model: config.zhipuModel,
    searchEngine: config.zhipuSearchEngine,
    maxTokens: config.zhipuMaxTokens,
    timeoutMs: config.upstreamTimeoutMs,
  })
  const externalProvider = createExternalProvider({
    searchProvider: zhipuProvider, weatherProvider: options.providers?.weather,
    timeoutMs: Math.min(config.upstreamTimeoutMs, 8000),
    proxyUrl: config.weatherProxyUrl,
  })
  const makeupPlanService = createMakeupPlanService({ zhipuProvider, products })
  const planSession = require('./services/plan-session.cjs').createPlanSession({products})
  const verificationRecords = options.verificationRecords || (options.products ? {} : await require('./knowledge/product-facts-adapter.cjs').loadVerificationRecords())
  const assistantService = createAssistantService({ zhipuProvider, externalProvider, makeupPlanService, planSession, products, verificationRecords,
    live: options.researchLive, traceSink: options.traceSink || ((event) => app.log.info(event, 'assistant execution')), executionOptions: options.executionOptions })
  const dailyQuota = createDailyQuota(config.aiDailyLimit)

  app.addHook('onSend', async (request, reply, payload) => {
    if (reply.statusCode >= 400 || request.url.startsWith('/api/') || request.url.startsWith('/proxy/') || request.url.startsWith('/memory')) {
      reply.header('Cache-Control', 'no-store')
    }
    return payload
  })

  app.addHook('onResponse', async (request, reply) => {
    try {
    request.log.info({
      requestId: request.id,
      traceId: request.traceId,
      method: request.method,
      route: request.routeOptions?.url || 'unmatched',
      statusCode: reply.statusCode,
    }, 'request completed')
    } catch { /* Logging cannot fail an otherwise completed request. */ }
  })

  app.setErrorHandler((error, request, reply) => {
    if (reply.sent) return

    let statusCode = 500
    let code = 'INTERNAL_ERROR'
    let message = '服务暂时不可用，请稍后再试。'
    let details

    if (error instanceof AppError || error?.name === 'AppError') {
      statusCode = error.statusCode
      code = error.code
      message = error.message
      details = error.details
    } else if (error.statusCode === 415) {
      statusCode = 415
      code = 'UNSUPPORTED_MEDIA_TYPE'
      message = '不支持此请求格式。'
    } else if (error.statusCode === 429) {
      statusCode = 429
      code = 'RATE_LIMITED'
      message = '请求过于频繁，请稍后再试。'
    } else if (error.code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      statusCode = 413
      code = 'PAYLOAD_TOO_LARGE'
      message = '请求内容过大。'
    } else if (error.code === 'FST_ERR_CTP_INVALID_JSON_BODY') {
      statusCode = 400
      code = 'INVALID_JSON'
      message = '请求内容不是合法 JSON。'
    }

    try { request.log.error({ requestId: request.id, traceId: request.traceId, code }, 'request failed') } catch { /* Best effort. */ }
    const response = publicError(statusCode, code, message, request.id, details, request.traceId)
    return reply.status(statusCode).send(request.routeOptions?.url === '/api/assistant' ? assistantErrorResponseSchema.parse(response) : response)
  })

  app.get('/api/health', {
    config: { rateLimit: { max: config.apiRateLimitMax, timeWindow: '1 minute' } },
  }, async () => ({
    ok: true,
    status: 'ready',
    services: {
      assistant: Boolean(zhipuProvider.configured),
    },
  }))

  app.post('/api/assistant', {
    config: { rateLimit: { max: config.aiRateLimitMax, timeWindow: '1 minute' } },
  }, async (request, reply) => {
    const input = parseInput(assistantRequestSchema, request.body)
    dailyQuota.consume(request.ip)
    const controller = new AbortController()
    const abort = () => controller.abort()
    const close = () => { if (!reply.raw.writableEnded) abort() }
    request.raw.once('aborted', abort)
    reply.raw.once('close', close)
    try {
      const result = await assistantService.answer(input, { id: request.traceId, requestId: request.id, signal: controller.signal })
      return { ok: true, ...result }
    } finally { request.raw.removeListener('aborted', abort); reply.raw.removeListener('close', close) }
  })

  app.post('/api/makeup-plans', {
    config: { rateLimit: { max: config.apiRateLimitMax, timeWindow: '1 minute' } },
  }, async (request, reply) => {
    const input = parseInput(makeupPlanRequestSchema, request.body)
    const userProfile = input.context?.subject === 'other'
      ? { ...input.userProfile, productPreferences: [] } : input.userProfile
    const siteOnly = input.useSiteRules || userProfile.productPreferences?.length
    if (!siteOnly && zhipuProvider.configured) dailyQuota.consume(request.ip)
    const payload = { userProfile, makeupRequest: input.makeupRequest }
    const controller = new AbortController()
    const close = () => { if (!reply.raw.writableEnded) controller.abort() }
    reply.raw.once('close',close)
    try {
      const plan = await makeupPlanService.create(payload, {
        provider: siteOnly ? { configured:false } : zhipuProvider,
        signal: controller.signal, deadline: Date.now() + Math.min(44000, config.upstreamTimeoutMs * 2),
      })
      if (controller.signal.aborted) throw new AppError('EXECUTION_CANCELLED','本次请求已取消。',499)
      return makeupPlanResponseSchema.parse({ ok: true, plan:planSession.save(plan,input.context) })
    } finally { reply.raw.removeListener('close',close) }
  })

  app.post('/api/makeup-plans/:id/adjust', {
    config: {rateLimit:{max:config.apiRateLimitMax,timeWindow:'1 minute'}},
  }, async request=>{
    const input=parseInput(require('./schemas.cjs').planAdjustmentSchema,request.body)
    if(request.params.id!==input.reference.id)throw new AppError('PLAN_VERSION_CONFLICT','方案标识不一致，请使用当前版本。',409)
    const adjustment=planSession.adjust(input)
    return {ok:true,...adjustment}
  })

  const faceReconstructionEnabled = config.faceReconstructionEnabled === true
  const faceProvider = options.providers?.prnet || options.providers?.face || createFaceReconstructionProvider({ enabled: faceReconstructionEnabled })
  await registerFaceRoutes(app, { provider: faceProvider, enabled: faceReconstructionEnabled })
  void faceProvider.warmup?.()
  app.addHook('onClose', async () => faceProvider.close?.())

  const retiredEndpoint = (request, reply) => reply.status(410).send(publicError(
    410,
    'LEGACY_ENDPOINT_REMOVED',
    '该旧接口已停用，请使用 YasPretty /api 接口。',
    request.id,
  ))
  app.all('/proxy/*', retiredEndpoint)
  app.all('/memory', retiredEndpoint)
  app.all('/memory/*', retiredEndpoint)

  const serveStatic = options.serveStatic !== false && fs.existsSync(path.join(DIST, 'index.html'))
  if (serveStatic) {
    const { restrictedImage } = require('../src/data/products.js')
    app.addHook('onRequest',async (request,reply)=>{
      if (restrictedImage(request.url)) return reply.code(404).send()
    })
    await app.register(fastifyStatic, { root: DIST, prefix: '/', dotfiles:'deny',
      setHeaders(res,file) {
        const hashed = /-[\w-]{8}\.(?:js|css)$/.test(file)
        res.header('Cache-Control',hashed?'public, max-age=31536000, immutable':'no-cache')
      },
    })
    // Product IDs also name image directories. Serve the SPA explicitly so
    // directory handling cannot finish a product deep link with an empty body.
    app.get('/products/:id', (request, reply) => reply.sendFile('index.html'))
  }

  app.setNotFoundHandler((request, reply) => {
    if (serveStatic && request.method === 'GET' && !/^\/(?:api|models|assets|verification|server|src|\.runtime)\//.test(request.url)
      && !request.url.split('?')[0].includes('.')) {
      return reply.sendFile('index.html')
    }
    return reply.status(404).send(publicError(404, 'NOT_FOUND', '接口不存在。', request.id))
  })

  return app
}

module.exports = { buildApp, createDailyQuota, parseInput }
