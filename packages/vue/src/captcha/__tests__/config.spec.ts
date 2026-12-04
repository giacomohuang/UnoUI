import { describe, expect, it, vi } from 'vitest'

import type { CaptchaProvider } from '..'
import { configureUnoUI, useUnoUIConfig } from '../../config'

describe('UnoUI captcha config', () => {
  it('injects and clears the host captcha provider', () => {
    const provider: CaptchaProvider = {
      getChallenge: vi.fn(),
      verify: vi.fn()
    }

    configureUnoUI({ captcha: provider })
    expect(useUnoUIConfig().captcha).toBe(provider)

    configureUnoUI({ captcha: null })
    expect(useUnoUIConfig().captcha).toBeNull()
  })
})
