import { createTaskState } from './task-state.js'
import { moneyCents } from '../recommendation/engine.js'
import { finishOptions, skinOptions } from '../../data/products.js'

const fields = {
  skinType:'skin', undertone:'tone', finish:'finish', scene:'scene', skillLevel:'skill',
  minutes:'minutes', wearHours:'wearHours', budgetTotal:'totalBudget', itemBudget:'itemBudget', baseBudget:'baseBudget',
}

// Form edits are explicit task conditions. Never promote form defaults or a friend's
// answers to the personal profile. Keep the chat revision until the next reply.
export function editTaskCondition(previous, name, raw) {
  const key = fields[name]
  if (!key && name !== 'noLiner') return previous
  const state = !previous || previous.status === 'completed'
    ? createTaskState(previous?.subject || 'self') : previous
  const conditions = { ...state.conditions }
  const conditionMeta = { ...state.conditionMeta }
  function set(field, value) {
    if (value === undefined) {
      delete conditions[field]
      delete conditionMeta[field]
    } else {
      conditions[field] = value
      conditionMeta[field] = { source:'explicit', scope:'task', modifiedRevision:state.revision }
    }
  }
  if (name === 'noLiner') {
    const allowed = (conditions.rejectedActions || []).filter(action => action !== '眼线')
    set('rejectedActions', raw ? [...allowed, '眼线'] : allowed)
  } else if (name === 'skinType' || name === 'undertone') {
    set(key, raw === 'unknown' ? undefined : raw)
    set(key + 'Cleared', raw === 'unknown' ? true : undefined)
    if (key === 'skin') {
      for (const old of ['skinValues','skinLabel','skinSkipped']) set(old, undefined)
    }
  } else if (['budgetTotal','itemBudget','baseBudget'].includes(name)) {
    const amount = raw === '' ? undefined : Number(raw)
    if (amount !== undefined && (amount > 100000 || moneyCents(amount) === null)) return previous
    set(key, amount)
    if (key === 'totalBudget') {
      set('budget', amount)
      set('zeroBudget', amount === 0 ? true : undefined)
      set('budgetCleared', amount === undefined ? true : undefined)
    }
  } else if (name === 'minutes' || name === 'wearHours') {
    const amount = Number(raw)
    if (raw !== '' && (!Number.isInteger(amount) || amount < 1 || amount > (name === 'minutes' ? 240 : 24))) return previous
    set(key, raw === '' ? undefined : amount)
  } else set(key, raw)
  return { ...state, revision:previous?.revision || 0, conditions, conditionMeta }
}

export function currentPreferences(profile, task) {
  const current = task?.subject && task.subject !== 'self' ? {} : { ...profile }
  const c = task?.status === 'completed' ? {} : task?.conditions || {}
  for (const field of ['skin','tone','scene','finish','budget']) {
    if (c[field] !== undefined) current[field] = c[field]
  }
  if (c.skinSkipped || c.skinCleared || c.skinValues?.length) delete current.skin
  if (c.toneCleared) delete current.tone
  if (c.budgetCleared) delete current.budget
  return current
}

// Only synchronized fields participate. Local style, time and priorities survive
// an unrelated chat correction.
export function formConditions(profile, c = {}) {
  const skin = profile.skin
  return {
    skinType: skinOptions.includes(skin) ? skin : 'unknown',
    undertone: ['冷调','暖调','中性调'].includes(profile.tone) ? profile.tone : 'unknown',
    finish: finishOptions.includes(profile.finish) ? profile.finish : '自然光泽',
    scene: profile.scene || '日常',
    budgetTotal: c.zeroBudget ? '0' : String(c.totalBudget ?? (profile.budget || '')),
    itemBudget: String(c.itemBudget ?? ''),
    baseBudget: String(c.baseBudget ?? ''),
    minutes: String(c.minutes ?? ''),
    wearHours: c.wearHours || 8,
    skillLevel: c.skill || '新手',
    noLiner: !!c.rejectedActions?.includes('眼线'),
  }
}

export function applyTaskRestrictions(payload, conditions = {}) {
  const { userProfile, makeupRequest } = payload
  userProfile.excludedBrands = conditions.excludedBrands || []
  if (conditions.skinValues?.length && !conditions.skin) userProfile.skinPreferences = conditions.skinValues
  if (conditions.sensitive) userProfile.sensitive = true
  if (conditions.excludedIngredients?.length) userProfile.sensitivities = conditions.excludedIngredients
  makeupRequest.excludedFinishes = conditions.excludedFinishes || []
  makeupRequest.rejectedActions = [...new Set([...(conditions.rejectedActions || []), ...(makeupRequest.rejectedActions || [])])]
  makeupRequest.productsDenied = !!conditions.productsDenied
  return payload
}
