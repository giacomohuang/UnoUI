import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'

export { default as Captcha } from './Captcha.vue'

/** CaptchaRequestContext 是宿主验证码服务接收的取消上下文。 */
export interface CaptchaRequestContext {
  signal: AbortSignal
}

/** CaptchaChallenge 是后端签发的一次性图形验证码挑战。 */
export interface CaptchaChallenge {
  /** id 是后端用于定位挑战的标识，不能包含验证码答案。 */
  id: string
  /** image 是图片 URL 或 data URL，由宿主后端返回；生产环境应使用栅格化 PNG/WebP，避免 SVG 文本暴露答案。 */
  image: string
  /** expiresAt 是可选的毫秒时间戳，仅用于前端及时展示过期状态。 */
  expiresAt?: number
}

/** CaptchaVerifyPayload 是控件提交给宿主后端的用户答案。 */
export interface CaptchaVerifyPayload {
  challengeId: string
  answer: string
}

/** CaptchaVerifySuccess 表示后端验证通过，并签发一次性票据。 */
export interface CaptchaVerifySuccess {
  verified: true
  /** ticket 供后续业务请求提交，必须由后端生成并一次性消费。 */
  ticket: string
  /** expiresAt 是可选的票据过期时间，单位为毫秒。 */
  expiresAt?: number
}

/** CaptchaVerifyFailure 表示后端明确拒绝本次答案。 */
export interface CaptchaVerifyFailure {
  verified: false
  /** message 是可选的、可安全展示给用户的错误文案。 */
  message?: string
}

export type CaptchaVerifyResult = CaptchaVerifySuccess | CaptchaVerifyFailure

/** CaptchaProvider 是宿主应用提供的图形验证码后端适配器。 */
export interface CaptchaProvider {
  /** getChallenge 获取图片和挑战标识；请求取消时应中止底层网络请求。 */
  getChallenge(context: CaptchaRequestContext): Promise<CaptchaChallenge>
  /** verify 在后端校验答案，成功时返回一次性票据。 */
  verify(payload: CaptchaVerifyPayload, context: CaptchaRequestContext): Promise<CaptchaVerifyResult>
}

export type CaptchaState = 'loading' | 'ready' | 'verifying' | 'verified' | 'invalid' | 'expired' | 'error'
export type CaptchaImageReferrerPolicy = '' | 'no-referrer' | 'no-referrer-when-downgrade' | 'origin' | 'origin-when-cross-origin' | 'same-origin' | 'strict-origin' | 'strict-origin-when-cross-origin' | 'unsafe-url'

/** captchaRoot 定义图形验证码的纵向布局。 */
export const captchaRoot = cva('inline-flex w-full max-w-[28rem] flex-col gap-1.5 align-middle', {
  variants: {
    disabled: {
      true: 'cursor-not-allowed',
      false: ''
    }
  },
  defaultVariants: {
    disabled: false
  }
})

/** captchaRow 定义答案输入与图形区域的一行布局。 */
export const captchaRow = cva('flex min-w-0 items-stretch gap-2')

/** captchaInputWrapper 定义输入区边框、焦点、错误和禁用状态。 */
export const captchaInputWrapper = cva('relative flex min-w-0 flex-auto items-stretch overflow-hidden rounded-md border bg-primary text-primary transition-colors duration-150', {
  variants: {
    size: {
      sm: 'h-7',
      md: 'h-8',
      lg: 'h-9'
    },
    focused: {
      true: 'border-brand ring-2 ring-brand/15',
      false: 'border-control hover:border-brand/40'
    },
    invalid: {
      true: 'border-red-400 ring-2 ring-red-500/15',
      false: ''
    },
    disabled: {
      true: 'cursor-not-allowed bg-tertiary/20 text-tertiary opacity-70 hover:border-control',
      false: ''
    }
  },
  defaultVariants: {
    size: 'md',
    focused: false,
    invalid: false,
    disabled: false
  }
})

/** captchaInput 定义答案输入框的字号和水平内边距。 */
export const captchaInput = cva('h-full min-w-0 w-full border-0 bg-transparent text-inherit outline-none placeholder:text-tertiary/60 disabled:cursor-not-allowed disabled:opacity-100', {
  variants: {
    size: {
      sm: 'px-2 text-sm/5',
      md: 'px-3 text-base/4',
      lg: 'px-4 text-lg/5'
    }
  },
  defaultVariants: {
    size: 'md'
  }
})

/** captchaImageButton 定义可刷新的图形验证码图片按钮。 */
export const captchaImageButton = cva(
  'group/captcha relative flex shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md border border-control bg-white p-0 text-zinc-500 outline-none transition-colors hover:border-brand/50 focus-visible:(outline-none ring-2 ring-brand/20) disabled:cursor-not-allowed disabled:opacity-60',
  {
    variants: {
      size: {
        sm: 'h-7 w-24',
        md: 'h-8 w-28',
        lg: 'h-9 w-32'
      },
      state: {
        error: 'border-red-300',
        expired: 'border-amber-300',
        ready: '',
        loading: ''
      }
    },
    defaultVariants: {
      size: 'md',
      state: 'ready'
    }
  }
)

/** captchaImage 定义后端图片在按钮内的显示方式。 */
export const captchaImage = cva('size-full object-contain')

/** captchaFeedback 定义辅助、错误和成功文案的状态色。 */
export const captchaFeedback = cva('flex min-h-4 items-center gap-1 text-xs/4', {
  variants: {
    state: {
      loading: 'text-tertiary',
      ready: 'text-tertiary',
      verifying: 'text-brand',
      verified: 'text-green-600 dark:text-green-400',
      invalid: 'text-red-500',
      expired: 'text-amber-600 dark:text-amber-400',
      error: 'text-red-500'
    }
  },
  defaultVariants: {
    state: 'ready'
  }
})

/** CaptchaProps 是图形验证码尺寸和输入容器样式推导出的属性类型。 */
export type CaptchaProps = VariantProps<typeof captchaInputWrapper>
