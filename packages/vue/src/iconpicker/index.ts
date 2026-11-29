export { default as IconPicker } from './IconPicker.vue'
export { isIconifyName, isInlineSvgIcon, normalizeSvgIcon, optimizeSvgIcon, svgIconDataUrl, toIconValue, toIconifyName } from './svg-icon'

/** IconPickerSize 是选择器触发按钮的尺寸。 */
export type IconPickerSize = 'sm' | 'md' | 'lg'

/** IconPickerValueFormat 决定选中值使用 UnoCSS 类名还是裸 Iconify 名称。 */
export type IconPickerValueFormat = 'unocss' | 'iconify'

/** IconPickerSvgIcon 是自定义（已上传）图标的数据结构。 */
export interface IconPickerSvgIcon {
  /** 图标名，用于列表展示和关键字检索。 */
  name: string
  /** 经过 `optimizeSvgIcon` 校验和主题化的 SVG 文本。 */
  svg: string
}

/** IconPickerUploadPayload 是 SVG 上传确认后的提交载荷。 */
export interface IconPickerUploadPayload {
  /** 合并本次上传后的完整自定义图标列表。 */
  icons: IconPickerSvgIcon[]
  /** 确认时选中的图标值。 */
  value: string
}

/** IconPickerCollection 是左侧图标集列表的展示结构。 */
export interface IconPickerCollection {
  prefix: string
  name: string
  total: number
  category?: string
}
