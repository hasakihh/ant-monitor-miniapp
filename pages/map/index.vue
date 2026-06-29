<template>
  <AppPage active-tab="map" full-bleed>
    <view class="risk-map-page">
      <view class="map-stage">
        <map
          v-if="mapAvailable"
          id="riskTencentMap"
          class="risk-map"
          provider="tencent"
          :latitude="mapCenter.latitude"
          :longitude="mapCenter.longitude"
          :scale="mapScale"
          :markers="visibleMarkers"
          :circles="visibleHeatCircles"
          :show-location="showUserLocation"
          @markertap="handleMarkerTap"
        />
        <view v-else class="map-fallback">
          <view class="map-fallback-grid" />
          <view class="map-fallback-points">
            <view
              v-for="device in locatedDevices"
              :key="device.device_id"
              class="map-fallback-point"
              :class="{ 'map-fallback-point--offline': !device.location_is_online }"
            />
          </view>
          <view class="map-fallback-message">
            <text class="map-fallback-message__title">地图暂未加载</text>
            <text class="map-fallback-message__body">当前先展示点位和风险数据，地图服务恢复后会显示真实底图。</text>
          </view>
        </view>
      </view>

      <view class="top-overlay">
        <view class="top-pill">
          <view class="segmented-control">
            <button
              v-for="option in riskRanges"
              :key="option.key"
              class="segment-button tap-target"
              :class="{ 'segment-button--active': riskRange === option.key }"
              @click="switchRiskRange(option.key)"
            >
              {{ option.label }}
            </button>
          </view>

          <view class="layer-divider" />

          <view class="layer-icons">
            <button
              class="layer-icon tap-target"
              :class="{ 'layer-icon--active': layers.devices }"
              aria-label="切换设备图层"
              @click="toggleLayer('devices')"
            >
              <view class="layer-icon__glyph layer-icon__glyph--pin" />
            </button>
            <button
              class="layer-icon tap-target"
              :class="{ 'layer-icon--active': layers.heatmap }"
              aria-label="切换热力图层"
              @click="toggleLayer('heatmap')"
            >
              <view class="layer-icon__glyph layer-icon__glyph--heat" />
            </button>
            <button
              class="layer-icon tap-target"
              :class="{ 'layer-icon--active': layers.grids }"
              aria-label="切换风险图层"
              @click="toggleLayer('grids')"
            >
              <view class="layer-icon__glyph layer-icon__glyph--grid" />
            </button>
          </view>
        </view>
      </view>

      <view v-if="errorMessage" class="map-error-card">
        <text>{{ errorMessage }}</text>
        <button class="map-error-button tap-target" @click="loadMapData">重试</button>
      </view>

      <view v-if="selectedDevice" class="selected-device-card">
        <view>
          <text class="selected-device-card__title">{{ selectedDevice.name }}</text>
          <text class="selected-device-card__body">{{ selectedDevice.location }} · {{ selectedDevice.location_status || '未知' }}</text>
        </view>
        <button class="selected-device-card__action tap-target" @click="openCoordinateSheet(selectedDevice)">编辑</button>
      </view>

      <view v-if="devices.length" class="device-side-panel">
        <view class="device-side-panel__header">
          <text class="device-side-panel__title">设备</text>
          <text class="device-side-panel__count">{{ locatedDevices.length }}/{{ devices.length }}</text>
        </view>
        <scroll-view class="device-side-list" scroll-y :show-scrollbar="false">
          <button v-for="device in devices" :key="device.device_id" class="device-side-item tap-target" @click="focusDevice(device)">
            <text class="device-side-item__dot" :class="{ 'device-side-item__dot--offline': !device.location_is_online }" />
            <view class="device-side-item__copy">
              <text class="device-side-item__name">{{ device.name }}</text>
              <text class="device-side-item__coord">{{ coordinateText(device) }}</text>
            </view>
          </button>
        </scroll-view>
      </view>

      <view class="map-bottom-sheet">
        <view class="sheet-handle" />

        <view class="summary-grid">
          <view class="summary-card">
            <text class="summary-card__value">{{ riskSummary.total_detections || 0 }}</text>
            <text class="summary-card__label">检测</text>
          </view>
          <view class="summary-card">
            <text class="summary-card__value">{{ riskSummary.positive_points || 0 }}</text>
            <text class="summary-card__label">阳性</text>
          </view>
          <view class="summary-card">
            <text class="summary-card__value summary-card__value--danger">{{ riskSummary.high_risk_areas || 0 }}</text>
            <text class="summary-card__label">高风险</text>
          </view>
        </view>

        <view class="sheet-section">
          <view class="section-header">
            <text class="section-title">预警列表</text>
            <text class="section-count">{{ warnings.length }} 个区域</text>
          </view>

          <scroll-view v-if="warnings.length" class="warning-scroll" scroll-y :show-scrollbar="false">
            <button
              v-for="warning in warnings"
              :key="warning.grid_id"
              class="warning-row tap-target"
              @click="focusWarning(warning)"
            >
              <view class="warning-row__icon">
                <view class="warning-row__icon-mark" />
              </view>
              <view class="warning-row__copy">
                <text class="warning-row__title">{{ warning.warning || warning.grid_id }}</text>
                <text class="warning-row__meta">{{ riskLevelText(warning.risk_level) }} · {{ warning.positive_count || 0 }} 个阳性点</text>
              </view>
              <text class="warning-row__status">关注</text>
            </button>
          </scroll-view>
          <view v-else class="empty-warning">
            <text class="empty-warning__title">暂无预警区域</text>
            <text class="empty-warning__body">当前范围内没有需要优先复查的高风险网格。</text>
          </view>
        </view>
      </view>

      <view v-if="showCoordinateSheet" class="coordinate-mask" @click="closeCoordinateSheet">
        <view class="coordinate-sheet" @click.stop>
          <view class="sheet-handle" />
          <view class="coordinate-sheet__header">
            <text class="coordinate-sheet__title">编辑设备坐标</text>
            <button class="coordinate-sheet__close tap-target" @click="closeCoordinateSheet">关闭</button>
          </view>
          <text class="coordinate-sheet__device">{{ coordinateDraft.name || coordinateDraft.device_id }}</text>
          <view class="coordinate-fields">
            <view class="coordinate-field">
              <text class="coordinate-field__label">纬度</text>
              <input v-model="coordinateDraft.latitude" class="coordinate-input" type="text" placeholder="23.129122" />
            </view>
            <view class="coordinate-field">
              <text class="coordinate-field__label">经度</text>
              <input v-model="coordinateDraft.longitude" class="coordinate-input" type="text" placeholder="113.264385" />
            </view>
          </view>
          <view class="sheet-actions">
            <button class="sheet-button sheet-button--secondary tap-target" @click="closeCoordinateSheet">取消</button>
            <button class="sheet-button tap-target" :disabled="savingCoordinates" @click="saveCoordinates">保存坐标</button>
          </view>
        </view>
      </view>
    </view>
  </AppPage>
</template>

<script>
import { getMapDeviceLocations, getMapRiskLayer, saveDeviceCoordinates } from '@/src/api/map.js'
import AppPage from '@/components/AppPage.vue'
import deviceMarkerIcon from '@/static/map/device-marker.svg'
import occurrenceMarkerIcon from '@/static/map/occurrence-marker.svg'
import riskMarkerIcon from '@/static/map/risk-marker.svg'

const DEFAULT_CENTER = { latitude: 23.129122, longitude: 113.264385 }

export default {
  components: {
    AppPage
  },
  data() {
    return {
      loading: false,
      errorMessage: '',
      devices: [],
      heatmapPoints: [],
      riskLayer: {},
      riskRange: 'monthly',
      riskRanges: [
        { key: 'daily', label: '日' },
        { key: 'weekly', label: '周' },
        { key: 'monthly', label: '月' }
      ],
      layers: {
        devices: true,
        heatmap: true,
        grids: true
      },
      mapCenter: { ...DEFAULT_CENTER },
      mapScale: 13,
      selectedDevice: null,
      showCoordinateSheet: false,
      savingCoordinates: false,
      coordinateDraft: {
        device_id: '',
        name: '',
        latitude: '',
        longitude: ''
      },
      mapAvailable: true,
      showUserLocation: true
    }
  },
  created() {
    // #ifdef H5
    this.showUserLocation = window.location.protocol === 'https:'
    // #endif
  },
  computed: {
    locatedDevices() {
      return this.devices.filter((item) => this.isValidCoordinate(item.latitude, item.longitude))
    },
    riskSummary() {
      return this.riskLayer.summary || {}
    },
    warnings() {
      return this.riskLayer.warnings || []
    },
    occurrencePoints() {
      return (this.riskLayer.points || []).filter((point) => this.isValidCoordinate(point.latitude, point.longitude))
    },
    visibleMarkers() {
      const markers = []
      if (this.layers.devices) {
        this.locatedDevices.forEach((device, index) => {
          markers.push({
            id: index + 1,
            latitude: Number(device.latitude),
            longitude: Number(device.longitude),
            title: device.name,
            iconPath: deviceMarkerIcon,
            width: 26,
            height: 26,
            callout: {
              content: device.name,
              color: '#111827',
              fontSize: 12,
              borderRadius: 8,
              bgColor: '#ffffff',
              padding: 6,
              display: 'BYCLICK'
            }
          })
        })
      }
      this.occurrencePoints.forEach((point, index) => {
        const detectedCount = Number(point.detected_count || 0)
        markers.push({
          id: 10000 + index,
          latitude: Number(point.latitude),
          longitude: Number(point.longitude),
          title: `发生点 ${detectedCount} 只`,
          iconPath: occurrenceMarkerIcon,
          width: detectedCount > 0 ? 18 : 14,
          height: detectedCount > 0 ? 18 : 14,
          callout: {
            content: `${detectedCount || 0} 只 · ${this.riskLevelText(point.risk_level)}`,
            color: '#111827',
            fontSize: 12,
            borderRadius: 8,
            bgColor: '#ffffff',
            padding: 6,
            display: 'BYCLICK'
          }
        })
      })
      if (this.layers.grids) {
        ;(this.riskLayer.grids || []).forEach((grid, index) => {
          if (!this.isValidCoordinate(grid.center_lat, grid.center_lng)) return
          markers.push({
            id: 20000 + index,
            latitude: Number(grid.center_lat),
            longitude: Number(grid.center_lng),
            title: this.riskLevelText(grid.risk_level),
            iconPath: riskMarkerIcon,
            width: 22,
            height: 22
          })
        })
      }
      return markers
    },
    visibleHeatCircles() {
      if (!this.layers.heatmap) return []
      return (this.riskLayer.heatmap || []).filter((point) => this.isValidCoordinate(point.latitude, point.longitude)).map((point) => {
        const weight = Math.max(0.35, Number(point.weight || point.risk_score || 1))
        const radius = Math.min(260, Math.max(70, weight * 70))
        const isHigh = point.risk_level === 'high' || weight >= 2.5
        return {
          latitude: Number(point.latitude),
          longitude: Number(point.longitude),
          radius,
          color: isHigh ? '#ff3b304D' : '#ff950040',
          fillColor: isHigh ? '#ff3b3026' : '#ff950026',
          strokeWidth: 1
        }
      })
    }
  },
  mounted() {
    this.loadMapData()
  },
  methods: {
    async loadMapData() {
      this.loading = true
      this.errorMessage = ''
      try {
        const [locations, risk] = await Promise.all([
          getMapDeviceLocations(),
          getMapRiskLayer(this.riskRange)
        ])
        if (!locations?.success) throw new Error(locations?.message || '设备点位加载失败')
        if (!risk?.success) throw new Error(risk?.message || '风险图层加载失败')
        this.devices = locations.locations || []
        this.heatmapPoints = locations.heatmap_points || []
        this.riskLayer = risk
        this.resetMapCenter()
      } catch (error) {
        this.errorMessage = error?.message || '地图数据加载失败'
      } finally {
        this.loading = false
      }
    },
    async switchRiskRange(range) {
      if (range === this.riskRange) return
      this.riskRange = range
      await this.loadMapData()
    },
    toggleLayer(key) {
      this.layers = { ...this.layers, [key]: !this.layers[key] }
    },
    resetMapCenter() {
      const first = this.occurrencePoints[0] || this.locatedDevices[0]
      if (!first) {
        this.mapCenter = { ...DEFAULT_CENTER }
        return
      }
      this.mapCenter = { latitude: Number(first.latitude), longitude: Number(first.longitude) }
    },
    handleMarkerTap(event) {
      const markerId = Number(event.detail?.markerId)
      if (markerId > 0 && markerId < 10000) {
        this.selectedDevice = this.locatedDevices[markerId - 1] || null
        return
      }
      if (markerId >= 10000 && markerId < 20000) {
        const point = this.occurrencePoints[markerId - 10000]
        if (point && this.isValidCoordinate(point.latitude, point.longitude)) {
          this.selectedDevice = {
            name: `发生点 ${point.detected_count || 0} 只`,
            location: point.device_id || point.source_type || '检测记录',
            location_status: this.riskLevelText(point.risk_level),
            device_id: point.device_id,
            latitude: point.latitude,
            longitude: point.longitude
          }
        }
      }
    },
    focusDevice(device) {
      this.selectedDevice = device
      if (this.isValidCoordinate(device.latitude, device.longitude)) {
        this.mapCenter = { latitude: Number(device.latitude), longitude: Number(device.longitude) }
        this.mapScale = 15
      } else {
        this.openCoordinateSheet(device)
      }
    },
    focusWarning(warning) {
      if (!this.isValidCoordinate(warning.center_lat, warning.center_lng)) return
      this.mapCenter = { latitude: Number(warning.center_lat), longitude: Number(warning.center_lng) }
      this.mapScale = 15
    },
    openCoordinateSheet(device) {
      this.coordinateDraft = {
        device_id: device.device_id,
        name: device.name,
        latitude: String(device.manual_latitude ?? device.latitude ?? ''),
        longitude: String(device.manual_longitude ?? device.longitude ?? '')
      }
      this.showCoordinateSheet = true
    },
    closeCoordinateSheet() {
      this.showCoordinateSheet = false
    },
    async saveCoordinates() {
      const latitude = Number(String(this.coordinateDraft.latitude || '').trim())
      const longitude = Number(String(this.coordinateDraft.longitude || '').trim())
      if (!this.coordinateDraft.device_id || !this.isValidCoordinate(latitude, longitude)) {
        uni.showToast({ title: '经纬度格式不正确', icon: 'none' })
        return
      }
      this.savingCoordinates = true
      try {
        const response = await saveDeviceCoordinates({
          device_id: this.coordinateDraft.device_id,
          latitude,
          longitude,
          use_manual: true
        })
        if (!response?.success) throw new Error(response?.message || '保存失败')
        uni.showToast({ title: response.message || '坐标已保存', icon: 'none' })
        this.closeCoordinateSheet()
        await this.loadMapData()
      } catch (error) {
        uni.showToast({ title: error?.message || '保存失败', icon: 'none' })
      } finally {
        this.savingCoordinates = false
      }
    },
    isValidCoordinate(latitude, longitude) {
      const lat = Number(latitude)
      const lon = Number(longitude)
      return Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180
    },
    coordinateText(device) {
      if (!this.isValidCoordinate(device.latitude, device.longitude)) return '缺少坐标'
      return `${Number(device.latitude).toFixed(4)}, ${Number(device.longitude).toFixed(4)}`
    },
    riskLevelText(level) {
      if (level === 'high') return '高风险'
      if (level === 'medium') return '中风险'
      if (level === 'review') return '待复核'
      return '低风险'
    }
  }
}
</script>

<style scoped>
.risk-map-page {
  position: relative;
  width: 100vw;
  min-height: 100dvh;
  overflow: hidden;
  color: #111827;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", sans-serif;
  background: #f5f5f7;
  -webkit-tap-highlight-color: transparent;
}

.map-stage,
.risk-map,
.map-fallback {
  position: absolute;
  inset: 0;
  width: 100vw;
  height: 100dvh;
}

.map-stage {
  z-index: 0;
  background: #e8ece8;
}

.map-fallback {
  overflow: hidden;
  background:
    linear-gradient(140deg, rgba(255, 255, 255, 0.34), transparent 46%),
    #e8ece8;
}

.map-fallback-grid {
  position: absolute;
  inset: -40px;
  opacity: 0.42;
  background-image:
    linear-gradient(rgba(17, 24, 39, 0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(17, 24, 39, 0.08) 1px, transparent 1px);
  background-size: 42px 42px;
  transform: rotate(-8deg);
}

.map-fallback-points {
  position: absolute;
  inset: 0;
}

.map-fallback-point {
  position: absolute;
  width: 18px;
  height: 18px;
  border: 3px solid #ffffff;
  border-radius: 999px;
  background: #34c759;
  box-shadow: 0 8px 24px rgba(52, 199, 89, 0.28);
}

.map-fallback-point:nth-child(1) {
  left: 34%;
  top: 38%;
}

.map-fallback-point:nth-child(2) {
  left: 58%;
  top: 46%;
}

.map-fallback-point:nth-child(3) {
  left: 44%;
  top: 58%;
}

.map-fallback-point--offline {
  background: #ff9500;
  box-shadow: 0 8px 24px rgba(255, 149, 0, 0.24);
}

.map-fallback-message {
  position: absolute;
  left: 20px;
  right: 20px;
  top: 118px;
  padding: 14px 16px;
  border: 0.5px solid rgba(0, 0, 0, 0.08);
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(20px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
}

.map-fallback-message__title,
.map-fallback-message__body {
  display: block;
}

.map-fallback-message__title {
  font-size: 15px;
  font-weight: 700;
}

.map-fallback-message__body {
  margin-top: 4px;
  color: #6b7280;
  font-size: 12px;
  line-height: 1.45;
}

.top-overlay {
  position: absolute;
  z-index: 5;
  top: 0;
  left: 0;
  right: 0;
  padding: calc(12px + env(safe-area-inset-top)) 16px 0;
  pointer-events: none;
}

.top-pill {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 48px;
  padding: 5px;
  border: 0.5px solid rgba(0, 0, 0, 0.08);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(20px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
  pointer-events: auto;
}

.segmented-control {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  flex: 1;
  min-width: 0;
  padding: 2px;
  border-radius: 999px;
  background: rgba(118, 118, 128, 0.12);
}

.segment-button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 34px;
  border-radius: 999px;
  color: #3a3a3c;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  transition: background 0.18s ease, color 0.18s ease, transform 0.18s ease;
}

.segment-button--active {
  color: #111827;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.08);
}

.layer-divider {
  width: 0.5px;
  height: 28px;
  background: rgba(0, 0, 0, 0.12);
}

.layer-icons {
  display: flex;
  align-items: center;
  gap: 4px;
}

.layer-icon {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 999px;
  color: #6b7280;
  transition: background 0.18s ease, color 0.18s ease, opacity 0.18s ease;
}

.layer-icon--active {
  color: #007aff;
  background: rgba(0, 122, 255, 0.1);
}

.layer-icon__glyph,
.layer-icon__glyph::before,
.layer-icon__glyph::after {
  position: absolute;
  box-sizing: border-box;
  content: '';
}

.layer-icon__glyph--pin {
  width: 13px;
  height: 13px;
  border: 2px solid currentColor;
  border-radius: 50% 50% 50% 0;
  transform: rotate(-45deg);
}

.layer-icon__glyph--pin::after {
  left: 3px;
  top: 3px;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: currentColor;
}

.layer-icon__glyph--heat {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.18;
}

.layer-icon__glyph--heat::before {
  left: 5px;
  top: 5px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.9;
}

.layer-icon__glyph--grid {
  width: 16px;
  height: 16px;
  border: 2px solid currentColor;
  border-radius: 4px;
}

.layer-icon__glyph--grid::before {
  left: 5px;
  top: -2px;
  width: 2px;
  height: 16px;
  background: currentColor;
}

.layer-icon__glyph--grid::after {
  left: -2px;
  top: 5px;
  width: 16px;
  height: 2px;
  background: currentColor;
}

.map-error-card,
.selected-device-card {
  position: absolute;
  z-index: 6;
  left: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border: 0.5px solid rgba(0, 0, 0, 0.08);
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(20px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
}

.map-error-card {
  top: calc(76px + env(safe-area-inset-top));
  color: #ff3b30;
  font-size: 13px;
  font-weight: 600;
}

.map-error-button,
.selected-device-card__action {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 32px;
  padding: 0 12px;
  color: #007aff;
  border-radius: 999px;
  background: rgba(0, 122, 255, 0.1);
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
}

.selected-device-card {
  bottom: calc(286px + env(safe-area-inset-bottom));
}

.selected-device-card__title,
.selected-device-card__body {
  display: block;
}

.selected-device-card__title {
  color: #111827;
  font-size: 15px;
  font-weight: 700;
}

.selected-device-card__body {
  margin-top: 3px;
  color: #6b7280;
  font-size: 12px;
  font-weight: 500;
}

.device-side-panel {
  position: absolute;
  z-index: 5;
  top: calc(86px + env(safe-area-inset-top));
  right: 12px;
  width: 116px;
  max-height: min(36dvh, 270px);
  padding: 8px;
  border: 0.5px solid rgba(0, 0, 0, 0.08);
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.68);
  backdrop-filter: blur(22px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
}

.device-side-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
  padding: 0 4px;
}

.device-side-panel__title {
  color: #111827;
  font-size: 12px;
  font-weight: 700;
}

.device-side-panel__count {
  color: #8e8e93;
  font-size: 11px;
  font-weight: 600;
}

.device-side-list {
  max-height: calc(min(36dvh, 270px) - 32px);
}

.device-side-list ::-webkit-scrollbar {
  display: none;
}

.device-side-item {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 7px;
  min-height: 44px;
  padding: 7px 5px;
  border-top: 0.5px solid rgba(60, 60, 67, 0.1);
  text-align: left;
}

.device-side-item:first-child {
  border-top: 0;
}

.device-side-item__dot {
  flex: 0 0 auto;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #34c759;
  box-shadow: 0 0 0 4px rgba(52, 199, 89, 0.12);
}

.device-side-item__dot--offline {
  background: #ff9500;
  box-shadow: 0 0 0 4px rgba(255, 149, 0, 0.12);
}

.device-side-item__copy {
  min-width: 0;
}

.device-side-item__name,
.device-side-item__coord {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.device-side-item__name {
  color: #111827;
  font-size: 11px;
  font-weight: 700;
}

.device-side-item__coord {
  margin-top: 2px;
  color: #8e8e93;
  font-size: 9px;
  font-weight: 600;
}

.map-bottom-sheet,
.coordinate-sheet {
  position: absolute;
  left: 12px;
  right: 12px;
  border: 0.5px solid rgba(0, 0, 0, 0.08);
  border-radius: 30px;
  background: rgba(255, 255, 255, 0.78);
  backdrop-filter: blur(24px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
}

.map-bottom-sheet {
  z-index: 5;
  bottom: calc(88px + env(safe-area-inset-bottom));
  max-height: 214px;
  padding: 7px 12px 12px;
  overflow: hidden;
}

.sheet-handle {
  width: 34px;
  height: 4px;
  margin: 1px auto 10px;
  border-radius: 999px;
  background: rgba(60, 60, 67, 0.28);
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
}

.summary-card {
  padding: 9px 6px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.7);
  text-align: center;
}

.summary-card__value,
.summary-card__label {
  display: block;
}

.summary-card__value {
  color: #111827;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif;
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.04em;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.summary-card__value--danger {
  color: #ff3b30;
}

.summary-card__label {
  margin-top: 3px;
  color: #8e8e93;
  font-size: 12px;
  font-weight: 600;
}

.sheet-section {
  margin-top: 10px;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 5px;
  padding: 0 2px;
}

.section-title {
  color: #111827;
  font-size: 14px;
  font-weight: 700;
}

.section-count {
  color: #8e8e93;
  font-size: 12px;
  font-weight: 600;
}

.warning-scroll {
  height: 58px;
  max-height: 58px;
  overflow: hidden;
}

.warning-scroll ::-webkit-scrollbar {
  display: none;
}

.warning-row {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 10px;
  min-height: 54px;
  height: 54px;
  padding: 7px 2px;
  border-top: 0.5px solid rgba(60, 60, 67, 0.1);
  text-align: left;
}

.warning-row:first-child {
  border-top: 0;
}

.warning-row__icon {
  position: relative;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgba(255, 59, 48, 0.12);
}

.warning-row__icon-mark {
  position: relative;
  width: 0;
  height: 0;
  border-left: 8px solid transparent;
  border-right: 8px solid transparent;
  border-bottom: 15px solid #ff3b30;
}

.warning-row__icon-mark::after {
  position: absolute;
  left: -1px;
  top: 6px;
  width: 2px;
  height: 5px;
  border-radius: 2px;
  background: #ffffff;
  content: '';
}

.warning-row__copy {
  flex: 1;
  min-width: 0;
}

.warning-row__title,
.warning-row__meta,
.warning-row__status {
  display: block;
}

.warning-row__title {
  overflow: hidden;
  color: #111827;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.warning-row__meta {
  margin-top: 3px;
  color: #8e8e93;
  font-size: 12px;
  font-weight: 500;
}

.warning-row__status {
  flex: 0 0 auto;
  color: #ff3b30;
  font-size: 12px;
  font-weight: 600;
}

.empty-warning {
  padding: 12px 2px;
  border-top: 0.5px solid rgba(60, 60, 67, 0.1);
}

.empty-warning__title,
.empty-warning__body {
  display: block;
}

.empty-warning__title {
  color: #111827;
  font-size: 14px;
  font-weight: 700;
}

.empty-warning__body {
  margin-top: 4px;
  color: #8e8e93;
  font-size: 12px;
}

.coordinate-mask {
  position: fixed;
  z-index: 20;
  inset: 0;
  background: rgba(0, 0, 0, 0.24);
}

.coordinate-sheet {
  z-index: 21;
  bottom: calc(18px + env(safe-area-inset-bottom));
  padding: 10px 16px 18px;
}

.coordinate-sheet__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.coordinate-sheet__title,
.coordinate-sheet__device {
  display: block;
}

.coordinate-sheet__title {
  color: #111827;
  font-size: 20px;
  font-weight: 700;
}

.coordinate-sheet__close {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 34px;
  padding: 0 10px;
  color: #007aff;
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
}

.coordinate-sheet__device {
  margin-bottom: 10px;
  color: #8e8e93;
  font-size: 13px;
  font-weight: 600;
}

.coordinate-fields {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.coordinate-field {
  padding: 12px 14px;
  border-radius: 18px;
  background: rgba(118, 118, 128, 0.1);
}

.coordinate-field__label {
  display: block;
  color: #8e8e93;
  font-size: 12px;
  font-weight: 600;
}

.coordinate-input {
  width: 100%;
  min-height: 34px;
  margin-top: 4px;
  color: #111827;
  font-size: 16px;
  font-weight: 600;
}

.sheet-actions {
  display: flex;
  gap: 10px;
  margin-top: 18px;
}

.sheet-button {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  min-height: 48px;
  color: #ffffff;
  border-radius: 18px;
  background: #007aff;
  font-size: 15px;
  font-weight: 700;
  line-height: 1;
}

.sheet-button--secondary {
  color: #111827;
  background: rgba(118, 118, 128, 0.14);
}

.tap-target:active {
  opacity: 0.68;
}

@media (min-width: 768px) {
  .top-overlay {
    left: 50%;
    width: min(560px, calc(100vw - 32px));
    transform: translateX(-50%);
  }

  .map-bottom-sheet {
    left: 50%;
    right: auto;
    width: min(520px, calc(100vw - 32px));
    transform: translateX(-50%);
  }
}

/* Field map refresh */
.top-pill,
.map-error-card,
.selected-device-card,
.device-side-panel,
.map-bottom-sheet,
.coordinate-sheet,
.map-fallback-message {
  border: 1px solid var(--am-color-border);
  background: rgba(255, 255, 255, 0.84);
  box-shadow: var(--am-shadow-card);
}

.segmented-control,
.range-selector {
  background: var(--am-color-surface-soft);
}

.segment-button {
  color: var(--am-color-text-subtle);
  font-weight: 850;
}

.segment-button--active {
  color: #ffffff;
  background: var(--am-color-primary);
  box-shadow: none;
}

.layer-divider {
  background: var(--am-color-divider);
}

.layer-icon {
  color: var(--am-color-text-muted);
}

.layer-icon--active {
  color: var(--am-color-primary);
  background: var(--am-color-primary-soft);
}

.map-error-button,
.selected-device-card__action,
.coordinate-sheet__close {
  color: var(--am-color-primary);
  background: var(--am-color-primary-soft);
  font-weight: 850;
}

.selected-device-card__title,
.device-side-panel__title,
.device-side-item__name,
.summary-card__value,
.section-title,
.warning-row__title,
.empty-warning__title,
.coordinate-sheet__title {
  color: var(--am-color-text);
  font-weight: 950;
}

.selected-device-card__body,
.device-side-panel__count,
.device-side-item__coord,
.summary-card__label,
.section-count,
.warning-row__meta,
.empty-warning__body,
.coordinate-sheet__device,
.coordinate-field__label {
  color: var(--am-color-text-muted);
  font-weight: 750;
}

.device-side-item {
  border-top-color: var(--am-color-divider);
}

.device-side-item__dot,
.map-fallback-point {
  background: var(--am-color-success);
  box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.12);
}

.device-side-item__dot--offline,
.map-fallback-point--offline {
  background: var(--am-color-warning);
  box-shadow: 0 0 0 4px rgba(249, 115, 22, 0.12);
}

.summary-card {
  background: var(--am-color-surface-field);
}

.summary-card__value--danger,
.warning-row__status {
  color: var(--am-color-danger);
}

.warning-row,
.empty-warning {
  border-top-color: var(--am-color-divider);
}

.warning-row__icon {
  background: var(--am-color-danger-soft);
}

.warning-row__icon-mark {
  border-bottom-color: var(--am-color-danger);
}

.coordinate-mask {
  background: rgba(15, 23, 42, 0.42);
}

.coordinate-field {
  background: var(--am-color-surface-field);
}

.coordinate-input {
  color: var(--am-color-text);
  font-weight: 850;
}

.sheet-button {
  background: linear-gradient(180deg, var(--am-color-primary), var(--am-color-primary-strong));
  box-shadow: var(--am-shadow-button);
}

.sheet-button--secondary {
  color: var(--am-color-text-subtle);
  background: var(--am-color-surface-soft);
  box-shadow: none;
}

.tap-target:active {
  opacity: var(--am-press-opacity);
}
</style>
