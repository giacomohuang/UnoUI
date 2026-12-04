# UnoUI Vue Integration

Use this reference when setting up `@mcistudio/unoui-vue` in a Vue 3 project or diagnosing missing styles, icons, theme tokens, or global language behavior.

## Contents

- Package Shape
- App Entry
- UnoCSS Config
- Theme And Icons
- Global Config
- Import Rules
- Validation Checklist

## Package Shape

- Package name: `@mcistudio/unoui-vue`
- Source package in this repository: `packages/vue`
- Package visibility: public on npm
- Peer dependencies: `vue ^3.5.0`, `vue-i18n ^11.0.0`, `unocss ^66.7.3`, `@unocss/preset-icons ^66.7.3`
- Runtime dependencies installed automatically: `@iconify/vue` (used by `IconPicker`), `async-validator`, `class-variance-authority`, `clsx`, `cropperjs`, `dayjs`, `simplebar-vue`
- Main exports:
  - Root: `@mcistudio/unoui-vue`
  - Styles: `@mcistudio/unoui-vue/style.css`
  - UnoCSS preset: `@mcistudio/unoui-vue/uno`
  - Global config: `@mcistudio/unoui-vue/config`
  - Component subpaths: `@mcistudio/unoui-vue/button`, `@mcistudio/unoui-vue/input`, etc.

## App Entry

Import the base CSS exactly once:

```ts
import '@mcistudio/unoui-vue/style.css'
```

Place it in `main.ts`, `main.js`, or a single global stylesheet import. Do not import it repeatedly in leaf components.

## UnoCSS Config

Use `presetUnoUI()` so UnoUI semantic colors, icons, preflights, dark-mode selectors, and custom rules exist.

```ts
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'

import { defineConfig, transformerDirectives, transformerVariantGroup } from 'unocss'
import { presetUnoUI } from '@mcistudio/unoui-vue/uno'

const require = createRequire(import.meta.url)
const unoUIPackageDirectory = dirname(require.resolve('@mcistudio/unoui-vue/package.json'))
const unoUIDistDirectory = resolve(unoUIPackageDirectory, 'dist')
const unoUIContent = readdirSync(unoUIDistDirectory, { encoding: 'utf8', recursive: true })
  .filter((file) => file.endsWith('.js'))
  .map((file) => readFileSync(resolve(unoUIDistDirectory, file), 'utf8'))
  .join('\n')

export default defineConfig({
  presets: [presetUnoUI()],
  transformers: [transformerDirectives(), transformerVariantGroup()],
  content: {
    inline: [unoUIContent],
    pipeline: {
      include: [/\.(vue|svelte|[jt]sx|vine.ts|mdx?|astro|elm|php|phtml|marko|html)($|\?)/, 'src/**/*.{js,ts}'],
      exclude: ['uno.config.ts']
    }
  }
})
```

Reading the installed package into `content.inline` makes dynamic component classes and icons available even when the package manager stores dependencies behind symlinks.

For a monorepo workspace where UnoUI is linked directly from source, replace `content.inline` with a `content.filesystem` entry pointing to the actual source path, for example `../UnoUI/packages/vue/src/**/*.{vue,js,ts}` or `../vue/src/**/*.{vue,js,ts}`.

## Theme And Icons

- UnoUI uses semantic classes such as `bg-primary`, `text-secondary`, `border-medium`, and `text-brand`.
- Dark mode is driven by `[data-theme="dark"]`; light mode is `[data-theme="light"]` or `:root`.
- Icons are Iconify/UnoCSS classes such as `i-lucide:search`, `i-lucide:x`, and `i-ant-design:swap-right-outlined`.
- If icons render as blank boxes, check `presetUnoUI()` is active and UnoCSS is scanning the file that contains the icon class.
- `IconPicker` renders Iconify icons at runtime through its bundled `@iconify/vue` dependency, so the app does not need extra icon setup, but the browser must be able to reach an Iconify HTTP API (`https://api.iconify.design` by default, override with the `api-base` prop). Air-gapped deployments need a self-hosted Iconify server, otherwise keep the picker hidden and let users type an icon class name.

## Global Config

Use `configureUnoUI` when components need host app language, language options, RTL language keys, translation service, or a graphic captcha backend adapter.

```ts
import { configureUnoUI } from '@mcistudio/unoui-vue/config'

configureUnoUI({
  locale: () => i18n.global.locale.value,
  languages: [
    { key: 'zh-CN', code: 'ZH', label: 'Simplified Chinese', baidu: 'zh' },
    { key: 'en', code: 'EN', label: 'English', baidu: 'en' }
  ],
  rtlLanguages: ['ar', 'he', 'fa', 'ur'],
  translate: async ({ q, from, to }) => {
    const result = await translateText({ q, from, to })
    return result.text
  },
  captcha: {
    async getChallenge({ signal }) {
      return (await fetch('/api/captcha/challenge', { signal, cache: 'no-store' })).json()
    },
    async verify({ challengeId, answer }, { signal }) {
      return (
        await fetch('/api/captcha/verify', {
          method: 'POST',
          signal,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ challengeId, answer })
        })
      ).json()
    }
  }
})
```

Defaults include many languages and `zh-CN` as the default locale. `InputI18n` uses this config. `Captcha` uses `captcha` when no per-instance `provider` is supplied; the host must keep challenge generation and answer verification on its backend. For OCR resistance, generate readable but distorted PNG/WebP challenges server-side instead of SVG text, and enforce short TTLs, attempt limits, and one-time tickets.

## Import Rules

Prefer subpath imports because they make ownership and types clear:

```ts
import { Button } from '@mcistudio/unoui-vue/button'
import { Input, Autocomplete } from '@mcistudio/unoui-vue/input'
import { Table, type TableColumn } from '@mcistudio/unoui-vue/table'
```

Use root imports only when a module intentionally collects many UnoUI components:

```ts
import { Button, Input, Table } from '@mcistudio/unoui-vue'
```

Do not import `.vue` source files directly from package internals unless fixing UnoUI itself.

## Validation Checklist

- Typecheck target app after changes.
- Run the app and inspect the page if styles, layout, overlay positioning, keyboard behavior, or theme switching are involved.
- For missing classes, check UnoCSS content includes target files and the installed UnoUI JavaScript through `content.inline`.
- For missing component CSS, check `@mcistudio/unoui-vue/style.css` is imported once.
- For overlay controls (`Dropdown`, `Tooltip`, `Popconfirm`, `Select`, `DatePicker`), verify z-index and clipping in the actual page.
