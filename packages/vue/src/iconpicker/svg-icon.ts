/** IconPicker 与业务侧共用的图标值解析、SVG 校验和主题化边界。 */

const ICONIFY_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*:[a-z0-9]+(?:-[a-z0-9]+)*$/i
const UNOCSS_ICON_PREFIX = 'i-'
const MAX_SVG_BYTES = 1024 * 1024
const FORBIDDEN_SVG_ELEMENTS = new Set(['script', 'foreignobject', 'iframe', 'object', 'embed'])
/** 设计工具导出的元数据与无障碍文本对图标渲染没有价值，压缩时一并移除。 */
const DROPPED_SVG_ELEMENTS = new Set(['metadata', 'title', 'desc'])
const DROPPED_SVG_ATTRIBUTES = new Set(['version', 'xml:space', 'enable-background', 'data-name'])
const SVG_PAINT_PROPERTIES = ['fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color'] as const

/** 将 `i-lucide:home` 归一化为 Iconify 名称 `lucide:home`。 */
export function toIconifyName(value: string): string {
  const trimmed = value.trim()
  return trimmed.toLowerCase().startsWith(UNOCSS_ICON_PREFIX) ? trimmed.slice(UNOCSS_ICON_PREFIX.length) : trimmed
}

/** 按目标格式把 Iconify 名称转成组件值，默认使用 UnoCSS 图标类名。 */
export function toIconValue(iconifyName: string, format: 'unocss' | 'iconify' = 'unocss'): string {
  return format === 'unocss' ? `${UNOCSS_ICON_PREFIX}${iconifyName}` : iconifyName
}

/** 判断图标值是否为完整 Iconify 名称，同时接受 `i-` 前缀的 UnoCSS 写法。 */
export function isIconifyName(value: string): boolean {
  return ICONIFY_NAME_PATTERN.test(toIconifyName(value))
}

/** 判断图标值是否为内联 SVG 文档，允许前面带有 XML 声明或注释。 */
export function isInlineSvgIcon(value: string): boolean {
  return /^\s*(?:<\?xml[^>]*\?>\s*|<!--[\s\S]*?-->\s*)*<svg(?:\s|>)/i.test(value)
}

/** 解析 SVG 文本并确认根节点为 svg，避免把 HTML 片段当作图标处理。 */
function parseSvgDocument(source: string): Document {
  const document = new DOMParser().parseFromString(source, 'image/svg+xml')
  if (document.querySelector('parsererror') || document.documentElement.localName.toLowerCase() !== 'svg') {
    throw new Error('文件不是有效的 SVG')
  }
  return document
}

function serialize(document: Document): string {
  return new XMLSerializer().serializeToString(document.documentElement)
}

/**
 * 校验并规范化用户提供的 SVG，阻止脚本、事件处理器和外部资源进入图库。
 * 片段引用（例如 `url(#gradient)`）会保留，以兼容渐变、遮罩和裁剪路径。
 */
export function normalizeSvgIcon(source: string): string {
  if (new TextEncoder().encode(source).byteLength > MAX_SVG_BYTES) throw new Error('SVG 文件不能超过 1 MB')

  const document = parseSvgDocument(source)
  for (const element of document.querySelectorAll('*')) {
    if (FORBIDDEN_SVG_ELEMENTS.has(element.localName.toLowerCase())) throw new Error('SVG 包含不支持的嵌入内容')
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase()
      const value = attribute.value.trim()
      if (name.startsWith('on')) throw new Error('SVG 不能包含事件脚本')
      if ((name === 'href' || name === 'xlink:href') && value && !value.startsWith('#')) throw new Error('SVG 不能引用外部资源')
      if (/url\s*\(/i.test(value) && !/url\s*\(\s*['"]?#/i.test(value)) throw new Error('SVG 不能引用外部资源')
    }
    if (element.localName.toLowerCase() === 'style' && /@import|url\s*\(\s*(?!['"]?#)/i.test(element.textContent || '')) {
      throw new Error('SVG 样式不能引用外部资源')
    }
  }

  document.documentElement.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  return serialize(document)
}

/**
 * 压缩上传的 SVG 并移除硬编码颜色，保证图标随当前主题着色。
 * `none` 与局部 paint server 会保留，其余填充和描边统一使用 currentColor。
 * @param source 用户上传的原始 SVG 文本。
 * @returns 经过安全校验、压缩和主题化的 SVG 文本。
 */
export function optimizeSvgIcon(source: string): string {
  const document = parseSvgDocument(normalizeSvgIcon(source))
  const root = document.documentElement

  const walker = document.createTreeWalker(root, 128)
  const comments: Comment[] = []
  while (walker.nextNode()) comments.push(walker.currentNode as Comment)
  for (const comment of comments) comment.remove()

  for (const element of Array.from(document.querySelectorAll('*'))) {
    if (DROPPED_SVG_ELEMENTS.has(element.localName.toLowerCase())) {
      element.remove()
      continue
    }
    for (const attribute of Array.from(element.attributes)) {
      if (DROPPED_SVG_ATTRIBUTES.has(attribute.name.toLowerCase())) element.removeAttribute(attribute.name)
    }

    for (const property of SVG_PAINT_PROPERTIES) {
      const value = element.getAttribute(property)?.trim()
      if (value && value !== 'none' && !/^url\s*\(/i.test(value)) element.setAttribute(property, 'currentColor')

      const style = (element as SVGElement).style
      const styleValue = style?.getPropertyValue(property).trim()
      if (styleValue) {
        element.setAttribute(property, styleValue === 'none' || /^url\s*\(/i.test(styleValue) ? styleValue : 'currentColor')
        style.removeProperty(property)
      }
    }

    element.removeAttribute('color')
    const style = (element as SVGElement).style
    style?.removeProperty('color')
    if (style && !style.cssText.trim()) element.removeAttribute('style')
  }

  if (!root.getAttribute('viewBox')) {
    const width = Number.parseFloat(root.getAttribute('width') || '')
    const height = Number.parseFloat(root.getAttribute('height') || '')
    if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) root.setAttribute('viewBox', `0 0 ${width} ${height}`)
  }
  if (root.getAttribute('viewBox')) {
    root.removeAttribute('width')
    root.removeAttribute('height')
  }

  root.setAttribute('fill', 'currentColor')
  root.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  return serialize(document)
}

/** 将已校验的 SVG 内容转为仅供 img 解码的数据 URL。 */
export function svgIconDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
