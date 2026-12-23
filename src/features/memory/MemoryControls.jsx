import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { MEMORY_FIELDS } from './memoryStore'
import { publicProducts } from '../../data/public-catalog'
import './memory.css'

export default function MemoryControls({ controls, subject = 'self' }) {
  const [field, setField] = useState('skin')
  const [value, setValue] = useState(MEMORY_FIELDS.skin.values[0])
  const [notice, setNotice] = useState('')
  if (subject !== 'self') return <p className="xiaoy-memory" role="status">当前为他人提供建议，未使用或写入本人记忆。</p>
  const memory = controls.memory
  function save() {
    if (controls.rememberPreference(field, value, subject)) setNotice('已保存本人确认的偏好，30天后过期。')
  }
  return <details className="xiaoy-memory" aria-label="本机记忆管理">
    <summary>本机记忆与反馈（{memory.preferences.length + memory.feedback.length}）</summary>
    <p>仅本人逐项确认后保存30天，届满自动停止使用，打开本页时清理。照片、关键点和视觉摘要不保存，也不建立服务端档案。</p>
    <p>普通对话和自述资料按原设置保存在本机。“重新开始”清除对话和任务。使用记忆或视觉摘要的问答和后续任务进度只在本次会话中保留。以下记忆独立管理。</p>
    <p>本人选妆时，相关偏好和商品反馈会发给本站，使用站内规则。方案可在本站匿名会话中调整30分钟。更改记忆后请重新生成方案。共用设备请及时撤回。</p>
    <div className="xiaoy-memory-editor">
      <label>记忆项目<select aria-label="记忆项目" value={field} onChange={event => {
        setField(event.target.value)
        setValue(MEMORY_FIELDS[event.target.value].values[0])
      }}>{Object.entries(MEMORY_FIELDS).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}</select></label>
      <label>本人确认的内容<select aria-label="本人确认的内容" value={value} onChange={event => setValue(event.target.value)}>
        {MEMORY_FIELDS[field].values.map(item => <option key={item} value={item}>{item}</option>)}
      </select></label>
      <button type="button" onClick={save}>确认保存此项30天</button>
      <small>同项目再次保存会替换该项，其他项目的到期时间保持原样。</small>
    </div>
    <ul>{memory.preferences.map(entry => <li key={entry.field}>
      <span>{MEMORY_FIELDS[entry.field].label} · {entry.value}<small>本人确认 · 到期 {new Date(entry.expiresAt).toLocaleDateString('zh-CN')}</small></span>
      <button type="button" title={`删除记忆${entry.value}`} aria-label={`删除记忆${entry.value}`} onClick={() => { if (controls.removeEntry('preference', entry.field)) setNotice('已删除此项偏好。') }}><Trash2 size={15} /></button>
    </li>)}</ul>
    <ul>{memory.feedback.map(entry => <li key={entry.type + entry.targetId}>
      <span>{entry.type === 'product' ? publicProducts.find(product => product.id === entry.targetId)?.name || '已移除商品' : '历史方案'} · {({ prefer: '更偏好', less: '较少考虑', helpful: '有帮助', adjust: '需要调整' })[entry.value]}
        <small>个人反馈 · 到期 {new Date(entry.expiresAt).toLocaleDateString('zh-CN')}</small></span>
      <button type="button" title="删除这条反馈" aria-label={`删除反馈${entry.targetId}`} onClick={() => { if (controls.removeEntry('feedback', entry.type + ':' + entry.targetId)) setNotice('已删除此项反馈。') }}><Trash2 size={15} /></button>
    </li>)}</ul>
    <button type="button" onClick={() => { if (controls.clear()) setNotice('已撤回并清除全部本机记忆。要清除对话和任务，请点“重新开始”。') }}>撤回并清除全部记忆</button>
    <p role="status">{controls.error || notice}</p>
  </details>
}

export function FeedbackControl({ type, targetId, onFeedback }) {
  const [notice, setNotice] = useState('')
  if (!onFeedback) return null
  const options = type === 'product' ? [['prefer', '更偏好'], ['less', '较少考虑']] : [['helpful', '有帮助'], ['adjust', '需要调整']]
  return <details className="xiaoy-feedback">
    <summary>{type === 'product' ? '记录我的商品偏好' : '反馈这套方案'}</summary>
    <p>确认后在本机保存30天，最多20条，可随时删除。商品偏好会随本人选妆请求发给本站，仅在合格候选同分时参考。方案反馈只作本机记录。</p>
    {options.map(([value, label]) => <button key={value} type="button" onClick={() => {
      setNotice(onFeedback(type, targetId, value) ? '已保存这项个人反馈。' : '保存失败，请检查本机存储权限。')
    }}>确认保存“{label}”</button>)}
    <span role="status">{notice}</span>
  </details>
}
