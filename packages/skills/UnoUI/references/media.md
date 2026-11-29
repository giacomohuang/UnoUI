# UnoUI Vue Media Components

Use this file for `IconPicker` and `ImageEditor`.

## IconPicker

`IconPicker` is an Iconify-backed icon picker: a trigger button that opens a dialog with a collection sidebar, keyword search, a virtualised icon grid, and optional SVG upload. It needs network access to an Iconify HTTP API (`https://api.iconify.design` by default) at runtime.

```vue
<script setup lang="ts">
import { ref } from 'vue'

import { IconPicker, type IconPickerSvgIcon, type IconPickerUploadPayload } from '@mcistudio/unoui-vue/iconpicker'

const icon = ref('i-lucide:map-pin')
const customIcons = ref<IconPickerSvgIcon[]>([])

/** 上传的图标由业务侧持久化，再把合并结果回传给组件。 */
function handleUpload(payload: IconPickerUploadPayload) {
  customIcons.value = payload.icons
  icon.value = payload.value
}
</script>

<template>
  <IconPicker v-model="icon" default-value="i-lucide:map-pin" allow-svg-upload :svg-icons="customIcons" @upload-svg="handleUpload" />
</template>
```

Props:

- `modelValue`: current icon value. Either an icon name (`i-lucide:home` by default, `lucide:home` with `value-format="iconify"`) or an inline `<svg>` document for uploaded icons
- `defaultValue`: business default icon; when set the trigger row shows a "恢复默认" action
- `size`: `sm | md | lg` trigger size
- `disabled`: disables the trigger and the upload entry
- `allowSvgUpload`: enables the SVG upload button in the dialog footer
- `svgIcons`: persisted custom icons (`{ name, svg }[]`); they appear as a "自定义图标" collection
- `valueFormat`: `unocss` (default, emits `i-prefix:name`) or `iconify` (emits `prefix:name`)
- `apiBase`: Iconify HTTP API base; a non-official value is also registered as the default data source for `@iconify/vue`
- `title`: dialog title
- `modalZIndex`: raise the dialog above `Drawer` and similar overlays

Events:

- `update:modelValue(value: string)`: confirm, clear ("清空"), or restore default
- `upload-svg(payload: { icons: IconPickerSvgIcon[]; value: string })`: confirmed with newly uploaded SVGs; persist `icons` and re-pass them via `svg-icons`

Behaviour notes that differ from a naive "download everything" picker:

- Browsing a collection costs one metadata request, cached per component instance for the session.
- The "全部图标" scope uses the Iconify search endpoint (`/search?query=&limit=999`) and needs a keyword; it does **not** download every collection, which would fire hundreds of requests and hit the public API rate limit.
- The first dialog open auto-selects the first collection so the grid is not empty.
- When the metadata endpoint fails, the component retries once against `/{prefix}.json`, which keeps self-hosted or minimal Iconify servers working.
- A failed load shows an inline error with a retry button instead of an empty grid.

SVG upload contract:

- Files are validated and sanitised by `normalizeSvgIcon` (no scripts, event handlers, or external references; 1 MB limit).
- `optimizeSvgIcon` strips editor metadata, removes `width`/`height` in favour of `viewBox`, and rewrites plain paints to `currentColor`, so uploaded icons follow the current theme.
- The icon name is the file name without `.svg`.
- Persist the emitted list yourself (database, config file, etc.); the component keeps only the current session state.

Related helpers exported from the same subpath: `isIconifyName`, `isInlineSvgIcon`, `normalizeSvgIcon`, `optimizeSvgIcon`, `svgIconDataUrl`, `toIconValue`, `toIconifyName`. Use `optimizeSvgIcon` when importing icons from outside the picker so stored markup is already theme-aware.

## ImageEditor

`ImageEditor` provides an interactive crop canvas with built-in zoom, rotate, reset, and crop controls. Its Cropper.js styles are included in the standard UnoUI stylesheet, so consumers only need the normal global `@mcistudio/unoui-vue/style.css` import.

```vue
<script setup lang="ts">
import { ref } from 'vue'

import { ImageEditor, type ImageEditorResult } from '@mcistudio/unoui-vue/imageeditor'

const editorRef = ref<InstanceType<typeof ImageEditor> | null>(null)
const result = ref<ImageEditorResult>()
</script>

<template>
  <ImageEditor ref="editorRef" src="/images/photo.jpg" :aspect-ratio="16 / 9" :min-width="640" :min-height="360" output-type="image/webp" :output-quality="0.9" @crop="result = $event" />

  <img v-if="result" :src="result.dataUrl" alt="Cropped preview" />
</template>
```

Props:

- `src`: image URL, Blob URL, or Data URL; required
- `alt`: source image alternative text
- `aspectRatio`: positive number for a fixed crop ratio; omit or pass a non-positive value for free crop
- `minWidth`, `minHeight`: minimum crop dimensions measured in source-image pixels
- `height`: editor canvas height as a number in pixels or a CSS string
- `zoomStep`: relative zoom amount used by the toolbar and mouse wheel
- `outputType`: `image/png | image/jpeg | image/webp`
- `outputQuality`: JPEG/WebP quality from `0` to `1`
- `disabled`: disables canvas and toolbar interaction
- `showToolbar`: shows the built-in toolbar

Events:

- `ready(data: ImageEditorData)`
- `change(data: ImageEditorData)`
- `crop(result: ImageEditorResult)`
- `error(error: Error)`

Expose:

- `zoom(ratio?)`
- `rotate(degrees)`
- `reset()`
- `crop(): Promise<ImageEditorResult>`
- `getData(rounded?): ImageEditorData | undefined`

`ImageEditorResult` contains `blob`, `dataUrl`, `width`, `height`, and the current crop `data`. The built-in crop button calls the same `crop()` method and emits the result.

For remote images, the image server must allow cross-origin canvas access. If it does not send suitable CORS headers, the editor can display the image but browsers will reject Blob/Data URL export and emit `error`.
