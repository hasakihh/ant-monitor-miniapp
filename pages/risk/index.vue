<template>
  <AppPage active-tab="risk">
    <view class="risk-analysis-page">
      <view v-if="loading" class="loading-wrap">
        <LoadingSkeleton />
      </view>

      <ErrorState
        v-else-if="errorMessage"
        title="风险分析暂时不可用"
        :description="errorMessage"
        @retry="loadRiskData"
      />

      <template v-else>
        <view class="risk-hero-card" :class="`risk-hero-card--${riskTone}`">
          <view class="risk-hero-card__top">
            <view>
              <text class="risk-hero-card__eyebrow">风险预警</text>
              <text class="risk-hero-card__title">{{ riskLabel }}</text>
            </view>
            <view class="risk-badge">
              <text>{{ riskLevelText }}</text>
            </view>
          </view>
          <text class="risk-hero-card__body">{{ riskDescription }}</text>
          <view class="risk-meter">
            <view class="risk-meter__fill" :class="`risk-meter__fill--${riskTone}`" />
          </view>
          <view class="range-selector">
            <button
              v-for="option in rangeOptions"
              :key="option.key"
              class="range-selector__button tap-target"
              :class="{ 'range-selector__button--active': activeRange === option.key }"
              @click="switchRange(option.key)"
            >
              {{ option.label }}
            </button>
          </view>
        </view>

        <scroll-view class="device-strip" scroll-x :show-scrollbar="false">
          <button
            v-for="device in devices"
            :key="device.device_id"
            class="device-chip tap-target"
            :class="{ 'device-chip--active': device.device_id === selectedDeviceId }"
            @click="switchDevice(device.device_id)"
          >
            <text class="device-chip__name">{{ device.name }}</text>
            <text class="device-chip__status" :class="{ 'device-chip__status--online': device.is_online }">{{ device.status }}</text>
          </button>
        </scroll-view>

        <view class="metric-grid">
          <view v-for="metric in metrics" :key="metric.label" class="metric-card">
            <text class="metric-card__value">{{ metric.value }}</text>
            <text class="metric-card__label">{{ metric.label }}</text>
          </view>
        </view>

        <view class="chart-card glass-card">
          <view class="section-header">
            <view>
              <text class="section-title">小火蚁数量趋势</text>
              <text class="section-subtitle">{{ selectedDeviceName }} · {{ activeRangeLabel }}</text>
            </view>
          </view>
          <WorkbenchLineChart
            v-if="chartValues.length"
            canvas-id="riskAntTrendCanvas"
            :values="chartValues"
            :labels="chartLabels"
            color="#ff3b30"
            fill-color="rgba(255, 59, 48, 0.18)"
            start-at-zero
            show-points
            :height="164"
          />
          <view v-else class="inline-empty">
            <text>暂无足够趋势数据</text>
          </view>
        </view>

        <view class="insight-grid">
          <view v-for="card in insightCards" :key="card.key" class="insight-card glass-card">
            <view class="insight-card__header">
              <text class="insight-card__icon">{{ card.icon }}</text>
              <text class="insight-card__title">{{ card.title }}</text>
            </view>
            <text class="insight-card__body">{{ card.body }}</text>
            <view v-if="card.tags.length" class="tag-list">
              <text v-for="tag in card.tags" :key="tag" class="analysis-tag">{{ tag }}</text>
            </view>
          </view>
        </view>

        <view class="glass-card compact-panel">
          <view class="section-header">
            <view>
              <text class="section-title">环境相关性</text>
              <text class="section-subtitle">温度、湿度、气压与数量变化</text>
            </view>
          </view>
          <view v-if="correlationItems.length" class="signal-list">
            <view v-for="item in correlationItems" :key="item.key || item.label" class="signal-row">
              <text class="signal-row__label">{{ item.label }}</text>
              <view class="signal-row__track">
                <view class="signal-row__fill" :class="signalClass(item.correlation)" :style="{ width: signalWidth(item.correlation) }" />
              </view>
              <text class="signal-row__value">{{ formatCorrelation(item.correlation) }}</text>
            </view>
          </view>
          <view v-else class="inline-empty"><text>暂无相关性数据</text></view>
        </view>

        <view class="glass-card compact-panel">
          <view class="section-header">
            <view>
              <text class="section-title">滞后效应</text>
              <text class="section-subtitle">匹配容差 {{ lagToleranceText }}</text>
            </view>
          </view>
          <view v-if="lagItems.length" class="lag-list">
            <view v-for="item in lagItems" :key="item.key || item.label" class="lag-row">
              <text class="lag-row__label">{{ item.label }}</text>
              <text class="lag-row__value">{{ lagText(item) }}</text>
            </view>
          </view>
          <view v-else class="inline-empty"><text>暂无滞后效应数据</text></view>
        </view>

        <view class="glass-card records-panel">
          <view class="section-header">
            <view>
              <text class="section-title">小火蚁记录</text>
              <text class="section-subtitle">支持编辑数量、删除和导出</text>
            </view>
            <button class="export-button tap-target" @click="exportRecords">导出</button>
          </view>

          <view v-if="records.length" class="record-list">
            <view v-for="record in visibleRecords" :key="record.id || record.record_time" class="record-card">
              <view>
                <text class="record-card__count">{{ record.ant_count || 0 }}</text>
                <text class="record-card__time">{{ formatTime(record.record_time) }}</text>
              </view>
              <view class="record-card__meta">
                <text>{{ envText(record) }}</text>
              </view>
              <view class="record-card__actions">
                <button class="record-action tap-target" @click="openEditSheet(record)">编辑</button>
                <button class="record-action record-action--danger tap-target" @click="confirmDeleteRecord(record)">删除</button>
              </view>
            </view>
          </view>
          <view v-else class="inline-empty"><text>暂无小火蚁记录</text></view>
        </view>

        <view v-if="showEditSheet" class="sheet-mask" @click="closeEditSheet">
          <view class="edit-sheet" @click.stop>
            <view class="sheet-handle" />
            <view class="section-header">
              <text class="section-title">编辑小火蚁数量</text>
              <button class="close-button tap-target" @click="closeEditSheet">关闭</button>
            </view>
            <input v-model="editDraft.antCount" class="edit-input" type="number" placeholder="输入数量" />
            <button class="save-button tap-target" :disabled="savingRecord" @click="saveRecordEdit">保存</button>
          </view>
        </view>
      </template>
    </view>
  </AppPage>
</template>

<script>
import AppPage from '@/components/AppPage.vue'
import ErrorState from '@/components/ErrorState.vue'
import LoadingSkeleton from '@/components/LoadingSkeleton.vue'
import WorkbenchLineChart from '@/components/WorkbenchLineChart.vue'
import { getHomeOverview } from '@/src/api/home.js'
import { deleteRiskRecords, getRiskAnalysis, getRiskExportUrl, updateRiskRecord } from '@/src/api/risk.js'

export default {
  components: {
    AppPage,
    ErrorState,
    LoadingSkeleton,
    WorkbenchLineChart
  },
  data() {
    return {
      loading: true,
      errorMessage: '',
      selectedDeviceId: '',
      devices: [],
      analysis: {},
      records: [],
      activeRange: 'monthly',
      rangeOptions: [
        { key: 'daily', label: '日' },
        { key: 'weekly', label: '周' },
        { key: 'monthly', label: '月' }
      ],
      showEditSheet: false,
      savingRecord: false,
      editDraft: {
        id: '',
        antCount: ''
      }
    }
  },
  computed: {
    summary() {
      return this.analysis.summary || {}
    },
    trendAnalysis() {
      return this.analysis.trend_analysis || {}
    },
    thresholdAnalysis() {
      return this.analysis.threshold_analysis || {}
    },
    riskAssessment() {
      return this.analysis.risk_assessment || {}
    },
    riskLevelText() {
      return this.riskAssessment.level || this.summary.risk_level || '低'
    },
    riskTone() {
      if (this.riskLevelText === '高') return 'high'
      if (this.riskLevelText === '中') return 'medium'
      return 'low'
    },
    riskLabel() {
      if (this.riskTone === 'high') return '需要优先复查'
      if (this.riskTone === 'medium') return '保持关注'
      return '当前平稳'
    },
    riskDescription() {
      const reasons = this.riskAssessment.reasons || this.summary.risk_reasons || []
      return reasons[0] || '暂无明显高密度或快速增长信号。'
    },
    selectedDeviceName() {
      const device = this.devices.find((item) => item.device_id === this.selectedDeviceId)
      return device?.name || this.selectedDeviceId || '当前设备'
    },
    activeRangeLabel() {
      return this.rangeOptions.find((item) => item.key === this.activeRange)?.label || '月'
    },
    metrics() {
      return [
        { label: '有效记录', value: this.summary.record_count ?? this.records.length },
        { label: '平均数量', value: this.formatNumber(this.summary.avg_count, 1) },
        { label: '最大数量', value: this.summary.max_count ?? '--' },
        { label: '环境匹配', value: this.summary.environment_matched_count ?? '--' }
      ]
    },
    chartRecords() {
      return [...this.records].sort((a, b) => String(a.record_time || '').localeCompare(String(b.record_time || ''))).slice(-18)
    },
    chartValues() {
      return this.chartRecords.map((item) => Number(item.ant_count || 0))
    },
    chartLabels() {
      return this.chartRecords.map((item) => String(item.record_time || '').slice(5, 10))
    },
    correlationItems() {
      return this.analysis.environment_correlation || []
    },
    lagItems() {
      return this.analysis.lag_effect_analysis?.effects || []
    },
    lagToleranceText() {
      const hours = this.analysis.lag_effect_analysis?.tolerance_hours
      return hours ? `${hours} 小时` : '24 小时'
    },
    visibleRecords() {
      return [...this.records].sort((a, b) => String(b.record_time || '').localeCompare(String(a.record_time || ''))).slice(0, 12)
    },
    insightCards() {
      const trend = this.trendAnalysis
      const threshold = this.thresholdAnalysis
      const months = this.analysis.time_series_analysis?.monthly || []
      const topMonth = months.length ? [...months].sort((a, b) => Number(b.total || 0) - Number(a.total || 0))[0] : null
      return [
        {
          key: 'risk',
          icon: '判',
          title: '风险分级',
          body: this.riskDescription,
          tags: this.riskAssessment.reasons || this.summary.risk_reasons || []
        },
        {
          key: 'trend',
          icon: '趋',
          title: '数量趋势',
          body: `快速增长 ${trend.fast_growth_count || 0} 次，高密度记录 ${trend.high_density_count || 0} 条。`,
          tags: [`连续增长 ${trend.continuous_growth || 0}`, `高密度 ${trend.high_density_count || 0}`]
        },
        {
          key: 'threshold',
          icon: '阈',
          title: '阈值分析',
          body: `高密度阈值为 ${threshold.high_density_threshold || 100}，快速增长阈值 ${threshold.fast_growth_ratio || 2} 倍。`,
          tags: [`超限 ${threshold.high_density_count || 0}`, `快速增长 ${threshold.fast_growth_count || 0}`]
        },
        {
          key: 'series',
          icon: '时',
          title: '时间序列',
          body: topMonth ? `数量最高月份 ${topMonth.month}，合计 ${topMonth.total}。` : '暂无月份聚合数据。',
          tags: topMonth ? [`覆盖 ${months.length} 月`, `峰值 ${topMonth.total}`] : []
        }
      ]
    }
  },
  mounted() {
    this.loadInitialData()
  },
  methods: {
    async loadInitialData() {
      this.loading = true
      this.errorMessage = ''
      try {
        const overview = await getHomeOverview()
        if (!overview?.success) throw new Error(overview?.message || '设备概览加载失败')
        this.devices = overview.devices || []
        this.selectedDeviceId = overview.selectedDeviceId || this.devices[0]?.device_id || ''
        await this.loadRiskData(false)
      } catch (error) {
        this.errorMessage = error?.message || '风险分析加载失败'
      } finally {
        this.loading = false
      }
    },
    async loadRiskData(showLoading = true) {
      if (!this.selectedDeviceId) return
      if (showLoading) this.loading = true
      this.errorMessage = ''
      try {
        const response = await getRiskAnalysis({ deviceId: this.selectedDeviceId, startDate: this.rangeStartDate() })
        if (!response?.success) throw new Error(response?.message || '风险分析加载失败')
        this.analysis = response
        this.records = response.records || []
      } catch (error) {
        this.errorMessage = error?.message || '风险分析加载失败'
      } finally {
        if (showLoading) this.loading = false
      }
    },
    async switchDevice(deviceId) {
      if (deviceId === this.selectedDeviceId) return
      this.selectedDeviceId = deviceId
      await this.loadRiskData()
    },
    async switchRange(range) {
      this.activeRange = range
      await this.loadRiskData()
    },
    openEditSheet(record) {
      this.editDraft = { id: record.id, antCount: String(record.ant_count ?? 0) }
      this.showEditSheet = true
    },
    closeEditSheet() {
      this.showEditSheet = false
    },
    async saveRecordEdit() {
      const count = Number(this.editDraft.antCount)
      if (!this.editDraft.id || !Number.isFinite(count) || count < 0) {
        uni.showToast({ title: '数量不合法', icon: 'none' })
        return
      }
      this.savingRecord = true
      try {
        const response = await updateRiskRecord(this.editDraft.id, Math.round(count))
        if (!response?.success) throw new Error(response?.message || '保存失败')
        uni.showToast({ title: '已保存', icon: 'none' })
        this.closeEditSheet()
        await this.loadRiskData(false)
      } catch (error) {
        uni.showToast({ title: error?.message || '保存失败', icon: 'none' })
      } finally {
        this.savingRecord = false
      }
    },
    confirmDeleteRecord(record) {
      uni.showModal({
        title: '删除记录',
        content: `确认删除 ${this.formatTime(record.record_time)} 的记录？`,
        confirmText: '删除',
        confirmColor: '#ff3b30',
        success: async (result) => {
          if (!result.confirm) return
          await this.deleteRecord(record)
        }
      })
    },
    async deleteRecord(record) {
      try {
        const response = await deleteRiskRecords({ deviceId: this.selectedDeviceId, recordIds: [record.id] })
        if (!response?.success) throw new Error(response?.message || '删除失败')
        uni.showToast({ title: '已删除', icon: 'none' })
        await this.loadRiskData(false)
      } catch (error) {
        uni.showToast({ title: error?.message || '删除失败', icon: 'none' })
      }
    },
    exportRecords() {
      const url = getRiskExportUrl({ deviceId: this.selectedDeviceId, startDate: this.rangeStartDate() })
      // #ifdef H5
      window.location.href = url
      // #endif
      // #ifndef H5
      uni.showToast({ title: '请在 H5 预览导出 CSV', icon: 'none' })
      // #endif
    },
    formatNumber(value, digits = 0) {
      const number = Number(value)
      return Number.isFinite(number) ? number.toFixed(digits) : '--'
    },
    rangeStartDate() {
      const days = this.activeRange === 'daily' ? 1 : this.activeRange === 'weekly' ? 7 : 30
      const date = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')
      return `${year}-${month}-${day} 00:00:00`
    },
    formatCorrelation(value) {
      const number = Number(value)
      return Number.isFinite(number) ? number.toFixed(2) : '--'
    },
    signalWidth(value) {
      const number = Math.abs(Number(value))
      if (!Number.isFinite(number)) return '6%'
      return `${Math.max(6, Math.min(100, number * 100))}%`
    },
    signalClass(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) return 'signal-row__fill--neutral'
      return number >= 0 ? 'signal-row__fill--positive' : 'signal-row__fill--negative'
    },
    lagText(item) {
      if (!item.best) return '样本不足'
      return `滞后 ${item.best.lag_days} 天 · ${this.formatCorrelation(item.best.correlation)}`
    },
    formatTime(value) {
      return String(value || '').slice(0, 16) || '--'
    },
    envText(record) {
      const temperature = this.formatNumber(record.temperature, 1)
      const humidity = this.formatNumber(record.humidity, 0)
      const pressure = this.formatNumber(record.pressure, 0)
      return `温 ${temperature} · 湿 ${humidity} · 压 ${pressure}`
    }
  }
}
</script>

<style scoped>
.risk-analysis-page {
  min-height: 100vh;
  padding-bottom: 112px;
  color: #111827;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", sans-serif;
  -webkit-tap-highlight-color: transparent;
}

.loading-wrap {
  padding-top: 24px;
}

.glass-card,
.risk-hero-card,
.device-chip,
.metric-card,
.edit-sheet {
  border: 0.5px solid rgba(0, 0, 0, 0.08);
  background: rgba(255, 255, 255, 0.76);
  backdrop-filter: blur(22px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
}

.risk-hero-card {
  padding: 18px;
  border-radius: 30px;
  background:
    linear-gradient(140deg, rgba(255, 255, 255, 0.86), rgba(255, 255, 255, 0.62)),
    rgba(255, 255, 255, 0.76);
}

.risk-hero-card--high {
  background: linear-gradient(140deg, rgba(255, 59, 48, 0.16), rgba(255, 255, 255, 0.78));
}

.risk-hero-card--medium {
  background: linear-gradient(140deg, rgba(255, 149, 0, 0.16), rgba(255, 255, 255, 0.78));
}

.risk-hero-card--low {
  background: linear-gradient(140deg, rgba(52, 199, 89, 0.14), rgba(255, 255, 255, 0.78));
}

.risk-hero-card__top,
.section-header,
.record-card,
.record-card__actions,
.lag-row,
.signal-row {
  display: flex;
  align-items: center;
}

.risk-hero-card__top,
.section-header,
.record-card,
.lag-row,
.signal-row {
  justify-content: space-between;
}

.risk-hero-card__eyebrow,
.risk-hero-card__title,
.risk-hero-card__body,
.section-title,
.section-subtitle,
.metric-card__value,
.metric-card__label,
.insight-card__title,
.insight-card__body,
.record-card__count,
.record-card__time {
  display: block;
}

.risk-hero-card__eyebrow {
  color: #8e8e93;
  font-size: 12px;
  font-weight: 700;
}

.risk-hero-card__title {
  margin-top: 4px;
  color: #111827;
  font-size: 30px;
  font-weight: 750;
  letter-spacing: -0.04em;
}

.risk-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  color: #ffffff;
  border-radius: 50%;
  background: #111827;
  font-size: 22px;
  font-weight: 750;
}

.risk-hero-card__body {
  margin-top: 12px;
  color: #3a3a3c;
  font-size: 14px;
  line-height: 1.45;
}

.risk-meter {
  height: 6px;
  margin-top: 14px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(60, 60, 67, 0.12);
}

.risk-meter__fill {
  height: 100%;
  border-radius: inherit;
}

.risk-meter__fill--low {
  width: 33%;
  background: #34c759;
}

.risk-meter__fill--medium {
  width: 66%;
  background: #ff9500;
}

.risk-meter__fill--high {
  width: 100%;
  background: #ff3b30;
}

.range-selector {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 3px;
  margin-top: 16px;
  padding: 3px;
  border-radius: 999px;
  background: rgba(118, 118, 128, 0.12);
}

.range-selector__button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 34px;
  border-radius: 999px;
  color: #3a3a3c;
  font-size: 13px;
  font-weight: 650;
  line-height: 1;
}

.range-selector__button--active {
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.08);
}

.device-strip {
  width: 100%;
  margin: 14px -16px 0;
  white-space: nowrap;
}

.device-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  margin-left: 16px;
  padding: 0 12px;
  border-radius: 999px;
  color: #8e8e93;
}

.device-chip:last-child {
  margin-right: 16px;
}

.device-chip--active {
  color: #007aff;
  background: rgba(255, 255, 255, 0.94);
}

.device-chip__name,
.device-chip__status {
  font-size: 12px;
  font-weight: 700;
}

.device-chip__status--online {
  color: #34c759;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-top: 14px;
}

.metric-card {
  padding: 12px 7px;
  border-radius: 20px;
  text-align: center;
}

.metric-card__value {
  color: #111827;
  font-size: 22px;
  font-weight: 750;
  letter-spacing: -0.04em;
}

.metric-card__label {
  margin-top: 4px;
  color: #8e8e93;
  font-size: 11px;
  font-weight: 650;
}

.glass-card {
  margin-top: 14px;
  padding: 16px;
  border-radius: 26px;
}

.section-title {
  color: #111827;
  font-size: 16px;
  font-weight: 750;
}

.section-subtitle {
  margin-top: 3px;
  color: #8e8e93;
  font-size: 12px;
  font-weight: 600;
}

.insight-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
  margin-top: 14px;
}

.insight-card {
  margin-top: 0;
}

.insight-card__header {
  display: flex;
  align-items: center;
  gap: 9px;
}

.insight-card__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: #007aff;
  border-radius: 50%;
  background: rgba(0, 122, 255, 0.1);
  font-size: 12px;
  font-weight: 750;
}

.insight-card__title {
  font-size: 15px;
  font-weight: 750;
}

.insight-card__body {
  margin-top: 10px;
  color: #3a3a3c;
  font-size: 13px;
  line-height: 1.45;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.analysis-tag {
  padding: 5px 8px;
  color: #3a3a3c;
  border-radius: 999px;
  background: rgba(118, 118, 128, 0.1);
  font-size: 11px;
  font-weight: 650;
}

.signal-list,
.lag-list,
.record-list {
  margin-top: 12px;
}

.signal-row,
.lag-row {
  min-height: 36px;
  border-top: 0.5px solid rgba(60, 60, 67, 0.1);
}

.signal-row:first-child,
.lag-row:first-child {
  border-top: 0;
}

.signal-row__label,
.lag-row__label {
  width: 48px;
  color: #111827;
  font-size: 13px;
  font-weight: 700;
}

.signal-row__track {
  flex: 1;
  height: 7px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(118, 118, 128, 0.12);
}

.signal-row__fill {
  height: 100%;
  border-radius: inherit;
}

.signal-row__fill--positive {
  background: #34c759;
}

.signal-row__fill--negative {
  background: #ff9500;
}

.signal-row__fill--neutral {
  background: #8e8e93;
}

.signal-row__value,
.lag-row__value {
  min-width: 56px;
  color: #8e8e93;
  font-size: 12px;
  font-weight: 650;
  text-align: right;
}

.record-card {
  gap: 10px;
  min-height: 68px;
  padding: 10px 0;
  border-top: 0.5px solid rgba(60, 60, 67, 0.1);
}

.record-card:first-child {
  border-top: 0;
}

.record-card__count {
  color: #111827;
  font-size: 24px;
  font-weight: 750;
  line-height: 1;
}

.record-card__time {
  margin-top: 5px;
  color: #8e8e93;
  font-size: 11px;
  font-weight: 600;
}

.record-card__meta {
  flex: 1;
  min-width: 0;
  color: #8e8e93;
  font-size: 12px;
  font-weight: 600;
}

.record-card__actions {
  gap: 6px;
}

.record-action,
.export-button,
.close-button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 30px;
  padding: 0 10px;
  color: #007aff;
  border-radius: 999px;
  background: rgba(0, 122, 255, 0.1);
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
}

.record-action--danger {
  color: #ff3b30;
  background: rgba(255, 59, 48, 0.1);
}

.inline-empty {
  padding: 20px 0;
  color: #8e8e93;
  text-align: center;
  font-size: 13px;
  font-weight: 650;
}

.sheet-mask {
  position: fixed;
  z-index: 30;
  inset: 0;
  background: rgba(0, 0, 0, 0.24);
}

.edit-sheet {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: calc(18px + env(safe-area-inset-bottom));
  padding: 10px 16px 18px;
  border-radius: 30px;
}

.sheet-handle {
  width: 38px;
  height: 5px;
  margin: 2px auto 14px;
  border-radius: 999px;
  background: rgba(60, 60, 67, 0.28);
}

.edit-input {
  width: 100%;
  min-height: 52px;
  margin-top: 16px;
  padding: 0 14px;
  border-radius: 18px;
  background: rgba(118, 118, 128, 0.1);
  color: #111827;
  font-size: 18px;
  font-weight: 700;
}

.save-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 48px;
  margin-top: 14px;
  color: #ffffff;
  border-radius: 18px;
  background: #007aff;
  font-size: 15px;
  font-weight: 750;
  line-height: 1;
}

.tap-target:active {
  opacity: 0.68;
}

/* Operations risk decision refresh */
.risk-analysis-page {
  color: var(--am-color-text);
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif;
}

.glass-card,
.risk-hero-card,
.device-chip,
.metric-card,
.edit-sheet {
  border: 1px solid var(--am-color-border);
  background: rgba(255, 255, 255, 0.94);
  box-shadow: var(--am-shadow-card);
  backdrop-filter: none;
}

.risk-hero-card {
  overflow: hidden;
  position: relative;
  padding: 18px;
  color: #ffffff;
  border: 0;
  background: linear-gradient(145deg, var(--am-color-primary), var(--am-color-primary-strong));
  box-shadow: var(--am-shadow-raised);
}

.risk-hero-card::after {
  position: absolute;
  right: -36px;
  top: -44px;
  width: 132px;
  height: 132px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 46% 54% 58% 42%;
  background: rgba(255, 255, 255, 0.08);
  content: '';
}

.risk-hero-card--high {
  background: linear-gradient(145deg, #991b1b, #7f1d1d);
}

.risk-hero-card--medium {
  background: linear-gradient(145deg, #9a4f07, #7c3f07);
}

.risk-hero-card--low {
  background: linear-gradient(145deg, var(--am-color-primary), var(--am-color-primary-strong));
}

.risk-hero-card__top,
.risk-hero-card__body,
.risk-meter,
.range-selector {
  position: relative;
  z-index: 1;
}

.risk-hero-card__eyebrow {
  color: rgba(255, 255, 255, 0.72);
  font-weight: 850;
}

.risk-hero-card__title {
  color: #ffffff;
  font-size: 32px;
  font-weight: 950;
}

.risk-badge {
  width: auto;
  min-width: 54px;
  height: 38px;
  padding: 0 13px;
  border-radius: 999px;
  color: #ffffff;
  background: rgba(255, 255, 255, 0.15);
  font-size: 17px;
  font-weight: 950;
}

.risk-hero-card__body {
  color: rgba(255, 255, 255, 0.76);
  font-size: 14px;
  font-weight: 750;
}

.risk-meter {
  background: rgba(255, 255, 255, 0.2);
}

.range-selector {
  background: rgba(255, 255, 255, 0.14);
}

.range-selector__button {
  color: rgba(255, 255, 255, 0.74);
  font-weight: 850;
}

.range-selector__button--active {
  color: var(--am-color-primary-strong);
  background: rgba(255, 255, 255, 0.94);
  box-shadow: none;
}

.device-strip {
  margin-top: 14px;
}

.device-chip {
  min-height: 44px;
  border-radius: 16px;
  color: var(--am-color-text-subtle);
  background: rgba(255, 255, 255, 0.78);
}

.device-chip--active {
  color: var(--am-color-primary);
  border-color: rgba(15, 118, 110, 0.2);
  background: var(--am-color-primary-soft);
}

.metric-grid {
  gap: 8px;
}

.metric-card {
  border-radius: 18px;
  background: var(--am-color-surface-field);
}

.metric-card__value {
  color: var(--am-color-text);
  font-weight: 950;
}

.metric-card__label {
  color: var(--am-color-text-muted);
  font-weight: 850;
}

.glass-card {
  border-radius: 24px;
}

.section-title {
  color: var(--am-color-text);
  font-size: 18px;
  font-weight: 950;
}

.section-subtitle {
  color: var(--am-color-text-subtle);
  font-size: 13px;
  font-weight: 750;
}

.insight-grid {
  gap: 10px;
}

.insight-card__icon {
  color: var(--am-color-primary);
  border-radius: 12px;
  background: var(--am-color-primary-soft);
}

.insight-card__title {
  color: var(--am-color-text);
  font-weight: 950;
}

.insight-card__body {
  color: var(--am-color-text-subtle);
  line-height: 1.55;
}

.analysis-tag {
  color: var(--am-color-text-subtle);
  background: var(--am-color-surface-soft);
  font-weight: 800;
}

.signal-row,
.lag-row,
.record-card {
  border-top-color: var(--am-color-divider);
}

.signal-row__label,
.lag-row__label,
.record-card__count {
  color: var(--am-color-text);
  font-weight: 950;
}

.signal-row__value,
.lag-row__value,
.record-card__time,
.record-card__meta {
  color: var(--am-color-text-muted);
  font-weight: 750;
}

.record-card {
  min-height: 74px;
}

.record-action,
.export-button,
.close-button {
  min-height: 34px;
  color: var(--am-color-primary);
  background: var(--am-color-primary-soft);
  font-weight: 850;
}

.record-action--danger {
  color: var(--am-color-danger);
  background: var(--am-color-danger-soft);
}

.sheet-mask {
  background: rgba(15, 23, 42, 0.42);
}

.edit-sheet {
  background: rgba(255, 255, 255, 0.98);
}

.edit-input {
  background: var(--am-color-surface-field);
}

.save-button {
  background: linear-gradient(180deg, var(--am-color-primary), var(--am-color-primary-strong));
  box-shadow: var(--am-shadow-button);
}

.tap-target:active {
  opacity: var(--am-press-opacity);
}
</style>
