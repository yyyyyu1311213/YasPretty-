const { z } = require('zod')
const { execFileSync } = require('node:child_process')
const { AppError } = require('../errors.cjs')

// Node's built-in fetch does not automatically consume Windows/Node proxy
// environment settings. When the host supplies HTTPS_PROXY/HTTP_PROXY, opt in
// to the runtime's proxy dispatcher without changing the provider contract.
function systemProxyUrl() {
  if (process.platform !== 'win32') return ''
  try {
    const output = execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings', '/v', 'ProxyServer'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    const value = output.match(/ProxyServer\s+REG_SZ\s+([^\r\n]+)/i)?.[1]?.trim() || ''
    if (!value || value.includes('=') && !/^https?:\/\//i.test(value)) return ''
    return /^https?:\/\//i.test(value) ? value : `http://${value}`
  } catch { return '' }
}

function configureProxy(proxyUrl = '', { env = process.env, platform = process.platform, useSystemProxy = true, systemProxy = useSystemProxy ? systemProxyUrl() : '', setProxyFromEnv } = {}) {
  try {
    const configured = proxyUrl || env.HTTPS_PROXY || env.HTTP_PROXY || (useSystemProxy && platform === 'win32' ? systemProxy : '')
    if (configured) {
      if (proxyUrl) {
        env.HTTPS_PROXY = configured
        env.HTTP_PROXY = configured
      } else {
        env.HTTPS_PROXY ||= configured
        env.HTTP_PROXY ||= configured
      }
    }
    ;(setProxyFromEnv || (() => require('node:http').setGlobalProxyFromEnv?.()))()
    return configured
  } catch { /* direct access remains valid */ }
  return ''
}

const OPEN_METEO_GEOCODING = 'https://geocoding-api.open-meteo.com/v1/search'
const OPEN_METEO_FORECAST = 'https://api.open-meteo.com/v1/forecast'

const geocodingResponseSchema = z.object({
  results: z.array(z.object({
    name: z.string().trim().min(1),
    latitude: z.number().finite(),
    longitude: z.number().finite(),
    country: z.string().optional(),
    country_code: z.string().optional(),
    admin1: z.string().optional(),
    timezone: z.string().optional(),
  }).passthrough()).max(100).default([]),
}).passthrough()

const forecastResponseSchema = z.object({
  timezone: z.string().trim().min(1),
  current: z.object({
    temperature_2m: z.number().finite().optional(),
    apparent_temperature: z.number().finite().optional(),
    relative_humidity_2m: z.number().finite().optional(),
    weather_code: z.number().int().optional(),
    wind_speed_10m: z.number().finite().optional(),
    wind_direction_10m: z.number().finite().optional(),
  }).passthrough().optional(),
  daily: z.object({
    time: z.array(z.string().trim().min(1)).min(1),
    weather_code: z.array(z.number().int()),
    temperature_2m_max: z.array(z.number().finite().nullable()),
    temperature_2m_min: z.array(z.number().finite().nullable()),
    precipitation_probability_max: z.array(z.number().finite().nullable()).optional(),
    wind_speed_10m_max: z.array(z.number().finite().nullable()).optional(),
    wind_direction_10m_dominant: z.array(z.number().finite().nullable()).optional(),
  }).passthrough(),
}).passthrough()

const WEATHER_CODES = new Map([
  [0, '晴'], [1, '大致晴'], [2, '局部多云'], [3, '阴'],
  [45, '雾'], [48, '雾凇'], [51, '小毛毛雨'], [53, '毛毛雨'], [55, '较强毛毛雨'],
  [56, '冻毛毛雨'], [57, '较强冻毛毛雨'], [61, '小雨'], [63, '中雨'], [65, '大雨'],
  [66, '小冻雨'], [67, '强冻雨'], [71, '小雪'], [73, '中雪'], [75, '大雪'],
  [77, '雪粒'], [80, '小阵雨'], [81, '阵雨'], [82, '强阵雨'], [85, '小阵雪'],
  [86, '强阵雪'], [95, '雷雨'], [96, '雷雨伴小冰雹'], [99, '雷雨伴强冰雹'],
])

const WIND_DIRECTIONS = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风']
const COUNTRY_CODES = new Map([
  ['中国', 'cn'], ['china', 'cn'], ['法国', 'fr'], ['france', 'fr'], ['美国', 'us'], ['united states', 'us'],
  ['英国', 'gb'], ['united kingdom', 'gb'], ['日本', 'jp'], ['japan', 'jp'], ['加拿大', 'ca'], ['canada', 'ca'],
  ['澳大利亚', 'au'], ['australia', 'au'], ['德国', 'de'], ['germany', 'de'], ['意大利', 'it'], ['italy', 'it'],
  ['西班牙', 'es'], ['spain', 'es'], ['俄罗斯', 'ru'], ['russia', 'ru'],
])

// Stable city-center coordinates avoid a second cold-start request for common queries.
const CITY_COORDINATES = Object.freeze({
  北京: [39.9042, 116.4074], 上海: [31.2304, 121.4737], 广州: [23.1291, 113.2644],
  深圳: [22.5431, 114.0579], 杭州: [30.2741, 120.1551], 成都: [30.5728, 104.0668],
  昆明: [25.0389, 102.7183], 石家庄: [38.0428, 114.5149], 西安: [34.3416, 108.9398],
  南京: [32.0603, 118.7969], 武汉: [30.5928, 114.3055], 重庆: [29.563, 106.5516],
  天津: [39.3434, 117.3616], 郑州: [34.7466, 113.6254], 济南: [36.6512, 117.1201],
  哈尔滨: [45.8038, 126.5349], 长春: [43.8171, 125.3235], 沈阳: [41.8057, 123.4315],
  大连: [38.914, 121.6147], 福州: [26.0745, 119.2965], 厦门: [24.4798, 118.0894],
  南宁: [22.817, 108.3669], 贵阳: [26.647, 106.6302], 海口: [20.044, 110.1983],
  乌鲁木齐: [43.8256, 87.6168], 兰州: [36.0611, 103.8343], 合肥: [31.8206, 117.2272],
  南昌: [28.6829, 115.8582], 长沙: [28.2282, 112.9388], 太原: [37.8706, 112.5489],
  呼和浩特: [40.8426, 111.7492], 银川: [38.4872, 106.2309], 西宁: [36.6171, 101.7782],
  拉萨: [29.6525, 91.1721],
})

function weatherCodeLabel(code) {
  return WEATHER_CODES.get(code) || '天气状况待核验'
}

function isKnownWeatherCity(city) {
  return Object.prototype.hasOwnProperty.call(CITY_COORDINATES, String(city || '').replace(/市$/, '').trim())
}

function windDirectionLabel(degrees) {
  if (!Number.isFinite(degrees)) return ''
  const index = Math.round((degrees % 360) / 45) % 8
  return WIND_DIRECTIONS[index]
}

function createRequestError(message, cause) {
  const error = new AppError('WEATHER_PROVIDER_UNAVAILABLE', message, 503)
  if (cause) error.cause = cause
  return error
}

function createAmbiguousLocationError(city, candidates) {
  const error = new AppError('WEATHER_LOCATION_AMBIGUOUS', `“${city}”对应多个地点。`, 422)
  error.candidates = candidates.map(({ name, admin1, country, country_code }) => ({ name, admin1: admin1 || '', country: country || '', countryCode: country_code || '' }))
  return error
}

function createLocationNotFoundError(message) {
  return new AppError('WEATHER_LOCATION_NOT_FOUND', message, 404)
}

function dateInTimeZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

function addDays(date, offset) {
  const [year, month, day] = date.split('-').map(Number)
  const value = new Date(Date.UTC(year, month - 1, day + offset, 12))
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`
}

function createWeatherProvider({
  fetchImpl = globalThis.fetch,
  timeoutMs = 8000,
  now = () => new Date(),
  waitImpl = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  proxyUrl = process.env.WEATHER_PROXY_URL || '',
} = {}) {
  // Do not promote the Windows system proxy to Node's global dispatcher here.
  // That would also route unrelated providers (for example Zhipu web search)
  // through a stale local proxy. Weather can still opt in via WEATHER_PROXY_URL
  // or explicit HTTP(S)_PROXY environment variables.
  configureProxy(proxyUrl, { useSystemProxy: false })
  const geocodeCache = require('./external-policy.cjs').boundedMap(128)

  async function getJson(url, schema, budget) {
    if (budget.signal?.aborted) throw createRequestError('天气查询已取消。')
    const remaining = budget.deadline - Date.now()
    if (remaining <= 0) throw createRequestError('天气数据源响应超时。')
    budget.beforeAttempt?.()
    const controller = new AbortController()
    const abort = () => controller.abort()
    budget.signal?.addEventListener('abort', abort, { once: true })
    const timer = setTimeout(() => controller.abort(), Math.min(timeoutMs, remaining))
    let failure
    try {
      const response = await fetchImpl(url, {
        method: 'GET', redirect: 'error',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      })
      if (!response.ok) {
        const error = createRequestError('天气数据源暂时不可用。')
        error.retryable = response.status === 429 || response.status >= 500
        throw error
      }
      let body
      try {
        body = await require('./external-policy.cjs').readJsonLimited(response)
      } catch (error) {
        if (error?.name === 'AbortError') throw error
        throw createRequestError('天气数据源返回了无法解析的内容。', error)
      }
      const parsed = schema.safeParse(body)
      if (!parsed.success) throw createRequestError('天气数据源返回格式异常。')
      if (controller.signal.aborted) throw createRequestError('天气查询已取消或超时。')
      return parsed.data
    } catch (error) {
      failure = error instanceof AppError ? error : createRequestError(
        error?.name === 'AbortError' ? '天气数据源响应超时。' : '天气数据源连接失败。',
        error,
      )
      if (!(error instanceof AppError)) failure.retryable = true
    } finally {
      clearTimeout(timer)
      budget.signal?.removeEventListener('abort', abort)
    }
    // One retry budget is shared by geocoding and forecast; never retry bad data.
    if (!budget.signal?.aborted && failure.retryable && budget.retries > 0 && budget.deadline - Date.now() > 250) {
      budget.retries -= 1
      await waitImpl(250)
      return getJson(url, schema, budget)
    }
    throw failure
  }

  async function geocode(city, budget) {
    const parts = String(city).trim().split(/[,，]/u).map((value) => value.trim()).filter(Boolean)
    const normalizedCity = (parts[0] || '').replace(/[市地区县]$/u, '')
    const qualifier = parts.slice(1).join(' ')
    const cacheKey = `${normalizedCity}|${qualifier.toLocaleLowerCase()}`
    const cached = geocodeCache.get(cacheKey)
    if (cached && cached.expiresAt > Date.now()) return cached.location

    const hasChinaQualifier = /中国|china|\bcn\b/i.test(qualifier)
    const coordinates = !qualifier || hasChinaQualifier ? CITY_COORDINATES[normalizedCity] : null
    if (coordinates) {
      const location = {
        name: `${normalizedCity}市`,
        latitude: coordinates[0],
        longitude: coordinates[1],
        country: '中国',
        country_code: 'CN',
        timezone: 'Asia/Shanghai',
      }
      geocodeCache.set(cacheKey, { location, expiresAt: Date.now() + 24 * 60 * 60 * 1000 })
      return location
    }

    const params = new URLSearchParams({
      name: normalizedCity.slice(0, 40),
      count: '100',
      language: /[\p{Script=Latin}]/u.test(normalizedCity) ? 'en' : 'zh',
      format: 'json',
    })
    if (qualifier) params.set('name', `${normalizedCity}, ${qualifier}`.slice(0, 60))
    const data = await getJson(`${OPEN_METEO_GEOCODING}?${params.toString()}`, geocodingResponseSchema, budget)
    const normalizeName = (value) => String(value || '').trim().toLocaleLowerCase().replace(/[市地区县]$/u, '')
    const exact = data.results.filter((item) => normalizeName(item.name) === normalizeName(normalizedCity))
    const qualified = qualifier
      ? data.results.filter((item) => {
        const normalizedQualifier = qualifier.toLocaleLowerCase()
        const countryCode = COUNTRY_CODES.get(normalizedQualifier)
        return countryCode
          ? String(item.country_code || '').toLocaleLowerCase() === countryCode
          : `${item.country || ''} ${item.country_code || ''} ${item.admin1 || ''}`.toLocaleLowerCase().includes(normalizedQualifier)
      })
      : exact
    if (qualifier && data.results.length && !qualified.length) {
      throw createLocationNotFoundError(`没有找到“${normalizedCity}”在“${qualifier}”的天气数据。`)
    }
    const matches = qualifier ? qualified : exact
    const identities = new Set(matches.map((item) => `${item.latitude},${item.longitude}`))
    if (!qualifier && identities.size > 1) throw createAmbiguousLocationError(normalizedCity, matches.slice(0, 5))
    const result = matches[0]
    if (!result) throw createRequestError(`没有找到“${normalizedCity}”的天气数据。`)
    if (!result.timezone && result.country_code === 'CN') result.timezone = 'Asia/Shanghai'
    if (!result.timezone) throw createRequestError('无法确认这个地点的当地时区，请补充国家或地区后重试。')
    geocodeCache.set(cacheKey, { location: result, expiresAt: Date.now() + 24 * 60 * 60 * 1000 })
    return result
  }

  return {
    executionControls: true,
    configured: true,
    providerName: 'Open-Meteo',

    async forecast({ city, date, dayOffset }, options = {}) {
      const budget = { deadline: Math.min(options.deadline || Infinity, Date.now() + timeoutMs * 2 + 250), retries: 1,
        signal: options.signal, beforeAttempt: options.beforeAttempt }
      const location = await geocode(city, budget)
      const timeZone = location.timezone
      const localToday = dateInTimeZone(now(), timeZone)
      const targetDate = dayOffset !== undefined
        ? addDays(localToday, Math.max(0, Math.min(2, Number(dayOffset) || 0)))
        : date || localToday
      const params = new URLSearchParams({
        latitude: String(location.latitude),
        longitude: String(location.longitude),
        current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m',
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant',
        timezone: timeZone,
        forecast_days: '3',
      })
      const forecastUrl = `${OPEN_METEO_FORECAST}?${params.toString()}`
      const data = await getJson(forecastUrl, forecastResponseSchema, budget)
      const index = data.daily.time.indexOf(targetDate)
      if (index < 0) throw createRequestError('天气数据源没有返回目标日期。')

      const max = data.daily.temperature_2m_max[index]
      const min = data.daily.temperature_2m_min[index]
      if (max === null || min === null) throw createRequestError('天气数据缺少目标日期的温度。')

      return {
        city: location.name,
        region: location.admin1 || '',
        date: targetDate,
        timezone: data.timezone,
        condition: weatherCodeLabel(data.daily.weather_code[index]),
        temperature: { min, max },
        precipitationProbability: data.daily.precipitation_probability_max?.[index] ?? null,
        wind: {
          direction: windDirectionLabel(data.daily.wind_direction_10m_dominant?.[index]),
          speed: data.daily.wind_speed_10m_max?.[index] ?? null,
        },
        current: data.current ? {
          temperature: data.current.temperature_2m,
          apparentTemperature: data.current.apparent_temperature,
          humidity: data.current.relative_humidity_2m,
          condition: weatherCodeLabel(data.current.weather_code),
          windDirection: windDirectionLabel(data.current.wind_direction_10m),
          windSpeed: data.current.wind_speed_10m,
        } : null,
        source: {
          publisher: 'Open-Meteo',
          url: forecastUrl,
          retrievedAt: now().toISOString(),
        },
        limitations: ['天气预报会随时间更新；如遇气象灾害，请以当地气象部门预警为准。'],
      }
    },
  }
}

// All remote retrieval goes through the planned, cancellable execution scope.
// Injected adapters must opt into physical-attempt accounting explicitly.
function createExternalProvider({ searchProvider, weatherProvider, ...options }) {
  const weather = weatherProvider || createWeatherProvider(options)
  return {
    bind(scope, definitions, onSearchAttempt) {
      function run(name, input, adapter, invoke, mark) {
        const managedAttempts = adapter?.executionControls === true
        return scope.run(name, definitions[name], input, control => {
          if (!managedAttempts) mark?.()
          return invoke({ ...control, beforeAttempt() {
            if (managedAttempts) { control.beforeAttempt(); mark?.() }
          } })
        }, { managedAttempts, timeoutMs: name === 'weather' ? 17000 : 12000 })
      }
      return {
        search: (query, options = {}) => run('search', query, searchProvider,
          control => searchProvider.search(query, { ...options, ...control }), options.onAttempt || onSearchAttempt),
        forecast: request => run('weather', request, weather, control => weather.forecast(request, control)),
      }
    },
  }
}

module.exports = {
  createExternalProvider,
  configureProxy,
  createWeatherProvider,
  weatherCodeLabel,
  isKnownWeatherCity,
  windDirectionLabel,
}
