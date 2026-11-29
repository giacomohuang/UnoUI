<template>
  <div data-ui-icon-picker="true" class="min-w-0">
    <div class="flex flex-wrap items-center gap-1" data-icon-picker-actions>
      <Button variant="mono" :size="size" :disabled="disabled" :aria-label="selectedIconAriaLabel" :title="selectedIconTitle" @click="openDialog">
        <span v-if="selectedItem?.markup" class="flex items-center justify-center [&>svg]:size-full" :class="triggerIconClass" v-html="selectedItem.markup"></span>
        <Icon v-else-if="selectedItem?.iconify" :icon="selectedItem.iconify" />
        <template v-else>选择图标</template>
      </Button>

      <Button v-if="defaultValue" size="sm" variant="link" icon="i-lucide:rotate-ccw" :disabled="selectedValue === defaultValue" @click="restoreDefaultIcon">恢复默认</Button>
      <Button v-if="selectedValue" size="sm" variant="link" icon="i-lucide:trash-2" @click="clearIcon">清空</Button>
    </div>

    <Modal v-model:visible="visible" :title="title" width="min(920px, calc(100vw - 2rem))" height="min(680px, calc(100dvh - 2rem))" :z-index="modalZIndex">
      <div data-icon-picker-panel="true" class="grid min-h-0 gap-4 p-4 md:h-full md:grid-cols-[260px_minmax(0,1fr)]">
        <aside class="flex h-52 min-h-0 flex-col overflow-hidden rounded-md border border-medium bg-secondary md:h-auto">
          <div class="border-b border-medium p-3">
            <Input v-model="collectionKeyword" clearable size="sm" prefix-icon="i-lucide:search" placeholder="搜索图标集" />
          </div>
          <div class="min-h-0 flex-1 overflow-auto p-2">
            <button
              v-for="collection in filteredCollections"
              :key="collection.prefix"
              type="button"
              data-icon-picker-collection="true"
              class="mb-1 flex w-full cursor-pointer items-center justify-between gap-3 rounded-md border-0 px-3 py-2 text-left transition-colors"
              :class="collection.prefix === selectedPrefix ? 'bg-brand-50 text-brand-700 dark:(bg-brand-700 text-white)' : 'bg-transparent text-secondary hover:(bg-tertiary text-primary)'"
              @click="selectCollection(collection.prefix)"
            >
              <span class="min-w-0">
                <span class="block truncate text-sm font-600">{{ collection.name }}</span>
                <span class="block truncate text-xs opacity-70">{{ collectionPrefixLabel(collection.prefix) }}</span>
              </span>
              <span class="shrink-0 text-xs opacity-70">{{ collection.total }}</span>
            </button>
            <div v-if="collectionsError" class="grid justify-items-center gap-3 px-3 py-6 text-center text-sm text-tertiary">
              <span>{{ collectionsError }}</span>
              <Button variant="mono" size="sm" @click="retryCollections">重试</Button>
            </div>
            <div v-else-if="!collectionsLoading && !filteredCollections.length" class="px-3 py-6 text-center text-sm text-tertiary">没有匹配的图标集</div>
          </div>
        </aside>

        <section class="flex h-[26rem] min-h-0 flex-col overflow-hidden rounded-md border border-medium bg-primary md:h-auto">
          <div class="grid grid-cols-1 items-start gap-3 border-b border-medium p-3 sm:grid-cols-[minmax(0,1fr)_minmax(180px,280px)]">
            <div class="min-w-0">
              <div class="truncate font-700 text-primary">{{ activeCollectionTitle }}</div>
              <div class="mt-1 flex min-h-4 items-center gap-1.5 text-xs text-tertiary">
                <span>{{ iconCountText }}</span>
                <span v-if="iconsLoading && displayedIcons.length" class="i-lucide:loader-circle size-3.5 animate-spin text-brand" aria-label="加载中"></span>
              </div>
            </div>
            <Input v-model="iconKeyword" clearable size="sm" prefix-icon="i-lucide:search" :placeholder="searchPlaceholder" class="w-full" />
          </div>

          <div ref="gridViewportRef" class="relative min-h-0 flex-1 overflow-auto p-3" @scroll="handleGridScroll">
            <div v-if="collectionsLoading || (iconsLoading && !displayedIcons.length)" class="flex h-full items-center justify-center" aria-busy="true">
              <span class="i-lucide:loader-circle size-6 animate-spin text-brand" aria-label="加载中"></span>
            </div>
            <div v-else-if="iconsError" class="flex h-full flex-col items-center justify-center text-center text-sm text-tertiary">
              <span class="i-lucide:circle-alert mb-3 text-36px text-amber-500"></span>
              <span>{{ iconsError }}</span>
              <Button class="mt-4" variant="mono" size="sm" @click="reloadCurrentCollection">重试</Button>
            </div>
            <div v-else-if="displayedIcons.length" class="relative" :style="{ height: `${virtualTotalHeight}px` }">
              <div class="absolute left-0 right-0 top-0 grid gap-2" :style="virtualGridStyle">
                <button
                  v-for="item in virtualIcons"
                  :key="item.key"
                  type="button"
                  data-icon-picker-icon="true"
                  class="flex h-20 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border bg-primary px-2 text-secondary transition-colors hover:(border-brand text-brand)"
                  :class="item.key === selectedKey ? 'border-brand bg-brand-50 text-brand dark:(border-brand bg-brand-700 text-white)' : 'border-light'"
                  :title="item.markup ? item.label : item.value"
                  @click="chooseIcon(item)"
                >
                  <span v-if="item.markup" class="flex size-6 shrink-0 items-center justify-center [&>svg]:size-full" v-html="item.markup"></span>
                  <Icon v-else-if="item.iconify" :icon="item.iconify" class="size-6 shrink-0" />
                  <span class="w-full truncate text-center text-xs">{{ item.label }}</span>
                </button>
              </div>
            </div>
            <div v-else class="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-tertiary">
              <span class="i-lucide:search-x size-6 opacity-60" aria-hidden="true"></span>
              <span>{{ emptyHint }}</span>
            </div>
          </div>
        </section>
      </div>

      <template #footer>
        <div class="flex w-full flex-wrap items-center gap-3" :class="allowSvgUpload ? 'justify-between' : 'justify-center'">
          <div v-if="allowSvgUpload" class="flex min-w-0 items-center gap-2">
            <input ref="svgFileInputRef" type="file" accept=".svg,image/svg+xml" class="hidden" aria-hidden="true" tabindex="-1" multiple @change="uploadSvgIcons" />
            <Button variant="mono" icon="i-lucide:upload" :disabled="disabled" @click="openSvgFilePicker">上传 SVG</Button>
            <span v-if="pendingPreview" class="flex min-w-0 items-center gap-1.5 text-xs text-secondary">
              <span class="flex size-4 shrink-0 items-center justify-center [&>svg]:size-full" v-html="pendingPreview.markup"></span>
              <span class="truncate">已选择 {{ pendingIcons.length }} 个 SVG</span>
            </span>
          </div>
          <div class="flex items-center gap-3">
            <Button size="lg" variant="mono" @click="visible = false">取消</Button>
            <Button size="lg" :disabled="!selectedItem" @click="confirmIcon">确定</Button>
          </div>
        </div>
      </template>
    </Modal>
  </div>
</template>

<script setup lang="ts">
/** 图标选择器：Iconify 集合浏览、关键字检索、虚拟网格渲染与 SVG 上传。 */
import { addAPIProvider, Icon } from '@iconify/vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { Button } from '../button'
import { Input } from '../input'
import { message } from '../message'
import { Modal } from '../modal'

import type { IconPickerCollection, IconPickerSize, IconPickerSvgIcon, IconPickerUploadPayload, IconPickerValueFormat } from '.'
import { isIconifyName, isInlineSvgIcon, normalizeSvgIcon, optimizeSvgIcon, toIconifyName, toIconValue } from './svg-icon'

/** 选择器渲染单个网格单元所需的图标信息。 */
interface IconPickerItem {
  /** 同一图标的稳定标识，用于列表 key 和选中态比较。 */
  key: string
  /** 对外提交的图标值：UnoCSS 类名、Iconify 名称或内联 SVG。 */
  value: string
  /** 网格中展示的图标名。 */
  label: string
  /** Iconify 完整名称，存在时用 Icon 组件渲染。 */
  iconify?: string
  /** 已校验的 SVG 标记，存在时用内联 SVG 渲染并跟随主题着色。 */
  markup?: string
}

/** `/collections` 返回的单个图标集摘要。 */
interface IconifyCollectionInfo {
  name: string
  total: number
  category?: string
  hidden?: boolean
  samples?: string[]
}

/** 带 API 前缀的可选图标集。 */
interface IconifyCollection extends IconifyCollectionInfo {
  prefix: string
}

/** 单个图标集详情接口的最小响应结构。 */
interface IconifyCollectionPayload {
  prefix: string
  total?: number
  title?: string
  uncategorized?: string[]
  hidden?: string[]
  aliases?: Record<string, string>
  categories?: Record<string, string[]>
  /** 原始 @iconify/json 集合；自建兼容服务或集合数据端点会直接返回它。 */
  icons?: Record<string, { hidden?: boolean }>
}

/** 全局搜索接口的响应结构。 */
interface IconifySearchPayload {
  icons?: string[]
  total?: number
  limit?: number
  start?: number
}

const DEFAULT_API_BASE = 'https://api.iconify.design'
const ALL_COLLECTION_PREFIX = '__all__'
const CUSTOM_COLLECTION_PREFIX = '__custom__'
const ICON_CELL_MIN_WIDTH = 84
const ICON_CELL_HEIGHT = 80
const ICON_GRID_GAP = 8
const ICON_GRID_PADDING = 24
const ICON_GRID_OVERSCAN_ROWS = 3
/** 全局搜索单次返回上限，与 Iconify 搜索接口的 max limit 对齐。 */
const SEARCH_RESULT_LIMIT = 999
const SEARCH_DEBOUNCE_DELAY = 300

const props = withDefaults(
  defineProps<{
    /** modelValue 是当前图标值，UnoCSS 类名、Iconify 名称或内联 SVG。 */
    modelValue?: string
    /** defaultValue 是业务默认图标；为空时不展示恢复默认操作。 */
    defaultValue?: string
    /** size 是触发按钮尺寸。 */
    size?: IconPickerSize
    /** disabled 表示是否禁用触发按钮和上传入口。 */
    disabled?: boolean
    /** allowSvgUpload 表示是否允许上传本地 SVG 作为自定义图标。 */
    allowSvgUpload?: boolean
    /** svgIcons 是已持久化的自定义图标列表；上传确认后会与本次新增项合并。 */
    svgIcons?: IconPickerSvgIcon[]
    /** valueFormat 决定选中值使用 UnoCSS 类名还是裸 Iconify 名称。 */
    valueFormat?: IconPickerValueFormat
    /** apiBase 是 Iconify HTTP API 地址；传入非官方地址时会同时注册为 Icon 组件的默认数据源。 */
    apiBase?: string
    /** title 是弹窗标题。 */
    title?: string
    /** modalZIndex 用于在 Drawer 等浮层内提高弹窗层级。 */
    modalZIndex?: number | string
  }>(),
  {
    modelValue: '',
    defaultValue: '',
    size: 'md',
    disabled: false,
    allowSvgUpload: false,
    svgIcons: () => [],
    valueFormat: 'unocss',
    apiBase: '',
    title: '选择图标',
    modalZIndex: undefined
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'upload-svg', payload: IconPickerUploadPayload): void
}>()

const visible = ref(false)
const collectionsLoading = ref(false)
const iconsLoading = ref(false)
const collections = ref<IconifyCollection[]>([])
const collectionsError = ref('')
const collectionKeyword = ref('')
const iconKeyword = ref('')
const selectedPrefix = ref(ALL_COLLECTION_PREFIX)
const selectedValue = ref(props.modelValue)
const currentCollection = ref<IconifyCollectionPayload | null>(null)
const currentItems = ref<IconPickerItem[]>([])
const searchItems = ref<IconPickerItem[]>([])
const searchTotal = ref(0)
const iconsError = ref('')
const gridViewportRef = ref<HTMLElement | null>(null)
const svgFileInputRef = ref<HTMLInputElement | null>(null)
const pendingIcons = ref<IconPickerSvgIcon[]>([])
const gridViewportWidth = ref(0)
const gridViewportHeight = ref(0)
const gridScrollTop = ref(0)

let gridResizeObserver: ResizeObserver | null = null
let iconsRequestId = 0
let searchTimer: ReturnType<typeof setTimeout> | undefined
/** 首次打开是否已决定初始浏览范围。 */
let initialScopeResolved = false
const collectionCache = new Map<string, IconifyCollectionPayload>()
/** 同一份 SVG 只解析校验一次，避免虚拟网格重渲染时重复解析。 */
const svgCache = new Map<string, string>()
/** 已注册自定义 API 地址，避免重复覆盖 @iconify/vue 的全局配置。 */
const registeredApiBases = new Set<string>()

const normalizedApiBase = computed(() => (props.apiBase || DEFAULT_API_BASE).replace(/\/+$/, ''))
const triggerIconClass = computed(() => ({ sm: 'size-4', md: 'size-5', lg: 'size-6' })[props.size])

/** 校验并缓存 SVG 标记；失败时返回空串，调用方按不可渲染处理。 */
function sanitizeSvg(source: string): string {
  const cached = svgCache.get(source)
  if (cached !== undefined) return cached
  let result = ''
  try {
    result = normalizeSvgIcon(source)
  } catch {
    result = ''
  }
  if (svgCache.size > 200) svgCache.clear()
  svgCache.set(source, result)
  return result
}

const customIconList = computed<IconPickerSvgIcon[]>(() => {
  const merged = new Map(props.svgIcons.map((icon) => [icon.name, icon]))
  for (const icon of pendingIcons.value) merged.set(icon.name, icon)
  return [...merged.values()]
})

const customItems = computed<IconPickerItem[]>(() =>
  customIconList.value.flatMap((icon) => {
    const markup = sanitizeSvg(icon.svg)
    return markup ? [{ key: `svg:${markup}`, value: markup, label: icon.name, markup }] : []
  })
)

const selectedItem = computed<IconPickerItem | null>(() => {
  const value = selectedValue.value
  if (!value) return null
  if (isInlineSvgIcon(value)) {
    const markup = sanitizeSvg(value)
    if (!markup) return null
    const known = customItems.value.find((item) => item.key === `svg:${markup}`)
    return known ?? { key: `svg:${markup}`, value: markup, label: '自定义图标', markup }
  }
  const iconify = toIconifyName(value)
  if (!isIconifyName(iconify)) return null
  return { key: iconify, value: toIconValue(iconify, props.valueFormat), label: iconify.split(':').slice(1).join(':'), iconify }
})
const selectedKey = computed(() => selectedItem.value?.key ?? '')
const pendingPreview = computed(() => {
  const icon = pendingIcons.value[0]
  if (!icon) return null
  const markup = sanitizeSvg(icon.svg)
  return markup ? { key: `svg:${markup}`, value: markup, label: icon.name, markup } : null
})

const visibleCollections = computed(() => collections.value.filter((item) => !item.hidden))
const customCollectionOption = computed<IconPickerCollection | null>(() => {
  if (!customItems.value.length) return null
  return { prefix: CUSTOM_COLLECTION_PREFIX, name: '自定义图标', total: customItems.value.length, category: '自定义' }
})
const allCollectionOption = computed<IconPickerCollection>(() => ({
  prefix: ALL_COLLECTION_PREFIX,
  name: '全部图标',
  total: customItems.value.length + visibleCollections.value.reduce((sum, item) => sum + item.total, 0),
  category: '全部'
}))
const filteredCollections = computed(() => {
  const keyword = collectionKeyword.value.trim().toLowerCase()
  const available = customCollectionOption.value ? [customCollectionOption.value, ...visibleCollections.value] : visibleCollections.value
  const items = available.filter((item) => !keyword || item.name.toLowerCase().includes(keyword) || item.prefix.toLowerCase().includes(keyword) || item.category?.toLowerCase().includes(keyword))
  const allMatched = !keyword || allCollectionOption.value.name.toLowerCase().includes(keyword) || 'all'.includes(keyword)
  return allMatched ? [allCollectionOption.value, ...items] : items
})

const selectedCollection = computed(() => collections.value.find((item) => item.prefix === selectedPrefix.value))
const selectedAll = computed(() => selectedPrefix.value === ALL_COLLECTION_PREFIX)
const selectedCustom = computed(() => selectedPrefix.value === CUSTOM_COLLECTION_PREFIX)
/** 伪集合没有真实 prefix，列表中用可读标签代替内部常量。 */
function collectionPrefixLabel(prefix: string) {
  if (prefix === ALL_COLLECTION_PREFIX) return 'all'
  if (prefix === CUSTOM_COLLECTION_PREFIX) return 'custom'
  return prefix
}
const normalizedKeyword = computed(() => iconKeyword.value.trim().toLowerCase())
const searchActive = computed(() => Boolean(normalizedKeyword.value))
const scopeIcons = computed<IconPickerItem[]>(() => {
  if (selectedAll.value) return searchItems.value
  if (selectedCustom.value) return customItems.value
  return currentItems.value
})
const displayedIcons = computed(() => {
  const keyword = normalizedKeyword.value
  // “全部”范围由服务端搜索返回已匹配结果，本地不再重复过滤。
  if (!keyword || selectedAll.value) return scopeIcons.value
  return scopeIcons.value.filter((item) => item.label.toLowerCase().includes(keyword) || item.value.toLowerCase().includes(keyword))
})

const activeCollectionTitle = computed(() => {
  if (selectedAll.value) return allCollectionOption.value.name
  if (selectedCustom.value) return customCollectionOption.value?.name || '自定义图标'
  return selectedCollection.value?.name || currentCollection.value?.title || selectedPrefix.value
})
const iconCountText = computed(() => {
  if (selectedAll.value) {
    if (!searchActive.value) return `共 ${allCollectionOption.value.total} 个图标`
    if (!searchTotal.value) return iconsLoading.value ? '正在搜索…' : '共 0 个图标'
    const truncated = searchTotal.value > searchItems.value.length ? `，显示前 ${searchItems.value.length} 个` : ''
    return `找到 ${searchTotal.value} 个图标${truncated}`
  }
  return `${searchActive.value ? '找到' : '共'} ${displayedIcons.value.length} 个图标`
})
/** “全部”范围依靠服务端搜索，空关键字时给出操作提示而不是批量拉取所有集合。 */
const emptyHint = computed(() => (selectedAll.value && !searchActive.value ? '在上方输入关键字，搜索所有图标集' : '没有匹配的图标'))
const searchPlaceholder = computed(() => (selectedAll.value ? '搜索全部图标集' : `在 ${activeCollectionTitle.value} 中搜索`))

const selectedIconTitle = computed(() => {
  const item = selectedItem.value
  if (!item) return props.title
  return item.markup ? `自定义 SVG：${item.label}` : item.iconify || props.title
})
const selectedIconAriaLabel = computed(() => (selectedItem.value ? `当前图标：${selectedIconTitle.value}` : props.title))

const gridColumns = computed(() => Math.max(1, Math.floor((gridViewportWidth.value + ICON_GRID_GAP) / (ICON_CELL_MIN_WIDTH + ICON_GRID_GAP))))
const virtualRowHeight = ICON_CELL_HEIGHT + ICON_GRID_GAP
const virtualRowCount = computed(() => Math.ceil(displayedIcons.value.length / gridColumns.value))
const virtualStartRow = computed(() => Math.max(0, Math.floor(gridScrollTop.value / virtualRowHeight) - ICON_GRID_OVERSCAN_ROWS))
const virtualEndRow = computed(() => Math.min(virtualRowCount.value, Math.ceil((gridScrollTop.value + gridViewportHeight.value) / virtualRowHeight) + ICON_GRID_OVERSCAN_ROWS))
const virtualIcons = computed(() => displayedIcons.value.slice(virtualStartRow.value * gridColumns.value, virtualEndRow.value * gridColumns.value))
const virtualTotalHeight = computed(() => (virtualRowCount.value ? virtualRowCount.value * virtualRowHeight - ICON_GRID_GAP : 0))
const virtualGridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${gridColumns.value}, minmax(0, 1fr))`,
  transform: `translateY(${virtualStartRow.value * virtualRowHeight}px)`
}))

/** 外部 v-model 变化时同步弹窗内的临时选择。 */
watch(
  () => props.modelValue,
  (value) => {
    selectedValue.value = value
    pendingIcons.value = []
  }
)

/** 弹窗打开时重置临时状态、注册 API 地址并加载按需数据。 */
watch(visible, (open) => {
  if (!open) return
  selectedValue.value = props.modelValue
  pendingIcons.value = []
  if (selectedCustom.value && !customItems.value.length) selectedPrefix.value = ALL_COLLECTION_PREFIX
  registerApiProvider()
  void openPicker()
  void nextTick(() => {
    observeGridViewport()
    resetGridScroll()
  })
})

/** 搜索条件变化后回到结果列表顶部；“全部”范围按关键字触发防抖服务端检索。 */
watch(normalizedKeyword, () => {
  resetGridScroll()
  if (normalizedKeyword.value) initialScopeResolved = true
  if (!selectedAll.value) return
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    if (visible.value && selectedAll.value) void searchAllIcons()
  }, SEARCH_DEBOUNCE_DELAY)
})

/** 响应式列数变化后重置虚拟滚动起点。 */
watch(gridColumns, () => resetGridScroll())

onMounted(() => observeGridViewport())

onBeforeUnmount(() => {
  clearTimeout(searchTimer)
  gridResizeObserver?.disconnect()
  gridResizeObserver = null
})

/** 把非官方 API 地址注册到 @iconify/vue，保证 Icon 组件与集合浏览使用同一数据源。 */
function registerApiProvider() {
  const base = normalizedApiBase.value
  if (base === DEFAULT_API_BASE || registeredApiBases.has(base)) return
  if (addAPIProvider('', { resources: [base] })) registeredApiBases.add(base)
}

/** 打开选择弹窗。 */
function openDialog() {
  if (props.disabled) return
  visible.value = true
}

/** 确保集合摘要已加载，再按当前范围加载图标。 */
async function openPicker() {
  await loadCollections()
  if (!visible.value) return
  // 首次打开且未输入关键字时直接进入第一个图标集，避免落在空白网格上。
  if (!initialScopeResolved && selectedAll.value && !searchActive.value && visibleCollections.value.length) {
    selectedPrefix.value = visibleCollections.value[0]!.prefix
    initialScopeResolved = true
  }
  await loadIconsForSelection()
}

/** 加载并按分类、名称排序可用图标集；已有数据时直接复用。 */
async function loadCollections() {
  if (collections.value.length || collectionsLoading.value) return collections.value
  collectionsLoading.value = true
  collectionsError.value = ''
  try {
    const response = await fetch(`${normalizedApiBase.value}/collections`)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data = (await response.json()) as Record<string, IconifyCollectionInfo>
    collections.value = Object.entries(data)
      .map(([prefix, item]) => ({ prefix, ...item }))
      .sort((a, b) => (a.category || '').localeCompare(b.category || '') || a.name.localeCompare(b.name))
  } catch {
    collectionsError.value = '图标集列表加载失败'
    message.error('图标集列表加载失败，请检查网络或 API 地址')
  } finally {
    collectionsLoading.value = false
  }
  return collections.value
}

/** 重新拉取图标集列表；失败时保留当前范围以免丢空已有选择。 */
async function retryCollections() {
  collectionsError.value = ''
  await loadCollections()
  if (visible.value) await loadIconsForSelection()
}

/** 将当前“全部”“自定义”或单集合选择分发到相应加载流程。 */
async function loadIconsForSelection() {
  if (selectedAll.value) {
    await searchAllIcons()
    return
  }
  if (selectedCustom.value) {
    currentCollection.value = null
    currentItems.value = []
    iconsError.value = ''
    iconsLoading.value = false
    resetGridScroll()
    return
  }
  await loadCollection(selectedPrefix.value)
}

/** 加载单个图标集；请求序号保证较慢的旧响应不会覆盖新选择。 */
async function loadCollection(prefix: string) {
  const requestId = iconsRequestId + 1
  iconsRequestId = requestId
  iconsLoading.value = true
  iconsError.value = ''
  try {
    const payload = await fetchCollection(prefix)
    if (requestId !== iconsRequestId) return
    currentCollection.value = payload
    currentItems.value = toCollectionItems(payload, prefix)
    resetGridScroll()
  } catch {
    if (requestId !== iconsRequestId) return
    currentCollection.value = null
    currentItems.value = []
    iconsError.value = '图标加载失败，请稍后重试或检查 API 地址'
  } finally {
    if (requestId === iconsRequestId) iconsLoading.value = false
  }
}

/**
 * 跨集合检索。
 *
 * 逐个图标集下载元数据会向公共 API 发起上百次请求并触发限流，因此“全部”范围改为
 * 调用搜索接口按关键字检索；单个集合内部仍保持本地过滤。
 */
async function searchAllIcons() {
  const keyword = normalizedKeyword.value
  const requestId = iconsRequestId + 1
  iconsRequestId = requestId
  iconsError.value = ''
  resetGridScroll()

  if (!keyword) {
    searchItems.value = []
    searchTotal.value = 0
    iconsLoading.value = false
    return
  }

  iconsLoading.value = true
  try {
    const response = await fetch(`${normalizedApiBase.value}/search?query=${encodeURIComponent(keyword)}&limit=${SEARCH_RESULT_LIMIT}`)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data = (await response.json()) as IconifySearchPayload
    if (requestId !== iconsRequestId) return
    searchItems.value = (data.icons ?? []).map((name) => ({ key: name, value: toIconValue(name, props.valueFormat), label: name.split(':').slice(1).join(':'), iconify: name }))
    searchTotal.value = data.total ?? searchItems.value.length
  } catch {
    if (requestId !== iconsRequestId) return
    searchItems.value = []
    searchTotal.value = 0
    iconsError.value = '搜索失败，请稍后重试或检查 API 地址'
  } finally {
    if (requestId === iconsRequestId) iconsLoading.value = false
  }
}

/** 切换图标集并加载对应图标。 */
function selectCollection(prefix: string) {
  if (prefix === selectedPrefix.value) return
  initialScopeResolved = true
  selectedPrefix.value = prefix
  iconKeyword.value = ''
  iconsError.value = ''
  void loadIconsForSelection()
}

/** 重试当前选择范围的图标加载。 */
function reloadCurrentCollection() {
  void loadIconsForSelection()
}

/** 更新弹窗内尚未确认的图标选择。 */
function chooseIcon(item: IconPickerItem) {
  selectedValue.value = item.value
}

/** 立即清空外部图标值。 */
function clearIcon() {
  selectedValue.value = ''
  emit('update:modelValue', '')
}

/** 打开原生文件选择器；可见命令仍使用 UnoUI Button 保持交互一致。 */
function openSvgFilePicker() {
  svgFileInputRef.value?.click()
}

/** 返回 SVG 文件名去掉最后一个扩展名后的图标名称。 */
function uploadedIconName(file: File): string {
  return file.name.replace(/\.svg$/i, '')
}

/** 批量读取、校验并优化 SVG；成功项先留在选择器内，确认后一次性提交。 */
async function uploadSvgIcons(event: Event) {
  const input = event.currentTarget as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length || !props.allowSvgUpload) return

  const results = await Promise.allSettled(
    files.map(async (file): Promise<IconPickerSvgIcon> => {
      const name = uploadedIconName(file)
      if (!name.trim()) throw new Error(`${file.name || '未命名文件'}缺少有效的图标名`)
      return { name, svg: optimizeSvgIcon(await file.text()) }
    })
  )
  const uploaded = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []))
  const failed = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected')
  if (failed.length) {
    const first = failed[0]?.reason
    const detail = first instanceof Error ? first.message : 'SVG 读取失败'
    message.error(`${failed.length} 个 SVG 上传失败：${detail}`)
  }
  if (!uploaded.length) return

  const merged = new Map(pendingIcons.value.map((icon) => [icon.name, icon]))
  for (const icon of uploaded) merged.set(icon.name, icon)
  pendingIcons.value = [...merged.values()]

  const firstItem = customItems.value.find((item) => item.label === uploaded[0]!.name)
  if (firstItem) selectedValue.value = firstItem.value
  selectedPrefix.value = CUSTOM_COLLECTION_PREFIX
  iconKeyword.value = ''
  currentCollection.value = null
  currentItems.value = []
  iconsError.value = ''
  iconsLoading.value = false
  resetGridScroll()
  void nextTick(revealSelectedIcon)
}

/** 将当前值恢复为调用方提供的业务默认图标。 */
function restoreDefaultIcon() {
  if (!props.defaultValue) return
  selectedValue.value = props.defaultValue
  emit('update:modelValue', props.defaultValue)
}

/** 提交 Iconify 名称或已优化的 SVG，上传项需要调用方持久化。 */
function confirmIcon() {
  if (!selectedItem.value) return
  if (pendingIcons.value.length) {
    emit('upload-svg', { icons: customIconList.value, value: selectedValue.value })
    pendingIcons.value = []
    emit('update:modelValue', selectedValue.value)
    visible.value = false
    return
  }
  emit('update:modelValue', selectedValue.value)
  visible.value = false
}

/** 切换到自定义图标后滚动到本批默认选中的第一个图标。 */
function revealSelectedIcon() {
  const viewport = gridViewportRef.value
  const index = displayedIcons.value.findIndex((item) => item.key === selectedKey.value)
  if (!viewport || index < 0) return
  viewport.scrollTop = Math.floor(index / gridColumns.value) * virtualRowHeight
  gridScrollTop.value = viewport.scrollTop
}

/** 记录滚动位置以计算虚拟渲染窗口。 */
function handleGridScroll(event: Event) {
  gridScrollTop.value = (event.currentTarget as HTMLElement).scrollTop
}

/** 建立尺寸观察器并在容器变化时更新虚拟网格视口。 */
function observeGridViewport() {
  const element = gridViewportRef.value
  if (!element || typeof ResizeObserver === 'undefined') return
  gridResizeObserver?.disconnect()
  measureGridViewport(element)
  gridResizeObserver = new ResizeObserver(([entry]) => {
    if (!entry) return
    gridViewportWidth.value = Math.max(0, entry.contentRect.width - ICON_GRID_PADDING)
    gridViewportHeight.value = Math.max(0, entry.contentRect.height - ICON_GRID_PADDING)
  })
  gridResizeObserver.observe(element)
}

/** 从 DOM 尺寸初始化虚拟网格的有效宽高和滚动位置。 */
function measureGridViewport(element: HTMLElement) {
  gridViewportWidth.value = Math.max(0, element.clientWidth - ICON_GRID_PADDING)
  gridViewportHeight.value = Math.max(0, element.clientHeight - ICON_GRID_PADDING)
  gridScrollTop.value = element.scrollTop
}

/** 同时重置响应式状态和真实容器的滚动位置。 */
function resetGridScroll() {
  gridScrollTop.value = 0
  if (gridViewportRef.value) gridViewportRef.value.scrollTop = 0
}

/** 请求并缓存单个图标集详情；元数据端点不可用时回退到标准集合数据端点。 */
async function fetchCollection(prefix: string) {
  const cached = collectionCache.get(prefix)
  if (cached) return cached
  const endpoint = `${normalizedApiBase.value}/collection?prefix=${encodeURIComponent(prefix)}`
  const response = await fetch(endpoint)
  if (response.ok) {
    const data = (await response.json()) as IconifyCollectionPayload
    const payload = { ...data, prefix: data.prefix || prefix }
    collectionCache.set(prefix, payload)
    return payload
  }
  // 部分自建服务只暴露 `/{prefix}.json`；它同时带有图标名和 SVG 数据。
  const fallback = await fetch(`${normalizedApiBase.value}/${encodeURIComponent(prefix)}.json`)
  if (!fallback.ok) throw new Error(`HTTP ${response.status}`)
  const data = (await fallback.json()) as IconifyCollectionPayload
  const payload = { ...data, prefix: data.prefix || prefix }
  collectionCache.set(prefix, payload)
  return payload
}

/** 把集合响应转成网格项，图标名来自分类、未分类、原映射和别名。 */
function toCollectionItems(payload: IconifyCollectionPayload, prefix: string): IconPickerItem[] {
  return collectionIconNames(payload).map((name) => {
    const key = `${prefix}:${name}`
    return { key, value: toIconValue(key, props.valueFormat), label: name, iconify: key }
  })
}

/** 按官方集合契约合并分类和未分类图标；隐藏与别名不进入普通浏览列表。 */
function collectionIconNames(collection: IconifyCollectionPayload) {
  const hidden = new Set(collection.hidden ?? [])
  for (const [name, icon] of Object.entries(collection.icons ?? {})) if (icon.hidden) hidden.add(name)
  const names = new Set([...Object.values(collection.categories || {}).flat(), ...(collection.uncategorized || [])])
  // 兼容旧服务直接返回原始 icons 映射；分类响应已经覆盖时不重复加入。
  for (const name of Object.keys(collection.icons ?? {})) if (!hidden.has(name)) names.add(name)
  for (const name of Object.keys(collection.aliases ?? {})) {
    if (collection.total !== undefined && names.size >= collection.total) break
    if (!hidden.has(name)) names.add(name)
  }
  return Array.from(names)
    .filter((name) => !hidden.has(name))
    .sort((a, b) => a.localeCompare(b))
}
</script>
