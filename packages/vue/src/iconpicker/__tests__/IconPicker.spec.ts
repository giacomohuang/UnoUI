import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ComponentMountingOptions } from '@vue/test-utils'

import IconPicker from '../IconPicker.vue'
import type { IconPickerUploadPayload } from '..'

const COLLECTIONS = {
  lucide: { name: 'Lucide', total: 3, category: '通用' },
  mdi: { name: 'Material Design Icons', total: 2, category: '通用' },
  hidden: { name: 'Hidden Set', total: 1, category: '内部', hidden: true }
}

const COLLECTION_PAYLOADS: Record<string, unknown> = {
  lucide: { prefix: 'lucide', total: 3, uncategorized: ['home', 'search', 'trash'] },
  mdi: { prefix: 'mdi', total: 2, uncategorized: ['account', 'cog'] }
}

const RAW_STAR_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path d="M0 0h8v8H0z" fill="#111111" /></svg>'
/** 已由 optimizeSvgIcon 处理过的持久化图标。 */
const STORED_STAR_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path d="M0 0h8v8H0z" fill="currentColor"/></svg>'

const jsonResponse = (data: unknown) => ({ ok: true, status: 200, json: async () => data }) as Response

const mountIconPicker = (options: ComponentMountingOptions<typeof IconPicker> = {}) =>
  mount(IconPicker, {
    ...options,
    global: {
      ...options.global,
      stubs: { Teleport: true }
    }
  })

const findButton = (wrapper: ReturnType<typeof mountIconPicker>, label: string) => {
  const button = wrapper.findAll('button').find((item) => item.text().trim() === label)
  if (!button) throw new Error(`未找到按钮：${label}`)
  return button
}

const openDialog = async (wrapper: ReturnType<typeof mountIconPicker>) => {
  await wrapper.find('[data-icon-picker-actions] button').trigger('click')
  await flushPromises()
}

/** 等待异步搜索或虚拟网格渲染稳定。 */
const waitFor = async (predicate: () => boolean, timeout = 1500) => {
  const start = Date.now()
  while (!predicate()) {
    if (Date.now() - start > timeout) throw new Error('等待超时')
    await new Promise((resolve) => setTimeout(resolve, 20))
    await flushPromises()
  }
}

/** 设置原生文件输入；jsdom 不支持 DataTransfer，直接改写 files。 */
const setInputFiles = (input: HTMLInputElement, files: File[]) => {
  Object.defineProperty(input, 'files', { value: files, configurable: true })
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/collections')) return jsonResponse(COLLECTIONS)
      if (url.includes('/collection?')) {
        const prefix = new URL(url).searchParams.get('prefix') ?? ''
        return jsonResponse(COLLECTION_PAYLOADS[prefix] ?? { prefix, icons: {} })
      }
      if (url.includes('/search?')) {
        return jsonResponse({ icons: ['lucide:home', 'lucide:search'], total: 2 })
      }
      // Icon 组件的数据请求；返回空集合即可，测试不依赖 svg 输出。
      return jsonResponse({ prefix: '', icons: {} })
    })
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('IconPicker', () => {
  it('renders the trigger placeholder plus restore and clear actions', () => {
    const wrapper = mountIconPicker({ props: { modelValue: '', defaultValue: 'i-lucide:home' } })

    expect(wrapper.text()).toContain('选择图标')
    expect(wrapper.text()).toContain('恢复默认')
    expect(wrapper.text()).not.toContain('清空')

    wrapper.unmount()
  })

  it('emits update:modelValue for restore default and clear', async () => {
    const wrapper = mountIconPicker({ props: { modelValue: 'i-lucide:search', defaultValue: 'i-lucide:home' } })

    await findButton(wrapper, '恢复默认').trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['i-lucide:home'])

    await findButton(wrapper, '清空').trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[1]).toEqual([''])

    wrapper.unmount()
  })

  it('lists collections without hidden sets and auto-opens the first one', async () => {
    const wrapper = mountIconPicker({ props: { modelValue: '' } })

    await openDialog(wrapper)
    await waitFor(() => wrapper.findAll('[data-icon-picker-icon]').length === 3)

    const collections = wrapper.findAll('[data-icon-picker-collection]')
    expect(collections[0]?.text()).toContain('全部图标')
    expect(collections.some((item) => item.text().includes('Lucide'))).toBe(true)
    expect(collections.some((item) => item.text().includes('Hidden Set'))).toBe(false)
    expect(wrapper.find('[data-icon-picker-panel] section').text()).toContain('Lucide')

    const icons = wrapper.findAll('[data-icon-picker-icon]')
    expect(icons.map((item) => item.text())).toEqual(['home', 'search', 'trash'])

    await icons[0]!.trigger('click')
    await findButton(wrapper, '确定').trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['i-lucide:home'])

    wrapper.unmount()
  })

  it('searches every collection through the API when the all scope is active', async () => {
    const wrapper = mountIconPicker({ props: { modelValue: '', valueFormat: 'iconify' } })

    await openDialog(wrapper)
    await waitFor(() => wrapper.findAll('[data-icon-picker-icon]').length === 3)

    const all = wrapper.findAll('[data-icon-picker-collection]')[0]
    await all!.trigger('click')
    await flushPromises()

    // 未输入关键字时提示按关键字检索，而不是批量下载所有集合。
    expect(wrapper.text()).toContain('在上方输入关键字，搜索所有图标集')

    await wrapper.find('[data-icon-picker-panel] section input').setValue('home')
    await waitFor(() => wrapper.findAll('[data-icon-picker-icon]').length === 2)

    const icons = wrapper.findAll('[data-icon-picker-icon]')
    expect(icons[0]?.attributes('title')).toBe('lucide:home')
    expect(wrapper.find('[data-icon-picker-panel] section').text()).toContain('找到 2 个图标')

    await icons[0]!.trigger('click')
    await findButton(wrapper, '确定').trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['lucide:home'])

    wrapper.unmount()
  })

  it('keeps collection switching and emits bare iconify names when requested', async () => {
    const wrapper = mountIconPicker({ props: { modelValue: '', valueFormat: 'iconify' } })

    await openDialog(wrapper)

    const mdi = wrapper.findAll('[data-icon-picker-collection]').find((item) => item.text().includes('Material Design Icons'))
    await mdi!.trigger('click')
    await waitFor(() => wrapper.findAll('[data-icon-picker-icon]').length === 2)

    expect(wrapper.find('[data-icon-picker-panel] section').text()).toContain('Material Design Icons')
    const icons = wrapper.findAll('[data-icon-picker-icon]')
    expect(icons[0]?.attributes('title')).toBe('mdi:account')

    await icons[0]!.trigger('click')
    await findButton(wrapper, '确定').trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['mdi:account'])

    wrapper.unmount()
  })

  it('shows a retry state when a collection request fails', async () => {
    const fetchMock = globalThis.fetch as unknown as ReturnType<typeof vi.fn>
    const original = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input)
      // 元数据端点与回退的集合数据端点同时失败，才应进入错误态。
      if (url.includes('/collection?') || url.includes('/lucide.json')) return { ok: false, status: 429, json: async () => ({}) } as Response
      return original(input)
    })

    const wrapper = mountIconPicker({ props: { modelValue: '' } })
    await openDialog(wrapper)

    const lucide = wrapper.findAll('[data-icon-picker-collection]').find((item) => item.text().includes('Lucide'))
    await lucide!.trigger('click')
    await waitFor(() => wrapper.text().includes('图标加载失败'))

    expect(wrapper.text()).toContain('重试')

    wrapper.unmount()
  })

  it('lists custom SVG icons and emits the normalized markup', async () => {
    const wrapper = mountIconPicker({ props: { modelValue: '', svgIcons: [{ name: 'star', svg: STORED_STAR_SVG }] } })

    await openDialog(wrapper)

    const custom = wrapper.findAll('[data-icon-picker-collection]').find((item) => item.text().includes('自定义图标'))
    expect(custom?.text()).toContain('1')

    await custom!.trigger('click')
    await flushPromises()

    const icons = wrapper.findAll('[data-icon-picker-icon]')
    expect(icons[0]?.text()).toContain('star')
    expect(icons[0]?.find('span svg').exists()).toBe(true)

    await icons[0]!.trigger('click')
    await findButton(wrapper, '确定').trigger('click')

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([STORED_STAR_SVG])

    wrapper.unmount()
  })

  it('uploads SVG files and emits the merged icon list', async () => {
    const wrapper = mountIconPicker({ props: { modelValue: '', allowSvgUpload: true } })

    await openDialog(wrapper)

    const input = wrapper.find('input[type="file"]')
    const file = new File([RAW_STAR_SVG], 'star.svg', { type: 'image/svg+xml' })
    setInputFiles(input.element as HTMLInputElement, [file])
    await input.trigger('change')
    await flushPromises()

    expect(wrapper.text()).toContain('已选择 1 个 SVG')

    await findButton(wrapper, '确定').trigger('click')

    const payload = wrapper.emitted('upload-svg')?.[0]?.[0] as IconPickerUploadPayload
    expect(payload.icons).toHaveLength(1)
    expect(payload.icons[0]?.name).toBe('star')
    expect(payload.value).toContain('<svg')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([payload.value])

    wrapper.unmount()
  })
})
