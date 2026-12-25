const path = require('node:path')
const dotenv = require('dotenv')
const { z } = require('zod')

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true })

const booleanFromEnv = z.preprocess((value) => {
  if (typeof value === 'boolean') return value
  if (typeof value !== 'string') return value
  if (['1','true','yes','on'].includes(value.toLowerCase())) return true
  if (['0','false','no','off'].includes(value.toLowerCase())) return false
  return value
}, z.boolean())

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  FISHTALK_PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  YASPRETTY_HOST: z.string().trim().min(1).default('127.0.0.1'),
  ZHIPU_API_KEY: z.string().trim().default(''),
  ZHIPU_MODEL: z.string().trim().min(1).default('glm-4-flash'),
  ZHIPU_SEARCH_ENGINE: z.enum(['search_std', 'search_pro', 'search_pro_sogou', 'search_pro_quark']).default('search_std'),
  ZHIPU_MAX_TOKENS: z.coerce.number().int().min(128).max(16384).default(4096),
  WEATHER_PROXY_URL: z.string().trim().url().or(z.literal('')).default(''),
  UPSTREAM_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(20000),
  API_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(10000).default(60),
  AI_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1000).default(20),
  AI_DAILY_LIMIT: z.coerce.number().int().min(1).max(100000).default(200),
  FACE_RECONSTRUCTION_ENABLED: booleanFromEnv.optional(),
  TRUST_PROXY: booleanFromEnv.default(false),
  PUBLIC_ORIGIN: z.string().refine(value => {
    if (!value) return true
    try { const url = new URL(value); return url.protocol === 'https:' && url.origin === value }
    catch { return false }
  }).default(''),
  GLOBAL_API_RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(100000).default(240),
  PROVIDER_DAILY_LIMIT: z.coerce.number().int().min(1).max(100000).default(500),
}).passthrough()

function loadConfig(overrides = {}) {
  const result = envSchema.safeParse({ ...process.env, ...overrides })
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join('.') || 'environment').join(', ')
    throw new Error(`服务端环境变量无效：${fields}`)
  }

  const env = result.data
  if (env.TRUST_PROXY && (!['127.0.0.1','::1'].includes(env.YASPRETTY_HOST) || !env.PUBLIC_ORIGIN)) {
    throw new Error('TRUST_PROXY 仅支持绑定本机回环地址并配置 PUBLIC_ORIGIN 的同机代理。')
  }
  return {
    publicOrigin: env.PUBLIC_ORIGIN,
    globalApiRateLimitMax: env.GLOBAL_API_RATE_LIMIT_MAX,
    providerDailyLimit: env.PROVIDER_DAILY_LIMIT,
    nodeEnv: env.NODE_ENV,
    host: env.YASPRETTY_HOST,
    port: env.FISHTALK_PORT,
    zhipuApiKey: env.ZHIPU_API_KEY,
    zhipuModel: env.ZHIPU_MODEL,
    zhipuSearchEngine: env.ZHIPU_SEARCH_ENGINE,
    zhipuMaxTokens: env.ZHIPU_MAX_TOKENS,
    weatherProxyUrl: env.WEATHER_PROXY_URL,
    upstreamTimeoutMs: env.UPSTREAM_TIMEOUT_MS,
    apiRateLimitMax: env.API_RATE_LIMIT_MAX,
    aiRateLimitMax: env.AI_RATE_LIMIT_MAX,
    aiDailyLimit: env.AI_DAILY_LIMIT,
    faceReconstructionEnabled: env.FACE_RECONSTRUCTION_ENABLED ?? env.NODE_ENV === 'development',
    trustProxy: env.TRUST_PROXY,
  }
}

module.exports = { loadConfig }
