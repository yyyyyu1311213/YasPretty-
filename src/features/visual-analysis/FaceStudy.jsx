import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Camera, ImagePlus, MessageCircle, RotateCcw, ScanFace, Sparkles, Trash2, X } from 'lucide-react'
import { prepareFacePhoto, reconstructFace, getLocalFaceEngineStatus } from './reconstructionApi'
import { faceAnnotations } from './faceAnnotations'
import { describeFaceContour } from './faceFeatures'
import { buildVisualAnalysisContext } from '../../contracts/visualAnalysis'
import FaceFeatureReport from './FaceFeatureReport'
import './FaceStudy.css'

const FaceStudyViewer = lazy(() => import('./FaceStudyViewer'))

export function FaceAssistantCallout({ features, overrides, onAskAssistant, quality }) {
  if (!onAskAssistant) return null
  return <aside className="face-ask-assistant" aria-labelledby="face-ask-assistant-title">
    <div className="face-ask-assistant__copy">
      <Sparkles size={21} aria-hidden="true" />
      <div>
        <span className="face-ask-assistant__eyebrow">分析完成 · 继续追问</span>
        <strong id="face-ask-assistant-title">带着本次面部分析去问小Y</strong>
        <span>可以问：弯眉还能怎么画？杏仁眼换成清冷风怎么调整？</span>
        <small><MessageCircle size={13} aria-hidden="true" />点击后允许小Y在相关提问时向本站发送结构化特征摘要，不发送照片、原始关键点或三维网格。可随时清除，离开小Y后失效。</small>
      </div>
    </div>
    <button className="face-button face-ask-assistant__button" type="button" onClick={() => onAskAssistant(buildVisualAnalysisContext(features, overrides, quality))}>
      继续问小Y<ArrowRight size={16} aria-hidden="true" />
    </button>
  </aside>
}

export default function FaceStudy({ onBack, onOpenProduct, onAskAssistant }) {
  const [consented, setConsented] = useState(false)
  const [preview, setPreview] = useState('')
  const [result, setResult] = useState(null)
  const [phase, setPhase] = useState('idle')
  const [error, setError] = useState('')
  const [cameraOpen, setCameraOpen] = useState(false)
  const [overrides, setOverrides] = useState({})
  const [showPhoto, setShowPhoto] = useState(false)
  const [engine, setEngine] = useState('MEDIAPIPE_FACE_GEOMETRY')
  const [mediaPipeAvailable, setMediaPipeAvailable] = useState(null)
  const [prnetAvailable, setPrnetAvailable] = useState(null)
  const photoRef = useRef(null), resultsRef = useRef({})
  const videoRef = useRef(null), streamRef = useRef(null), previewRef = useRef('')
  const sequenceRef = useRef(0), controllerRef = useRef(null), timerRef = useRef(null)
  const annotations = useMemo(() => result ? faceAnnotations(result, { overrides }) : [], [result, overrides])
  const reportFeatures = useMemo(() => result ? [...annotations, describeFaceContour(overrides.contour)] : [], [result, annotations, overrides.contour])

  function resetInterpretation() { setOverrides({}) }
  function correctFeature(id, choice) {
    setOverrides((previous) => {
      const next = { ...previous }
      if (choice === 'auto') delete next[id]
      else next[id] = choice
      return next
    })
  }

  async function runCurrentEngine(blob, targetEngine = engine) {
    const sequence = ++sequenceRef.current
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    setResult(null); setError(''); setPhase('loading')
    try {
      const next = await reconstructFace(blob, controller.signal, targetEngine)
      if (sequence !== sequenceRef.current) return
      resultsRef.current[targetEngine] = next
      setResult(next); setPhase('building')
    } catch (cause) {
      if (sequence !== sequenceRef.current || controller.signal.aborted) return
      setError(cause.message || '重建失败，请重试。'); setPhase('error')
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    getLocalFaceEngineStatus().then(setMediaPipeAvailable).catch(() => setMediaPipeAvailable(false))
    fetch('/api/face-reconstruction/status', { signal: controller.signal, cache: 'no-store' })
      .then((r) => r.json()).then((data) => setPrnetAvailable(Boolean(data.ok && data.available)))
      .catch(() => { if (!controller.signal.aborted) setPrnetAvailable(false) })
    return () => controller.abort()
  }, [])

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setCameraOpen(false)
  }
  function clearPhoto() {
    sequenceRef.current++
    controllerRef.current?.abort()
    controllerRef.current = null
    clearTimeout(timerRef.current)
    stopCamera()
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = ''
    photoRef.current = null; resultsRef.current = {}
    resetInterpretation()
    setPreview(''); setResult(null); setPhase('idle'); setError(''); setShowPhoto(false)
  }
  useEffect(() => { if (cameraOpen && videoRef.current) videoRef.current.srcObject = streamRef.current }, [cameraOpen])
  useEffect(() => () => {
    sequenceRef.current++
    controllerRef.current?.abort()
    clearTimeout(timerRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    photoRef.current = null; resultsRef.current = {}
  }, [])

  async function selectFile(file) {
    if (!consented || !engineReady(engine, { mediaPipeAvailable, prnetAvailable })) return
    clearPhoto()
    const sequence = sequenceRef.current
    const controller = new AbortController()
    controllerRef.current = controller
    setPhase('loading')
    try {
      const blob = await prepareFacePhoto(file)
      if (sequence !== sequenceRef.current) return
      previewRef.current = URL.createObjectURL(blob)
      photoRef.current = blob
      setPreview(previewRef.current)
      const next = await reconstructFace(blob, controller.signal, engine)
      if (sequence !== sequenceRef.current) return
      resultsRef.current[engine] = next
      setResult(next); setPhase('building')
    } catch (cause) {
      if (sequence !== sequenceRef.current || controller.signal.aborted) return
      setError(cause.message || '重建失败，请重试。'); setPhase('error')
    }
  }
  async function switchEngine(nextEngine) {
    if (nextEngine === engine) return
    resetInterpretation()
    setEngine(nextEngine); setError(''); setShowPhoto(false)
    setConsented(false)
    clearTimeout(timerRef.current)
    if (!photoRef.current) return
    sequenceRef.current++
    controllerRef.current?.abort()
    setResult(null); setPhase('idle')
  }
  function startReveal() {
    clearTimeout(timerRef.current)
    setShowPhoto(false)
    setPhase('scanning')
    const scanDuration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1200
    timerRef.current = setTimeout(() => setPhase('correcting'), scanDuration)
  }
  function finishCorrection() {
    setPhase('fading')
    const fadeDuration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500
    timerRef.current = setTimeout(() => setPhase('complete'), fadeDuration)
  }
  async function openCamera() {
    if (!consented || !engineReady(engine, { mediaPipeAvailable, prnetAvailable })) return
    clearPhoto()
    const sequence = sequenceRef.current
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      if (sequence !== sequenceRef.current) { stream.getTracks().forEach((track) => track.stop()); return }
      streamRef.current = stream; setCameraOpen(true)
    } catch { if (sequence === sequenceRef.current) setError('无法使用相机，请检查权限或改为上传照片。') }
  }
  async function takePhoto() {
    const video = videoRef.current
    if (!video?.videoWidth) { setError('相机尚未就绪，请稍后重试。'); return }
    const sequence = sequenceRef.current
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth; canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.94))
    if (sequence !== sequenceRef.current) return
    if (blob) await selectFile(new File([blob], 'camera.jpg', { type: 'image/jpeg' }))
    else { stopCamera(); setError('拍照失败，请重试。') }
  }

  const busy = ['loading', 'building', 'scanning', 'correcting', 'fading'].includes(phase)
  const ready = engineReady(engine, { mediaPipeAvailable, prnetAvailable })
  const status = { idle: '选择一张清晰的单人正面照', loading: '正在检测人脸与重建立体表面…', building: '正在准备模型…', scanning: '正在扫描并生成面部模型…', correcting: '正在自然校正模型位置与比例…', fading: '正在呈现面部模型…', complete: '面部重建完成', error: '本次重建未完成' }[phase]
  return <div className="face-study-page"><section className="face-study content-section" aria-labelledby="face-study-title">
    <button className="face-back" type="button" onClick={onBack}><ArrowLeft size={16} />返回首页</button>
    <header className="face-heading"><p className="eyebrow">YASPRETTY · FACE STUDY</p><h1 id="face-study-title">看见自己的面部轮廓</h1></header>
    <div className="face-comparison"><div className="face-actions face-engine-options" role="group" aria-label="识别模型">
      {ENGINE_OPTIONS.map(([id, label]) => <button key={id} className="face-button" aria-pressed={engine === id} disabled={busy} onClick={() => switchEngine(id)}>{label}</button>)}
    </div>{mediaPipeAvailable === false && <p role="status">MediaPipe 资源未准备好，请运行 `npm run setup:face-engines` 并重新加载页面。</p>}{prnetAvailable === false && <p role="status">PRNet 权重和 Python 推理环境未准备好；选择后可查看未就绪状态，暂不能运行该模型。</p>}</div>
    <div className="face-privacy"><p>{engine === 'MEDIAPIPE_FACE_GEOMETRY' ? '照片与模型仅在当前浏览器内处理，不会发送到服务器。取消或删除后清除本次结果与预览。' : '照片会发送到 YasPretty 面部分析服务用于本次处理，不发送第三方、不写入日志或持久保存。处理结束后释放照片；删除或离开页面会清除预览和结果，并取消未完成请求。'}</p>
      <label><input type="checkbox" checked={consented} disabled={!ready} onChange={(event) => {
        const accepted = event.target.checked
        setConsented(accepted)
        if (!accepted) clearPhoto()
        else if (photoRef.current) runCurrentEngine(photoRef.current)
      }} />{engine === 'MEDIAPIPE_FACE_GEOMETRY' ? '我同意在当前浏览器本地进行本次面部分析' : '我同意将照片交由 YasPretty 面部分析服务临时处理'}</label>
    </div>
    {ready === false && <p className="face-error" role="status">{engine === 'PRNET' ? 'PRNet 服务尚未准备好，暂时无法开始分析。' : 'MediaPipe 浏览器资源尚未准备好，请运行资源准备命令后重新加载。'}</p>}
    <div className="face-actions">
      <label className={`face-button${!consented || !ready ? ' is-disabled' : ''}`}><ImagePlus size={17} />选择照片<input aria-label="选择人脸照片" type="file" accept="image/jpeg,image/png,image/webp" disabled={!consented || !ready} onChange={(event) => { const file = event.target.files?.[0]; if (file) selectFile(file); event.target.value = '' }} /></label>
      <button className="face-button" type="button" disabled={!consented || !ready} onClick={openCamera}><Camera size={17} />打开相机</button>
      {(preview || busy) && <button className="face-button face-button--quiet" type="button" onClick={clearPhoto}><Trash2 size={16} />{busy ? '取消并清除' : '删除照片与结果'}</button>}
    </div>
    {cameraOpen && <div className="face-camera"><video ref={videoRef} autoPlay playsInline muted /><div><button className="face-button" type="button" onClick={takePhoto}>拍照分析</button><button className="face-button" type="button" onClick={() => { sequenceRef.current++; stopCamera() }} aria-label="关闭相机"><X size={17} /></button></div></div>}
    <p className={`face-status is-${phase}`} role="status" aria-live="polite"><ScanFace size={17} />{status}</p>
    {error && <p className="face-error" role="alert">{error}</p>}
    {!preview && !cameraOpen && <div className="face-empty"><ScanFace size={52} strokeWidth={1} /><p>自然光 · 正面 · 眉眼无遮挡</p><span>JPG / PNG / WebP，最大 8 MB</span></div>}
    {preview && !result && <div className={`face-stage face-stage--preview is-${phase}`}><img className="face-stage__photo" src={preview} alt="本次分析的照片" />{phase === 'loading' && <div className="face-scanline" aria-hidden="true" />}</div>}
    {result && <Suspense fallback={<div className="face-empty">正在准备立体展示…</div>}><FaceStudyViewer result={result} preview={preview} phase={phase} showPhoto={showPhoto} annotations={annotations} onReady={startReveal} onCorrected={finishCorrection} onUnavailable={() => { clearTimeout(timerRef.current); setPhase('error'); setError('当前设备无法显示 3D 模型。照片保留，可换支持 WebGL 的浏览器重试。') }} /></Suspense>}
    {phase === 'complete' && <div className="face-complete-results" key={`${result.engine}-${result.inferenceMs}`}>
      <div className="face-result-tools"><button className="face-button" onClick={startReveal} type="button"><RotateCcw size={15} />重播扫描</button><button className="face-button" onClick={() => setShowPhoto((value) => !value)} type="button">{showPhoto ? '只看模型' : '对照原照片'}</button><span>拖动模型可查看立体轮廓</span></div>
      <p className="face-model-note">{result.engine === 'PRNET' ? 'PRNet' : 'MediaPipe'} · {result.vertices.length.toLocaleString()} 个表面顶点 · {result.engine === 'PRNET' ? '服务端' : '浏览器本地'}推理 {(result.inferenceMs / 1000).toFixed(2)} 秒 · 请求耗时 {(result.requestMs / 1000).toFixed(2)} 秒</p>
      {result.qualityIssues.length > 0 && <p className="face-quality">拍摄提示：{result.qualityIssues.join('；')}</p>}
      <FaceAssistantCallout features={reportFeatures} overrides={overrides} onAskAssistant={onAskAssistant} quality={{engine:result.engine,issues:result.qualityIssues}} />
      <FaceFeatureReport features={reportFeatures} overrides={overrides} onCorrect={correctFeature} onOpenProduct={onOpenProduct} />
      <p className="face-limitations">单张照片生成的是估计表面，不是真实深度或骨骼测量。光线、表情、妆容及遮挡会影响结果；目前没有经过标定的重建准确率。若模型不贴合，请重新选择照片。以上只作妆容参考，可在问小Y前或对话中纠正。</p>
    </div>}
  </section></div>
}

const ENGINE_OPTIONS = [['MEDIAPIPE_FACE_GEOMETRY', 'MediaPipe'], ['PRNET', 'PRNet']]
function engineReady(engine, availability) { return engine === 'MEDIAPIPE_FACE_GEOMETRY' ? availability.mediaPipeAvailable === true : availability.prnetAvailable === true }
