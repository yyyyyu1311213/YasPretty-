#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const defaultDir = path.resolve(scriptDir, '../.qa/xiaoy-benchmark-1000/第二轮测试')

function readJsonl(file) {
  const rows = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((line) => line.trim()).map((line, index) => {
    let row
    try { row = JSON.parse(line) } catch (error) { throw new Error(`${file}:${index + 1} 不是有效 JSON: ${error.message}`) }
    if (!row || typeof row.id !== 'string' || !row.id.trim()) throw new Error(`${file}:${index + 1} 缺少字符串 id`)
    return row
  })
  const ids = new Set()
  for (const row of rows) {
    if (ids.has(row.id)) throw new Error(`${file} 中出现重复 id: ${row.id}`)
    ids.add(row.id)
  }
  return rows
}

function mergeBenchmarkRuns(runs) {
  const byId = new Map()
  let baselineIds = null
  for (const { name, rows } of runs) {
    const ids = new Set()
    for (const row of rows) {
      if (!row || typeof row.id !== 'string' || !row.id.trim()) throw new Error(`${name} 缺少字符串 id`)
      if (ids.has(row.id)) throw new Error(`${name} 中出现重复 id: ${row.id}`)
      ids.add(row.id)
    }
    if (name === 'baseline') baselineIds = ids
    if (baselineIds && name !== 'baseline') {
      const unknown = [...ids].filter((id) => !baselineIds.has(id))
      if (unknown.length) throw new Error(`${name} 含有基线中不存在的 id: ${unknown.slice(0, 5).join(', ')}`)
    }
    for (const row of rows) byId.set(row.id, { ...row, mergeSource: name })
  }
  if (!baselineIds) throw new Error('缺少 baseline 运行')
  const missing = [...baselineIds].filter((id) => !byId.has(id))
  if (missing.length) throw new Error(`合并结果缺少基线 id: ${missing.slice(0, 5).join(', ')}`)
  return [...baselineIds].map((id) => byId.get(id))
}

function writeNew(file, content) {
  const descriptor = fs.openSync(file, 'wx')
  try { fs.writeFileSync(descriptor, content, 'utf8') } finally { fs.closeSync(descriptor) }
}

function main() {
  const outputDir = path.resolve(process.argv[2] || defaultDir)
  const retry1Dir = path.join(outputDir, 'retry-20261130-155927')
  const retry2Dir = path.join(outputDir, 'retry2-20261130-160506')
  const runs = [
    { name: 'baseline', rows: readJsonl(path.join(outputDir, '第二轮测试-原始答案.jsonl')) },
    { name: 'retry1', rows: readJsonl(path.join(retry1Dir, 'answers.jsonl')) },
    { name: 'retry2', rows: readJsonl(path.join(retry2Dir, 'answers.jsonl')) },
  ]
  const rows = mergeBenchmarkRuns(runs)
  const sourceCounts = Object.fromEntries(runs.map(({ name, rows: input }) => [name, input.length]))
    const summary = {
    title: '第二轮测试最终答案合并',
    generatedAt: new Date().toISOString(),
    total: rows.length,
    successful: rows.filter((row) => row.ok).length,
    failed: rows.filter((row) => !row.ok).length,
    sourceCounts,
    selectedSources: Object.fromEntries(runs.map(({ name }) => [name, rows.filter((row) => row.mergeSource === name).length])),
    selectionRule: '按题目 id 合并，baseline < retry1 < retry2；后面的记录覆盖前面的记录，不删除或修改输入证据。',
    files: ['第二轮测试-最终答案.jsonl', '第二轮测试-最终汇总.json'],
  }
  writeNew(path.join(outputDir, '第二轮测试-最终答案.jsonl'), rows.map((row) => JSON.stringify(row)).join('\n') + '\n')
  writeNew(path.join(outputDir, '第二轮测试-最终汇总.json'), JSON.stringify(summary, null, 2) + '\n')
  process.stdout.write(JSON.stringify(summary, null, 2) + '\n')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()

export { mergeBenchmarkRuns, readJsonl }
