<template>
  <AppPage :show-tab-bar="false">
    <view class="settings-page">
      <AppHeader
        eyebrow="系统设置"
        title="我的与设备管理"
        description="管理设备账号、位置坐标、模型服务和语言偏好。"
        :show-settings="false"
      >
        <template #action>
          <StatusPill :label="session.demoMode ? '演示只读' : roleText" :tone="session.demoMode ? 'warning' : 'primary'" />
        </template>
      </AppHeader>

      <view class="profile-card">
        <view class="profile-card__avatar"><text>我</text></view>
        <view class="profile-card__body">
          <text class="profile-card__eyebrow">当前账号</text>
          <text class="profile-card__title">{{ profileName }}</text>
          <text class="profile-card__meta">{{ currentUser || '未登录' }} · {{ session.loginTime || '暂无登录时间' }}</text>
        </view>
      </view>

      <view v-if="session.demoMode" class="notice-card notice-card--warning">
        <text class="notice-card__title">演示模式为只读环境</text>
        <text class="notice-card__body">添加设备、删除设备、保存模型配置等写入操作会被后端拦截，不会修改真实配置。</text>
      </view>

      <view v-else-if="!isAdmin" class="notice-card">
        <text class="notice-card__title">普通设备权限</text>
        <text class="notice-card__body">你可以查看全部设备并修改自己的设备密码；添加设备、删除设备和位置配置由管理员处理。</text>
      </view>

      <view class="summary-grid">
        <view class="summary-card">
          <text class="summary-card__value mono-number">{{ devices.length }}</text>
          <text class="summary-card__label">设备总数</text>
        </view>
        <view class="summary-card">
          <text class="summary-card__value mono-number">{{ onlineCount }}</text>
          <text class="summary-card__label">在线设备</text>
        </view>
        <view class="summary-card">
          <text class="summary-card__value">{{ roleText }}</text>
          <text class="summary-card__label">当前权限</text>
        </view>
      </view>

      <view v-if="loading" class="loading-panel">
        <LoadingSkeleton />
      </view>

      <ErrorState
        v-else-if="errorMessage"
        title="设置数据暂时不可用"
        :description="errorMessage"
        @retry="loadSettings"
      />

      <template v-else>
        <view class="section-card">
          <view class="section-head">
            <view>
              <text class="section-head__title">设备管理</text>
              <text class="section-head__subtitle">{{ devicePermissionText }}</text>
            </view>
            <button v-if="isAdmin" class="small-action tap-target" :disabled="saving" @click="openAddSheet">
              添加
            </button>
          </view>

          <view v-if="devices.length" class="device-list">
            <view v-for="device in devices" :key="device.id" class="device-card">
              <view class="device-card__top">
                <view class="device-card__mark" :class="{ 'device-card__mark--online': isDeviceOnline(device) }">
                  <text>{{ isDeviceOnline(device) ? 'ON' : 'OFF' }}</text>
                </view>
                <view class="device-card__copy">
                  <text class="device-card__name">{{ deviceName(device) }}</text>
                  <text class="device-card__id">ID {{ device.id }}</text>
                </view>
                <StatusPill :label="device.status || '未知'" :tone="isDeviceOnline(device) ? 'success' : 'warning'" />
              </view>

              <view class="device-card__meta">
                <view class="meta-item">
                  <text class="meta-item__label">位置</text>
                  <text class="meta-item__value">{{ deviceLocation(device) }}</text>
                </view>
                <view class="meta-item">
                  <text class="meta-item__label">坐标</text>
                  <text class="meta-item__value">{{ coordinateText(device) }}</text>
                </view>
                <view class="meta-item">
                  <text class="meta-item__label">模式</text>
                  <text class="meta-item__value">{{ device.use_manual_coords ? '手动坐标' : '自动解析' }}</text>
                </view>
              </view>

              <view class="device-card__actions">
                <button v-if="canChangePassword(device)" class="device-action tap-target" @click="openPasswordSheet(device)">改密码</button>
                <button v-if="canManageDevices" class="device-action tap-target" @click="openLocationSheet(device)">改位置</button>
                <button v-if="canManageDevices" class="device-action tap-target" @click="openCoordinateSheet(device)">坐标</button>
                <button v-if="canDeleteDevice(device)" class="device-action device-action--danger tap-target" @click="confirmDeleteDevice(device)">删除</button>
                <text v-if="!hasDeviceActions(device)" class="device-card__readonly">只读设备信息</text>
              </view>
            </view>
          </view>

          <EmptyState
            v-else
            mark="设"
            title="暂无设备"
            description="当前账号还没有可查看的监测设备。"
          />
        </view>

        <view class="section-card advanced-card">
          <view class="section-head">
            <view>
              <text class="section-head__title">高级设置</text>
              <text class="section-head__subtitle">模型、语言和数据导出入口</text>
            </view>
          </view>

          <button class="settings-row tap-target" @click="openLlmSheet">
            <view>
              <text class="settings-row__title">LLM 模型配置</text>
              <text class="settings-row__subtitle">{{ llmSummary }}</text>
            </view>
            <text class="settings-row__arrow">设置</text>
          </button>

          <view class="language-row">
            <view>
              <text class="settings-row__title">语言设置</text>
              <text class="settings-row__subtitle">切换后会同步到当前 Flask 会话。</text>
            </view>
            <view class="language-row__actions">
              <button
                v-for="option in languageOptions"
                :key="option.value"
                class="language-button tap-target"
                :class="{ 'language-button--active': currentLanguage === option.value }"
                :disabled="languageSaving === option.value"
                @click="saveLanguage(option.value)"
              >
                {{ option.label }}
              </button>
            </view>
          </view>

          <button class="settings-row tap-target" @click="openExportCenter">
            <view>
              <text class="settings-row__title">导出中心</text>
              <text class="settings-row__subtitle">导出 CSV、ZIP、图表图片与发布检查。</text>
            </view>
            <text class="settings-row__arrow">进入</text>
          </button>
        </view>

        <view class="bottom-actions">
          <AppButton label="返回总览" variant="secondary" @click="goHome" />
          <AppButton label="退出登录" variant="danger" @click="confirmLogout" />
        </view>
      </template>

      <view v-if="activeSheet" class="sheet-mask" @click="closeSheet">
        <view class="settings-sheet" @click.stop>
          <view class="sheet-handle" />
          <view class="sheet-head">
            <view>
              <text class="sheet-head__title">{{ sheetTitle }}</text>
              <text class="sheet-head__subtitle">{{ sheetSubtitle }}</text>
            </view>
            <button class="sheet-close tap-target" :disabled="saving" @click="closeSheet">关闭</button>
          </view>

          <view v-if="sheetError" class="sheet-error">
            <text>{{ sheetError }}</text>
          </view>

          <view v-if="activeSheet === 'add'" class="form-stack">
            <view class="form-field">
              <text class="form-label">设备 ID</text>
              <input v-model="addDraft.device_id" class="form-input" type="text" placeholder="例如 000004" />
            </view>
            <view class="form-field">
              <text class="form-label">初始密码</text>
              <input v-model="addDraft.device_password" class="form-input" type="password" placeholder="请输入设备密码" />
            </view>
            <view class="form-field">
              <text class="form-label">设备名称</text>
              <input v-model="addDraft.device_name" class="form-input" type="text" placeholder="监测设备名称，可选" />
            </view>
            <view class="form-field">
              <text class="form-label">安装位置</text>
              <input v-model="addDraft.device_location" class="form-input" type="text" placeholder="例如 田间监测点 A" />
            </view>
            <button class="sheet-save tap-target" :disabled="saving" @click="saveAddDevice">{{ saving ? '正在保存...' : '添加设备' }}</button>
          </view>

          <view v-else-if="activeSheet === 'password'" class="form-stack">
            <view class="sheet-device-name">{{ passwordDraft.deviceName }}</view>
            <view class="form-field">
              <text class="form-label">新密码</text>
              <input v-model="passwordDraft.password" class="form-input" type="password" placeholder="请输入新密码" />
            </view>
            <view class="form-field">
              <text class="form-label">确认密码</text>
              <input v-model="passwordDraft.confirm" class="form-input" type="password" placeholder="再次输入新密码" />
            </view>
            <button class="sheet-save tap-target" :disabled="saving" @click="savePassword">{{ saving ? '正在保存...' : '保存密码' }}</button>
          </view>

          <view v-else-if="activeSheet === 'location'" class="form-stack">
            <view class="sheet-device-name">{{ locationDraft.deviceName }}</view>
            <view class="form-field">
              <text class="form-label">设备位置</text>
              <input v-model="locationDraft.location" class="form-input" type="text" placeholder="请输入新的设备位置" />
            </view>
            <button class="sheet-save tap-target" :disabled="saving" @click="saveLocation">{{ saving ? '正在保存...' : '保存位置' }}</button>
          </view>

          <view v-else-if="activeSheet === 'coordinate'" class="form-stack">
            <view class="sheet-device-name">{{ coordinateDraft.deviceName }}</view>
            <button class="toggle-row tap-target" :class="{ 'toggle-row--active': coordinateDraft.useManual }" @click="coordinateDraft.useManual = !coordinateDraft.useManual">
              <text>启用手动坐标</text>
              <text>{{ coordinateDraft.useManual ? '已启用' : '自动解析' }}</text>
            </button>
            <template v-if="coordinateDraft.useManual">
              <view class="form-field">
                <text class="form-label">纬度</text>
                <input v-model="coordinateDraft.latitude" class="form-input" type="digit" placeholder="-90 到 90" />
              </view>
              <view class="form-field">
                <text class="form-label">经度</text>
                <input v-model="coordinateDraft.longitude" class="form-input" type="digit" placeholder="-180 到 180" />
              </view>
            </template>
            <button class="sheet-save tap-target" :disabled="saving" @click="saveCoordinates">{{ saving ? '正在保存...' : '保存坐标' }}</button>
          </view>

          <view v-else-if="activeSheet === 'llm'" class="form-stack">
            <view class="form-field">
              <text class="form-label">模型服务地址</text>
              <input v-model="llmDraft.base_url" class="form-input" type="text" placeholder="https://api.deepseek.com/v1" />
            </view>
            <view class="form-field">
              <text class="form-label">模型名称</text>
              <input v-model="llmDraft.model_name" class="form-input" type="text" placeholder="deepseek-chat" />
            </view>
            <button class="sheet-save tap-target" :disabled="saving" @click="saveLlmConfig">{{ saving ? '正在保存...' : '保存模型配置' }}</button>
          </view>
        </view>
      </view>
    </view>
  </AppPage>
</template>

<script>
import AppButton from '@/components/AppButton.vue'
import AppHeader from '@/components/AppHeader.vue'
import AppPage from '@/components/AppPage.vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorState from '@/components/ErrorState.vue'
import LoadingSkeleton from '@/components/LoadingSkeleton.vue'
import StatusPill from '@/components/StatusPill.vue'
import { logoutMobile } from '@/src/api/auth.js'
import { saveDeviceCoordinates } from '@/src/api/map.js'
import {
  addSettingsDevice,
  deleteSettingsDevice,
  getLlmConfig,
  getSettingsDevices,
  updateLanguage,
  updateLlmConfig,
  updateSettingsDeviceLocation,
  updateSettingsDevicePassword
} from '@/src/api/settings.js'
import { clearSession, restoreSession } from '@/src/auth/session.js'

const LANGUAGE_STORAGE_KEY = 'ant_monitor_mobile_language'

export default {
  components: {
    AppButton,
    AppHeader,
    AppPage,
    EmptyState,
    ErrorState,
    LoadingSkeleton,
    StatusPill
  },
  data() {
    return {
      session: restoreSession(),
      currentUser: '',
      isAdmin: false,
      devices: [],
      loading: true,
      saving: false,
      errorMessage: '',
      activeSheet: '',
      sheetError: '',
      currentLanguage: uni.getStorageSync(LANGUAGE_STORAGE_KEY) || 'zh',
      languageSaving: '',
      languageOptions: [
        { value: 'zh', label: '中文' },
        { value: 'en', label: 'English' }
      ],
      addDraft: {
        device_id: '',
        device_password: '',
        device_name: '',
        device_location: ''
      },
      passwordDraft: {
        deviceId: '',
        deviceName: '',
        password: '',
        confirm: ''
      },
      locationDraft: {
        deviceId: '',
        deviceName: '',
        location: ''
      },
      coordinateDraft: {
        deviceId: '',
        deviceName: '',
        latitude: '',
        longitude: '',
        useManual: true
      },
      llmConfig: {
        base_url: '',
        model_name: ''
      },
      llmDraft: {
        base_url: '',
        model_name: ''
      }
    }
  },
  computed: {
    profileName() {
      return this.session.deviceName || this.currentDevice?.name || this.currentUser || '未登录'
    },
    currentDevice() {
      return this.devices.find((device) => device.id === this.currentUser) || null
    },
    roleText() {
      return this.isAdmin ? '管理员' : '普通设备'
    },
    onlineCount() {
      return this.devices.filter((device) => this.isDeviceOnline(device)).length
    },
    canManageDevices() {
      return this.isAdmin && !this.session.demoMode
    },
    devicePermissionText() {
      if (this.session.demoMode) return '演示模式可查看设备，写入操作不会落库'
      return this.isAdmin ? '管理员可添加设备、调整位置和手动坐标' : '普通设备可查看列表并修改自己的密码'
    },
    llmSummary() {
      const model = this.llmConfig.model_name || '未加载模型'
      const baseUrl = this.llmConfig.base_url || '未配置服务地址'
      return `${model} · ${baseUrl}`
    },
    sheetTitle() {
      if (this.activeSheet === 'add') return '添加设备'
      if (this.activeSheet === 'password') return '修改设备密码'
      if (this.activeSheet === 'location') return '修改设备位置'
      if (this.activeSheet === 'coordinate') return '手动坐标'
      if (this.activeSheet === 'llm') return 'LLM 模型配置'
      return '设置'
    },
    sheetSubtitle() {
      if (this.activeSheet === 'add') return '设备 ID 和初始密码必填。'
      if (this.activeSheet === 'password') return '密码会保存到 Flask 后端设备配置。'
      if (this.activeSheet === 'location') return '位置用于设备列表和地图解析。'
      if (this.activeSheet === 'coordinate') return '手动坐标会优先用于地图展示。'
      if (this.activeSheet === 'llm') return '用于首页 AI 工作台和智能分析调用。'
      return ''
    }
  },
  mounted() {
    this.loadSettings()
    this.loadLlmConfig()
  },
  onShow() {
    this.session = restoreSession()
  },
  methods: {
    async loadSettings() {
      this.loading = true
      this.errorMessage = ''
      this.session = restoreSession()
      try {
        const response = await getSettingsDevices()
        if (!response?.success) throw new Error(response?.message || '设备列表加载失败')
        this.devices = Array.isArray(response.devices) ? response.devices : []
        this.isAdmin = Boolean(response.is_admin ?? this.session.isAdmin)
        this.currentUser = response.current_user || this.session.username
      } catch (error) {
        this.errorMessage = error?.message || '设备列表加载失败'
      } finally {
        this.loading = false
      }
    },
    async loadLlmConfig() {
      try {
        const response = await getLlmConfig()
        if (!response?.success) throw new Error(response?.message || '模型配置加载失败')
        this.llmConfig = {
          base_url: response.base_url || '',
          model_name: response.model_name || ''
        }
        this.llmDraft = { ...this.llmConfig }
      } catch (error) {
        this.llmConfig = {
          base_url: '',
          model_name: ''
        }
      }
    },
    goHome() {
      uni.reLaunch({ url: '/pages/home/index' })
    },
    openExportCenter() {
      uni.reLaunch({ url: '/pages/export/index' })
    },
    openAddSheet() {
      if (!this.canManageDevices) {
        this.showMessage(this.session.demoMode ? '演示模式禁止添加设备' : '只有管理员可以添加设备')
        return
      }
      this.addDraft = {
        device_id: '',
        device_password: '',
        device_name: '',
        device_location: ''
      }
      this.openSheet('add')
    },
    openPasswordSheet(device) {
      this.passwordDraft = {
        deviceId: device.id,
        deviceName: this.deviceName(device),
        password: '',
        confirm: ''
      }
      this.openSheet('password')
    },
    openLocationSheet(device) {
      if (!this.canManageDevices) {
        this.showMessage('只有管理员可以修改设备位置')
        return
      }
      this.locationDraft = {
        deviceId: device.id,
        deviceName: this.deviceName(device),
        location: device.location || ''
      }
      this.openSheet('location')
    },
    openCoordinateSheet(device) {
      if (!this.canManageDevices) {
        this.showMessage('只有管理员可以修改设备坐标')
        return
      }
      this.coordinateDraft = {
        deviceId: device.id,
        deviceName: this.deviceName(device),
        latitude: String(device.manual_latitude ?? ''),
        longitude: String(device.manual_longitude ?? ''),
        useManual: Boolean(device.use_manual_coords)
      }
      this.openSheet('coordinate')
    },
    openLlmSheet() {
      this.llmDraft = { ...this.llmConfig }
      this.openSheet('llm')
    },
    openSheet(name) {
      this.activeSheet = name
      this.sheetError = ''
    },
    closeSheet() {
      if (this.saving) return
      this.activeSheet = ''
      this.sheetError = ''
    },
    async saveAddDevice() {
      if (!this.addDraft.device_id.trim() || !this.addDraft.device_password.trim()) {
        this.sheetError = '设备 ID 和密码不能为空'
        return
      }
      await this.runSheetSave(async () => {
        const response = await addSettingsDevice({
          device_id: this.addDraft.device_id.trim(),
          device_password: this.addDraft.device_password.trim(),
          device_name: this.addDraft.device_name.trim(),
          device_location: this.addDraft.device_location.trim()
        })
        this.assertSuccess(response, '设备添加失败')
        this.showMessage(response.message || '设备添加成功')
        this.closeSheet()
        await this.loadSettings()
      })
    },
    async savePassword() {
      const password = this.passwordDraft.password.trim()
      if (!password) {
        this.sheetError = '新密码不能为空'
        return
      }
      if (password !== this.passwordDraft.confirm.trim()) {
        this.sheetError = '两次输入的密码不一致'
        return
      }
      await this.runSheetSave(async () => {
        const response = await updateSettingsDevicePassword(this.passwordDraft.deviceId, password)
        this.assertSuccess(response, '密码修改失败')
        this.showMessage(response.message || '密码修改成功')
        this.closeSheet()
      })
    },
    async saveLocation() {
      await this.runSheetSave(async () => {
        const response = await updateSettingsDeviceLocation(this.locationDraft.deviceId, this.locationDraft.location.trim())
        this.assertSuccess(response, '位置修改失败')
        this.showMessage(response.message || '位置修改成功')
        this.closeSheet()
        await this.loadSettings()
      })
    },
    async saveCoordinates() {
      const payload = {
        device_id: this.coordinateDraft.deviceId,
        use_manual: this.coordinateDraft.useManual
      }

      if (this.coordinateDraft.useManual) {
        const latitude = Number(String(this.coordinateDraft.latitude || '').trim())
        const longitude = Number(String(this.coordinateDraft.longitude || '').trim())
        if (!this.isValidCoordinate(latitude, longitude)) {
          this.sheetError = '经纬度格式不正确'
          return
        }
        payload.latitude = latitude
        payload.longitude = longitude
      } else {
        payload.latitude = null
        payload.longitude = null
      }

      await this.runSheetSave(async () => {
        const response = await saveDeviceCoordinates(payload)
        this.assertSuccess(response, '坐标保存失败')
        this.showMessage(response.message || '坐标已保存')
        this.closeSheet()
        await this.loadSettings()
      })
    },
    async saveLlmConfig() {
      if (!this.llmDraft.base_url.trim()) {
        this.sheetError = '模型服务地址不能为空'
        return
      }
      if (!this.llmDraft.model_name.trim()) {
        this.sheetError = '模型名称不能为空'
        return
      }
      await this.runSheetSave(async () => {
        const response = await updateLlmConfig({
          base_url: this.llmDraft.base_url.trim(),
          model_name: this.llmDraft.model_name.trim()
        })
        this.assertSuccess(response, '模型配置保存失败')
        this.llmConfig = {
          base_url: response.base_url || this.llmDraft.base_url.trim(),
          model_name: response.model_name || this.llmDraft.model_name.trim()
        }
        this.llmDraft = { ...this.llmConfig }
        this.showMessage(response.message || '模型配置已保存')
        this.closeSheet()
      })
    },
    async saveLanguage(lang) {
      if (this.languageSaving) return
      this.languageSaving = lang
      try {
        const response = await updateLanguage(lang)
        this.assertSuccess(response, '语言设置失败')
        this.currentLanguage = response.lang || lang
        uni.setStorageSync(LANGUAGE_STORAGE_KEY, this.currentLanguage)
        this.showMessage(this.currentLanguage === 'en' ? 'Language updated' : '语言已切换')
      } catch (error) {
        this.showMessage(error?.message || '语言设置失败')
      } finally {
        this.languageSaving = ''
      }
    },
    confirmDeleteDevice(device) {
      uni.showModal({
        title: '确认删除设备',
        content: `删除 ${this.deviceName(device)} 后，该设备将无法继续登录。`,
        confirmText: '删除',
        confirmColor: '#ef4444',
        success: ({ confirm }) => {
          if (confirm) this.deleteDevice(device)
        }
      })
    },
    async deleteDevice(device) {
      if (!this.canDeleteDevice(device)) return
      this.saving = true
      try {
        const response = await deleteSettingsDevice(device.id)
        this.assertSuccess(response, '设备删除失败')
        this.showMessage(response.message || '设备已删除')
        await this.loadSettings()
      } catch (error) {
        this.showMessage(error?.message || '设备删除失败')
      } finally {
        this.saving = false
      }
    },
    confirmLogout() {
      uni.showModal({
        title: '退出登录',
        content: '确认退出当前设备账号？',
        confirmText: '退出',
        confirmColor: '#ef4444',
        success: ({ confirm }) => {
          if (confirm) this.handleLogout()
        }
      })
    },
    async handleLogout() {
      try {
        await logoutMobile()
      } catch (error) {
        // Local session state is authoritative for the mobile shell after logout.
      }
      clearSession()
      uni.reLaunch({ url: '/pages/login/index' })
    },
    async runSheetSave(task) {
      if (this.saving) return
      this.saving = true
      this.sheetError = ''
      try {
        await task()
      } catch (error) {
        this.sheetError = error?.message || '保存失败'
      } finally {
        this.saving = false
      }
    },
    assertSuccess(response, fallback) {
      if (!response?.success) throw new Error(response?.message || fallback)
    },
    canChangePassword(device) {
      if (!device?.id || this.session.demoMode) return false
      if (this.isAdmin) return device.id !== '000001'
      return device.id === this.currentUser
    },
    canDeleteDevice(device) {
      return this.canManageDevices && device?.id && device.id !== '000001'
    },
    hasDeviceActions(device) {
      return this.canChangePassword(device) || this.canManageDevices || this.canDeleteDevice(device)
    },
    isDeviceOnline(device) {
      return Boolean(device?.is_online) || device?.status === '在线'
    },
    deviceName(device) {
      return device?.name || `监测设备${device?.id || ''}`
    },
    deviceLocation(device) {
      return device?.location || '未设置位置'
    },
    coordinateText(device) {
      const latitude = device?.manual_latitude
      const longitude = device?.manual_longitude
      if (this.isValidCoordinate(latitude, longitude)) {
        return `${Number(latitude).toFixed(4)}, ${Number(longitude).toFixed(4)}`
      }
      return '未设置手动坐标'
    },
    isValidCoordinate(latitude, longitude) {
      const lat = Number(latitude)
      const lon = Number(longitude)
      return Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180
    },
    showMessage(message) {
      uni.showToast({ title: String(message || '操作完成').slice(0, 28), icon: 'none' })
    }
  }
}
</script>

<style scoped>
.settings-page {
  padding-bottom: calc(32px + env(safe-area-inset-bottom));
}

.profile-card,
.notice-card,
.summary-card,
.section-card,
.loading-panel {
  border: 1px solid var(--am-color-border);
  background: rgba(255, 255, 255, 0.9);
  box-shadow: var(--am-shadow-card);
}

.profile-card {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 14px;
  padding: 20px;
  border-radius: 28px;
}

.profile-card__avatar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  color: var(--am-color-primary);
  border: 1px solid rgba(37, 99, 235, 0.1);
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.08);
}

.profile-card__avatar text {
  font-size: 18px;
  font-weight: 900;
}

.profile-card__body {
  min-width: 0;
}

.profile-card__eyebrow,
.profile-card__title,
.profile-card__meta,
.notice-card__title,
.notice-card__body,
.summary-card__value,
.summary-card__label,
.section-head__title,
.section-head__subtitle,
.device-card__name,
.device-card__id,
.meta-item__label,
.meta-item__value,
.settings-row__title,
.settings-row__subtitle,
.sheet-head__title,
.sheet-head__subtitle,
.form-label {
  display: block;
}

.profile-card__eyebrow {
  color: var(--am-color-text-muted);
  font-size: 12px;
  font-weight: 800;
}

.profile-card__title {
  overflow: hidden;
  margin-top: 3px;
  color: var(--am-color-text);
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 24px;
  font-weight: 900;
  line-height: 1.18;
}

.profile-card__meta {
  margin-top: 6px;
  color: var(--am-color-text-subtle);
  font-size: 13px;
  line-height: 1.45;
}

.notice-card {
  margin-bottom: 14px;
  padding: 16px;
  border-color: rgba(37, 99, 235, 0.12);
  border-radius: 22px;
  background: var(--am-color-primary-soft);
}

.notice-card--warning {
  border-color: rgba(249, 115, 22, 0.14);
  background: var(--am-color-warning-soft);
}

.notice-card__title {
  color: var(--am-color-text);
  font-size: 14px;
  font-weight: 900;
}

.notice-card__body {
  margin-top: 6px;
  color: var(--am-color-text-subtle);
  font-size: 13px;
  line-height: 1.55;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 14px;
}

.summary-card {
  min-height: 78px;
  padding: 14px 12px;
  border-radius: 20px;
}

.summary-card__value {
  overflow: hidden;
  color: var(--am-color-text);
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 21px;
  font-weight: 900;
  line-height: 1.1;
}

.summary-card__label {
  margin-top: 8px;
  color: var(--am-color-text-muted);
  font-size: 12px;
  font-weight: 760;
}

.loading-panel,
.section-card {
  margin-bottom: 16px;
  padding: 18px;
  border-radius: 26px;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.section-head__title {
  color: var(--am-color-text);
  font-size: 18px;
  font-weight: 900;
  line-height: 1.2;
}

.section-head__subtitle {
  max-width: 230px;
  margin-top: 5px;
  color: var(--am-color-text-subtle);
  font-size: 12px;
  line-height: 1.45;
}

.small-action {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 58px;
  height: 36px;
  min-height: 36px;
  color: #ffffff;
  border-radius: 999px;
  background: var(--am-color-primary);
  font-size: 13px;
  font-weight: 850;
  line-height: 1;
}

.small-action[disabled] {
  opacity: 0.45;
}

.device-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.device-card {
  padding: 16px;
  border: 1px solid rgba(17, 24, 39, 0.06);
  border-radius: 22px;
  background: rgba(248, 250, 252, 0.86);
}

.device-card__top {
  display: flex;
  align-items: center;
  gap: 12px;
}

.device-card__mark {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  color: var(--am-color-warning);
  border-radius: 15px;
  background: var(--am-color-warning-soft);
  font-size: 10px;
  font-weight: 900;
}

.device-card__mark--online {
  color: var(--am-color-success);
  background: var(--am-color-success-soft);
}

.device-card__copy {
  flex: 1;
  min-width: 0;
}

.device-card__name {
  overflow: hidden;
  color: var(--am-color-text);
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 16px;
  font-weight: 900;
}

.device-card__id {
  margin-top: 3px;
  color: var(--am-color-text-muted);
  font-size: 12px;
  font-weight: 760;
}

.device-card__meta {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 14px;
}

.meta-item {
  min-height: 66px;
  padding: 10px;
  border-radius: 16px;
  background: #ffffff;
}

.meta-item__label {
  color: var(--am-color-text-muted);
  font-size: 11px;
  font-weight: 760;
}

.meta-item__value {
  overflow: hidden;
  margin-top: 6px;
  color: var(--am-color-text);
  text-overflow: ellipsis;
  font-size: 12px;
  font-weight: 800;
  line-height: 1.35;
}

.device-card__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
}

.device-action {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 34px;
  padding: 0 12px;
  color: var(--am-color-primary);
  border-radius: 999px;
  background: var(--am-color-primary-soft);
  font-size: 12px;
  font-weight: 850;
  line-height: 1;
}

.device-action--danger {
  color: var(--am-color-danger);
  background: var(--am-color-danger-soft);
}

.device-card__readonly {
  color: var(--am-color-text-muted);
  font-size: 12px;
  font-weight: 760;
}

.advanced-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.settings-row,
.language-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  min-height: 68px;
  padding: 14px;
  border-radius: 20px;
  background: var(--am-color-surface-soft);
  text-align: left;
}

.settings-row__title {
  color: var(--am-color-text);
  font-size: 15px;
  font-weight: 900;
}

.settings-row__subtitle {
  overflow: hidden;
  max-width: 230px;
  margin-top: 4px;
  color: var(--am-color-text-subtle);
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  line-height: 1.4;
}

.settings-row__arrow {
  flex: 0 0 auto;
  color: var(--am-color-primary);
  font-size: 13px;
  font-weight: 900;
}

.language-row {
  align-items: flex-start;
}

.language-row__actions {
  display: flex;
  flex: 0 0 auto;
  gap: 6px;
  padding: 3px;
  border-radius: 999px;
  background: rgba(17, 24, 39, 0.05);
}

.language-button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 54px;
  height: 30px;
  min-height: 30px;
  color: var(--am-color-text-muted);
  border-radius: 999px;
  font-size: 12px;
  font-weight: 850;
  line-height: 1;
}

.language-button--active {
  color: var(--am-color-text);
  background: #ffffff;
  box-shadow: inset 0 0 0 1px rgba(17, 24, 39, 0.06);
}

.bottom-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 18px;
}

.sheet-mask {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: flex-end;
  background: rgba(15, 23, 42, 0.34);
}

.settings-sheet {
  width: 100%;
  max-height: 88vh;
  overflow-y: auto;
  padding: 10px 18px calc(20px + env(safe-area-inset-bottom));
  border-radius: 30px 30px 0 0;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 -18px 44px rgba(15, 23, 42, 0.16);
}

.sheet-handle {
  width: 42px;
  height: 5px;
  margin: 0 auto 18px;
  border-radius: 999px;
  background: rgba(17, 24, 39, 0.14);
}

.sheet-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.sheet-head__title {
  color: var(--am-color-text);
  font-size: 20px;
  font-weight: 950;
  line-height: 1.2;
}

.sheet-head__subtitle {
  margin-top: 5px;
  color: var(--am-color-text-subtle);
  font-size: 13px;
  line-height: 1.45;
}

.sheet-close {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 54px;
  height: 34px;
  min-height: 34px;
  color: var(--am-color-text-subtle);
  border-radius: 999px;
  background: var(--am-color-surface-soft);
  font-size: 13px;
  font-weight: 850;
  line-height: 1;
}

.sheet-error {
  margin-bottom: 12px;
  padding: 12px;
  color: var(--am-color-danger);
  border-radius: 16px;
  background: var(--am-color-danger-soft);
  font-size: 13px;
  font-weight: 800;
  line-height: 1.45;
}

.form-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.sheet-device-name {
  padding: 12px 14px;
  color: var(--am-color-text-subtle);
  border-radius: 16px;
  background: var(--am-color-surface-soft);
  font-size: 13px;
  font-weight: 850;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-label {
  color: var(--am-color-text-subtle);
  font-size: 13px;
  font-weight: 850;
}

.form-input {
  width: 100%;
  height: 52px;
  padding: 0 15px;
  color: var(--am-color-text);
  border-radius: 16px;
  background: var(--am-color-surface-soft);
  font-size: 15px;
  font-weight: 700;
}

.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 52px;
  padding: 0 15px;
  color: var(--am-color-text-subtle);
  border-radius: 16px;
  background: var(--am-color-surface-soft);
  font-size: 14px;
  font-weight: 850;
  line-height: 1;
}

.toggle-row--active {
  color: var(--am-color-primary);
  background: var(--am-color-primary-soft);
}

.sheet-save {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 52px;
  margin-top: 4px;
  color: #ffffff;
  border-radius: 17px;
  background: var(--am-color-primary);
  box-shadow: var(--am-shadow-button);
  font-size: 15px;
  font-weight: 900;
  line-height: 1;
}

.sheet-save[disabled],
.sheet-close[disabled] {
  opacity: 0.55;
}

/* Settings utility refresh */
.profile-card,
.notice-card,
.summary-card,
.section-card,
.loading-panel {
  border-color: var(--am-color-border);
  background: rgba(255, 255, 255, 0.94);
}

.profile-card {
  border-radius: var(--am-radius-xl);
}

.profile-card__avatar {
  color: #ffffff;
  border: 0;
  border-radius: 18px;
  background: linear-gradient(180deg, var(--am-color-primary), var(--am-color-primary-strong));
  box-shadow: var(--am-shadow-button);
}

.profile-card__eyebrow,
.summary-card__label,
.meta-item__label,
.settings-row__subtitle,
.section-head__subtitle {
  font-weight: 850;
}

.summary-card,
.meta-item,
.settings-row,
.language-row,
.form-input,
.sheet-device-name,
.toggle-row {
  background: var(--am-color-surface-field);
}

.section-card {
  padding: 16px;
  border-radius: var(--am-radius-xl);
}

.section-head__title {
  font-size: 19px;
  font-weight: 950;
}

.small-action,
.sheet-save {
  background: linear-gradient(180deg, var(--am-color-primary), var(--am-color-primary-strong));
  box-shadow: var(--am-shadow-button);
}

.device-card {
  border-color: var(--am-color-border);
  background: var(--am-color-surface-field);
}

.device-card__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.device-action {
  width: 100%;
  min-height: 40px;
  border-radius: 14px;
}

.advanced-card {
  gap: 0;
  padding: 8px;
}

.advanced-card .section-head {
  padding: 10px 10px 0;
}

.settings-row,
.language-row {
  min-height: 64px;
  border-radius: 16px;
  background: transparent;
}

.settings-row + .language-row,
.language-row + .settings-row,
.settings-row + .settings-row {
  border-top: 1px solid var(--am-color-divider);
}

.language-row__actions {
  background: var(--am-color-surface-soft);
}

.language-button--active {
  color: #ffffff;
  background: var(--am-color-primary);
}

.settings-sheet {
  background: rgba(255, 255, 255, 0.98);
}

.sheet-mask {
  background: rgba(15, 23, 42, 0.44);
}

.bottom-actions .app-button,
.bottom-actions button {
  min-width: 0;
}

@media (max-width: 340px) {
  .summary-grid,
  .device-card__meta,
  .device-card__actions,
  .bottom-actions {
    grid-template-columns: 1fr;
  }
}
</style>
