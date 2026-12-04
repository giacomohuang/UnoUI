import type { ParamTableRow } from '@/components/ParamTable.vue'

export const captchaProps: ParamTableRow[] = [
  { name: 'modelValue', type: 'string', default: `''`, desc: '后端验证成功后签发的一次性票据，不是用户答案' },
  { name: 'provider', type: 'CaptchaProvider', default: 'undefined', desc: '覆盖 configureUnoUI({ captcha }) 中配置的宿主后端服务' },
  { name: 'size', type: `'sm' | 'md' | 'lg'`, default: `'md'`, desc: '输入区和图片尺寸' },
  { name: 'disabled', type: 'boolean', default: 'false', desc: '是否禁用输入和刷新' },
  { name: 'readonly', type: 'boolean', default: 'false', desc: '是否只读展示' },
  { name: 'placeholder', type: 'string', default: `'请输入图中字符'`, desc: '答案输入框占位文案' },
  { name: 'ariaLabel', type: 'string', default: `'图形验证码'`, desc: '答案输入框无障碍标签' },
  { name: 'imageAlt', type: 'string', default: `'图形验证码，点击刷新'`, desc: '图片无障碍描述，不应包含图中答案' },
  { name: 'refreshAriaLabel', type: 'string', default: `'刷新图形验证码'`, desc: '图片刷新按钮无障碍标签' },
  { name: 'refreshOnFailure', type: 'boolean', default: 'true', desc: '答案错误后是否废弃当前挑战并自动换题' },
  { name: 'maxlength', type: 'number', default: '16', desc: '答案输入最大字符数' },
  { name: 'name', type: 'string', default: 'undefined', desc: '验证票据隐藏字段的原生名称' },
  { name: 'autocomplete', type: 'string', default: `'off'`, desc: '答案输入框自动填充策略' },
  { name: 'imageWidth', type: 'number', default: 'undefined', desc: '图片按钮宽度，单位 px' },
  { name: 'imageReferrerPolicy', type: 'ReferrerPolicy', default: `'no-referrer'`, desc: '验证码图片请求的 Referer 策略' },
  { name: 'loadingText / verifyingText', type: 'string', default: '内置中文文案', desc: '加载和校验状态文案' },
  { name: 'verifiedText / invalidText', type: 'string', default: '内置中文文案', desc: '成功和答案错误文案' },
  { name: 'loadErrorText / verifyErrorText / expiredText', type: 'string', default: '内置中文文案', desc: '加载失败、校验异常和过期文案' },
  { name: 'requiredText / hintText', type: 'string', default: '内置中文文案', desc: '答案为空提示和刷新提示' }
]

export const captchaEmits: ParamTableRow[] = [
  { name: 'update:modelValue', params: 'ticket: string', desc: '后端验证通过时返回一次性票据；刷新、失败或过期时清空' },
  { name: 'verified', params: 'CaptchaVerifySuccess', desc: '宿主后端验证通过时触发' },
  { name: 'invalid', params: 'CaptchaVerifyFailure', desc: '答案为空或被后端拒绝时触发' },
  { name: 'load', params: 'CaptchaChallenge', desc: '新的验证码挑战加载成功时触发' },
  { name: 'refresh', params: 'event?: MouseEvent', desc: '显式刷新验证码时触发' },
  { name: 'expired', params: '-', desc: '挑战或票据到达前端过期时间时触发' },
  { name: 'error', params: 'error: unknown', desc: '取题、图片加载或校验服务异常时触发' },
  { name: 'focus / blur', params: 'FocusEvent', desc: '答案输入框焦点变化时触发' }
]

export const captchaExposes: ParamTableRow[] = [
  { name: 'verify', signature: '() => Promise<boolean>', desc: '立即提交当前答案并返回后端验证结果' },
  { name: 'refresh', signature: '(event?: MouseEvent) => Promise<void>', desc: '废弃当前挑战、清空票据并重新取题' },
  { name: 'clear', signature: '() => Promise<void>', desc: '清空答案和票据，刷新挑战并聚焦输入框' },
  { name: 'focus', signature: '() => void', desc: '聚焦答案输入框' },
  { name: 'blur', signature: '() => void', desc: '移除答案输入框焦点' }
]

export const captchaCodeExample = `<script setup lang="ts">
import { configureUnoUI } from '@mcistudio/unoui-vue/config'
import { Captcha, type CaptchaProvider } from '@mcistudio/unoui-vue/captcha'
import { ref } from 'vue'

const captchaTicket = ref('')

const captchaProvider: CaptchaProvider = {
  async getChallenge({ signal }) {
    const response = await fetch('/api/captcha/challenge', {
      signal,
      credentials: 'same-origin',
      cache: 'no-store'
    })
    return response.json()
  },
  async verify({ challengeId, answer }, { signal }) {
    const response = await fetch('/api/captcha/verify', {
      method: 'POST',
      signal,
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ challengeId, answer })
    })
    return response.json()
  }
}

configureUnoUI({ captcha: captchaProvider })
</script>

<template>
  <Captcha v-model="captchaTicket" @verified="submitForm(captchaTicket)" />
</template>

// 后端挑战图片建议使用 PNG/WebP 位图：
// 1. 逐字符使用不同颜色、字体、字号、旋转、缩放、斜切和基线抖动；
// 2. 对每个字符做非线性波形扭曲，叠加多条干扰曲线与大量低透明度噪点；
// 3. 限制尝试次数和有效期，验证成功后签发一次性短期票据。`
