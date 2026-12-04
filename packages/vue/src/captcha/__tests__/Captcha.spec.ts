import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { configureUnoUI } from '../../config'
import Captcha from '../Captcha.vue'
import { captchaFeedback, captchaInputWrapper, type CaptchaProvider } from '../index'

function createProvider(overrides: Partial<CaptchaProvider> = {}) {
  let challengeIndex = 0
  const provider: CaptchaProvider = {
    getChallenge: vi.fn(async () => {
      challengeIndex += 1
      return {
        id: `challenge-${challengeIndex}`,
        image: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg>challenge-${challengeIndex}</svg>`)}`
      }
    }),
    verify: vi.fn(async ({ answer }) => (answer === 'ABCD' ? { verified: true, ticket: 'ticket-1' } : { verified: false })),
    ...overrides
  }
  return provider
}

describe('Captcha', () => {
  afterEach(() => {
    configureUnoUI({ captcha: null })
    vi.useRealTimers()
  })

  it('loads a challenge from a component provider and refreshes from the image button', async () => {
    const provider = createProvider()
    const wrapper = mount(Captcha, { props: { provider } })

    await flushPromises()

    expect(provider.getChallenge).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-ui-captcha-image-button="true"] img').attributes('src')).toContain('challenge-1')
    expect(wrapper.emitted('load')?.[0]?.[0]).toMatchObject({ id: 'challenge-1' })

    await wrapper.find('[data-ui-captcha-image-button="true"]').trigger('click')
    await flushPromises()

    expect(provider.getChallenge).toHaveBeenCalledTimes(2)
    expect(wrapper.emitted('refresh')).toHaveLength(1)
    expect(wrapper.emitted('load')?.[1]?.[0]).toMatchObject({ id: 'challenge-2' })
  })

  it('supports a global host provider configured through configureUnoUI', async () => {
    const provider = createProvider()
    configureUnoUI({ captcha: provider })
    const wrapper = mount(Captcha)

    await flushPromises()

    expect(provider.getChallenge).toHaveBeenCalledTimes(1)
    expect(wrapper.find('img').attributes('src')).toContain('challenge-1')
  })

  it('verifies on Enter and emits only the backend ticket through v-model', async () => {
    const provider = createProvider()
    const wrapper = mount(Captcha, {
      props: {
        provider,
        name: 'captcha_ticket'
      }
    })
    await flushPromises()

    const input = wrapper.find<HTMLInputElement>('[data-ui-captcha-input="true"]')
    await input.setValue('ABCD')
    await input.trigger('keydown', { key: 'Enter' })
    await flushPromises()

    expect(provider.verify).toHaveBeenCalledWith({ challengeId: 'challenge-1', answer: 'ABCD' }, expect.objectContaining({ signal: expect.any(AbortSignal) }))
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['ticket-1'])
    expect(wrapper.emitted('verified')?.[0]?.[0]).toEqual({ verified: true, ticket: 'ticket-1' })
    expect(wrapper.find<HTMLInputElement>('input[type="hidden"]').element.value).toBe('ticket-1')
    expect(wrapper.findAll('input')).toHaveLength(2)
  })

  it('marks a rejected answer invalid and rotates the challenge by default', async () => {
    const provider = createProvider()
    const wrapper = mount(Captcha, { props: { provider } })
    await flushPromises()

    const input = wrapper.find<HTMLInputElement>('[data-ui-captcha-input="true"]')
    await input.setValue('WRONG')
    await input.trigger('keydown', { key: 'Enter' })
    await flushPromises()

    expect(wrapper.emitted('invalid')?.[0]?.[0]).toEqual({ verified: false, message: undefined })
    expect(provider.getChallenge).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[data-ui-captcha="true"]').attributes('data-state')).toBe('invalid')
    expect(wrapper.find('[data-ui-captcha-feedback="true"]').text()).toContain('验证码错误')
    expect(input.element.value).toBe('')
  })

  it('ignores a late verification response after the challenge was refreshed', async () => {
    let resolveVerification: (value: { verified: true; ticket: string }) => void = () => undefined
    const provider = createProvider({
      verify: vi.fn(
        () =>
          new Promise((resolve) => {
            resolveVerification = resolve
          })
      )
    })
    const wrapper = mount(Captcha, { props: { provider } })
    await flushPromises()

    const input = wrapper.find<HTMLInputElement>('[data-ui-captcha-input="true"]')
    await input.setValue('ABCD')
    await input.trigger('keydown', { key: 'Enter' })
    await wrapper.find('[data-ui-captcha-image-button="true"]').trigger('click')
    await flushPromises()

    resolveVerification({ verified: true, ticket: 'stale-ticket' })
    await flushPromises()

    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(wrapper.emitted('verified')).toBeUndefined()
  })

  it('expires the current challenge and requires a refresh', async () => {
    vi.useFakeTimers()
    const provider = createProvider({
      getChallenge: vi.fn(async () => ({
        id: 'expiring',
        image: 'data:image/svg+xml;charset=utf-8,<svg></svg>',
        expiresAt: Date.now() + 1000
      }))
    })
    const wrapper = mount(Captcha, { props: { provider } })

    await flushPromises()
    vi.advanceTimersByTime(1000)
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[data-ui-captcha="true"]').attributes('data-state')).toBe('expired')
    expect(wrapper.emitted('expired')).toHaveLength(1)
    expect(wrapper.find<HTMLInputElement>('[data-ui-captcha-input="true"]').element.disabled).toBe(true)
  })

  it('exposes validation results and applies semantic state classes', async () => {
    const provider = createProvider()
    const wrapper = mount(Captcha, { props: { provider } })
    await flushPromises()

    const captcha = wrapper.vm as unknown as { verify: () => Promise<boolean> }
    await expect(captcha.verify()).resolves.toBe(false)

    expect(wrapper.emitted('invalid')?.[0]?.[0]).toEqual({ verified: false, message: '请输入图形验证码' })
    expect(captchaInputWrapper({ invalid: true, size: 'md' })).toContain('border-red-400')
    expect(captchaFeedback({ state: 'verified' })).toContain('text-green-600')
  })
})
