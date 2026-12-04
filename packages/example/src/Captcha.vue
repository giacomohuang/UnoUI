<template>
  <section id="showcase-captcha" class="scroll-mt-6 rounded-lg border border-medium bg-primary">
    <div class="border-b border-medium px-4 py-3">
      <h2 class="text-base font-bold text-primary">Captcha</h2>
      <p class="mt-1 text-xs text-tertiary">图形文字验证码，由宿主后端提供图片、答案校验和一次性票据，支持刷新、过期、错误换题与并发竞态隔离。</p>
    </div>

    <div class="grid gap-5 p-4 text-sm text-secondary">
      <div class="grid gap-3 xl:grid-cols-2">
        <div class="grid content-start gap-3 rounded-md border border-medium bg-secondary/40 p-3">
          <h3 class="text-sm font-bold text-secondary">后端适配</h3>
          <Captcha v-model="ticket" :provider="mockProvider" @verified="basicStatus = '后端已签发一次性票据'" @invalid="basicStatus = '后端拒绝了本次答案'" @expired="basicStatus = '验证码已过期'" />
          <div class="grid gap-1 text-xs text-tertiary">
            <span>输入错误后会自动换题；输入正确后仅通过 v-model 返回票据。</span>
            <span class="rounded border border-medium bg-secondary px-2 py-1 text-secondary">状态：{{ basicStatus }}</span>
            <span class="break-all">票据：{{ ticket || '尚未签发' }}</span>
          </div>
        </div>

        <div class="grid content-start gap-3 rounded-md border border-medium bg-secondary/40 p-3">
          <h3 class="text-sm font-bold text-secondary">主动校验</h3>
          <Captcha ref="captchaRef" v-model="activeTicket" :provider="mockProvider" @invalid="activeStatus = '验证未通过，已自动换题'" />
          <div class="flex flex-wrap items-center gap-2">
            <Button size="sm" :disabled="!activeTicket" @click="activeStatus = '票据可用于后续业务请求'">提交后续操作</Button>
            <Button size="sm" variant="outline" @click="verifyManually">调用 verify()</Button>
          </div>
          <span class="text-xs text-tertiary">{{ activeStatus }}</span>
        </div>
      </div>

      <div class="grid gap-3 rounded-md border border-medium bg-secondary/40 p-3">
        <h3 class="text-sm font-bold text-secondary">尺寸</h3>
        <div class="grid gap-3 md:grid-cols-3">
          <Captcha v-model="sizeTickets.sm" size="sm" :provider="mockProvider" />
          <Captcha v-model="sizeTickets.md" size="md" :provider="mockProvider" />
          <Captcha v-model="sizeTickets.lg" size="lg" :provider="mockProvider" />
        </div>
      </div>

      <div class="rounded-md border border-amber-300/70 bg-amber-500/10 p-3 text-xs/5 text-amber-700 dark:text-amber-300">
        <div class="mb-1 font-bold">安全边界</div>
        <p>生产环境必须由宿主后端将逐字不同颜色、字体、字号、旋转、缩放、斜切、非线性波形扭曲和干扰噪点栅格化为 PNG/WebP，并限制尝试次数、校验答案、签发一次性短期票据。不要下发带 SVG 文本节点或答案元数据的挑战。当前示例仅用于展示控件交互，不能作为安全验证实现。</p>
      </div>
    </div>

    <div class="border-t border-medium">
      <div class="border-b border-medium px-4 py-3">
        <h3 class="text-sm font-bold text-secondary">API 参数</h3>
      </div>
      <div class="p-4">
        <Tabs v-model="captchaApiTab" size="sm">
          <TabPane name="props" label="Props">
            <ParamTable :columns="propsColumns" :rows="captchaProps" />
          </TabPane>
          <TabPane name="emits" label="Emits">
            <ParamTable :columns="emitsColumns" :rows="captchaEmits" />
          </TabPane>
          <TabPane name="exposes" label="Expose">
            <ParamTable :columns="exposedColumns" :rows="captchaExposes" />
          </TabPane>
        </Tabs>
      </div>
    </div>

    <div class="border-t border-medium">
      <div class="border-b border-medium px-4 py-3">
        <h3 class="text-sm font-bold text-secondary">示例代码</h3>
      </div>
      <div class="p-4">
        <CodeBlock :code="captchaCodeExample" lang="html" />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { Button } from '@mcistudio/unoui-vue/button'
import { Captcha, type CaptchaChallenge, type CaptchaProvider } from '@mcistudio/unoui-vue/captcha'
import { Tabs, TabPane } from '@mcistudio/unoui-vue/tab'
import { ref } from 'vue'

import CodeBlock from '@/components/CodeBlock.vue'
import ParamTable from '@/components/ParamTable.vue'
import { captchaCodeExample, captchaEmits, captchaExposes, captchaProps } from '@/data/captcha'
import { emitsColumns, exposedColumns, propsColumns } from '@/data/shared'

type CaptchaExposed = InstanceType<typeof Captcha>

const captchaApiTab = ref('props')
const ticket = ref('')
const activeTicket = ref('')
const basicStatus = ref('等待输入')
const activeStatus = ref('输入图中字符后按 Enter')
const sizeTickets = ref({
  sm: '',
  md: '',
  lg: ''
})
const captchaRef = ref<CaptchaExposed>()
const challengeAnswers = new Map<string, string>()
let challengeSequence = 0

function createCode() {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  const values = new Uint32Array(4)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(values)
  } else {
    values.forEach((_, index) => {
      values[index] = Math.floor(Math.random() * 0xffffffff)
    })
  }
  return Array.from(values, (value) => alphabet[value % alphabet.length]).join('')
}

function createImage(code: string, seed: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 240
  canvas.height = 80
  const context = canvas.getContext('2d')
  if (!context) return ''

  const random = (offset: number) => {
    const value = Math.sin(seed * 91.73 + offset * 37.11) * 43758.5453
    return value - Math.floor(value)
  }
  const background = context.createLinearGradient(0, 0, canvas.width, canvas.height)
  background.addColorStop(0, '#f8fafc')
  background.addColorStop(1, '#eef4fb')
  context.fillStyle = background
  context.fillRect(0, 0, canvas.width, canvas.height)

  const colors = ['#0f172a', '#1d4ed8', '#0f766e', '#b91c1c', '#7c3aed', '#a16207', '#be123c', '#4338ca']
  const fonts = ['Arial Narrow, Arial, sans-serif', 'Georgia, Times New Roman, serif', 'Courier New, monospace', 'Trebuchet MS, sans-serif', 'Arial Black, Arial, sans-serif', 'Verdana, sans-serif']

  Array.from(code).forEach((char, index) => {
    const glyph = document.createElement('canvas')
    glyph.width = 72
    glyph.height = 72
    const glyphContext = glyph.getContext('2d')
    if (!glyphContext) return

    const fontSize = 36 + Math.round(random(index + 211) * 10)
    const fontFamily = fonts[(Math.floor(random(index + 223) * fonts.length) + index * 3) % fonts.length]
    const fontWeight = random(index + 227) > 0.5 ? 800 : 600
    const fontStyle = random(index + 229) > 0.72 ? 'italic ' : ''
    const color = colors[(Math.floor(random(index + 233) * colors.length) + index * 2) % colors.length]
    glyphContext.font = `${fontStyle}${fontWeight} ${fontSize}px ${fontFamily}`
    glyphContext.textAlign = 'center'
    glyphContext.textBaseline = 'middle'
    glyphContext.lineJoin = 'round'
    glyphContext.lineWidth = 1.1
    glyphContext.strokeStyle = 'rgba(255, 255, 255, .72)'
    glyphContext.fillStyle = color
    glyphContext.strokeText(char, glyph.width / 2, glyph.height / 2)
    glyphContext.fillText(char, glyph.width / 2, glyph.height / 2)

    const x = 32 + index * 55 + (random(index + 2) - 0.5) * 14
    const y = 47 + (random(index + 7) - 0.5) * 18
    const rotate = (random(index + 11) - 0.5) * 0.8
    const scaleX = 0.78 + random(index + 13) * 0.4
    const scaleY = 0.82 + random(index + 17) * 0.36
    const shear = (random(index + 19) - 0.5) * 0.48
    const waveAmplitude = 2.5 + random(index + 31) * 3
    const wavePhase = random(index + 37) * Math.PI * 2
    context.save()
    context.translate(x, y)
    context.rotate(rotate)
    context.transform(1, 0, shear, 1, 0, 0)
    for (let strip = 0; strip < glyph.width; strip += 2) {
      const progress = strip / glyph.width
      const wave = Math.sin(progress * Math.PI * 2 + wavePhase) * waveAmplitude
      context.drawImage(glyph, strip, 0, 2, glyph.height, (strip - glyph.width / 2) * scaleX, (wave - glyph.height / 2) * scaleY, 2.4 * scaleX, glyph.height * scaleY)
    }
    context.restore()
  })

  for (let index = 0; index < 6; index++) {
    context.beginPath()
    context.moveTo(0, 12 + random(index + 23) * 56)
    context.bezierCurveTo(58, random(index + 29) * 80, 178, random(index + 43) * 80, 240, 12 + random(index + 31) * 56)
    context.strokeStyle = index % 2 === 0 ? 'rgba(100, 116, 139, .32)' : 'rgba(59, 130, 246, .22)'
    context.lineWidth = index % 3 === 0 ? 1.2 : 0.7
    context.stroke()
  }

  for (let index = 0; index < 96; index++) {
    context.beginPath()
    context.arc(random(index + 41) * 240, random(index + 79) * 80, 0.35 + random(index + 101) * 1.1, 0, Math.PI * 2)
    context.fillStyle = `rgba(51, 65, 85, ${0.05 + random(index + 127) * 0.13})`
    context.fill()
  }

  for (let index = 0; index < 24; index++) {
    const startX = random(index + 307) * 240
    const startY = random(index + 337) * 80
    context.beginPath()
    context.moveTo(startX, startY)
    context.lineTo(startX + 3 + random(index + 349) * 9, startY - 2 + random(index + 359) * 4)
    context.strokeStyle = `rgba(71, 85, 105, ${0.08 + random(index + 367) * 0.14})`
    context.lineWidth = 0.6
    context.stroke()
  }

  return canvas.toDataURL('image/png')
}

const mockProvider: CaptchaProvider = {
  async getChallenge({ signal }): Promise<CaptchaChallenge> {
    await new Promise((resolve) => window.setTimeout(resolve, 180))
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
    challengeSequence += 1
    const answer = createCode()
    const id = `demo-${Date.now()}-${challengeSequence}`
    challengeAnswers.set(id, answer)
    return {
      id,
      image: createImage(answer, challengeSequence),
      expiresAt: Date.now() + 2 * 60 * 1000
    }
  },
  async verify({ challengeId, answer }, { signal }) {
    await new Promise((resolve) => window.setTimeout(resolve, 240))
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
    const expected = challengeAnswers.get(challengeId)
    challengeAnswers.delete(challengeId)
    if (!expected) return { verified: false, message: '验证码已失效，请重新输入' }
    if (answer.toUpperCase() !== expected) return { verified: false }
    return {
      verified: true,
      ticket: `captcha-ticket-${Date.now()}`,
      expiresAt: Date.now() + 5 * 60 * 1000
    }
  }
}

async function verifyManually() {
  const verified = await captchaRef.value?.verify()
  activeStatus.value = verified ? 'verify() 返回 true，票据已签发' : 'verify() 返回 false，请查看控件提示'
}
</script>
