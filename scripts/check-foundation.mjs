import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))

const requiredFiles = [
  'App.vue',
  'main.js',
  'manifest.json',
  'pages.json',
  'vite.config.js',
  'index.html',
  'jsconfig.json',
  'styles/tokens.css',
  'styles/base.css',
  'styles/utilities.css',
  'src/api/auth.js',
  'src/api/chat.js',
  'src/api/home.js',
  'src/api/request.js',
  'src/auth/session.js',
  'src/platform/index.js',
  'src/data/foundation.js',
  'components/AppPage.vue',
  'components/AppTabBar.vue',
  'components/AppHeader.vue',
  'components/AppCard.vue',
  'components/AppButton.vue',
  'components/StatusPill.vue',
  'components/EmptyState.vue',
  'components/ErrorState.vue',
  'components/LoadingSkeleton.vue',
  'components/TabPlaceholder.vue',
  'pages/login/index.vue',
  'pages/home/index.vue',
  'pages/monitor/index.vue',
  'pages/map/index.vue',
  'pages/risk/index.vue',
  'pages/me/index.vue'
]

const missingFiles = requiredFiles.filter((file) => !existsSync(join(root, file)))
if (missingFiles.length) {
  console.error('Missing required mobile foundation files:')
  for (const file of missingFiles) console.error(`- ${file}`)
  process.exit(1)
}

const pages = JSON.parse(readFileSync(join(root, 'pages.json'), 'utf8'))
const expectedPages = [
  'pages/login/index',
  'pages/home/index',
  'pages/monitor/index',
  'pages/map/index',
  'pages/risk/index',
  'pages/me/index'
]
const actualPages = new Set((pages.pages || []).map((page) => page.path))
const missingPages = expectedPages.filter((page) => !actualPages.has(page))
if (missingPages.length) {
  console.error('Missing page routes:')
  for (const page of missingPages) console.error(`- ${page}`)
  process.exit(1)
}

const foundationData = readFileSync(join(root, 'src/data/foundation.js'), 'utf8')
for (const key of ['home', 'monitor', 'map', 'risk']) {
  if (!foundationData.includes(`key: '${key}'`)) {
    console.error(`Missing tab key in foundation data: ${key}`)
    process.exit(1)
  }
}

if (!foundationData.includes('settingsEntry') || !foundationData.includes("route: '/pages/me/index'")) {
  console.error('Missing settings entry in foundation data')
  process.exit(1)
}

console.log('Mobile foundation check passed.')
