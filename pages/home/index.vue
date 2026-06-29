<template>
  <AppPage active-tab="home">
    <view class="ai-workbench">
      <view v-if="loading" class="workbench-loading">
        <LoadingSkeleton />
      </view>

      <ErrorState
        v-else-if="errorMessage"
        title="实时总览暂时不可用"
        :description="errorMessage"
        @retry="loadOverview"
      />

      <template v-else>
        <view class="home-hero">
          <view class="home-hero__copy">
            <text class="home-hero__eyebrow">实时监测总览</text>
            <text class="home-hero__title">现场状态</text>
            <text class="home-hero__subtitle">{{ heroSubtitle }}</text>
          </view>
          <button class="profile-button tap-target" aria-label="打开用户设置" @click="openSettings">
            <text class="profile-button__dot" />
            <text class="profile-button__text">我</text>
          </button>
        </view>

        <view class="ops-hero-card" :class="`ops-hero-card--${riskTone}`">
          <view class="ops-hero-card__top">
            <view>
              <text class="ops-hero-card__label">当前设备</text>
              <text class="ops-hero-card__title">{{ currentDevice.name || selectedDeviceId || '未选择设备' }}</text>
            </view>
            <view class="ops-hero-card__status">
              <text class="ops-hero-card__status-dot" :class="{ 'ops-hero-card__status-dot--online': currentDevice.isOnline }" />
              <text>{{ currentDevice.status || (currentDevice.isOnline ? '在线' : '离线') }}</text>
            </view>
          </view>
          <view class="ops-hero-card__risk">
            <text class="ops-hero-card__risk-value">{{ risk.label || '平稳' }}</text>
            <text class="ops-hero-card__risk-copy">{{ risk.description || '当前未见异常' }}</text>
          </view>
          <view class="ops-hero-card__metrics">
            <view class="ops-hero-card__metric">
              <text>温度</text>
              <text class="mono-number">{{ formatMetric(metrics.temperature, '°C') }}</text>
            </view>
            <view class="ops-hero-card__metric">
              <text>湿度</text>
              <text class="mono-number">{{ formatMetric(metrics.humidity, '%') }}</text>
            </view>
            <view class="ops-hero-card__metric">
              <text>诱集</text>
              <text class="mono-number">{{ formatMetric(metrics.antCount, '只') }}</text>
            </view>
          </view>
        </view>

        <view class="floating-monitor">
          <scroll-view class="device-strip" scroll-x :show-scrollbar="false">
            <button
              v-for="device in devices"
              :key="device.device_id"
              class="device-chip tap-target"
              :class="{ 'device-chip--active': device.device_id === selectedDeviceId }"
              @click="switchDevice(device.device_id)"
            >
              <text class="device-chip__name">{{ device.name }}</text>
              <text class="device-chip__status" :class="{ 'device-chip__status--online': device.is_online }">
                {{ device.status || (device.is_online ? '在线' : '离线') }}
              </text>
            </button>
          </scroll-view>

          <view class="monitor-summary">
            <button
              v-for="card in compactCards"
              :key="card.key"
              class="summary-chip tap-target"
              :class="[`summary-chip--${card.tone}`]"
              @click="handleContextCard(card)"
            >
              <text class="summary-chip__label">{{ card.label }}</text>
              <text class="summary-chip__value mono-number">{{ card.value }}</text>
            </button>
          </view>
        </view>

        <view class="chart-grid">
          <view class="chart-card">
            <view class="chart-card__header">
              <view>
                <text class="chart-card__title">诱集发生趋势</text>
                <text class="chart-card__meta">{{ activeRange }}视图 · {{ currentDevice.name || selectedDeviceId }}</text>
              </view>
              <view class="range-tabs">
                <button
                  v-for="option in rangeOptions"
                  :key="option"
                  class="range-tab tap-target"
                  :class="{ 'range-tab--active': activeRange === option }"
                  @click="activeRange = option"
                >
                  {{ option }}
                </button>
              </view>
            </view>
            <WorkbenchLineChart
              v-if="antChartValues.length"
              canvas-id="antTrendCanvas"
              :values="antChartValues"
              :labels="antChartLabels"
              color="#f97316"
              fill-color="rgba(249, 115, 22, 0.22)"
              unit=""
              start-at-zero
              :height="168"
            />
            <EmptyState
              v-else
              mark="—"
              title="暂无诱集趋势"
              description="当前设备还没有足够的识别记录。"
            />
          </view>

          <view class="chart-card">
            <view class="chart-card__header">
              <text class="chart-card__title">温湿度波动分析</text>
              <text class="chart-card__meta">{{ envChartSummary }}</text>
            </view>
            <WorkbenchLineChart
              v-if="envChartValues.length"
              canvas-id="envTrendCanvas"
              :values="envChartValues"
              :labels="envChartLabels"
              color="#2563eb"
              fill-color="rgba(37, 99, 235, 0.18)"
              unit=""
              :height="168"
            />
            <EmptyState
              v-else
              mark="—"
              title="暂无环境趋势"
              description="当前设备还没有足够的环境记录。"
            />
          </view>
        </view>

        <view class="assistant-message">
          <view class="assistant-avatar">
            <text>AI</text>
          </view>
          <view class="assistant-copy">
            <text class="assistant-text">
              智能分析建议已关联
              <text class="assistant-strong">{{ selectedDeviceId || currentDevice.id || '当前' }}</text>
              的最新环境、诱集和风险数据。
            </text>
            <text class="assistant-hint">
              可询问：“结合温湿度和最近诱集，判断今晚风险”。
            </text>
          </view>
        </view>

        <view class="inline-chat">
          <view v-if="!activeMessages.length" class="suggestions">
            <button
              v-for="suggestion in suggestions"
              :key="suggestion"
              class="suggestion-chip tap-target"
              @click="sendSuggestion(suggestion)"
            >
              <text>{{ suggestion }}</text>
            </button>
          </view>

          <view
            v-for="message in activeMessages"
            :key="message.id"
            class="message-row"
            :class="`message-row--${message.role}`"
          >
            <view v-if="message.role !== 'user'" class="message-avatar"><text>AI</text></view>
            <view class="message-bubble" :class="`message-bubble--${message.role}`">
              <text class="message-text">{{ message.content }}</text>
              <view v-if="message.attachments && message.attachments.length" class="attachment-list">
                <view v-for="attachment in message.attachments" :key="attachment.url || attachment.filename" class="attachment-pill">
                  <text>{{ attachment.original_filename || attachment.displayName || attachment.filename || '图片附件' }}</text>
                </view>
              </view>
              <button v-if="message.status === 'failed'" class="retry-button tap-target" @click="retryMessage(message)">重试</button>
            </view>
          </view>

          <view v-if="thinking" class="message-row message-row--assistant">
            <view class="message-avatar"><text>AI</text></view>
            <view class="message-bubble message-bubble--assistant thinking-bubble">
              <text>{{ thinkingText }}</text>
              <view class="thinking-dots"><text>.</text><text>.</text><text>.</text></view>
            </view>
          </view>
        </view>
      </template>

      <view class="composer-wrapper">
        <view v-if="pendingRemoteControl" class="remote-card">
          <text class="remote-card__title">等待确认远程操作</text>
          <text class="remote-card__body">{{ pendingRemoteControl.label }} · 设备 {{ pendingRemoteControl.device_id }}</text>
          <view class="remote-card__actions">
            <button class="remote-card__button remote-card__button--secondary tap-target" @click="cancelPendingRemote">取消</button>
            <button class="remote-card__button tap-target" @click="confirmPendingRemote">确认执行</button>
          </view>
        </view>
        <view v-if="pendingAttachment" class="attachment-preview">
          <text>{{ pendingAttachment.displayName || pendingAttachment.original_filename || '待发送图片' }}</text>
          <button class="attachment-preview__remove tap-target" @click="pendingAttachment = null">移除</button>
        </view>
        <view class="pill-composer">
          <button class="composer-icon tap-target" aria-label="上传现场照片" :disabled="sending || uploading" @click="chooseImage">+</button>
          <button
            class="composer-icon tap-target"
            :class="{ 'composer-icon--active': useLiterature }"
            aria-label="开启 AI 文献辅助"
            :disabled="sending"
            @click="useLiterature = !useLiterature"
          >AI</button>
          <input
            v-model="draft"
            class="chat-input"
            :disabled="sending"
            placeholder="输入指令，或询问数据关联性分析..."
            confirm-type="send"
            @confirm="sendCurrentDraft"
          />
          <button class="send-button tap-target" aria-label="发送" :disabled="sending || uploading" @click="sendCurrentDraft">^</button>
        </view>
      </view>
    </view>
  </AppPage>
</template>

<script>
import { getHomeOverview } from '@/src/api/home.js'
import { cancelRemoteControl, confirmRemoteControl, sendChatMessage, uploadChatImage } from '@/src/api/chat.js'
import { getSession, restoreSession } from '@/src/auth/session.js'
import AppPage from '@/components/AppPage.vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorState from '@/components/ErrorState.vue'
import LoadingSkeleton from '@/components/LoadingSkeleton.vue'
import WorkbenchLineChart from '@/components/WorkbenchLineChart.vue'

const emptyOverview = {
  selectedDeviceId: '',
  devices: [],
  currentDevice: {},
  risk: {
    level: 'low',
    label: '平稳',
    description: '当前未见异常',
    updatedAt: ''
  },
  metrics: {},
  trend: {
    label: '诱集发生趋势',
    values: [],
    labels: []
  },
  environmentTrend: {
    label: '温湿度波动分析',
    temperature: [],
    humidity: [],
    labels: []
  },
  demoMode: false
}

const CHAT_STORAGE_KEY = 'ant_monitor_mobile_inline_chat_sessions'

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

function createChatSession(index = 1) {
  return {
    id: createId('session'),
    title: `对话 ${index}`,
    messages: []
  }
}

export default {
  components: {
    AppPage,
    EmptyState,
    ErrorState,
    LoadingSkeleton,
    WorkbenchLineChart
  },
  data() {
    const firstChatSession = createChatSession()
    return {
      loading: true,
      errorMessage: '',
      selectedDeviceId: '',
      activeRange: '年',
      rangeOptions: ['天', '周', '月', '年'],
      overview: { ...emptyOverview },
      session: getSession(),
      chatSessions: [firstChatSession],
      activeChatSessionId: firstChatSession.id,
      draft: '',
      useLiterature: true,
      sending: false,
      uploading: false,
      pendingAttachment: null,
      pendingRemoteControl: null,
      thinking: false,
      thinkingText: '正在理解问题',
      suggestions: [
        '帮我分析当前设备风险',
        '结合温湿度判断今晚诱集风险',
        '最近小火蚁数量变化说明什么？',
        '打开树莓派电源'
      ]
    }
  },
  computed: {
    currentDevice() {
      return this.overview.currentDevice || {}
    },
    devices() {
      return this.overview.devices || []
    },
    risk() {
      return this.overview.risk || emptyOverview.risk
    },
    riskTone() {
      if (this.risk.level === 'high') return 'danger'
      if (this.risk.level === 'medium') return 'warning'
      return 'success'
    },
    metrics() {
      return this.overview.metrics || {}
    },
    heroSubtitle() {
      const deviceName = this.currentDevice.name || this.selectedDeviceId || '当前设备'
      const time = this.metrics.lastUpdate ? ` · ${this.metrics.lastUpdate}` : ''
      return `${deviceName}${time}`
    },
    sessionChips() {
      return this.chatSessions.map((item) => ({
        key: item.id,
        title: item.title,
        active: item.id === this.activeChatSessionId
      }))
    },
    activeChatSession() {
      return this.chatSessions.find((item) => item.id === this.activeChatSessionId) || this.chatSessions[0]
    },
    activeMessages() {
      return this.activeChatSession?.messages || []
    },
    contextCards() {
      const onlineTone = this.currentDevice.isOnline ? 'online' : 'offline'
      const riskTone = this.risk.level === 'high' ? 'danger' : (this.risk.level === 'medium' ? 'warning' : 'success')
      return [
        {
          key: 'status',
          label: '在线状态',
          value: this.currentDevice.status || '未知',
          sub: this.currentDevice.name || '监测设备',
          tone: onlineTone,
          dot: true
        },
        {
          key: 'environment',
          label: '实时微环境',
          value: this.formatMetric(this.metrics.temperature, '°C'),
          sub: `湿度 ${this.formatMetric(this.metrics.humidity, '%')}`,
          tone: 'primary',
          dot: false
        },
        {
          key: 'trap',
          label: '实时诱集',
          value: this.formatMetric(this.metrics.antCount, '只'),
          sub: '最新捕获',
          tone: 'warning',
          dot: false
        },
        {
          key: 'risk',
          label: '风险判定',
          value: this.risk.label || '平稳',
          sub: this.risk.description || '当前未见异常',
          tone: riskTone,
          dot: true
        }
      ]
    },
    compactCards() {
      const riskTone = this.risk.level === 'high' ? 'danger' : (this.risk.level === 'medium' ? 'warning' : 'success')
      return [
        {
          key: 'status',
          label: '状态',
          value: this.currentDevice.status || '未知',
          tone: this.currentDevice.isOnline ? 'success' : 'muted'
        },
        {
          key: 'environment',
          label: '温度',
          value: this.formatMetric(this.metrics.temperature, '°C'),
          tone: 'primary'
        },
        {
          key: 'trap',
          label: '诱集',
          value: this.formatMetric(this.metrics.antCount, '只'),
          tone: 'warning'
        },
        {
          key: 'risk',
          label: '风险',
          value: this.risk.label || '平稳',
          tone: riskTone
        }
      ]
    },
    antChartValues() {
      return this.filteredChartValues(this.overview.trend?.values || [])
    },
    antChartLabels() {
      return this.filteredChartLabels(this.overview.trend?.labels || [], this.overview.trend?.values || [])
    },
    envChartValues() {
      return this.filteredChartValues(this.overview.environmentTrend?.temperature || [])
    },
    envChartLabels() {
      return this.filteredChartLabels(this.overview.environmentTrend?.labels || [], this.overview.environmentTrend?.temperature || [])
    },
    envChartSummary() {
      const humidity = this.latestValue(this.overview.environmentTrend?.humidity)
      return humidity === null ? this.activeRange : `湿度 ${humidity}%`
    }
  },
  mounted() {
    this.session = restoreSession()
    this.restoreChatSessions()
    this.loadOverview()
  },
  onPullDownRefresh() {
    this.loadOverview().finally(() => uni.stopPullDownRefresh())
  },
  methods: {
    async loadOverview() {
      this.loading = true
      this.errorMessage = ''
      try {
        const response = await getHomeOverview(this.selectedDeviceId)
        this.overview = {
          ...emptyOverview,
          ...response,
          trend: {
            ...emptyOverview.trend,
            ...(response.trend || {})
          },
          environmentTrend: {
            ...emptyOverview.environmentTrend,
            ...(response.environmentTrend || {})
          }
        }
        this.selectedDeviceId = response.selectedDeviceId || this.selectedDeviceId
      } catch (error) {
        if (error.statusCode === 401) {
          uni.reLaunch({ url: '/pages/login/index' })
          return
        }
        this.errorMessage = error.message || '请检查网络后重试。'
      } finally {
        this.loading = false
      }
    },
    switchDevice(deviceId) {
      if (!deviceId || deviceId === this.selectedDeviceId) return
      this.selectedDeviceId = deviceId
      this.loadOverview()
    },
    formatMetric(value, unit) {
      if (value === null || value === undefined || value === '') return '--'
      return `${value}${unit}`
    },
    latestValue(values) {
      const list = (values || []).filter((value) => value !== null && value !== undefined && value !== '')
      if (!list.length) return null
      return list[list.length - 1]
    },
    activeRangeLimit() {
      return {
        天: 8,
        周: 10,
        月: 12,
        年: 18
      }[this.activeRange] || 12
    },
    filteredChartValues(values) {
      return (values || []).slice(-this.activeRangeLimit())
    },
    filteredChartLabels(labels, values) {
      const limit = this.activeRangeLimit()
      const offset = Math.max(0, (values || []).length - limit)
      return (labels || []).slice(offset)
    },
    restoreChatSessions() {
      const cached = uni.getStorageSync(CHAT_STORAGE_KEY)
      if (cached && Array.isArray(cached.sessions) && cached.sessions.length) {
        this.chatSessions = cached.sessions
        this.activeChatSessionId = cached.activeSessionId || cached.sessions[0].id
      }
    },
    persistChatSessions() {
      uni.setStorageSync(CHAT_STORAGE_KEY, {
        sessions: this.chatSessions,
        activeSessionId: this.activeChatSessionId
      })
    },
    updateActiveChatSession(updater) {
      const index = this.chatSessions.findIndex((item) => item.id === this.activeChatSessionId)
      if (index < 0) return
      const next = { ...this.chatSessions[index] }
      updater(next)
      this.chatSessions.splice(index, 1, next)
      this.persistChatSessions()
    },
    newChatSession() {
      const session = createChatSession(this.chatSessions.length + 1)
      this.chatSessions.push(session)
      this.activeChatSessionId = session.id
      this.pendingRemoteControl = null
      this.persistChatSessions()
    },
    deleteChatSession(sessionId) {
      if (this.chatSessions.length <= 1) return
      const index = this.chatSessions.findIndex((item) => item.id === sessionId)
      if (index < 0) return
      this.chatSessions.splice(index, 1)
      if (this.activeChatSessionId === sessionId) {
        this.activeChatSessionId = this.chatSessions[Math.max(0, index - 1)].id
      }
      this.pendingRemoteControl = null
      this.persistChatSessions()
    },
    handleSessionChip(chip) {
      this.activeChatSessionId = chip.key
      this.pendingRemoteControl = null
      this.persistChatSessions()
    },
    handleContextCard(card) {
      if (card.key === 'risk') {
        uni.reLaunch({ url: '/pages/risk/index' })
        return
      }
      if (card.key === 'status') this.loadOverview()
    },
    openSettings() {
      uni.reLaunch({ url: '/pages/me/index' })
    },
    sendSuggestion(text) {
      this.draft = text
      this.sendCurrentDraft()
    },
    async chooseImage() {
      if (this.sending || this.uploading) return
      try {
        const result = await new Promise((resolve, reject) => {
          uni.chooseImage({ count: 1, sizeType: ['compressed'], sourceType: ['album', 'camera'], success: resolve, fail: reject })
        })
        const filePath = result.tempFilePaths?.[0]
        if (!filePath) return
        this.uploading = true
        this.pendingAttachment = await uploadChatImage(filePath, filePath.split('/').pop())
      } catch (error) {
        if (error.errMsg && error.errMsg.includes('cancel')) return
        uni.showToast({ title: error.message || '图片选择失败', icon: 'none' })
      } finally {
        this.uploading = false
      }
    },
    async sendCurrentDraft() {
      const content = this.draft.trim()
      if ((!content && !this.pendingAttachment) || this.sending) return
      const attachments = this.pendingAttachment ? [this.pendingAttachment] : []
      const userMessage = {
        id: createId('msg'),
        role: 'user',
        content: content || '[图片查询请求]',
        attachments,
        createdAt: Date.now(),
        status: 'sent'
      }
      this.updateActiveChatSession((session) => {
        session.messages = [...(session.messages || []), userMessage]
        if ((session.messages || []).length === 1) session.title = userMessage.content.slice(0, 12)
      })
      this.draft = ''
      this.pendingAttachment = null
      await this.dispatchMessage(userMessage)
    },
    async retryMessage(message) {
      this.updateActiveChatSession((session) => {
        session.messages = (session.messages || []).map((item) => item.id === message.id ? { ...item, status: 'sent' } : item)
      })
      await this.dispatchMessage({ ...message, status: 'sent' })
    },
    async dispatchMessage(userMessage) {
      this.sending = true
      this.thinking = true
      this.thinkingText = '正在整理上下文'
      try {
        const response = await sendChatMessage({
          new_message: userMessage.content,
          active_device_id: this.selectedDeviceId || this.currentDevice.id || this.session.username,
          attachments: userMessage.attachments || [],
          history: this.activeMessages
            .filter((item) => item.id !== userMessage.id && item.status !== 'failed')
            .slice(-12)
            .map((item) => ({ role: item.role === 'assistant' ? 'assistant' : item.role, content: item.content })),
          use_literature: this.useLiterature
        })
        if (!response.success) throw new Error(response.message || 'AI 回复失败')
        if (response.active_device_id) this.selectedDeviceId = response.active_device_id
        this.pendingRemoteControl = response.pending_remote_control || null
        this.updateActiveChatSession((session) => {
          session.messages = [...(session.messages || []), {
            id: createId('msg'),
            role: 'assistant',
            content: response.response || '已完成分析。',
            attachments: response.attachments || [],
            createdAt: Date.now(),
            status: 'sent'
          }]
        })
      } catch (error) {
        this.updateActiveChatSession((session) => {
          session.messages = (session.messages || []).map((item) => item.id === userMessage.id ? { ...item, status: 'failed' } : item)
          session.messages = [...(session.messages || []), {
            id: createId('msg'),
            role: 'assistant',
            content: error.message || 'AI 服务暂时不可用，请稍后重试。',
            attachments: [],
            createdAt: Date.now(),
            status: 'sent'
          }]
        })
      } finally {
        this.thinking = false
        this.sending = false
      }
    },
    async confirmPendingRemote() {
      if (!this.pendingRemoteControl) return
      const action = this.pendingRemoteControl
      this.pendingRemoteControl = null
      try {
        const response = await confirmRemoteControl(action.action_id)
        this.appendAssistantMessage(response.message || '远程控制命令已发送。')
      } catch (error) {
        this.appendAssistantMessage(error.message || '远程控制确认失败。')
      }
    },
    async cancelPendingRemote() {
      if (!this.pendingRemoteControl) return
      const action = this.pendingRemoteControl
      this.pendingRemoteControl = null
      try {
        const response = await cancelRemoteControl(action.action_id)
        this.appendAssistantMessage(response.message || '已取消远程控制操作。')
      } catch (error) {
        this.appendAssistantMessage(error.message || '远程控制取消失败。')
      }
    },
    appendAssistantMessage(content) {
      this.updateActiveChatSession((session) => {
        session.messages = [...(session.messages || []), {
          id: createId('msg'),
          role: 'assistant',
          content,
          attachments: [],
          createdAt: Date.now(),
          status: 'sent'
        }]
      })
    }
  }
}
</script>

<style scoped>
.ai-workbench {
  min-height: 100vh;
  padding-bottom: calc(var(--am-tab-height) + 132px + env(safe-area-inset-bottom));
}

.workbench-loading {
  padding-top: 24px;
}

.home-hero,
.bento-value-row,
.chart-card__header,
.pill-composer {
  display: flex;
  align-items: center;
}

.home-hero {
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;
}

.home-hero__copy {
  min-width: 0;
}

.home-hero__eyebrow,
.home-hero__title,
.home-hero__subtitle {
  display: block;
}

.home-hero__eyebrow {
  color: var(--am-color-primary);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.home-hero__title {
  margin-top: 4px;
  color: var(--am-color-text);
  font-size: 31px;
  font-weight: 950;
  letter-spacing: -0.03em;
  line-height: 1.08;
}

.home-hero__subtitle {
  overflow: hidden;
  max-width: 260px;
  margin-top: 8px;
  color: var(--am-color-text-subtle);
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 700;
}

.profile-button {
  position: relative;
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  color: var(--am-color-primary);
  border: 1px solid var(--am-color-border);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: var(--am-shadow-card);
}

.ops-hero-card {
  overflow: hidden;
  position: relative;
  margin-bottom: 14px;
  padding: 18px;
  color: #ffffff;
  border-radius: 28px;
  background: linear-gradient(145deg, #0f766e, #115e59);
  box-shadow: var(--am-shadow-raised);
}

.ops-hero-card::after {
  position: absolute;
  right: -42px;
  top: -54px;
  width: 150px;
  height: 150px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 44% 56% 50% 50%;
  background: rgba(255, 255, 255, 0.08);
  content: '';
}

.ops-hero-card--warning {
  background: linear-gradient(145deg, #9a4f07, #7c3f07);
}

.ops-hero-card--danger {
  background: linear-gradient(145deg, #991b1b, #7f1d1d);
}

.ops-hero-card__top,
.ops-hero-card__status,
.ops-hero-card__metrics,
.ops-hero-card__metric {
  display: flex;
  align-items: center;
}

.ops-hero-card__top {
  position: relative;
  z-index: 1;
  justify-content: space-between;
  gap: 12px;
}

.ops-hero-card__label,
.ops-hero-card__title,
.ops-hero-card__risk-value,
.ops-hero-card__risk-copy,
.ops-hero-card__metric text {
  display: block;
}

.ops-hero-card__label {
  color: rgba(255, 255, 255, 0.72);
  font-size: 12px;
  font-weight: 850;
}

.ops-hero-card__title {
  margin-top: 4px;
  font-size: 22px;
  font-weight: 950;
  line-height: 1.18;
}

.ops-hero-card__status {
  justify-content: center;
  gap: 7px;
  min-height: 34px;
  padding: 0 11px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  font-size: 12px;
  font-weight: 850;
}

.ops-hero-card__status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.5);
}

.ops-hero-card__status-dot--online {
  background: #86efac;
}

.ops-hero-card__risk {
  position: relative;
  z-index: 1;
  margin-top: 24px;
}

.ops-hero-card__risk-value {
  font-size: 34px;
  font-weight: 950;
  letter-spacing: -0.03em;
  line-height: 1;
}

.ops-hero-card__risk-copy {
  margin-top: 8px;
  color: rgba(255, 255, 255, 0.74);
  font-size: 13px;
  font-weight: 750;
  line-height: 1.45;
}

.ops-hero-card__metrics {
  position: relative;
  z-index: 1;
  gap: 8px;
  margin-top: 18px;
}

.ops-hero-card__metric {
  flex: 1;
  min-height: 58px;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.12);
}

.ops-hero-card__metric text:first-child {
  color: rgba(255, 255, 255, 0.66);
  font-size: 11px;
  font-weight: 800;
}

.ops-hero-card__metric text:last-child {
  font-size: 15px;
  font-weight: 950;
}

.profile-button__dot {
  position: absolute;
  right: 5px;
  top: 5px;
  width: 9px;
  height: 9px;
  border: 2px solid #ffffff;
  border-radius: 50%;
  background: var(--am-color-success);
}

.profile-button__text {
  font-size: 16px;
  font-weight: 800;
  line-height: 1;
}

.range-tabs {
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border: 1px solid rgba(17, 24, 39, 0.06);
  border-radius: 999px;
  background: rgba(17, 24, 39, 0.035);
}

.range-tab {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 24px;
  min-height: 24px;
  padding: 0 8px;
  color: var(--am-color-text-muted);
  border-radius: 999px;
  font-size: 11px;
  font-weight: 750;
  line-height: 1;
}

.range-tab--active {
  color: var(--am-color-text);
  background: rgba(255, 255, 255, 0.96);
  box-shadow: inset 0 0 0 1px rgba(17, 24, 39, 0.04);
}

.floating-monitor {
  position: sticky;
  top: 0;
  z-index: 8;
  margin: 0 -8px 16px;
  padding: 10px 8px 12px;
  border: 1px solid var(--am-color-border);
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.9);
  box-shadow: var(--am-shadow-card);
  backdrop-filter: blur(18px);
}

.device-strip {
  width: 100%;
  white-space: nowrap;
}

.device-chip {
  display: inline-flex;
  flex-direction: column;
  min-width: 116px;
  margin-right: 8px;
  padding: 10px 12px;
  color: var(--am-color-text-subtle);
  border: 1px solid rgba(17, 24, 39, 0.06);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.74);
  text-align: left;
}

.device-chip--active {
  color: var(--am-color-text);
  border-color: rgba(15, 118, 110, 0.2);
  background: var(--am-color-primary-soft);
}

.device-chip__name,
.device-chip__status,
.bento-label,
.bento-value,
.bento-sub,
.chart-card__title,
.chart-card__meta,
.assistant-text,
.assistant-hint {
  display: block;
}

.device-chip__name {
  font-size: 12px;
  font-weight: 850;
}

.device-chip__status {
  margin-top: 3px;
  color: var(--am-color-text-muted);
  font-size: 11px;
  font-weight: 800;
}

.device-chip__status--online {
  color: var(--am-color-success);
}

.monitor-summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-top: 10px;
}

.summary-chip {
  min-width: 0;
  min-height: 62px;
  padding: 10px 8px;
  border-radius: 18px;
  background: rgba(248, 250, 252, 0.9);
  text-align: left;
}

.summary-chip__label,
.summary-chip__value {
  display: block;
}

.summary-chip__label {
  color: var(--am-color-text-muted);
  font-size: 11px;
  font-weight: 800;
}

.summary-chip__value {
  overflow: hidden;
  margin-top: 5px;
  color: var(--am-color-text);
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 15px;
  font-weight: 900;
}

.summary-chip--primary .summary-chip__value {
  color: var(--am-color-primary);
}

.summary-chip--success .summary-chip__value {
  color: var(--am-color-success);
}

.summary-chip--warning .summary-chip__value {
  color: var(--am-color-warning);
}

.summary-chip--danger .summary-chip__value {
  color: var(--am-color-danger);
}

.summary-chip--muted .summary-chip__value {
  color: var(--am-color-text-muted);
}

.context-bento {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.bento-card {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 128px;
  padding: 18px;
  border: 1px solid rgba(17, 24, 39, 0.04);
  border-radius: 26px;
  background: #ffffff;
  box-shadow: var(--am-shadow-card);
  text-align: left;
}

.bento-label {
  color: var(--am-color-text-subtle);
  font-size: 13px;
  font-weight: 850;
}

.bento-value-row {
  gap: 8px;
  margin-top: 18px;
}

.bento-value {
  color: var(--am-color-text);
  font-size: 28px;
  font-weight: 900;
  line-height: 1;
}

.bento-sub {
  margin-top: 12px;
  color: var(--am-color-text-muted);
  font-size: 13px;
  font-weight: 750;
  line-height: 1.35;
}

.status-dot {
  flex: 0 0 auto;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: var(--am-color-text-muted);
}

.status-dot--online,
.status-dot--success {
  background: var(--am-color-success);
}

.status-dot--offline {
  background: #9ca3af;
}

.status-dot--warning {
  background: var(--am-color-warning);
}

.status-dot--danger {
  background: var(--am-color-danger);
}

.bento-card--risk.bento-card--warning .bento-value,
.bento-card--trap .bento-value {
  color: var(--am-color-warning);
}

.bento-card--risk.bento-card--danger .bento-value {
  color: var(--am-color-danger);
}

.chart-grid {
  display: grid;
  gap: 16px;
}

.chart-card {
  padding: 20px 20px 16px;
  border: 1px solid var(--am-color-border);
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: var(--am-shadow-card);
}

.chart-card__header {
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;
}

.chart-card__title {
  color: var(--am-color-text-subtle);
  font-size: 15px;
  font-weight: 850;
}

.chart-card__meta {
  margin-top: 4px;
  color: var(--am-color-text-muted);
  font-size: 12px;
  font-weight: 800;
}

.assistant-message {
  display: flex;
  gap: 12px;
  margin-top: 18px;
  padding: 16px;
  border: 1px solid var(--am-color-border);
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.76);
}

.assistant-avatar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 15px;
  background: var(--am-color-accent);
}

.assistant-avatar text {
  color: #ffffff;
  font-size: 15px;
  font-weight: 900;
}

.assistant-copy {
  flex: 1;
  min-width: 0;
}

.assistant-text,
.assistant-hint {
  color: var(--am-color-text);
  font-size: 15px;
  line-height: 1.58;
}

.assistant-hint {
  margin-top: 6px;
  color: var(--am-color-text-subtle);
  font-size: 14px;
}

.assistant-strong {
  display: inline;
  font-weight: 900;
}

.inline-chat {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 12px;
  padding-bottom: calc(var(--am-tab-height) + 118px + env(safe-area-inset-bottom));
}

.suggestions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.suggestion-chip {
  padding: 12px 14px;
  color: var(--am-color-text);
  border: 1px solid var(--am-color-border);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.9);
  font-size: 13px;
  font-weight: 800;
}

.message-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.message-row--user {
  justify-content: flex-end;
}

.message-avatar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  color: #ffffff;
  border-radius: 12px;
  background: var(--am-color-primary);
  font-size: 12px;
  font-weight: 900;
}

.message-bubble {
  max-width: 82%;
  padding: 14px 16px;
  border-radius: 22px;
}

.message-bubble--assistant {
  color: var(--am-color-text);
  background: rgba(255, 255, 255, 0.94);
  box-shadow: var(--am-shadow-card);
}

.message-bubble--user {
  color: #ffffff;
  background: var(--am-color-primary-strong);
  box-shadow: var(--am-shadow-button);
}

.message-text {
  display: block;
  white-space: pre-wrap;
  font-size: 15px;
  line-height: 1.68;
}

.retry-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-top: 10px;
  color: var(--am-color-danger);
  font-size: 13px;
  font-weight: 850;
  line-height: 1;
}

.attachment-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.attachment-pill,
.attachment-preview {
  padding: 8px 10px;
  border-radius: 14px;
  color: var(--am-color-text-subtle);
  background: rgba(17, 24, 39, 0.06);
  font-size: 12px;
  font-weight: 750;
}

.thinking-bubble {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--am-color-text-subtle);
}

.thinking-dots text {
  animation: thinking 1.2s infinite both;
}

.thinking-dots text:nth-child(2) {
  animation-delay: 0.15s;
}

.thinking-dots text:nth-child(3) {
  animation-delay: 0.3s;
}

.composer-wrapper {
  position: fixed;
  right: 14px;
  bottom: calc(var(--am-tab-height) + env(safe-area-inset-bottom) + 14px);
  left: 14px;
  z-index: 18;
  pointer-events: none;
}

.remote-card {
  pointer-events: auto;
  margin-bottom: 8px;
  padding: 16px;
  border: 1px solid rgba(249, 115, 22, 0.22);
  border-radius: 22px;
  background: #fff7ed;
  box-shadow: var(--am-shadow-card);
}

.remote-card__title,
.remote-card__body {
  display: block;
}

.remote-card__title {
  color: var(--am-color-warning);
  font-size: 15px;
  font-weight: 900;
}

.remote-card__body {
  margin-top: 6px;
  color: var(--am-color-text-subtle);
  font-size: 13px;
}

.remote-card__actions {
  display: flex;
  gap: 10px;
  margin-top: 14px;
}

.remote-card__button {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  height: 42px;
  color: #ffffff;
  border-radius: 16px;
  background: var(--am-color-warning);
  font-size: 14px;
  font-weight: 850;
  line-height: 1;
}

.remote-card__button--secondary {
  color: var(--am-color-text-subtle);
  background: rgba(255, 255, 255, 0.82);
}

.attachment-preview {
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: var(--am-shadow-card);
}

.attachment-preview__remove {
  color: var(--am-color-danger);
  font-size: 12px;
  font-weight: 850;
}

.pill-composer {
  pointer-events: auto;
  gap: 8px;
  min-height: 60px;
  padding: 8px 10px;
  border: 1px solid var(--am-color-border);
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: var(--am-shadow-raised);
  backdrop-filter: blur(18px);
}

.composer-icon,
.send-button {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 999px;
  color: var(--am-color-text-muted);
  font-size: 15px;
  font-weight: 900;
}

.composer-icon--active {
  color: var(--am-color-primary);
  background: var(--am-color-primary-soft);
}

.chat-input {
  flex: 1;
  min-width: 0;
  height: 42px;
  color: var(--am-color-text);
  font-size: 15px;
}

.send-button {
  color: #ffffff;
  background: var(--am-color-primary-strong);
  box-shadow: var(--am-shadow-button);
  font-size: 24px;
  line-height: 1;
}

.composer-icon[disabled],
.send-button[disabled] {
  opacity: 0.5;
}

@keyframes thinking {
  0%, 80%, 100% { opacity: 0.2; transform: translateY(0); }
  40% { opacity: 1; transform: translateY(-2px); }
}

@media (min-width: 720px) {
  .ai-workbench {
    max-width: 760px;
    margin: 0 auto;
  }

  .context-bento {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .chart-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .composer-wrapper {
    right: calc((100vw - 760px) / 2 + 14px);
    left: calc((100vw - 760px) / 2 + 14px);
  }
}

@media (max-width: 340px) {
  .monitor-summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .chart-card__header {
    flex-direction: column;
  }

  .range-tabs {
    width: 100%;
    justify-content: space-between;
  }
}
</style>
