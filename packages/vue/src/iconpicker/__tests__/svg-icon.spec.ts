import { describe, expect, it } from 'vitest'

import { isIconifyName, isInlineSvgIcon, normalizeSvgIcon, optimizeSvgIcon, svgIconDataUrl, toIconValue, toIconifyName } from '../svg-icon'

const RAW_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<!-- 设计工具备注 -->
<svg width="24" height="24" version="1.1" xmlns="http://www.w3.org/2000/svg" data-name="star">
  <metadata>导出的元数据</metadata>
  <path d="M12 2 L15 9 L22 9 L16 14 L18 21 L12 17 L6 21 L8 14 L2 9 L9 9 Z" fill="#1f2937" stroke="none" />
</svg>`

describe('icon-svg', () => {
  it('normalizes UnoCSS and Iconify icon names', () => {
    expect(toIconifyName('i-lucide:home')).toBe('lucide:home')
    expect(toIconifyName('lucide:home')).toBe('lucide:home')
    expect(isIconifyName('i-lucide:home')).toBe(true)
    expect(isIconifyName('lucide:home')).toBe(true)
    expect(isIconifyName('home')).toBe(false)
    expect(isIconifyName('<svg></svg>')).toBe(false)
    expect(toIconValue('lucide:home')).toBe('i-lucide:home')
    expect(toIconValue('lucide:home', 'iconify')).toBe('lucide:home')
  })

  it('detects inline SVG values', () => {
    expect(isInlineSvgIcon(RAW_SVG)).toBe(true)
    expect(isInlineSvgIcon('  <svg viewBox="0 0 8 8"></svg>')).toBe(true)
    expect(isInlineSvgIcon('lucide:home')).toBe(false)
  })

  it('rejects unsafe or malformed SVG documents', () => {
    expect(() => normalizeSvgIcon('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')).toThrow('SVG 包含不支持的嵌入内容')
    expect(() => normalizeSvgIcon('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>')).toThrow('SVG 不能包含事件脚本')
    expect(() => normalizeSvgIcon('<svg xmlns="http://www.w3.org/2000/svg"><image href="https://example.com/a.png" /></svg>')).toThrow('SVG 不能引用外部资源')
    expect(() => normalizeSvgIcon('<div></div>')).toThrow('文件不是有效的 SVG')
  })

  it('optimizes uploaded SVG for theme-aware rendering', () => {
    const optimized = optimizeSvgIcon(RAW_SVG)

    expect(optimized).not.toContain('metadata')
    expect(optimized).not.toContain('设计工具备注')
    expect(optimized).not.toContain('#1f2937')
    expect(optimized).toContain('fill="currentColor"')
    expect(optimized).toContain('viewBox="0 0 24 24"')
    expect(optimized).not.toContain('width="24"')
    expect(optimized).not.toContain('data-name')
    expect(normalizeSvgIcon(optimized)).toBe(optimized)
  })

  it('keeps none and gradient references while colorizing plain paints', () => {
    const optimized = optimizeSvgIcon(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><defs><linearGradient id="g"><stop stop-color="#fff" /></linearGradient></defs><rect width="8" height="8" fill="url(#g)" /><path d="M0 0h8v8H0z" fill="none" stroke="#000" /></svg>'
    )

    expect(optimized).toContain('fill="url(#g)"')
    expect(optimized).toContain('fill="none"')
    expect(optimized).toContain('stroke="currentColor"')
    expect(optimized).toContain('stop-color="currentColor"')
  })

  it('encodes sanitized SVG as a data URL', () => {
    expect(svgIconDataUrl('<svg xmlns="http://www.w3.org/2000/svg"></svg>')).toBe('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3C%2Fsvg%3E')
  })
})
