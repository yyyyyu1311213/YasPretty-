import { UserRound } from 'lucide-react'

export function preferenceRows(profile, task) {
  const amount = value => value != null ? value + ' 元内' : ''
  return [
    ['肤质', profile.skin || task?.skinLabel],
    ['妆效', profile.finish],
    ['场景', profile.scene],
    [task?.totalBudget != null ? '整套预算' : '预算', task?.zeroBudget ? '0 元' : profile.budget ? amount(profile.budget) : ''],
    ['单品上限', amount(task?.itemBudget)],
    ['底妆限价', amount(task?.baseBudget)],
    ['色调', task && profile.tone],
    ['排除品牌', task?.excludedBrands?.join('、')],
    ['常用城市', profile.city],
  ].filter(([, value]) => value)
}

export default function ProfileSummary({ profile, rows }) {
  const items = rows || preferenceRows(profile)

  return (
    <div className="xiaoy-profile">
      <div className="xiaoy-profile-title"><UserRound size={16} /><span>当前偏好</span></div>
      {items.length ? (
        <dl>{items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      ) : <p>对话中提到的肤质、妆效、场景和预算会显示在这里。</p>}
    </div>
  )
}
