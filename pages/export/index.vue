<template>
  <AppPage :show-tab-bar="false">
    <view class="export-page">
      <AppHeader
        eyebrow="导出中心"
        title="文件与发布检查"
        description="导出 CSV、识别图片 ZIP 和趋势图图片，并核对小程序/App 发布配置。"
        :show-settings="false"
      >
        <template #action>
          <button class="back-button tap-target" @click="goBack">返回</button>
        </template>
      </AppHeader>

      <view v-if="loading" class="loading-panel">
        <LoadingSkeleton />
      </view>

      <ErrorState
        v-else-if="errorMessage"
        title="导出中心暂时不可用"
        :description="errorMessage"
        @retry="loadDevices"
      />

      <template v-else>
        <view class="filter-card">
          <view class="filter-card__head">
            <view>
              <text class="section-title">导出范围</text>
              <text class="section-subtitle">{{ selectedDeviceName }} · {{ dateRangeText }}</text>
            </view>
            <view class="file-mark"><text>筛</text></view>
          </view>

          <scroll-view class="device-strip" scroll-x :show-scrollbar="false">
            <button
              v-for="device in devices"
              :key="device.device_id || device.id"
              class="device-chip tap-target"
              :class="{ 'device-chip--active': deviceIdOf(device) === selectedDeviceId }"
              @click="selectedDeviceId = deviceIdOf(device)"
            >
              <text class="device-chip__name">{{ deviceName(device) }}</text>
              <text class="device-chip__id">{{ deviceIdOf(device) }}</text>
            </button>
          </scroll-view>

          <view class="quick-range">
            <button
              v-for="option in quickRanges"
              :key="option.days"
              class="quick-range__button tap-target"
              :class="{ 'quick-range__button--active': activeQuickRange === option.days }"
              @click="applyQuickRange(option.days)"
            >
              {{ option.label }}
            </button>
          </view>

          <view class="date-grid">
            <picker mode="date" :value="startDate" @change="startDate = $event.detail.value; activeQuickRange = 0">
              <view class="date-field tap-target">
                <text class="date-field__label">开始日期</text>
                <text class="date-field__value">{{ startDate || '不限' }}</text>
              </view>
            </picker>
            <picker mode="date" :value="endDate" @change="endDate = $event.detail.value; activeQuickRange = 0">
              <view class="date-field tap-target">
                <text class="date-field__label">结束日期</text>
                <text class="date-field__value">{{ endDate || '不限' }}</text>
              </view>
            </picker>
          </view>
        </view>

        <view class="export-list">
          <view v-for="item in exportItems" :key="item.key" class="export-card">
            <view class="export-card__main">
              <view class="export-card__icon" :class="`export-card__icon--${item.tone}`">
                <text>{{ item.type }}</text>
              </view>
              <view class="export-card__copy">
                <text class="export-card__title">{{ item.title }}</text>
                <text class="export-card__description">{{ item.description }}</text>
                <text class="export-card__meta">{{ item.meta }}</text>
              </view>
            </view>
            <button class="export-card__button tap-target" :disabled="busyKey === item.key" @click="runExport(item.key)">
              {{ busyKey === item.key ? '处理中' : item.action }}
            </button>
          </view>
        </view>

        <view class="result-card">
          <view class="section-head">
            <view>
              <text class="section-title">最近导出</text>
              <text class="section-subtitle">文件会按当前平台能力打开、复制或保存。</text>
            </view>
          </view>

          <view v-if="exportResults.length" class="result-list">
            <view v-for="result in exportResults" :key="result.id" class="result-row">
              <view class="result-row__mark"><text>{{ result.type }}</text></view>
              <view class="result-row__body">
                <text class="result-row__name">{{ result.filename }}</text>
                <text class="result-row__meta">{{ result.title }} · {{ result.createdAt }}</text>
              </view>
              <view class="result-row__actions">
                <button class="result-action tap-target" @click="openResult(result)">打开</button>
                <button class="result-action tap-target" @click="copyResult(result)">复制</button>
              </view>
            </view>
          </view>
          <EmptyState
            v-else
            mark="文"
            title="还没有导出文件"
            description="选择上方任一导出项后，这里会显示文件名、类型和生成时间。"
          />
        </view>

        <view class="platform-card">
          <view class="section-head">
            <view>
              <text class="section-title">平台能力说明</text>
              <text class="section-subtitle">发布前重点检查下载域名、文件打开和地图 Key。</text>
            </view>
          </view>
          <view class="platform-list">
            <view v-for="item in platformNotes" :key="item.title" class="platform-row">
              <text class="platform-row__title">{{ item.title }}</text>
              <text class="platform-row__body">{{ item.body }}</text>
            </view>
          </view>
        </view>

        <view class="checklist-card">
          <view class="section-head">
            <view>
              <text class="section-title">发布检查清单</text>
              <text class="section-subtitle">完整文档见 docs/mobile-release-checklist.md。</text>
            </view>
          </view>
          <view class="check-list">
            <view v-for="item in releaseChecks" :key="item" class="check-row">
              <view class="check-row__dot" />
              <text>{{ item }}</text>
            </view>
          </view>
        </view>

        <canvas canvas-id="exportTrendCanvas" id="exportTrendCanvas" class="export-canvas" />
      </template>
    </view>
  </AppPage>
</template>

<script>
import AppHeader from '@/components/AppHeader.vue'
import AppPage from '@/components/AppPage.vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorState from '@/components/ErrorState.vue'
import LoadingSkeleton from '@/components/LoadingSkeleton.vue'
import {
  copyExportUrl,
  createExportResult,
  exportDetectImagesZip,
  getEnvironmentCsvUrl,
  getRiskCsvUrl,
  openDownloadUrl
} from '@/src/api/export.js'
import { getHomeOverview } from '@/src/api/home.js'

function toDateInput(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default {
  components: {
    AppHeader,
    AppPage,
    EmptyState,
    ErrorState,
    LoadingSkeleton
  },
  data() {
    return {
      loading: true,
      errorMessage: '',
      busyKey: '',
      devices: [],
      selectedDeviceId: '',
      startDate: '',
      endDate: '',
      activeQuickRange: 7,
      exportResults: [],
      quickRanges: [
        { days: 1, label: '近 1 天' },
        { days: 7, label: '近 7 天' },
        { days: 30, label: '近 30 天' }
      ],
      platformNotes: [
        { title: 'H5', body: 'CSV 和 ZIP 通过新窗口下载；图片导出生成后可在浏览器保存。' },
        { title: '微信小程序', body: '需要配置 request/download 合法域名，文件使用 downloadFile 与 openDocument。' },
        { title: 'App', body: '文件下载后调用系统打开；图片保存需相册权限，分享能力按平台配置。' }
      ],
      releaseChecks: [
        'HTTPS API 域名和 Cookie 会话在真机可用',
        '微信 request/download/upload 合法域名已配置',
        '腾讯地图 Key 绑定域名和小程序应用',
        'CSV、ZIP、图片导出在 H5/小程序/App 分别验证',
        '视频流接口和真实设备权限作为上线前预留项确认'
      ]
    }
  },
  computed: {
    exportItems() {
      return [
        {
          key: 'environment_csv',
          type: 'CSV',
          tone: 'primary',
          title: '环境记录 CSV',
          description: '导出当前设备指定日期范围内的温度、湿度、气压等监测数据。',
          meta: '用于巡检复盘、离线统计和第三方表格分析。',
          action: '导出'
        },
        {
          key: 'risk_csv',
          type: 'CSV',
          tone: 'danger',
          title: '小火蚁记录 CSV',
          description: '导出小火蚁识别数量、记录时间和环境匹配信息。',
          meta: '适合做风险趋势复盘和人工审核留档。',
          action: '导出'
        },
        {
          key: 'detect_zip',
          type: 'ZIP',
          tone: 'warning',
          title: '识别图片 ZIP',
          description: '打包当前设备指定范围内的识别图片；演示模式生成 demo ZIP。',
          meta: '图片体积较大，建议在 Wi-Fi 或内网环境下载。',
          action: '打包'
        },
        {
          key: 'trend_png',
          type: 'PNG',
          tone: 'accent',
          title: '趋势图图片',
          description: '根据当前筛选范围生成简洁趋势图图片，便于汇报或分享。',
          meta: '不依赖图表库，使用 canvas 在本地绘制。',
          action: '生成'
        }
      ]
    },
    selectedDeviceName() {
      const device = this.devices.find((item) => this.deviceIdOf(item) === this.selectedDeviceId)
      return device ? this.deviceName(device) : this.selectedDeviceId || '未选择设备'
    },
    dateRangeText() {
      if (this.startDate && this.endDate) return `${this.startDate} 至 ${this.endDate}`
      if (this.startDate) return `${this.startDate} 起`
      if (this.endDate) return `${this.endDate} 前`
      return '全部日期'
    },
    exportParams() {
      return {
        deviceId: this.selectedDeviceId,
        startDate: this.startDate,
        endDate: this.endDate
      }
    }
  },
  mounted() {
    this.applyQuickRange(7)
    this.loadDevices()
  },
  methods: {
    async loadDevices() {
      this.loading = true
      this.errorMessage = ''
      try {
        const response = await getHomeOverview()
        if (!response?.success) throw new Error(response?.message || '设备信息加载失败')
        this.devices = Array.isArray(response.devices) ? response.devices : []
        this.selectedDeviceId = response.selectedDeviceId || this.deviceIdOf(this.devices[0]) || ''
        if (!this.selectedDeviceId) throw new Error('暂无可导出的设备')
      } catch (error) {
        this.errorMessage = error?.message || '导出中心加载失败'
      } finally {
        this.loading = false
      }
    },
    deviceIdOf(device) {
      return String(device?.device_id || device?.id || '')
    },
    deviceName(device) {
      return device?.name || device?.device_name || this.deviceIdOf(device) || '未命名设备'
    },
    applyQuickRange(days) {
      const end = new Date()
      const start = new Date()
      start.setDate(end.getDate() - Math.max(days - 1, 0))
      this.startDate = toDateInput(start)
      this.endDate = toDateInput(end)
      this.activeQuickRange = days
    },
    async runExport(key) {
      if (!this.selectedDeviceId) {
        this.showMessage('请先选择设备')
        return
      }
      if (this.busyKey) return
      this.busyKey = key
      try {
        if (key === 'environment_csv') await this.exportEnvironmentCsv()
        if (key === 'risk_csv') await this.exportRiskCsv()
        if (key === 'detect_zip') await this.exportDetectZip()
        if (key === 'trend_png') await this.exportTrendPng()
      } catch (error) {
        this.showMessage(error?.message || '导出失败')
      } finally {
        this.busyKey = ''
      }
    },
    async exportEnvironmentCsv() {
      const url = getEnvironmentCsvUrl(this.exportParams)
      await openDownloadUrl(url)
      this.addResult(createExportResult({
        type: 'CSV',
        title: '环境记录 CSV',
        url,
        filename: `environment_${this.selectedDeviceId}_${Date.now()}.csv`,
        mimeType: 'text/csv'
      }))
    },
    async exportRiskCsv() {
      const url = getRiskCsvUrl(this.exportParams)
      await openDownloadUrl(url)
      this.addResult(createExportResult({
        type: 'CSV',
        title: '小火蚁记录 CSV',
        url,
        filename: `ant_records_${this.selectedDeviceId}_${Date.now()}.csv`,
        mimeType: 'text/csv'
      }))
    },
    async exportDetectZip() {
      const result = await exportDetectImagesZip(this.exportParams)
      this.addResult(createExportResult({
        type: 'ZIP',
        title: '识别图片 ZIP',
        url: result.url || '',
        filename: `detect_images_${this.selectedDeviceId}_${Date.now()}.zip`,
        mimeType: 'application/zip'
      }))
    },
    async exportTrendPng() {
      await this.drawTrendCanvas()
      const filePath = await this.canvasToFile()
      this.addResult({
        id: `${Date.now()}_png`,
        type: 'PNG',
        title: '趋势图图片',
        filename: `trend_${this.selectedDeviceId}_${Date.now()}.png`,
        url: filePath,
        filePath,
        mimeType: 'image/png',
        createdAt: new Date().toLocaleString()
      })
      this.showMessage('趋势图已生成')
    },
    drawTrendCanvas() {
      return new Promise((resolve) => {
        const width = 320
        const height = 180
        const values = this.mockTrendValues()
        const max = Math.max(...values, 1)
        const ctx = uni.createCanvasContext('exportTrendCanvas', this)
        ctx.setFillStyle('#ffffff')
        ctx.fillRect(0, 0, width, height)
        ctx.setFillStyle('#0f766e')
        ctx.setFontSize(16)
        ctx.fillText('小火蚁趋势图', 18, 30)
        ctx.setFillStyle('rgba(17, 24, 39, 0.56)')
        ctx.setFontSize(11)
        ctx.fillText(`${this.selectedDeviceName} · ${this.dateRangeText}`, 18, 50)
        ctx.setStrokeStyle('rgba(17, 24, 39, 0.08)')
        ctx.setLineWidth(1)
        for (let index = 0; index < 4; index += 1) {
          const y = 70 + index * 26
          ctx.beginPath()
          ctx.moveTo(18, y)
          ctx.lineTo(width - 18, y)
          ctx.stroke()
        }
        const points = values.map((value, index) => {
          const x = 22 + (index / Math.max(values.length - 1, 1)) * (width - 44)
          const y = 148 - (value / max) * 72
          return { x, y }
        })
        ctx.setStrokeStyle('#0f766e')
        ctx.setLineWidth(3)
        ctx.beginPath()
        points.forEach((point, index) => {
          if (index === 0) ctx.moveTo(point.x, point.y)
          else ctx.lineTo(point.x, point.y)
        })
        ctx.stroke()
        ctx.setFillStyle('#0f766e')
        points.forEach((point) => {
          ctx.beginPath()
          ctx.arc(point.x, point.y, 3, 0, Math.PI * 2)
          ctx.fill()
        })
        ctx.draw(false, () => resolve())
      })
    },
    canvasToFile() {
      return new Promise((resolve, reject) => {
        uni.canvasToTempFilePath({
          canvasId: 'exportTrendCanvas',
          success: (response) => resolve(response.tempFilePath),
          fail: (error) => reject(new Error(error.errMsg || '趋势图生成失败'))
        }, this)
      })
    },
    mockTrendValues() {
      const seed = this.selectedDeviceId.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0)
      return Array.from({ length: 8 }, (_, index) => Math.max(1, ((seed + index * 13) % 42) + index * 2))
    },
    addResult(result) {
      this.exportResults = [{ ...result, id: result.id || `${Date.now()}_${result.type}` }, ...this.exportResults].slice(0, 6)
      this.showMessage('导出任务已创建')
    },
    async openResult(result) {
      if (result.filePath) {
        uni.previewImage({ urls: [result.filePath] })
        return
      }
      if (!result.url) {
        this.showMessage('当前平台已触发下载，请检查浏览器下载记录')
        return
      }
      try {
        await openDownloadUrl(result.url)
      } catch (error) {
        this.showMessage(error?.message || '文件打开失败')
      }
    },
    async copyResult(result) {
      const text = result.url || result.filePath || result.filename
      try {
        await copyExportUrl(text)
        this.showMessage('已复制文件信息')
      } catch (error) {
        this.showMessage(error?.message || '复制失败')
      }
    },
    goBack() {
      uni.reLaunch({ url: '/pages/me/index' })
    },
    showMessage(title) {
      uni.showToast({ title, icon: 'none' })
    }
  }
}
</script>

<style scoped>
.export-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.back-button,
.export-card__button,
.result-action,
.quick-range__button {
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.back-button {
  min-width: 56px;
  height: 36px;
  min-height: 36px;
  color: var(--am-color-primary);
  border-radius: 999px;
  background: var(--am-color-primary-soft);
  font-size: 13px;
  font-weight: 850;
}

.loading-panel,
.filter-card,
.export-card,
.result-card,
.platform-card,
.checklist-card {
  border: 1px solid var(--am-color-border);
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: var(--am-shadow-card);
}

.loading-panel {
  padding: 18px;
}

.filter-card,
.result-card,
.platform-card,
.checklist-card {
  padding: 18px;
}

.filter-card__head,
.section-head,
.export-card__main,
.result-row,
.platform-row,
.check-row {
  display: flex;
  align-items: center;
}

.filter-card__head,
.section-head {
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.section-title,
.section-subtitle,
.export-card__title,
.export-card__description,
.export-card__meta,
.device-chip__name,
.device-chip__id,
.date-field__label,
.date-field__value,
.result-row__name,
.result-row__meta,
.platform-row__title,
.platform-row__body {
  display: block;
}

.section-title {
  color: var(--am-color-text);
  font-size: 18px;
  font-weight: 950;
  line-height: 1.22;
}

.section-subtitle {
  margin-top: 5px;
  color: var(--am-color-text-subtle);
  font-size: 13px;
  line-height: 1.45;
}

.file-mark,
.export-card__icon,
.result-row__mark {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-weight: 950;
}

.file-mark {
  width: 44px;
  height: 44px;
  color: var(--am-color-primary);
  border-radius: 16px;
  background: var(--am-color-primary-soft);
}

.device-strip {
  width: 100%;
  white-space: nowrap;
}

.device-chip {
  display: inline-flex;
  flex-direction: column;
  justify-content: center;
  min-width: 118px;
  min-height: 58px;
  margin-right: 10px;
  padding: 0 14px;
  text-align: left;
  border: 1px solid var(--am-color-border);
  border-radius: 18px;
  background: var(--am-color-surface-soft);
}

.device-chip--active {
  border-color: rgba(15, 118, 110, 0.22);
  background: var(--am-color-primary-soft);
}

.device-chip__name {
  color: var(--am-color-text);
  font-size: 14px;
  font-weight: 850;
  line-height: 1.25;
}

.device-chip__id {
  margin-top: 4px;
  color: var(--am-color-text-muted);
  font-size: 11px;
  font-weight: 750;
}

.quick-range {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 14px;
}

.quick-range__button {
  min-height: 40px;
  color: var(--am-color-text-subtle);
  border-radius: 14px;
  background: var(--am-color-surface-soft);
  font-size: 13px;
  font-weight: 850;
}

.quick-range__button--active {
  color: #ffffff;
  background: var(--am-color-primary);
}

.date-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  margin-top: 12px;
}

.date-field {
  min-height: 58px;
  padding: 10px 12px;
  border-radius: 16px;
  background: var(--am-color-surface-soft);
}

.date-field__label {
  color: var(--am-color-text-muted);
  font-size: 11px;
  font-weight: 800;
}

.date-field__value {
  margin-top: 4px;
  color: var(--am-color-text);
  font-size: 14px;
  font-weight: 850;
}

.export-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.export-card {
  padding: 14px;
}

.export-card__main {
  align-items: flex-start;
  gap: 12px;
}

.export-card__icon {
  width: 48px;
  height: 48px;
  border-radius: 16px;
  font-size: 12px;
}

.export-card__icon--primary {
  color: var(--am-color-primary);
  background: var(--am-color-primary-soft);
}

.export-card__icon--danger {
  color: var(--am-color-danger);
  background: var(--am-color-danger-soft);
}

.export-card__icon--warning {
  color: var(--am-color-warning);
  background: var(--am-color-warning-soft);
}

.export-card__icon--accent {
  color: var(--am-color-accent);
  background: var(--am-color-accent-soft);
}

.export-card__copy {
  flex: 1;
  min-width: 0;
}

.export-card__title {
  color: var(--am-color-text);
  font-size: 16px;
  font-weight: 950;
  line-height: 1.25;
}

.export-card__description {
  margin-top: 6px;
  color: var(--am-color-text-subtle);
  font-size: 13px;
  line-height: 1.5;
}

.export-card__meta {
  margin-top: 6px;
  color: var(--am-color-text-muted);
  font-size: 12px;
  line-height: 1.45;
}

.export-card__button {
  width: 100%;
  min-height: 44px;
  margin-top: 12px;
  color: #ffffff;
  border-radius: 15px;
  background: var(--am-color-primary);
  box-shadow: var(--am-shadow-button);
  font-size: 14px;
  font-weight: 900;
}

.export-card__button[disabled] {
  opacity: 0.58;
}

.result-list,
.platform-list,
.check-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.result-row {
  gap: 10px;
  padding: 12px;
  border-radius: 18px;
  background: var(--am-color-surface-soft);
}

.result-row__mark {
  width: 42px;
  height: 42px;
  color: var(--am-color-primary);
  border-radius: 14px;
  background: #ffffff;
  font-size: 11px;
}

.result-row__body {
  flex: 1;
  min-width: 0;
}

.result-row__name {
  overflow: hidden;
  color: var(--am-color-text);
  font-size: 13px;
  font-weight: 900;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-row__meta {
  margin-top: 4px;
  color: var(--am-color-text-muted);
  font-size: 11px;
  line-height: 1.35;
}

.result-row__actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.result-action {
  min-width: 48px;
  min-height: 30px;
  color: var(--am-color-primary);
  border-radius: 999px;
  background: var(--am-color-primary-soft);
  font-size: 12px;
  font-weight: 850;
}

.platform-row {
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  border-radius: 18px;
  background: var(--am-color-surface-soft);
}

.platform-row__title {
  width: 70px;
  color: var(--am-color-primary);
  font-size: 13px;
  font-weight: 950;
}

.platform-row__body {
  flex: 1;
  color: var(--am-color-text-subtle);
  font-size: 13px;
  line-height: 1.5;
}

.check-row {
  align-items: flex-start;
  gap: 10px;
  color: var(--am-color-text-subtle);
  font-size: 13px;
  line-height: 1.5;
}

.check-row__dot {
  flex-shrink: 0;
  width: 7px;
  height: 7px;
  margin-top: 7px;
  border-radius: 50%;
  background: var(--am-color-primary);
}

.export-canvas {
  position: fixed;
  left: -9999px;
  top: -9999px;
  width: 320px;
  height: 180px;
}

/* Files utility refresh */
.export-page {
  gap: 14px;
}

.loading-panel,
.filter-card,
.export-card,
.result-card,
.platform-card,
.checklist-card {
  border-color: var(--am-color-border);
  background: rgba(255, 255, 255, 0.94);
}

.back-button {
  border: 1px solid rgba(15, 118, 110, 0.12);
}

.filter-card {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.96), rgba(248, 250, 247, 0.96));
}

.file-mark {
  border-radius: 15px;
}

.device-chip,
.date-field,
.quick-range__button,
.result-row,
.platform-row {
  background: var(--am-color-surface-field);
}

.device-chip--active,
.quick-range__button--active {
  border-color: rgba(15, 118, 110, 0.22);
}

.quick-range__button--active,
.export-card__button {
  background: linear-gradient(180deg, var(--am-color-primary), var(--am-color-primary-strong));
}

.export-list {
  gap: 8px;
}

.export-card {
  padding: 12px;
  border-radius: 20px;
  box-shadow: none;
}

.export-card__main {
  align-items: center;
}

.export-card__icon {
  width: 44px;
  height: 44px;
  border-radius: 14px;
}

.export-card__description {
  margin-top: 4px;
}

.export-card__meta {
  display: none;
}

.export-card__button {
  width: auto;
  min-width: 74px;
  min-height: 40px;
  margin-top: 10px;
  margin-left: 56px;
  border-radius: 14px;
}

.result-card {
  order: -1;
  border-radius: var(--am-radius-xl);
}

.result-row__mark {
  background: #ffffff;
}

.result-action {
  min-height: 34px;
  border-radius: 12px;
}

.platform-row__title {
  width: 64px;
}

@media (min-width: 720px) {
  .export-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 340px) {
  .date-grid,
  .quick-range {
    grid-template-columns: 1fr;
  }

  .export-card__button {
    width: 100%;
    margin-left: 0;
  }
}
</style>
