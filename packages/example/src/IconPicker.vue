<template>
  <section id="showcase-icon-picker" class="scroll-mt-6 overflow-hidden rounded-lg border border-medium bg-primary">
    <div class="border-b border-medium px-4 py-3">
      <h2 class="text-base font-bold text-primary">IconPicker</h2>
      <p class="mt-1 text-xs text-tertiary">浏览 Iconify 图标集、按关键字检索、虚拟滚动渲染大图标集，并支持上传 SVG 作为自定义图标。图标数据来自可配置的 Iconify HTTP API，跨集合检索走搜索接口。</p>
    </div>

    <div class="grid gap-5 p-4 text-sm text-secondary">
      <div class="grid gap-2 md:grid-cols-[88px_minmax(0,1fr)] md:items-start">
        <span class="pt-2 text-xs font-medium text-tertiary">基础</span>
        <div class="grid gap-3 lg:grid-cols-2">
          <div class="grid gap-3 rounded-md border border-medium bg-secondary/40 p-3">
            <div class="flex items-center justify-between gap-3">
              <h3 class="text-sm font-bold text-secondary">默认值 / 清空</h3>
              <IconPicker v-model="basicIcon" default-value="i-lucide:map-pin" />
            </div>
            <code class="truncate rounded border border-medium bg-primary px-2 py-1 font-mono text-xs text-tertiary">{{ basicIcon || '未选择' }}</code>
          </div>

          <div class="grid gap-3 rounded-md border border-medium bg-secondary/40 p-3">
            <div class="flex items-center justify-between gap-3">
              <h3 class="text-sm font-bold text-secondary">Iconify 值格式</h3>
              <IconPicker v-model="iconifyIcon" value-format="iconify" default-value="lucide:layers" />
            </div>
            <code class="truncate rounded border border-medium bg-primary px-2 py-1 font-mono text-xs text-tertiary">{{ iconifyIcon || '未选择' }}</code>
          </div>
        </div>
      </div>

      <div class="grid gap-2 md:grid-cols-[88px_minmax(0,1fr)] md:items-start">
        <span class="pt-2 text-xs font-medium text-tertiary">尺寸</span>
        <div class="flex flex-wrap items-center gap-x-5 gap-y-3">
          <div v-for="item in sizeDemos" :key="item.size" class="flex items-center gap-2 rounded-md bg-secondary/60 px-3 py-2">
            <IconPicker v-model="item.value" :size="item.size" />
            <span class="font-mono text-xs">{{ item.size }}</span>
          </div>
          <div class="flex items-center gap-2 rounded-md bg-secondary/60 px-3 py-2">
            <IconPicker v-model="disabledIcon" disabled />
            <span class="text-xs">禁用</span>
          </div>
        </div>
      </div>

      <div class="grid gap-2 md:grid-cols-[88px_minmax(0,1fr)] md:items-start">
        <span class="pt-2 text-xs font-medium text-tertiary">SVG 上传</span>
        <div class="grid gap-3 rounded-md border border-medium bg-secondary/40 p-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="min-w-0">
              <h3 class="text-sm font-bold text-secondary">自定义图标</h3>
              <p class="mt-1 text-xs text-tertiary">上传的 SVG 会去除脚本、外部资源与硬编码颜色，改为跟随主题着色；确认后通过 upload-svg 交给业务侧持久化。</p>
            </div>
            <IconPicker v-model="svgIcon" allow-svg-upload :svg-icons="customIcons" @upload-svg="handleUpload" />
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <span class="text-xs text-tertiary">已保存 {{ customIcons.length }} 个，当前值：</span>
            <code class="min-w-0 truncate rounded border border-medium bg-primary px-2 py-1 font-mono text-xs text-tertiary">{{ previewValue(svgIcon) }}</code>
          </div>
          <p v-if="uploadStatus" class="text-xs text-tertiary" role="status">{{ uploadStatus }}</p>
        </div>
      </div>

      <p class="rounded-md border border-brand/20 bg-brand/5 px-3 py-2 text-xs text-tertiary">
        组件运行时请求 <code class="font-mono text-brand">https://api.iconify.design</code> 的图标集接口；内网或离线环境可通过 <code class="font-mono text-brand">api-base</code> 指向自建 Iconify 服务。“全部图标”范围通过搜索接口按关键字检索，不会批量拉取所有集合。
      </p>
    </div>

    <div class="border-t border-medium">
      <div class="border-b border-medium px-4 py-3">
        <h3 class="text-sm font-bold text-secondary">API 参数</h3>
      </div>
      <div class="p-4">
        <Tabs v-model="apiTab" size="sm">
          <TabPane name="props" label="Props">
            <ParamTable :columns="propsColumns" :rows="iconPickerProps" min-table-width="640px" />
          </TabPane>
          <TabPane name="emits" label="Emits">
            <ParamTable :columns="emitsColumns" :rows="iconPickerEmits" />
          </TabPane>
        </Tabs>
      </div>
    </div>

    <div class="border-t border-medium">
      <div class="border-b border-medium px-4 py-3">
        <h3 class="text-sm font-bold text-secondary">示例代码</h3>
      </div>
      <div class="p-4">
        <CodeBlock :code="iconPickerCodeExample" lang="html" />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'

import { IconPicker, type IconPickerSize, type IconPickerSvgIcon, type IconPickerUploadPayload } from '@mcistudio/unoui-vue/iconpicker'
import { TabPane, Tabs } from '@mcistudio/unoui-vue/tab'

import CodeBlock from '@/components/CodeBlock.vue'
import ParamTable from '@/components/ParamTable.vue'
import { iconPickerCodeExample, iconPickerEmits, iconPickerProps } from '@/data/iconPicker'
import { emitsColumns, propsColumns } from '@/data/shared'

interface SizeDemo {
  size: IconPickerSize
  value: string
}

const apiTab = ref('props')
const basicIcon = ref('i-lucide:compass')
const iconifyIcon = ref('lucide:layers')
const disabledIcon = ref('i-lucide:lock')
const svgIcon = ref('i-lucide:image')
const customIcons = ref<IconPickerSvgIcon[]>([])
const uploadStatus = ref('')
const sizeDemos = ref<SizeDemo[]>([
  { size: 'sm', value: 'i-lucide:star' },
  { size: 'md', value: 'i-lucide:heart' },
  { size: 'lg', value: 'i-lucide:settings' }
])

function previewValue(value: string) {
  if (!value) return '未选择'
  return value.length > 72 ? `${value.slice(0, 72)}…` : value
}

function handleUpload(payload: IconPickerUploadPayload) {
  customIcons.value = payload.icons
  svgIcon.value = payload.value
  uploadStatus.value = `已保存 ${payload.icons.length} 个自定义图标`
}
</script>
