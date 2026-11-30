import { describe, expect, it } from 'vitest'
import { mergeBenchmarkRuns } from './merge-xiaoy-benchmark.mjs'

describe('merge-xiaoy-benchmark', () => {
  it('uses the latest row per id and preserves baseline question order', () => {
    const rows = mergeBenchmarkRuns([
      { name: 'baseline', rows: [{ id: 'Q1', answer: 'old' }, { id: 'Q2', answer: 'keep' }] },
      { name: 'retry1', rows: [{ id: 'Q1', answer: 'new' }] },
      { name: 'retry2', rows: [{ id: 'Q1', answer: 'latest' }] },
    ])
    expect(rows).toEqual([
      { id: 'Q1', answer: 'latest', mergeSource: 'retry2' },
      { id: 'Q2', answer: 'keep', mergeSource: 'baseline' },
    ])
  })

  it('rejects retry ids that do not exist in the baseline', () => {
    expect(() => mergeBenchmarkRuns([
      { name: 'baseline', rows: [{ id: 'Q1' }] },
      { name: 'retry1', rows: [{ id: 'Q2' }] },
    ])).toThrow(/基线中不存在/)
  })

  it('rejects duplicate ids within any run', () => {
    expect(() => mergeBenchmarkRuns([
      { name: 'baseline', rows: [{ id: 'Q1' }, { id: 'Q1' }] },
    ])).toThrow(/重复 id/)
  })
})
