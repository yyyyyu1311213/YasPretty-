import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { products } from '../../../data/products'
import AssistantMessages from './AssistantMessages'

const props = { messages: [], profile: {}, busy: false, activity: '合成加载状态', messageEndRef: { current: null }, onOpenProduct: vi.fn(), onChoose: vi.fn() }

describe('小Y消息展示边界', () => {
  it('shows a copyable trace only on assistant messages and accepts legacy messages', () => {
    const traceId = 'trace-12345678-1234-1234-1234-123456789abc'
    const markup = renderToStaticMarkup(<AssistantMessages {...props} messages={[
      { id: 'old', role: 'assistant', content: '旧消息' },
      { id: 'user', role: 'user', content: '提问', traceId },
      { id: 'new', role: 'assistant', content: '回答', traceId },
      { id: 'invalid', role: 'assistant', content: '无有效编号', traceId: 'SENSITIVE_VALUE' },
    ]} />)
    expect(markup.match(/排查编号<\/summary>/g)).toHaveLength(1)
    expect(markup).toContain('复制排查编号')
    expect(markup).toContain(traceId)
    expect(markup).not.toContain('SENSITIVE_VALUE')
  })
  it('shows concise observation evidence without the removed sentence', () => {
    const markup = renderToStaticMarkup(<AssistantMessages {...props} messages={[
      { id: 'skin', role: 'assistant', content: '暂时偏向混合肤质。', skinGuidance: true },
    ]} />)
    expect(markup).toContain('观察依据与局限')
    expect(markup).toContain('日常出油位置、两颊干燥程度和出现频率')
    expect(markup).not.toContain('这不是诊断')
    expect(markup).not.toContain('不保证产品适配')
    expect(markup).not.toContain('不会写入长期画像')
  })
  it('keeps user/assistant roles, message order and text without treating message text as HTML', () => {
    const markup = renderToStaticMarkup(<AssistantMessages {...props} messages={[
      { id: 'user', role: 'user', content: '<b>合成问题</b>' },
      { id: 'assistant', role: 'assistant', content: '合成回答' },
    ]} />)
    expect(markup).toContain('aria-live="polite"')
    expect(markup).toContain('class="xiaoy-message user"')
    expect(markup).toContain('class="xiaoy-message assistant"')
    expect(markup).toContain('&lt;b&gt;合成问题&lt;/b&gt;')
    expect(markup.indexOf('合成问题')).toBeLessThan(markup.indexOf('合成回答'))
    expect(markup).not.toContain('class="xiaoy-message assistant loading"')
  })

  it('shows assistant Markdown as plain text while leaving the user message untouched', () => {
    const markup = renderToStaticMarkup(<AssistantMessages {...props} messages={[
      { id: 'user', role: 'user', content: '**这是用户原话**' },
      { id: 'assistant', role: 'assistant', content: '## 建议\n\n**肤质适配**：查看资料。\n- 少量试用。\n1. 留意感受。' },
    ]} />)
    expect(markup).toContain('**这是用户原话**')
    expect(markup).toContain('建议')
    expect(markup).toContain('肤质适配：查看资料。')
    expect(markup).toContain('少量试用。')
    expect(markup).toContain('1. 留意感受。')
    expect(markup).not.toContain('**肤质适配**')
    expect(markup).not.toContain('## 建议')
    expect(markup).not.toContain('- 少量试用。')
  })

  it('shows route choices only after an assistant response and enables only the current choice set', () => {
    const question = { flowId: 'xiaoy-guided-intake-v1', step: 1, route: null, selections: [],
      options: [{ label: '我是男生，想看自然修饰', value: 'route-men' }, { label: '按需求选择', value: 'route-general' }] }
    const markup = renderToStaticMarkup(<AssistantMessages {...props} messages={[
      { id: 'welcome', role: 'assistant', content: '先描述需求。' },
      { id: 'user', role: 'user', content: '想学习自然修眉。' },
      { id: 'route', role: 'assistant', content: '我会结合你的需求继续。', question },
    ]} />)
    expect(markup).toContain('我是男生，想看自然修饰')
    expect(markup).toContain('按需求选择')
    expect(markup).toContain('可直接输入，也可以选“不确定”或跳过')
    const busyMarkup = renderToStaticMarkup(<AssistantMessages {...props} busy messages={[
      { id: 'route', role: 'assistant', content: '请继续选择。', question },
    ]} />)
    expect(busyMarkup).toContain('disabled=""')
  })

  it('restores route choices for a legacy gender prompt without question metadata', () => {
    const markup = renderToStaticMarkup(<AssistantMessages {...props} messages={[
      { id: 'welcome', role: 'assistant', content: '先描述需求。' },
      { id: 'route', role: 'assistant', content: '好的，首先请选择你的性别，方便我继续引导。' },
    ]} />)
    expect(markup).toContain('男生自然修饰')
    expect(markup).toContain('女生彩妆')
    expect(markup).toContain('路线只用于本次建议，不会记录性别')
    expect(markup).not.toContain('disabled=""')
  })

  it('renders only real catalog product IDs and keeps the attached sources', () => {
    const product = products[0]
    const markup = renderToStaticMarkup(<AssistantMessages {...props} messages={[{
      id: 'answer', role: 'assistant', content: '合成回答', productIds: ['not-a-real-id', product.id],
      sources: [{ title: '合成证据', url: 'https://example.test/source' }],
    }]} />)
    expect(markup.match(/class="xiaoy-product"/g)).toHaveLength(1)
    expect(markup).toContain(product.name)
    expect(markup).not.toContain('not-a-real-id')
    expect(markup).toContain('href="https://example.test/source"')
    expect(markup).toContain('合成证据')
  })

  it('shows an explicit unavailable state when a sub-question live search fails', () => {
    const markup = renderToStaticMarkup(<AssistantMessages {...props} messages={[{
      id: 'answer', role: 'assistant', content: '改版情况暂时无法核实。', sources: [],
      coverage: [{ question: '这款最近改版了吗', retrievalStatus: 'search_failed', usedWebSearch: true }],
    }]} />)
    expect(markup).toContain('“这款最近改版了吗”：联网查询没有完成，暂时无法核实；请稍后重试。')
    expect(markup).toContain('role="status"')
  })

  it('explains missing sources and unfinished searches separately for each sub-question', () => {
    const markup = renderToStaticMarkup(<AssistantMessages {...props} messages={[{
      id: 'answer', role: 'assistant', content: '第一个问题没有足够依据；第二个问题这次查询还没有完成。', sources: [],
      coverage: [
        { question: '兰蔻粉底液最近改版了吗', retrievalStatus: 'no_sources', usedWebSearch: true },
        { question: '配方有变化吗', retrievalStatus: 'budget_exceeded', usedWebSearch: true },
      ],
    }]} />)
    expect(markup).toContain('“兰蔻粉底液最近改版了吗”：暂时没有找到足以核实的可靠来源。')
    expect(markup).toContain('“配方有变化吗”：这次查询没有完成，暂时无法核实；请稍后重试或单独提问。')
    expect(markup).not.toMatch(/预算|额度|次数已用完/)
  })

  it('hides internal budget wording in previously saved assistant messages', () => {
    const markup = renderToStaticMarkup(<AssistantMessages {...props} messages={[{
      id: 'answer', role: 'assistant', content: '本轮处理预算已用完，这一项暂时无法完成；请稍后重试或单独提问。', sources: [],
    }]} />)
    expect(markup).toContain('这次查询还没有完成，暂时无法核实；请稍后重试或单独提问。')
    expect(markup).not.toMatch(/预算|额度|次数已用完/)
  })

  it('renders an actionable retry only for the latest failed choice and disables it while pending', () => {
    const failed = { id: 'failure', role: 'assistant', content: '本轮尚未完成', retry: { text: '5分钟以内', selectedValue: 'time-five', questionId: 'time' } }
    const markup = renderToStaticMarkup(<AssistantMessages {...props} messages={[failed]} />)
    expect(markup).toContain('重试这次选择')
    expect(markup).not.toContain('disabled=""')
    expect(renderToStaticMarkup(<AssistantMessages {...props} busy messages={[failed]} />)).toContain('disabled=""')
    expect(renderToStaticMarkup(<AssistantMessages {...props} messages={[failed, { id: 'new', role: 'assistant', content: '新话题' }]} />)).toContain('disabled=""')
  })

  it('keeps the complete busy indicator and places the original end ref after messages and loading', () => {
    const tree = AssistantMessages({ ...props, busy: true })
    expect(tree.props.className).toBe('xiaoy-messages')
    expect(tree.props.children[1].props.className).toBe('xiaoy-message assistant loading')
    expect(tree.props.children.at(-1).type).toBe('div')
    expect(tree.props.children.at(-1).props.ref).toBe(props.messageEndRef)
    const markup = renderToStaticMarkup(tree)
    expect(markup).toContain('合成加载状态')
    expect(markup).toContain('class="xiaoy-message assistant loading"')
  })

  it('keeps unknown-only message products empty without hiding the message text', () => {
    const markup = renderToStaticMarkup(<AssistantMessages {...props} messages={[
      { id: 'stored', role: 'assistant', content: '保留的合成消息', productIds: ['not-a-real-id'] },
    ]} />)
    expect(markup).toContain('保留的合成消息')
    expect(markup).toContain('class="xiaoy-products"')
    expect(markup).not.toContain('class="xiaoy-product"')
    expect(markup).not.toContain('class="xiaoy-sources"')
  })
})
