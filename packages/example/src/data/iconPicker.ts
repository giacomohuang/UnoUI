import type { ParamTableRow } from '@/components/ParamTable.vue'

export const iconPickerProps: ParamTableRow[] = [
  { name: 'modelValue', type: 'string', default: `''`, desc: '当前图标值：UnoCSS 类名、Iconify 名称或内联 SVG' },
  { name: 'defaultValue', type: 'string', default: `''`, desc: '业务默认图标；非空时展示「恢复默认」操作' },
  { name: 'size', type: `'sm' | 'md' | 'lg'`, default: `'md'`, desc: '触发按钮尺寸' },
  { name: 'disabled', type: 'boolean', default: 'false', desc: '是否禁用触发按钮和上传入口' },
  { name: 'allowSvgUpload', type: 'boolean', default: 'false', desc: '是否允许上传本地 SVG 作为自定义图标' },
  { name: 'svgIcons', type: 'IconPickerSvgIcon[]', default: '[]', desc: '已持久化的自定义图标列表，确认上传后与本次新增项合并' },
  { name: 'valueFormat', type: `'unocss' | 'iconify'`, default: `'unocss'`, desc: '选中值使用 UnoCSS 类名还是裸 Iconify 名称' },
  { name: 'apiBase', type: 'string', default: `'https://api.iconify.design'`, desc: 'Iconify HTTP API 地址，传入非官方地址时同时注册为 Icon 组件数据源' },
  { name: 'title', type: 'string', default: `'选择图标'`, desc: '弹窗标题' },
  { name: 'modalZIndex', type: 'number | string', default: 'undefined', desc: '弹窗层级，嵌套在 Drawer 等浮层内时可提高' }
]

export const iconPickerEmits: ParamTableRow[] = [
  { name: 'update:modelValue', params: 'value: string', desc: '确认选择、清空或恢复默认时触发' },
  { name: 'upload-svg', params: 'IconPickerUploadPayload', desc: '确认时存在新上传的 SVG，携带合并后的完整自定义图标列表和选中值' }
]

export const iconPickerCodeExample = `<script setup lang="ts">
import { ref } from 'vue'

import {
  IconPicker,
  type IconPickerSvgIcon,
  type IconPickerUploadPayload
} from '@mcistudio/unoui-vue/iconpicker'

const icon = ref('i-lucide:map-pin')
const customIcons = ref<IconPickerSvgIcon[]>([])

/** 上传的 SVG 需要业务侧持久化，再将合并结果回传给组件。 */
function handleUpload(payload: IconPickerUploadPayload) {
  customIcons.value = payload.icons
  icon.value = payload.value
}
</script>

<template>
  <IconPicker
    v-model="icon"
    default-value="i-lucide:map-pin"
    allow-svg-upload
    :svg-icons="customIcons"
    @upload-svg="handleUpload"
  />
</template>`
