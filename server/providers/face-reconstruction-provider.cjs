const fs = require('node:fs')
const path = require('node:path')
const { spawn, spawnSync } = require('node:child_process')
const { AppError } = require('../errors.cjs')

const ROOT = path.resolve(__dirname, '../..')
const RUNTIME = path.join(ROOT, '.runtime/prnet')
const messages = {
  NO_FACE: '没有检测到人脸，请换一张清晰的正面照片。',
  MULTIPLE_FACES: '检测到多张人脸，请使用只有一人的照片。',
  INVALID_IMAGE: '无法读取照片，请使用清晰的 JPG、PNG 或 WebP 图片。',
  LOW_RESOLUTION: '照片或人脸区域太小，请换一张清晰的近景照片。',
  IMAGE_TOO_LARGE: '照片像素过大，请缩小到 2400 万像素以内。',
  MODEL_UNAVAILABLE: '本机重建模型尚未准备好，请稍后重试。',
}

function createFaceReconstructionProvider({ enabled = false, timeoutMs = 180000, spawnProcess = spawn,
  runtime = RUNTIME,
} = {}) {
  const python = process.platform === 'win32'
    ? path.join(runtime, 'venv/Scripts/python.exe')
    : path.join(runtime, 'venv/bin/python')
  const workerEnv = {
    ...global.process.env,
    PATH: process.platform === 'win32' ? `${path.join(runtime, 'venv/Scripts')};${global.process.env.PATH || ''}` : global.process.env.PATH,
    PYTHONDONTWRITEBYTECODE: '1', OMP_NUM_THREADS: '2', TF_CPP_MIN_LOG_LEVEL: '2',
  }
  let child = null
  let pending = null
  let startup = null
  let output = ''
  let busy = false
  let sequence = 0
  const required = ['models/manifest.json', 'upstream/api.py', 'upstream/predictor.py', 'upstream/Data/uv-data/face_ind.txt', 'upstream/Data/uv-data/triangles.txt', 'upstream/Data/net-data/256_256_resfcn256_weight.data-00000-of-00001']
  const modelsReady = required.every((file) => fs.existsSync(path.join(runtime, file)))
  const dependenciesReady = enabled && modelsReady && fs.existsSync(python) && spawnSync(python, ['-c', 'import tensorflow, cv2, dlib'], {
    encoding: 'utf8', windowsHide: true, timeout: 15000, env: workerEnv,
  }).status === 0
  const configured = enabled && modelsReady && dependenciesReady
  const unavailable = () => new AppError('FACE_UNAVAILABLE', messages.MODEL_UNAVAILABLE, 503)

  function stop(error = unavailable()) {
    const process = child
    child = null
    output = ''
    const waiting = pending
    pending = null
    waiting?.reject(error)
    startup = null
    if (process && !process.killed) {
      // Windows venv python.exe launches a second interpreter. Terminate both.
      if (global.process.platform === 'win32' && process.pid) {
        spawnSync('taskkill.exe', ['/PID', String(process.pid), '/T', '/F'], {
          windowsHide: true, stdio: 'ignore', timeout: 5000,
        })
      }
      process.kill()
    }
  }

  function start() {
    if (startup) return startup
    startup = new Promise((resolve, reject) => {
      pending = { resolve, reject, id: 'ready' }
      const args = ['-u', path.join(ROOT, 'server/face-reconstruction/prnet-worker.py'), '--models', path.join(runtime, 'models'), '--upstream', path.join(runtime, 'upstream')]
      const process = spawnProcess(python, args, {
        cwd: ROOT, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
        env: workerEnv,
      })
      child = process
      process.stdout.setEncoding('utf8')
      process.stdout.on('data', (chunk) => {
        if (child !== process) return
        output += chunk
        if (output.length > 12 * 1024 * 1024) { stop(unavailable()); return }
        let end
        while ((end = output.indexOf('\n')) !== -1) {
          const line = output.slice(0, end)
          output = output.slice(end + 1)
          try {
            const result = JSON.parse(line)
            if (!pending || result.id !== pending.id) { stop(unavailable()); return }
            const waiting = pending
            pending = null
            if (result.ok) waiting.resolve(result.result)
            else waiting.reject(new AppError(result.code in messages ? result.code : 'FACE_FAILED', messages[result.code] || '面部重建未完成，请重试。', result.code === 'MODEL_UNAVAILABLE' ? 503 : 422))
          } catch { stop(unavailable()) }
        }
      })
      // Third-party diagnostics must never be copied into API responses or logs.
      process.stderr.resume()
      process.stdin.on('error', () => { if (child === process) stop(unavailable()) })
      process.on('error', () => { if (child === process) stop(unavailable()) })
      process.on('exit', () => { if (child === process) stop(unavailable()) })
    })
    return startup
  }

  return {
    engine: 'PRNET',
    configured,
    warmup() {
      if (!configured) return Promise.resolve(false)
      return start().then(() => true).catch(() => false)
    },
    async reconstruct(bytes, { signal } = {}) {
      if (!configured) throw unavailable()
      if (busy) throw new AppError('FACE_BUSY', '正在处理另一张照片，请稍后重试。', 429)
      if (signal?.aborted) throw new AppError('FACE_CANCELLED', '已取消本次分析。', 499)
      busy = true
      const cancel = () => stop(new AppError('FACE_CANCELLED', '已取消本次分析。', 499))
      const timer = setTimeout(() => stop(new AppError('FACE_TIMEOUT', '重建超时，照片已释放，请重试。', 504)), timeoutMs)
      signal?.addEventListener('abort', cancel, { once: true })
      try {
        await start()
        if (signal?.aborted || !child) throw new AppError('FACE_CANCELLED', '已取消本次分析。', 499)
        const id = String(++sequence)
        return await new Promise((resolve, reject) => {
          pending = { id, resolve, reject }
          child.stdin.write(JSON.stringify({ id, image: bytes.toString('base64') }) + '\n')
        })
      } finally {
        clearTimeout(timer)
        signal?.removeEventListener('abort', cancel)
        busy = false
      }
    },
    close: () => stop(),
  }
}

module.exports = { createFaceReconstructionProvider }
