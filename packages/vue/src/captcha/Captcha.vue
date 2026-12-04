<script setup lang="ts">
import { clsx } from 'clsx'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useAttrs, useId, useTemplateRef, watch, type CSSProperties } from 'vue'

import { captchaFeedback, captchaImage, captchaImageButton, captchaInput, captchaInputWrapper, captchaRoot, captchaRow, type CaptchaChallenge, type CaptchaImageReferrerPolicy, type CaptchaProvider, type CaptchaProps, type CaptchaState, type CaptchaVerifyFailure, type CaptchaVerifySuccess } from '.'
import { getUiAttrClass, getUiAttrStyle, getUiExposeAttrs } from '../attrs'
import { useUnoUIConfig } from '../config'

defineOptions({
  inheritAttrs: false
})

const props = withDefaults(
  defineProps<{
    /** modelValue 是后端验证成功后签发的一次性票据，不是用户输入的答案。 */
    modelValue?: string
    /** provider 覆盖 configureUnoUI({ captcha }) 中配置的宿主后端服务。 */
    provider?: CaptchaProvider
    /** size 是输入区和图片按钮尺寸，默认 md。 */
    size?: CaptchaProps['size']
    /** disabled 表示是否禁用输入和刷新。 */
    disabled?: boolean
    /** readonly 表示是否只读展示，不发起答案校验。 */
    readonly?: boolean
    /** placeholder 是答案输入框占位文案。 */
    placeholder?: string
    /** ariaLabel 是答案输入框的无障碍标签。 */
    ariaLabel?: string
    /** imageAlt 是验证码图片的无障碍描述，画面文字本身不应写入 alt。 */
    imageAlt?: string
    /** refreshAriaLabel 是图片刷新按钮的无障碍标签。 */
    refreshAriaLabel?: string
    /** loadingText 是挑战加载中的文案。 */
    loadingText?: string
    /** verifyingText 是后端校验中的文案。 */
    verifyingText?: string
    /** verifiedText 是验证成功文案。 */
    verifiedText?: string
    /** requiredText 是未填写答案时的提示。 */
    requiredText?: string
    /** invalidText 是后端拒绝答案时的默认提示。 */
    invalidText?: string
    /** loadErrorText 是图片或挑战加载失败时的提示。 */
    loadErrorText?: string
    /** verifyErrorText 是验证服务异常时的提示。 */
    verifyErrorText?: string
    /** expiredText 是挑战过期时的提示。 */
    expiredText?: string
    /** hintText 是正常状态下的刷新提示。 */
    hintText?: string
    /** refreshIcon 是图片角落的刷新图标类名。 */
    refreshIcon?: string
    /** refreshOnFailure 表示答案错误后是否自动废弃当前挑战并换题。 */
    refreshOnFailure?: boolean
    /** maxlength 是答案输入的最大字符数。 */
    maxlength?: number
    /** name 是验证成功票据隐藏字段的原生名称。 */
    name?: string
    /** autocomplete 是答案输入框自动填充策略，默认关闭。 */
    autocomplete?: string
    /** imageWidth 是图片按钮宽度，单位 px；不传时使用 size 对应宽度。 */
    imageWidth?: number
    /** imageReferrerPolicy 控制验证码图片请求的 Referer 策略。 */
    imageReferrerPolicy?: CaptchaImageReferrerPolicy
  }>(),
  {
    modelValue: '',
    provider: undefined,
    size: 'md',
    disabled: false,
    readonly: false,
    placeholder: '请输入图中字符',
    ariaLabel: '图形验证码',
    imageAlt: '图形验证码，点击刷新',
    refreshAriaLabel: '刷新图形验证码',
    loadingText: '验证码加载中',
    verifyingText: '正在验证',
    verifiedText: '验证成功',
    requiredText: '请输入图形验证码',
    invalidText: '验证码错误，请重新输入',
    loadErrorText: '验证码加载失败，请点击重试',
    verifyErrorText: '验证服务异常，请重试',
    expiredText: '验证码已过期，请刷新',
    hintText: '看不清？点击图片刷新',
    refreshIcon: 'i-lucide:rotate-cw',
    refreshOnFailure: true,
    maxlength: 16,
    name: undefined,
    autocomplete: 'off',
    imageWidth: undefined,
    imageReferrerPolicy: 'no-referrer'
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', ticket: string): void
  (e: 'verified', result: CaptchaVerifySuccess): void
  (e: 'invalid', result: CaptchaVerifyFailure): void
  (e: 'load', challenge: CaptchaChallenge): void
  (e: 'refresh', event?: MouseEvent): void
  (e: 'expired'): void
  (e: 'error', error: unknown): void
  (e: 'focus', event: FocusEvent): void
  (e: 'blur', event: FocusEvent): void
}>()

const attrs = useAttrs()
const unoUIConfig = useUnoUIConfig()
const answerInputRef = useTemplateRef<HTMLInputElement>('answerInputRef')
const feedbackId = `ui-captcha-feedback-${useId()}`
const answer = ref('')
const ticket = ref(String(props.modelValue ?? ''))
const challenge = ref<CaptchaChallenge>()
const state = ref<CaptchaState>(ticket.value ? 'verified' : 'loading')
const feedbackMessage = ref('')
const focused = ref(false)
const imageLoading = ref(false)

let challengeSequence = 0
let verificationSequence = 0
let loadController: AbortController | undefined
let verifyController: AbortController | undefined
let expiryTimer: ReturnType<typeof setTimeout> | undefined

const currentProvider = computed(() => props.provider ?? unoUIConfig.captcha ?? undefined)
const inputDisabled = computed(() => props.disabled || state.value === 'loading' || state.value === 'verifying' || state.value === 'verified' || state.value === 'expired' || state.value === 'error')
const canRefresh = computed(() => !props.disabled && !props.readonly && state.value !== 'loading')
const inputInvalid = computed(() => state.value === 'invalid' || state.value === 'expired' || state.value === 'error')
const imageButtonState = computed(() => (state.value === 'error' ? 'error' : state.value === 'expired' ? 'expired' : state.value === 'loading' ? 'loading' : 'ready'))
const feedbackText = computed(() => {
  if (feedbackMessage.value) return feedbackMessage.value
  if (state.value === 'loading') return props.loadingText
  if (state.value === 'verifying') return props.verifyingText
  if (state.value === 'verified') return props.verifiedText
  if (state.value === 'expired') return props.expiredText
  if (state.value === 'error') return props.loadErrorText
  if (state.value === 'invalid') return props.invalidText
  return props.hintText
})
const feedbackIcon = computed(() => {
  if (state.value === 'loading' || state.value === 'verifying') return 'i-lucide:loader-2 animate-spin'
  if (state.value === 'verified') return 'i-lucide:circle-check'
  if (state.value === 'invalid' || state.value === 'error') return 'i-lucide:circle-alert'
  if (state.value === 'expired') return 'i-lucide:clock-3'
  return 'i-lucide:mouse-pointer-click'
})
const rootClass = computed(() => clsx(getUiAttrClass(attrs), captchaRoot({ disabled: props.disabled })))
const inputWrapperClass = computed(() =>
  clsx(
    captchaInputWrapper({
      size: props.size,
      focused: focused.value,
      invalid: inputInvalid.value,
      disabled: inputDisabled.value
    })
  )
)
const imageButtonClass = computed(() => captchaImageButton({ size: props.size, state: imageButtonState.value }))
const imageButtonStyle = computed<CSSProperties>(() => (props.imageWidth ? { width: `${Math.max(64, Math.floor(props.imageWidth))}px` } : {}))

function normalizeTicket(value: unknown) {
  return typeof value === 'string' ? value : ''
}

function isAbortError(error: unknown) {
  return typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError'
}

function clearExpiryTimer() {
  if (expiryTimer !== undefined) {
    clearTimeout(expiryTimer)
    expiryTimer = undefined
  }
}

function abortRequests() {
  loadController?.abort()
  verifyController?.abort()
  loadController = undefined
  verifyController = undefined
  challengeSequence += 1
  verificationSequence += 1
}

function setTicket(value: string) {
  if (ticket.value === value) return
  ticket.value = value
  emit('update:modelValue', value)
}

function clearTicket() {
  setTicket('')
}

function markExpired() {
  abortRequests()
  clearExpiryTimer()
  answer.value = ''
  imageLoading.value = false
  clearTicket()
  state.value = 'expired'
  feedbackMessage.value = props.expiredText
  emit('expired')
}

function scheduleExpiry(expiresAt?: number) {
  clearExpiryTimer()
  if (expiresAt === undefined || !Number.isFinite(expiresAt)) return
  const delay = expiresAt - Date.now()
  if (delay <= 0) {
    markExpired()
    return
  }
  expiryTimer = setTimeout(markExpired, delay)
}

function validateChallenge(value: CaptchaChallenge): CaptchaChallenge {
  if (!value || typeof value.id !== 'string' || !value.id.trim() || typeof value.image !== 'string' || !value.image.trim()) {
    throw new Error('Invalid captcha challenge')
  }
  return value
}

async function loadChallenge(options: { invalidMessage?: string } = {}) {
  abortRequests()
  clearExpiryTimer()
  clearTicket()
  const sequence = challengeSequence
  const provider = currentProvider.value
  const controller = new AbortController()
  loadController = controller
  state.value = 'loading'
  feedbackMessage.value = ''
  challenge.value = undefined
  imageLoading.value = true
  answer.value = ''

  if (!provider) {
    const error = new Error('Captcha provider is not configured')
    state.value = 'error'
    imageLoading.value = false
    feedbackMessage.value = props.loadErrorText
    emit('error', error)
    return
  }

  try {
    const result = validateChallenge(await provider.getChallenge({ signal: controller.signal }))
    if (sequence !== challengeSequence || controller.signal.aborted) return
    challenge.value = result
    state.value = options.invalidMessage ? 'invalid' : 'ready'
    feedbackMessage.value = options.invalidMessage ?? ''
    scheduleExpiry(result.expiresAt)
    emit('load', result)
  } catch (error) {
    if (sequence !== challengeSequence || controller.signal.aborted || isAbortError(error)) return
    state.value = 'error'
    imageLoading.value = false
    challenge.value = undefined
    feedbackMessage.value = props.loadErrorText
    emit('error', error)
  } finally {
    if (loadController === controller) loadController = undefined
  }
}

function focusAnswer() {
  void nextTick(() => answerInputRef.value?.focus())
}

function markInvalid(result: CaptchaVerifyFailure) {
  verificationSequence += 1
  verifyController?.abort()
  verifyController = undefined
  clearTicket()
  state.value = 'invalid'
  feedbackMessage.value = result.message || props.invalidText
  emit('invalid', result)
}

async function verify(): Promise<boolean> {
  if (props.disabled || props.readonly) return false
  if (state.value === 'verified' && ticket.value) return true

  const provider = currentProvider.value
  const currentChallenge = challenge.value
  if (!provider || !currentChallenge || state.value === 'loading' || state.value === 'verifying' || state.value === 'expired' || state.value === 'error') {
    return false
  }

  const normalizedAnswer = answer.value.trim()
  if (!normalizedAnswer) {
    const result: CaptchaVerifyFailure = { verified: false, message: props.requiredText }
    markInvalid(result)
    focusAnswer()
    return false
  }

  verificationSequence += 1
  const sequence = verificationSequence
  verifyController?.abort()
  const controller = new AbortController()
  verifyController = controller
  state.value = 'verifying'
  feedbackMessage.value = ''

  try {
    const result = await provider.verify({ challengeId: currentChallenge.id, answer: normalizedAnswer }, { signal: controller.signal })
    if (sequence !== verificationSequence || controller.signal.aborted) return false

    if (result.verified && typeof result.ticket === 'string' && result.ticket.trim()) {
      answer.value = ''
      state.value = 'verified'
      feedbackMessage.value = ''
      setTicket(result.ticket)
      scheduleExpiry(result.expiresAt)
      emit('verified', result)
      return true
    }

    const failure: CaptchaVerifyFailure = {
      verified: false,
      message: result.verified ? undefined : result.message
    }
    markInvalid(failure)
    if (props.refreshOnFailure) {
      await loadChallenge({ invalidMessage: failure.message || props.invalidText })
    }
    focusAnswer()
    return false
  } catch (error) {
    if (sequence !== verificationSequence || controller.signal.aborted || isAbortError(error)) return false
    clearTicket()
    state.value = 'error'
    feedbackMessage.value = props.verifyErrorText
    emit('error', error)
    focusAnswer()
    return false
  } finally {
    if (verifyController === controller) verifyController = undefined
  }
}

async function refresh(event?: MouseEvent) {
  emit('refresh', event)
  await loadChallenge()
}

function handleAnswerInput(event: Event) {
  if (props.disabled || props.readonly || inputDisabled.value) return
  answer.value = (event.target as HTMLInputElement).value
  if (state.value === 'invalid') {
    state.value = 'ready'
    feedbackMessage.value = ''
  }
}

function handleAnswerKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.isComposing) return
  event.preventDefault()
  void verify()
}

function handleFocus(event: FocusEvent) {
  focused.value = true
  emit('focus', event)
}

function handleBlur(event: FocusEvent) {
  focused.value = false
  emit('blur', event)
}

function handleImageClick(event: MouseEvent) {
  if (!canRefresh.value) return
  void refresh(event)
}

function handleImageLoad() {
  imageLoading.value = false
}

function handleImageError() {
  imageLoading.value = false
  if (state.value === 'loading') return
  challenge.value = undefined
  state.value = 'error'
  feedbackMessage.value = props.loadErrorText
  emit('error', new Error('Captcha image failed to load'))
}

function focus() {
  focusAnswer()
}

function blur() {
  answerInputRef.value?.blur()
}

async function clear() {
  await refresh()
  focusAnswer()
}

watch(
  () => props.modelValue,
  (value) => {
    const nextTicket = normalizeTicket(value)
    if (ticket.value === nextTicket) return
    ticket.value = nextTicket
    if (nextTicket) {
      abortRequests()
      answer.value = ''
      state.value = 'verified'
      feedbackMessage.value = ''
      return
    }
    if (state.value === 'verified') void loadChallenge()
  }
)

watch(currentProvider, (provider, previousProvider) => {
  if (provider === previousProvider) return
  if (!provider) {
    abortRequests()
    clearExpiryTimer()
    clearTicket()
    answer.value = ''
    challenge.value = undefined
    imageLoading.value = false
    state.value = 'error'
    feedbackMessage.value = props.loadErrorText
    emit('error', new Error('Captcha provider is not configured'))
    return
  }
  void loadChallenge()
})

onMounted(() => {
  if (!ticket.value) void loadChallenge()
})

onBeforeUnmount(() => {
  abortRequests()
  clearExpiryTimer()
})

defineExpose({
  blur,
  clear,
  focus,
  refresh,
  verify
})
</script>

<template>
  <div :class="rootClass" :style="getUiAttrStyle(attrs)" :data-state="state" :aria-busy="state === 'loading' || state === 'verifying'" data-ui-captcha="true">
    <div :class="captchaRow()">
      <div data-ui-captcha-input-wrapper="true" :class="inputWrapperClass">
        <input
          ref="answerInputRef"
          v-bind="getUiExposeAttrs(attrs)"
          data-ui-captcha-input="true"
          type="text"
          :value="answer"
          :class="captchaInput({ size })"
          :placeholder="placeholder"
          :aria-label="ariaLabel"
          :aria-invalid="inputInvalid ? 'true' : undefined"
          :aria-describedby="feedbackId"
          :autocomplete="autocomplete"
          :autocapitalize="'off'"
          :spellcheck="false"
          :maxlength="maxlength"
          :disabled="inputDisabled"
          :readonly="readonly"
          @input="handleAnswerInput"
          @keydown="handleAnswerKeydown"
          @focus="handleFocus"
          @blur="handleBlur"
        />
      </div>

      <button type="button" data-ui-captcha-image-button="true" :class="imageButtonClass" :style="imageButtonStyle" :aria-label="refreshAriaLabel" :title="refreshAriaLabel" :disabled="!canRefresh" @click="handleImageClick">
        <img v-if="challenge && state !== 'loading'" :src="challenge.image" :alt="imageAlt" :referrerpolicy="imageReferrerPolicy" :class="[captchaImage(), imageLoading ? 'opacity-0' : 'opacity-100']" @load="handleImageLoad" @error="handleImageError" />
        <span v-if="state === 'loading' || imageLoading" class="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <span class="i-lucide:loader-2 size-5 animate-spin text-brand-500"></span>
        </span>
        <span v-else-if="state === 'error'" class="flex flex-col items-center gap-0.5 text-[10px] text-red-500" aria-hidden="true">
          <span class="i-lucide:image-off size-4"></span>
          <span>重试</span>
        </span>
        <span v-else-if="state === 'expired'" class="flex flex-col items-center gap-0.5 text-[10px] text-amber-600" aria-hidden="true">
          <span class="i-lucide:clock-3 size-4"></span>
          <span>刷新</span>
        </span>
        <span v-else-if="!challenge && state === 'verified'" class="flex flex-col items-center gap-0.5 text-[10px] text-green-600" aria-hidden="true">
          <span class="i-lucide:badge-check size-4"></span>
          <span>已验证</span>
        </span>
        <span
          v-if="challenge && state !== 'loading' && state !== 'error' && state !== 'expired'"
          class="absolute bottom-0.5 right-0.5 flex size-4 items-center justify-center rounded bg-zinc-900/70 text-white opacity-0 transition-opacity group-hover/captcha:opacity-100 group-focus-visible/captcha:opacity-100"
          aria-hidden="true"
        >
          <span :class="refreshIcon" class="size-3"></span>
        </span>
      </button>
    </div>

    <div :id="feedbackId" :class="captchaFeedback({ state })" role="status" aria-live="polite" aria-atomic="true" data-ui-captcha-feedback="true">
      <span :class="feedbackIcon" class="size-3.5 shrink-0" aria-hidden="true"></span>
      <span class="min-w-0 break-words">{{ feedbackText }}</span>
    </div>

    <input v-if="name" type="hidden" :name="name" :value="ticket" />
  </div>
</template>
