<template>
  <AppPage active-tab="monitor">
    <view class="environment-page">
      <AppHeader
        eyebrow="监测中心"
        title="现场监测"
        description="查看设备实时环境、摄像头状态、天气预报和历史记录。"
      >
        <template #action>
          <StatusPill :label="statusLabel" :tone="statusTone" />
        </template>
      </AppHeader>

      <view v-if="loading" class="environment-loading">
        <LoadingSkeleton />
      </view>

      <ErrorState
        v-else-if="errorMessage"
        title="环境监测暂时不可用"
        :description="errorMessage"
        @retry="loadEnvironment"
      />

      <template v-else>
        <view class="device-strip-wrap">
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
        </view>

        <view v-if="!currentDevice.isOnline" class="offline-banner">
          <text class="offline-banner__title">设备离线或数据延迟</text>
          <text class="offline-banner__body">实时温湿压可能不是最新值，历史记录仍可正常查看。</text>
        </view>

        <view class="section-card visual-card">
          <view class="section-header visual-header">
            <view>
              <text class="section-title">视觉监测</text>
              <text class="section-subtitle">{{ visualSubtitle }}</text>
            </view>
            <text class="visual-status-pill" :class="{ 'visual-status-pill--online': visual.cameraOn }">
              {{ visual.cameraOn ? '摄像头已开启' : '摄像头未开启' }}
            </text>
          </view>

          <view class="video-frame">
            <view class="video-frame__icon">
              <text>▣</text>
            </view>
            <text class="video-frame__title">{{ visual.videoConfigured ? '视频接口已配置' : '视频接口待配置' }}</text>
            <text class="video-frame__body">
              {{ visual.videoConfigured ? '当前版本保留视频播放接口，移动端先显示状态与控制。' : '视频流尚未接入，摄像头控制和截图识别入口仍可使用。' }}
            </text>
          </view>

          <view class="visual-stats">
            <view class="visual-stat">
              <text class="visual-stat__label">直播状态</text>
              <text class="visual-stat__value">{{ visual.liveOnline ? '在线' : '未推流' }}</text>
            </view>
            <view class="visual-stat">
              <text class="visual-stat__label">视频地址</text>
              <text class="visual-stat__value">{{ visual.videoConfigured ? '已配置' : '未配置' }}</text>
            </view>
            <view class="visual-stat">
              <text class="visual-stat__label">检查时间</text>
              <text class="visual-stat__value">{{ shortTime(visual.lastCheckedAt) }}</text>
            </view>
          </view>

          <view v-if="visual.message" class="visual-notice">
            <text>{{ visual.message }}</text>
          </view>

          <view class="camera-actions">
            <button class="camera-button camera-button--primary tap-target" :disabled="cameraBusy" @click="startCamera">
              {{ cameraBusyAction === 'start' ? '启动中' : '启动摄像头' }}
            </button>
            <button class="camera-button tap-target" :disabled="cameraBusy" @click="stopCamera">
              {{ cameraBusyAction === 'end' ? '停止中' : '停止摄像头' }}
            </button>
            <button class="camera-button camera-button--plain tap-target" :disabled="cameraBusy" @click="refreshVisualStatus">刷新</button>
            <button class="camera-button camera-button--plain tap-target" :disabled="cameraBusy || !visual.canSnapshot" @click="snapshotDetect">截图识别</button>
          </view>
        </view>

        <view class="section-card local-detection-card">
          <view class="section-header local-detection-header">
            <view>
              <text class="section-title">本地图片识别</text>
              <text class="section-subtitle">拍照或从相册上传，识别后补全位置并保存点位。</text>
            </view>
            <text class="local-mode-pill">本地</text>
          </view>

          <view class="local-upload-panel" :class="{ 'local-upload-panel--active': localDetection.selectedImage }">
            <view v-if="localDetection.selectedImage" class="local-preview-wrap" @click="previewLocalDetectionImage">
              <image class="local-preview-image" :src="localDetection.selectedImage" mode="aspectFill" />
              <view v-if="localDetection.uploading" class="local-preview-mask">
                <text>识别中</text>
              </view>
            </view>
            <EmptyState
              v-else
              mark="图"
              title="选择现场图片"
              description="支持拍照或相册图片，系统会上传至后端 YOLO 服务识别小火蚁。"
            />
          </view>

          <view v-if="localDetection.errorMessage" class="local-error-card">
            <text>{{ localDetection.errorMessage }}</text>
          </view>

          <view class="local-actions">
            <button class="local-action local-action--primary tap-target" :disabled="localDetection.uploading" @click="pickLocalDetectionImage('camera')">
              拍照识别
            </button>
            <button class="local-action tap-target" :disabled="localDetection.uploading" @click="pickLocalDetectionImage('album')">
              从相册选择
            </button>
            <button v-if="localDetection.selectedImage" class="local-action local-action--plain tap-target" :disabled="localDetection.uploading" @click="uploadLocalDetection">
              重新识别
            </button>
          </view>

          <view v-if="localDetection.uploading" class="detection-progress-card">
            <text class="detection-progress-card__title">正在识别图片</text>
            <text class="detection-progress-card__body">图片已提交后端模型，通常几秒内返回识别框和物种统计。</text>
          </view>

          <view v-if="localDetection.result" class="detection-result-card">
            <view class="result-summary-grid">
              <view class="result-summary result-summary--target">
                <text class="result-summary__label">小火蚁</text>
                <text class="result-summary__value mono-number">{{ localTargetCount }}</text>
              </view>
              <view class="result-summary">
                <text class="result-summary__label">其他物种</text>
                <text class="result-summary__value mono-number">{{ localNonTargetCount }}</text>
              </view>
              <view class="result-summary">
                <text class="result-summary__label">总目标</text>
                <text class="result-summary__value mono-number">{{ localTotalDetectedCount }}</text>
              </view>
            </view>

            <image v-if="localResultImageUrl" class="detection-result-image" :src="localResultImageUrl" mode="aspectFill" @click="previewLocalDetectionImage" />

            <view v-if="localSpeciesEntries.length" class="species-list">
              <view v-for="item in localSpeciesEntries" :key="item.name" class="species-chip">
                <text>{{ item.name }}</text>
                <text class="species-chip__count">{{ item.count }}只</text>
              </view>
            </view>

            <view v-if="localTargetCount === 0 && localNonTargetCount > 0" class="review-notice">
              <text>未确认小火蚁，但识别到其他物种。建议先进入审核流程，不直接保存点位。</text>
            </view>
          </view>

          <view v-if="localDetection.result" class="location-complete-card" :class="{ 'location-complete-card--ready': localLocationReady }">
            <view class="location-complete-card__header">
              <view>
                <text class="location-complete-card__title">位置补全</text>
                <text class="location-complete-card__body">{{ localLocationMessage }}</text>
              </view>
              <text class="location-status-pill">{{ localLocationReady ? '已定位' : '缺少位置' }}</text>
            </view>

            <view v-if="localLocationReady" class="coordinate-card">
              <text class="coordinate-card__label">{{ localLocationSourceLabel }}</text>
              <text class="coordinate-card__value mono-number">{{ formatCoordinate(localDetection.location.latitude) }}, {{ formatCoordinate(localDetection.location.longitude) }}</text>
            </view>

            <view class="location-actions">
              <button class="location-action tap-target" :disabled="localDetection.locationBusy" @click="useCurrentLocation">
                {{ localDetection.locationBusyAction === 'current' ? '定位中' : '使用当前位置' }}
              </button>
              <button class="location-action tap-target" :disabled="localDetection.locationBusy" @click="chooseDetectionLocation">
                地图选点
              </button>
              <button class="location-action tap-target" :disabled="localDetection.locationBusy" @click="openCoordinateSheet">
                手动输入
              </button>
            </view>
          </view>

          <view v-if="localDetection.saveResult" class="save-success-card">
            <text class="save-success-card__title">点位已保存</text>
            <text class="save-success-card__body">{{ localDetection.saveResult.message || '识别结果和坐标已归档。' }}</text>
          </view>

          <button
            v-if="localDetection.result"
            class="save-point-button tap-target"
            :disabled="!localCanSavePoint || localDetection.saving"
            @click="saveDetectionPoint"
          >
            {{ localSaveButtonLabel }}
          </button>
        </view>

        <view class="section-card detection-records-card">
          <view class="section-header records-review-header">
            <view>
              <text class="section-title">识别记录</text>
              <text class="section-subtitle">查看实时设备、本地上传和管理员待审核记录。</text>
            </view>
            <button class="ghost-button ghost-button--primary tap-target" @click="loadDetectionRecords">刷新</button>
          </view>

          <view class="record-source-tabs">
            <button
              v-for="source in detectionRecordSources"
              :key="source.key"
              class="record-source-tab tap-target"
              :class="{ 'record-source-tab--active': detectionRecords.sourceType === source.key }"
              @click="switchDetectionRecordSource(source.key)"
            >
              {{ source.label }}
            </button>
          </view>

          <view class="record-toolbar">
            <text class="record-toolbar__meta">{{ detectionRecordsSubtitle }}</text>
            <view class="record-toolbar__actions">
              <button class="ghost-button tap-target" @click="openFilterSheet">日期</button>
              <button class="ghost-button ghost-button--primary tap-target" @click="exportDetectionRecords">导出</button>
            </view>
          </view>

          <view v-if="detectionRecords.loading" class="records-loading-card">
            <text>正在加载识别记录...</text>
          </view>

          <view v-else-if="detectionRecords.errorMessage" class="local-error-card">
            <text>{{ detectionRecords.errorMessage }}</text>
          </view>

          <scroll-view
            v-else-if="detectionRecords.sourceType === 'review'"
            class="detection-record-list detection-record-list--scroll"
            :class="{ 'detection-record-list--long': detectionReviewScrollable }"
            scroll-y
            :show-scrollbar="true"
          >
            <view v-for="review in detectionRecords.reviews" :key="review.id" class="detection-record-card review-record-card">
              <image class="detection-record-thumb" :src="toDisplayImageUrl(review.image_url || review.raw_image_url)" mode="aspectFill" @click="previewDetectionRecord(review)" />
              <view class="detection-record-main">
                <view class="detection-record-title-row">
                  <text class="detection-record-title">待确认物种</text>
                  <text class="record-status-pill record-status-pill--review">审核</text>
                </view>
                <text class="detection-record-meta">{{ formatRecordTime(review.record_time) }} · {{ review.species || '疑似非目标物种' }}</text>
                <text class="detection-record-subtle">其他物种 {{ review.non_target_count || review.detected_count || 0 }} 只 · {{ review.location_status || 'pending' }}</text>
                <view v-if="session.isAdmin" class="review-actions-row">
                  <button class="review-action review-action--approve tap-target" @click="approveReview(review)">通过</button>
                  <button class="review-action tap-target" @click="rejectReview(review)">拒绝</button>
                  <button class="review-action review-action--danger tap-target" @click="deleteReview(review)">删除</button>
                </view>
              </view>
            </view>

            <EmptyState
              v-if="!detectionRecords.reviews.length"
              mark="审"
                title="暂无待审核记录"
                description="只有识别到非目标物种或待确认样本时，这里才会出现审核任务。"
              />
          </scroll-view>

          <scroll-view
            v-else
            class="detection-record-list detection-record-list--scroll"
            :class="{ 'detection-record-list--long': detectionRecordScrollable }"
            scroll-y
            :show-scrollbar="true"
          >
            <view v-for="record in detectionRecords.records" :key="record.id || record.filename" class="detection-record-card" @click="openDetectionRecordDetail(record)">
              <image class="detection-record-thumb" :src="toDisplayImageUrl(record.url || record.image_url)" mode="aspectFill" @click.stop="previewDetectionRecord(record)" />
              <view class="detection-record-main">
                <view class="detection-record-title-row">
                  <text class="detection-record-title">{{ record.ant_count ?? 0 }} 只</text>
                  <text class="record-status-pill" :class="recordStatusClass(record)">{{ recordStatusLabel(record) }}</text>
                </view>
                <text class="detection-record-meta">{{ formatRecordTime(record.record_time) }} · {{ record.device_id }}</text>
                <text class="detection-record-subtle">{{ record.filename || '识别图片' }}</text>
                <view class="record-chip-row">
                  <text class="mini-chip">{{ record.risk_level || 'low' }}</text>
                  <text class="mini-chip">{{ coordinateLabel(record) }}</text>
                </view>
              </view>
            </view>

            <EmptyState
              v-if="!detectionRecords.records.length"
              mark="识"
                title="暂无识别记录"
                description="可以先使用上方本地图片识别，或切换设备/日期查看实时识别记录。"
              />
          </scroll-view>
        </view>

        <view class="metrics-grid">
          <view v-for="card in metricCards" :key="card.key" class="metric-card" :class="`metric-card--${card.key}`">
            <text class="metric-card__label">{{ card.label }}</text>
            <view class="metric-card__value-row">
              <text class="metric-card__value mono-number">{{ card.value }}</text>
              <text class="metric-card__unit">{{ card.unit }}</text>
            </view>
            <text class="metric-card__hint">{{ card.hint }}</text>
          </view>
        </view>

        <view class="section-card weather-card">
          <view class="section-header">
            <view>
              <text class="section-title">天气预报</text>
              <text class="section-subtitle">{{ weatherSubtitle }}</text>
            </view>
            <view class="range-tabs">
              <button
                v-for="option in forecastRanges"
                :key="option"
                class="range-tab tap-target"
                :class="{ 'range-tab--active': weatherRange === option }"
                @click="weatherRange = option"
              >
                {{ option }}天
              </button>
            </view>
          </view>

          <view v-if="!weather.success" class="weather-notice">
            <text>{{ weather.message || '天气服务暂不可用，环境记录不受影响。' }}</text>
          </view>

          <scroll-view v-else-if="weatherDays.length" class="forecast-strip" scroll-x :show-scrollbar="false">
            <view v-for="day in weatherDays" :key="day.fxDate" class="forecast-card">
              <text class="forecast-card__date">{{ formatForecastDate(day.fxDate) }}</text>
              <text class="forecast-card__text">{{ day.textDay || '天气' }}</text>
              <text class="forecast-card__temp">{{ day.tempMin || '--' }}-{{ day.tempMax || '--' }}℃</text>
              <text class="forecast-card__meta">湿度 {{ day.humidity || '--' }}%</text>
            </view>
          </scroll-view>

          <EmptyState
            v-else
            mark="☁"
            title="暂无天气预报"
            description="当前设备还没有可展示的天气预报。"
          />
        </view>

        <view class="section-card trend-card">
          <view class="section-header">
            <view>
              <text class="section-title">环境趋势</text>
              <text class="section-subtitle">最近 {{ chartRecords.length }} 条记录</text>
            </view>
            <text class="summary-pill">{{ summary.recordCount || 0 }} 条</text>
          </view>
          <WorkbenchLineChart
            v-if="temperatureChartValues.length"
            canvas-id="environmentTemperatureCanvas"
            :values="temperatureChartValues"
            :labels="chartLabels"
            color="#2563eb"
            fill-color="rgba(37, 99, 235, 0.16)"
            unit="℃"
            :height="168"
          />
          <EmptyState
            v-else
            mark="—"
            title="暂无趋势"
            description="当前筛选条件下还没有足够环境记录。"
          />
        </view>

        <view class="section-card records-card">
          <view class="section-header records-header">
            <view>
              <text class="section-title">历史记录</text>
              <text class="section-subtitle">{{ recordsSubtitle }}</text>
            </view>
            <view class="record-actions">
              <button class="ghost-button tap-target" @click="openFilterSheet">筛选</button>
              <button class="ghost-button ghost-button--primary tap-target" @click="exportRecords">导出</button>
            </view>
          </view>

          <scroll-view
            v-if="records.length"
            class="record-list record-list--scroll"
            :class="{ 'record-list--long': environmentRecordScrollable }"
            scroll-y
            :show-scrollbar="true"
          >
            <view v-for="record in records" :key="record.id || record.recordTime" class="record-card">
              <view class="record-card__main">
                <text class="record-card__time">{{ formatRecordTime(record.recordTime) }}</text>
                <text class="record-card__device">设备 {{ record.deviceId }}</text>
              </view>
              <view class="record-card__metrics">
                <view class="record-metric">
                  <text class="record-metric__value">{{ formatNumber(record.temperature) }}</text>
                  <text class="record-metric__label">℃</text>
                </view>
                <view class="record-metric">
                  <text class="record-metric__value">{{ formatNumber(record.humidity) }}</text>
                  <text class="record-metric__label">%RH</text>
                </view>
                <view class="record-metric">
                  <text class="record-metric__value">{{ formatNumber(record.pressure) }}</text>
                  <text class="record-metric__label">hPa</text>
                </view>
              </view>
              <button class="delete-button tap-target" :disabled="!record.id || deleting" @click="confirmDelete(record)">
                删除
              </button>
            </view>
          </scroll-view>

          <EmptyState
            v-else
            mark="—"
            title="暂无环境记录"
            description="请检查设备是否在线，或清除日期筛选后刷新。"
          />
        </view>
      </template>

      <view v-if="showFilterSheet" class="sheet-mask" @click="closeFilterSheet">
        <view class="filter-sheet" @click.stop>
          <view class="filter-sheet__handle" />
          <view class="filter-sheet__header">
            <text class="filter-sheet__title">筛选记录</text>
            <button class="filter-sheet__close tap-target" @click="closeFilterSheet">关闭</button>
          </view>

          <view class="preset-row">
            <button class="preset-button tap-target" @click="applyPreset(0)">今天</button>
            <button class="preset-button tap-target" @click="applyPreset(7)">近7天</button>
            <button class="preset-button tap-target" @click="applyPreset(15)">近15天</button>
          </view>

          <view class="date-fields">
            <picker mode="date" :value="filterDraft.startDate" @change="handleDateChange('startDate', $event)">
              <view class="date-field tap-target">
                <text class="date-field__label">开始日期</text>
                <text class="date-field__value">{{ filterDraft.startDate || '不限' }}</text>
              </view>
            </picker>
            <picker mode="date" :value="filterDraft.endDate" @change="handleDateChange('endDate', $event)">
              <view class="date-field tap-target">
                <text class="date-field__label">结束日期</text>
                <text class="date-field__value">{{ filterDraft.endDate || '不限' }}</text>
              </view>
            </picker>
          </view>

          <view class="sheet-actions">
            <button class="sheet-button sheet-button--secondary tap-target" @click="clearFilters">清除</button>
            <button class="sheet-button tap-target" @click="applyFilters">应用筛选</button>
          </view>
        </view>
      </view>

      <view v-if="localDetection.showCoordinateSheet" class="sheet-mask" @click="closeCoordinateSheet">
        <view class="filter-sheet coordinate-sheet" @click.stop>
          <view class="filter-sheet__handle" />
          <view class="filter-sheet__header">
            <text class="filter-sheet__title">手动输入坐标</text>
            <button class="filter-sheet__close tap-target" @click="closeCoordinateSheet">关闭</button>
          </view>

          <view class="coordinate-fields">
            <view class="coordinate-field">
              <text class="coordinate-field__label">纬度</text>
              <input v-model="localDetection.coordinateDraft.latitude" class="coordinate-input" type="text" placeholder="例如 23.129122" />
            </view>
            <view class="coordinate-field">
              <text class="coordinate-field__label">经度</text>
              <input v-model="localDetection.coordinateDraft.longitude" class="coordinate-input" type="text" placeholder="例如 113.264385" />
            </view>
          </view>

          <view class="sheet-actions">
            <button class="sheet-button sheet-button--secondary tap-target" @click="closeCoordinateSheet">取消</button>
            <button class="sheet-button tap-target" @click="applyManualCoordinates">应用坐标</button>
          </view>
        </view>
      </view>

      <view v-if="detectionRecords.detailRecord" class="sheet-mask" @click="closeDetectionRecordDetail">
        <view class="filter-sheet detection-detail-sheet" @click.stop>
          <view class="filter-sheet__handle" />
          <view class="filter-sheet__header">
            <text class="filter-sheet__title">识别详情</text>
            <button class="filter-sheet__close tap-target" @click="closeDetectionRecordDetail">关闭</button>
          </view>

          <image class="detail-preview-image" :src="toDisplayImageUrl(detectionRecords.detailRecord.url || detectionRecords.detailRecord.image_url)" mode="aspectFill" @click="previewDetectionRecord(detectionRecords.detailRecord)" />
          <view class="detail-info-grid">
            <view class="detail-info-cell">
              <text class="detail-info-cell__label">数量</text>
              <text class="detail-info-cell__value mono-number">{{ detectionRecords.detailRecord.ant_count ?? 0 }}</text>
            </view>
            <view class="detail-info-cell">
              <text class="detail-info-cell__label">风险</text>
              <text class="detail-info-cell__value">{{ detectionRecords.detailRecord.risk_level || 'low' }}</text>
            </view>
            <view class="detail-info-cell">
              <text class="detail-info-cell__label">位置</text>
              <text class="detail-info-cell__value">{{ coordinateLabel(detectionRecords.detailRecord) }}</text>
            </view>
          </view>
          <view class="sheet-actions">
            <button class="sheet-button sheet-button--secondary tap-target" @click="openCorrectCountSheet(detectionRecords.detailRecord)">数量勘误</button>
            <button class="sheet-button sheet-button--danger tap-target" @click="confirmDeleteDetectionRecord(detectionRecords.detailRecord)">删除记录</button>
          </view>
        </view>
      </view>

      <view v-if="detectionRecords.showCorrectSheet" class="sheet-mask" @click="closeCorrectCountSheet">
        <view class="filter-sheet" @click.stop>
          <view class="filter-sheet__handle" />
          <view class="filter-sheet__header">
            <text class="filter-sheet__title">数量勘误</text>
            <button class="filter-sheet__close tap-target" @click="closeCorrectCountSheet">关闭</button>
          </view>
          <view class="coordinate-field">
            <text class="coordinate-field__label">小火蚁数量</text>
            <input v-model="detectionRecords.correctDraft.antCount" class="coordinate-input" type="number" placeholder="请输入修正数量" />
          </view>
          <view class="sheet-actions">
            <button class="sheet-button sheet-button--secondary tap-target" @click="closeCorrectCountSheet">取消</button>
            <button class="sheet-button tap-target" @click="submitCorrectCount">保存勘误</button>
          </view>
        </view>
      </view>
    </view>
  </AppPage>
</template>

<script>
import { deleteEnvironmentRecords, getEnvironmentExportUrl, getEnvironmentOverview } from '@/src/api/environment.js'
import {
  approveDetectionReview,
  correctDetectionRecord,
  deleteDetectionRecords,
  deleteDetectionReview,
  getDetectionRecords,
  getDetectionReviews,
  rejectDetectionReview,
  saveLocalDetectionPoint,
  toAssetUrl,
  uploadLocalDetectionImage
} from '@/src/api/local-detection.js'
import { controlCamera, getSnapshotDownloadUrl, getVisualStatus } from '@/src/api/visual.js'
import { restoreSession } from '@/src/auth/session.js'
import AppHeader from '@/components/AppHeader.vue'
import AppPage from '@/components/AppPage.vue'
import EmptyState from '@/components/EmptyState.vue'
import ErrorState from '@/components/ErrorState.vue'
import LoadingSkeleton from '@/components/LoadingSkeleton.vue'
import StatusPill from '@/components/StatusPill.vue'
import WorkbenchLineChart from '@/components/WorkbenchLineChart.vue'

const emptyEnvironment = {
  selectedDeviceId: '',
  devices: [],
  currentDevice: {},
  metrics: {},
  weather: {
    success: false,
    message: '',
    location: {},
    forecasts: {
      3: [],
      7: [],
      15: []
    },
    updateTime: ''
  },
  records: [],
  summary: {},
  filters: {
    startDate: '',
    endDate: ''
  },
  demoMode: false
}

const emptyVisual = {
  cameraOn: false,
  liveOnline: false,
  videoUrl: '',
  videoConfigured: false,
  message: '',
  lastCheckedAt: '',
  canSnapshot: false
}

const emptyLocalDetection = {
  selectedImage: '',
  result: null,
  errorMessage: '',
  uploading: false,
  saving: false,
  saveResult: null,
  locationBusy: false,
  locationBusyAction: '',
  showCoordinateSheet: false,
  location: {
    latitude: null,
    longitude: null,
    source: '',
    accuracy: null,
    name: ''
  },
  coordinateDraft: {
    latitude: '',
    longitude: ''
  }
}

const emptyDetectionRecords = {
  sourceType: 'realtime_device',
  records: [],
  reviews: [],
  loading: false,
  errorMessage: '',
  detailRecord: null,
  correctingRecord: null,
  showCorrectSheet: false,
  correctDraft: {
    antCount: ''
  }
}

export default {
  components: {
    AppHeader,
    AppPage,
    EmptyState,
    ErrorState,
    LoadingSkeleton,
    StatusPill,
    WorkbenchLineChart
  },
  data() {
    return {
      loading: true,
      refreshing: false,
      deleting: false,
      errorMessage: '',
      selectedDeviceId: '',
      devices: [],
      currentDevice: {},
      metrics: {},
      weather: { ...emptyEnvironment.weather },
      records: [],
      summary: {},
      filters: { ...emptyEnvironment.filters },
      filterDraft: { ...emptyEnvironment.filters },
      weatherRange: '7',
      forecastRanges: ['3', '7', '15'],
      showFilterSheet: false,
      demoMode: false,
      visual: { ...emptyVisual },
      cameraBusy: false,
      cameraBusyAction: '',
      session: restoreSession(),
      detectionRecordSources: [
        { key: 'realtime_device', label: '实时设备' },
        { key: 'local_upload', label: '本地上传' },
        { key: 'review', label: '待审核' }
      ],
      detectionRecords: {
        ...emptyDetectionRecords,
        correctDraft: { ...emptyDetectionRecords.correctDraft }
      },
      localDetection: {
        ...emptyLocalDetection,
        location: { ...emptyLocalDetection.location },
        coordinateDraft: { ...emptyLocalDetection.coordinateDraft }
      }
    }
  },
  computed: {
    selectedDevice() {
      return this.devices.find((item) => item.device_id === this.selectedDeviceId) || this.currentDevice || {}
    },
    statusTone() {
      if (this.demoMode) return 'warning'
      return this.currentDevice.isOnline ? 'success' : 'warning'
    },
    statusLabel() {
      if (this.demoMode) return '演示数据'
      return this.currentDevice.isOnline ? '在线' : '离线'
    },
    metricCards() {
      return [
        {
          key: 'temperature',
          label: '温度',
          value: this.formatNumber(this.metrics.temperature),
          unit: '℃',
          hint: this.metricHint('temperature')
        },
        {
          key: 'humidity',
          label: '湿度',
          value: this.formatNumber(this.metrics.humidity),
          unit: '%RH',
          hint: this.metricHint('humidity')
        },
        {
          key: 'pressure',
          label: '气压',
          value: this.formatNumber(this.metrics.pressure),
          unit: 'hPa',
          hint: this.metricHint('pressure')
        }
      ]
    },
    weatherDays() {
      const forecasts = this.weather.forecasts || {}
      return forecasts[this.weatherRange] || []
    },
    weatherSubtitle() {
      if (!this.weather.success) return '天气配置不会影响环境记录'
      const name = this.weather.location?.location_name || this.currentDevice.location || '当前监测点'
      return `${name} · ${this.weather.updateTime || '刚刚更新'}`
    },
    visualSubtitle() {
      if (this.demoMode) return '演示模式 · 不连接真实摄像头'
      return this.visual.videoConfigured ? '视频接口已预留，当前显示状态控制' : '未配置视频流，显示专业占位'
    },
    chartRecords() {
      return [...this.records].slice(0, 18).reverse()
    },
    temperatureChartValues() {
      return this.chartRecords.map((item) => this.toNumber(item.temperature))
    },
    chartLabels() {
      return this.chartRecords.map((item) => this.shortRecordTime(item.recordTime))
    },
    recordsSubtitle() {
      const parts = []
      if (this.filters.startDate || this.filters.endDate) {
        parts.push(`${this.filters.startDate || '最早'} 至 ${this.filters.endDate || '今天'}`)
      } else {
        parts.push('全部记录')
      }
      parts.push(`${this.records.length} 条`)
      return parts.join(' · ')
    },
    detectionRecordsSubtitle() {
      if (this.detectionRecords.sourceType === 'review') return `${this.detectionRecords.reviews.length} 条待审核`
      const source = this.detectionRecordSources.find((item) => item.key === this.detectionRecords.sourceType)?.label || '识别记录'
      return `${source} · ${this.detectionRecords.records.length} 条`
    },
    detectionRecordScrollable() {
      return this.detectionRecords.records.length > 3
    },
    detectionReviewScrollable() {
      return this.detectionRecords.reviews.length > 3
    },
    environmentRecordScrollable() {
      return this.records.length > 3
    },
    localTargetCount() {
      return Number(this.localDetection.result?.target_count ?? this.localDetection.result?.count ?? 0) || 0
    },
    localNonTargetCount() {
      return Number(this.localDetection.result?.non_target_count ?? 0) || 0
    },
    localTotalDetectedCount() {
      return Number(this.localDetection.result?.total_detected_count ?? (this.localTargetCount + this.localNonTargetCount)) || 0
    },
    localSpeciesEntries() {
      const counts = this.localDetection.result?.species_counts || {}
      const entries = Object.keys(counts).map((name) => ({ name, count: counts[name] }))
      if (entries.length) return entries
      return (this.localDetection.result?.species || []).map((name) => ({ name, count: 0 }))
    },
    localResultImageUrl() {
      return toAssetUrl(this.localDetection.result?.image_url || '')
    },
    localLocationReady() {
      return this.isValidCoordinate(this.localDetection.location.latitude, this.localDetection.location.longitude)
    },
    localLocationMessage() {
      if (this.localLocationReady) return this.localDetection.result?.location_message || '坐标已补全，可保存为监测点位。'
      return this.localDetection.result?.location_message || '图片未包含 GPS 信息，请使用当前位置、地图选点或手动输入。'
    },
    localLocationSourceLabel() {
      const source = this.localDetection.location.source
      if (source === 'exif_gps') return '图片 EXIF GPS'
      if (source === 'current') return '当前位置'
      if (source === 'map') return this.localDetection.location.name || '地图选点'
      if (source === 'manual') return '手动输入'
      if (source === 'demo') return '演示坐标'
      return '已补全坐标'
    },
    localCanSavePoint() {
      return Boolean(
        this.localDetection.result &&
        this.localTargetCount > 0 &&
        !this.localDetection.result.pending_review_id &&
        this.localLocationReady &&
        !this.localDetection.saveResult
      )
    },
    localSaveButtonLabel() {
      if (this.localDetection.saving) return '保存中'
      if (this.localDetection.saveResult) return '已保存检测点位'
      if (this.localTargetCount <= 0 || this.localDetection.result?.pending_review_id) return '等待审核后归档'
      if (!this.localLocationReady) return '请先补全位置'
      return '保存检测点位'
    }
  },
  mounted() {
    this.loadEnvironment()
    this.loadDetectionRecords()
  },
  onPullDownRefresh() {
    this.refreshEnvironment()
  },
  methods: {
    async loadEnvironment(options = {}) {
      const silent = Boolean(options.silent)
      if (!silent) this.loading = true
      this.errorMessage = ''
      try {
        const response = await getEnvironmentOverview({
          deviceId: this.selectedDeviceId,
          startDate: this.filters.startDate,
          endDate: this.filters.endDate
        })
        if (!response?.success) throw new Error(response?.message || '环境数据加载失败')
        this.applyEnvironment(response)
        this.loadVisualStatus({ silent: true })
        this.loadDetectionRecords({ silent: true })
      } catch (error) {
        this.errorMessage = error?.message || '网络不可用，请稍后重试'
      } finally {
        this.loading = false
        this.refreshing = false
        uni.stopPullDownRefresh()
      }
    },
    async refreshEnvironment() {
      this.refreshing = true
      await this.loadEnvironment({ silent: true })
    },
    applyEnvironment(payload = emptyEnvironment) {
      this.selectedDeviceId = payload.selectedDeviceId || this.selectedDeviceId
      this.devices = payload.devices || []
      this.currentDevice = payload.currentDevice || {}
      this.metrics = payload.metrics || {}
      this.weather = payload.weather || emptyEnvironment.weather
      this.records = payload.records || []
      this.summary = payload.summary || {}
      this.demoMode = Boolean(payload.demoMode)
      this.session = {
        ...this.session,
        demoMode: Boolean(payload.demoMode)
      }
    },
    async loadVisualStatus(options = {}) {
      try {
        const response = await getVisualStatus(this.selectedDeviceId)
        if (!response?.success) throw new Error(response?.message || '视觉监测状态加载失败')
        if (response.selectedDeviceId) this.selectedDeviceId = response.selectedDeviceId
        this.visual = {
          ...emptyVisual,
          ...(response.camera || {})
        }
        if (response.demoMode !== undefined) this.demoMode = Boolean(response.demoMode)
      } catch (error) {
        if (!options.silent) uni.showToast({ title: error?.message || '视觉状态加载失败', icon: 'none' })
        this.visual = {
          ...this.visual,
          message: error?.message || '视觉状态加载失败'
        }
      }
    },
    async loadDetectionRecords(options = {}) {
      this.detectionRecords.loading = !options.silent
      this.detectionRecords.errorMessage = ''
      try {
        if (this.detectionRecords.sourceType === 'review') {
          const response = await getDetectionReviews({ status: 'pending', limit: 200 })
          if (!response?.success) throw new Error(response?.message || '审核记录加载失败')
          this.detectionRecords.reviews = response.records || []
        } else {
          const response = await getDetectionRecords({
            deviceId: this.detectionRecords.sourceType === 'local_upload' ? '' : this.selectedDeviceId,
            sourceType: this.detectionRecords.sourceType,
            startDate: this.filters.startDate,
            endDate: this.filters.endDate
          })
          if (!response?.success) throw new Error(response?.message || '识别记录加载失败')
          this.detectionRecords.records = response.records || []
        }
      } catch (error) {
        this.detectionRecords.errorMessage = error?.message || '识别记录加载失败'
      } finally {
        this.detectionRecords.loading = false
      }
    },
    switchDetectionRecordSource(sourceType) {
      if (sourceType === 'review' && !this.session.isAdmin && !this.demoMode) {
        uni.showToast({ title: '仅管理员可查看待审核队列', icon: 'none' })
        return
      }
      this.detectionRecords.sourceType = sourceType
      this.detectionRecords.records = []
      this.detectionRecords.reviews = []
      this.loadDetectionRecords()
    },
    switchDevice(deviceId) {
      if (!deviceId || deviceId === this.selectedDeviceId) return
      this.selectedDeviceId = deviceId
      this.loadEnvironment()
    },
    async refreshVisualStatus() {
      await this.loadVisualStatus()
      uni.showToast({ title: '状态已刷新', icon: 'none' })
    },
    async startCamera() {
      await this.controlCameraAction('start')
    },
    async stopCamera() {
      uni.showModal({
        title: '停止摄像头',
        content: '确认发送停止摄像头命令？',
        confirmText: '停止',
        confirmColor: '#ef4444',
        success: async (result) => {
          if (result.confirm) await this.controlCameraAction('end')
        }
      })
    },
    async controlCameraAction(action) {
      if (!this.selectedDeviceId || this.cameraBusy) return
      this.cameraBusy = true
      this.cameraBusyAction = action
      try {
        const response = await controlCamera({ deviceId: this.selectedDeviceId, action })
        if (!response?.success) throw new Error(response?.message || '摄像头控制失败')
        if (response.status) this.visual = { ...this.visual, ...response.status }
        uni.showToast({ title: response.message || '命令已发送', icon: 'none' })
        await this.loadVisualStatus({ silent: true })
      } catch (error) {
        uni.showToast({ title: error?.message || '摄像头控制失败', icon: 'none' })
      } finally {
        this.cameraBusy = false
        this.cameraBusyAction = ''
      }
    },
    snapshotDetect() {
      if (!this.selectedDeviceId) {
        uni.showToast({ title: '请先选择设备', icon: 'none' })
        return
      }
      const url = getSnapshotDownloadUrl(this.selectedDeviceId)

      // #ifdef H5
      window.open(url, '_blank')
      // #endif

      // #ifndef H5
      uni.setClipboardData({
        data: url,
        success: () => {
          uni.showModal({
            title: '截图识别入口已准备',
            content: '小程序/App 文件下载将在 Step 12 完整适配。当前已复制截图识别下载链接。',
            showCancel: false
          })
        }
      })
      // #endif
    },
    pickLocalDetectionImage(sourceType) {
      if (this.localDetection.uploading) return
      uni.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        sourceType: [sourceType],
        success: async (result) => {
          const filePath = result.tempFilePaths?.[0]
          if (!filePath) {
            uni.showToast({ title: '未选择图片', icon: 'none' })
            return
          }
          this.localDetection.selectedImage = filePath
          this.localDetection.result = null
          this.localDetection.errorMessage = ''
          this.localDetection.saveResult = null
          await this.uploadLocalDetection()
        },
        fail: (error) => {
          if (!String(error?.errMsg || '').includes('cancel')) {
            uni.showToast({ title: '图片选择失败', icon: 'none' })
          }
        }
      })
    },
    async uploadLocalDetection() {
      if (!this.localDetection.selectedImage || this.localDetection.uploading) return
      this.localDetection.uploading = true
      this.localDetection.errorMessage = ''
      this.localDetection.result = null
      this.localDetection.saveResult = null
      try {
        const payload = {
          filePath: this.localDetection.selectedImage,
          deviceId: this.selectedDeviceId || 'local_upload'
        }
        if (this.localLocationReady) {
          payload.latitude = this.localDetection.location.latitude
          payload.longitude = this.localDetection.location.longitude
        }
        const response = await uploadLocalDetectionImage(payload)
        this.applyLocalDetectionResult(response)
        uni.showToast({ title: response.message || '识别完成', icon: 'none' })
      } catch (error) {
        this.localDetection.errorMessage = error?.message || '图片识别失败，请稍后重试'
      } finally {
        this.localDetection.uploading = false
      }
    },
    applyLocalDetectionResult(response) {
      const latitude = response?.latitude
      const longitude = response?.longitude
      this.localDetection.result = response
      if (this.isValidCoordinate(latitude, longitude)) {
        this.localDetection.location = {
          latitude: Number(latitude),
          longitude: Number(longitude),
          source: response.location_source || 'exif_gps',
          accuracy: null,
          name: ''
        }
      } else {
        this.localDetection.location = { ...emptyLocalDetection.location }
      }
    },
    previewLocalDetectionImage() {
      const urls = [this.localResultImageUrl, this.localDetection.selectedImage].filter(Boolean)
      if (!urls.length) return
      uni.previewImage({ urls, current: urls[0] })
    },
    async useCurrentLocation() {
      if (this.localDetection.locationBusy) return
      this.localDetection.locationBusy = true
      this.localDetection.locationBusyAction = 'current'
      try {
        const result = await new Promise((resolve, reject) => {
          uni.getLocation({ type: 'wgs84', success: resolve, fail: reject })
        })
        this.setLocalDetectionLocation({
          latitude: result.latitude,
          longitude: result.longitude,
          source: 'current',
          accuracy: result.accuracy,
          name: '当前位置'
        })
        uni.showToast({ title: '已使用当前位置', icon: 'none' })
      } catch (error) {
        uni.showToast({ title: '定位失败，请手动输入', icon: 'none' })
      } finally {
        this.localDetection.locationBusy = false
        this.localDetection.locationBusyAction = ''
      }
    },
    async chooseDetectionLocation() {
      if (this.localDetection.locationBusy) return
      this.localDetection.locationBusy = true
      this.localDetection.locationBusyAction = 'map'
      try {
        const result = await new Promise((resolve, reject) => {
          uni.chooseLocation({ success: resolve, fail: reject })
        })
        this.setLocalDetectionLocation({
          latitude: result.latitude,
          longitude: result.longitude,
          source: 'map',
          accuracy: null,
          name: result.name || result.address || '地图选点'
        })
        uni.showToast({ title: '已选择地图位置', icon: 'none' })
      } catch (error) {
        uni.showModal({
          title: '地图选点不可用',
          content: '当前平台可能未配置地图 Key，可先手动输入经纬度。',
          confirmText: '手动输入',
          success: (result) => {
            if (result.confirm) this.openCoordinateSheet()
          }
        })
      } finally {
        this.localDetection.locationBusy = false
        this.localDetection.locationBusyAction = ''
      }
    },
    openCoordinateSheet() {
      this.localDetection.coordinateDraft = {
        latitude: this.localLocationReady ? String(this.localDetection.location.latitude) : '',
        longitude: this.localLocationReady ? String(this.localDetection.location.longitude) : ''
      }
      this.localDetection.showCoordinateSheet = true
    },
    closeCoordinateSheet() {
      this.localDetection.showCoordinateSheet = false
    },
    applyManualCoordinates() {
      const latitude = Number(String(this.localDetection.coordinateDraft.latitude || '').trim())
      const longitude = Number(String(this.localDetection.coordinateDraft.longitude || '').trim())
      if (!this.isValidCoordinate(latitude, longitude)) {
        uni.showToast({ title: '经纬度格式不正确', icon: 'none' })
        return
      }
      this.setLocalDetectionLocation({ latitude, longitude, source: 'manual', accuracy: null, name: '手动输入' })
      this.closeCoordinateSheet()
      uni.showToast({ title: '坐标已补全', icon: 'none' })
    },
    setLocalDetectionLocation(location) {
      this.localDetection.location = {
        latitude: Number(location.latitude),
        longitude: Number(location.longitude),
        source: location.source || 'manual',
        accuracy: location.accuracy ?? null,
        name: location.name || ''
      }
    },
    async saveDetectionPoint() {
      if (!this.localDetection.result || this.localDetection.saving) return
      if (!this.localCanSavePoint) {
        uni.showToast({ title: this.localSaveButtonLabel, icon: 'none' })
        return
      }
      this.localDetection.saving = true
      try {
        const result = this.localDetection.result
        const response = await saveLocalDetectionPoint({
          device_id: result.device_id || this.selectedDeviceId || 'local_upload',
          ant_count: this.localTargetCount,
          latitude: this.localDetection.location.latitude,
          longitude: this.localDetection.location.longitude,
          species: this.localSpeciesEntries.map((item) => item.name).join(',') || '小火蚁',
          image_filename: result.filename,
          vector_id: result.vector_id,
          detection_record_id: result.detection_record_id,
          pending_review_id: result.pending_review_id,
          location_accuracy: this.localDetection.location.accuracy,
          sample_method: this.localDetection.location.source || 'manual'
        })
        if (!response?.success) throw new Error(response?.message || '保存失败')
        this.localDetection.saveResult = response
        this.localDetection.result = {
          ...this.localDetection.result,
          latitude: response.latitude,
          longitude: response.longitude,
          location_status: 'located'
        }
        uni.showToast({ title: response.message || '点位已保存', icon: 'none' })
      } catch (error) {
        uni.showToast({ title: error?.message || '保存失败', icon: 'none' })
      } finally {
        this.localDetection.saving = false
      }
    },
    toDisplayImageUrl(path) {
      return toAssetUrl(path || '')
    },
    previewDetectionRecord(record) {
      const url = this.toDisplayImageUrl(record?.url || record?.image_url || record?.raw_image_url)
      if (!url) return
      uni.previewImage({ urls: [url], current: url })
    },
    openDetectionRecordDetail(record) {
      this.detectionRecords.detailRecord = record
    },
    closeDetectionRecordDetail() {
      this.detectionRecords.detailRecord = null
    },
    openCorrectCountSheet(record) {
      this.detectionRecords.correctingRecord = record
      this.detectionRecords.correctDraft = { antCount: String(record?.ant_count ?? 0) }
      this.detectionRecords.showCorrectSheet = true
    },
    closeCorrectCountSheet() {
      this.detectionRecords.showCorrectSheet = false
      this.detectionRecords.correctingRecord = null
    },
    async submitCorrectCount() {
      const record = this.detectionRecords.correctingRecord
      const antCount = Number(this.detectionRecords.correctDraft.antCount)
      if (!record?.id || !Number.isInteger(antCount) || antCount < 0) {
        uni.showToast({ title: '请输入有效数量', icon: 'none' })
        return
      }
      try {
        const response = await correctDetectionRecord(record.id, antCount)
        if (!response?.success) throw new Error(response?.message || '勘误失败')
        uni.showToast({ title: response.message || '数量已更新', icon: 'none' })
        this.closeCorrectCountSheet()
        this.closeDetectionRecordDetail()
        await this.loadDetectionRecords({ silent: true })
      } catch (error) {
        uni.showToast({ title: error?.message || '勘误失败', icon: 'none' })
      }
    },
    confirmDeleteDetectionRecord(record) {
      if (!record) return
      uni.showModal({
        title: '删除识别记录',
        content: `确认删除 ${record.filename || record.id}？`,
        confirmText: '删除',
        confirmColor: '#ef4444',
        success: async (result) => {
          if (result.confirm) await this.deleteDetectionRecordItem(record)
        }
      })
    },
    async deleteDetectionRecordItem(record) {
      try {
        const payload = record.source_type === 'local_upload'
          ? { source_type: 'local_upload', record_ids: [record.id] }
          : { source_type: 'realtime_device', device_id: record.device_id || this.selectedDeviceId, filenames: [record.relative_path || record.filename] }
        const response = await deleteDetectionRecords(payload)
        if (!response?.success) throw new Error(response?.message || '删除失败')
        uni.showToast({ title: response.message || '已删除', icon: 'none' })
        this.closeDetectionRecordDetail()
        await this.loadDetectionRecords({ silent: true })
      } catch (error) {
        uni.showToast({ title: error?.message || '删除失败', icon: 'none' })
      }
    },
    approveReview(review) {
      if (!review?.id) return
      if (!this.isValidCoordinate(review.latitude, review.longitude)) {
        uni.showToast({ title: '审核通过前需要补全坐标', icon: 'none' })
        return
      }
      uni.showModal({
        title: '审核通过',
        content: '确认将该待审核记录归档为小火蚁点位？',
        confirmText: '通过',
        success: async (result) => {
          if (!result.confirm) return
          try {
            const response = await approveDetectionReview({
              review_id: review.id,
              ant_count: Math.max(1, Number(review.target_count || review.detected_count || 1)),
              latitude: review.latitude,
              longitude: review.longitude,
              species: '小火蚁'
            })
            if (!response?.success) throw new Error(response?.message || '审核失败')
            uni.showToast({ title: response.message || '已审核通过', icon: 'none' })
            await this.loadDetectionRecords({ silent: true })
          } catch (error) {
            uni.showToast({ title: error?.message || '审核失败', icon: 'none' })
          }
        }
      })
    },
    rejectReview(review) {
      if (!review?.id) return
      uni.showModal({
        title: '审核拒绝',
        content: '确认驳回该待审核记录？',
        confirmText: '拒绝',
        confirmColor: '#ef4444',
        success: async (result) => {
          if (!result.confirm) return
          try {
            const response = await rejectDetectionReview({ review_id: review.id, review_note: '移动端审核拒绝' })
            if (!response?.success) throw new Error(response?.message || '拒绝失败')
            uni.showToast({ title: response.message || '已拒绝', icon: 'none' })
            await this.loadDetectionRecords({ silent: true })
          } catch (error) {
            uni.showToast({ title: error?.message || '拒绝失败', icon: 'none' })
          }
        }
      })
    },
    deleteReview(review) {
      if (!review?.id) return
      uni.showModal({
        title: '删除待审核记录',
        content: '确认删除该待审核记录及关联图片？',
        confirmText: '删除',
        confirmColor: '#ef4444',
        success: async (result) => {
          if (!result.confirm) return
          try {
            const response = await deleteDetectionReview(review.id)
            if (!response?.success) throw new Error(response?.message || '删除失败')
            uni.showToast({ title: response.message || '已删除', icon: 'none' })
            await this.loadDetectionRecords({ silent: true })
          } catch (error) {
            uni.showToast({ title: error?.message || '删除失败', icon: 'none' })
          }
        }
      })
    },
    exportDetectionRecords() {
      uni.showToast({ title: '导出文件将在 Step 12 完整适配', icon: 'none' })
    },
    recordStatusLabel(record) {
      if (record.location_status === 'located') return '已定位'
      if (record.risk_level === 'review') return '待确认'
      return '待补全'
    },
    recordStatusClass(record) {
      if (record.location_status === 'located') return 'record-status-pill--located'
      if (record.risk_level === 'review') return 'record-status-pill--review'
      return 'record-status-pill--pending'
    },
    coordinateLabel(record) {
      if (this.isValidCoordinate(record?.latitude, record?.longitude)) return '有坐标'
      return '缺坐标'
    },
    isValidCoordinate(latitude, longitude) {
      const lat = Number(latitude)
      const lon = Number(longitude)
      return Number.isFinite(lat) && Number.isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180
    },
    formatCoordinate(value) {
      const number = Number(value)
      return Number.isFinite(number) ? number.toFixed(6) : '--'
    },
    openFilterSheet() {
      this.filterDraft = { ...this.filters }
      this.showFilterSheet = true
    },
    closeFilterSheet() {
      this.showFilterSheet = false
    },
    handleDateChange(key, event) {
      this.filterDraft = {
        ...this.filterDraft,
        [key]: event.detail.value
      }
    },
    applyPreset(days) {
      const today = new Date()
      const start = new Date(today)
      start.setDate(today.getDate() - Number(days || 0))
      this.filterDraft = {
        startDate: this.formatDate(start),
        endDate: this.formatDate(today)
      }
    },
    clearFilters() {
      this.filters = { startDate: '', endDate: '' }
      this.filterDraft = { ...this.filters }
      this.closeFilterSheet()
      this.loadEnvironment()
    },
    applyFilters() {
      if (this.filterDraft.startDate && this.filterDraft.endDate && this.filterDraft.startDate > this.filterDraft.endDate) {
        uni.showToast({ title: '开始日期不能晚于结束日期', icon: 'none' })
        return
      }
      this.filters = { ...this.filterDraft }
      this.closeFilterSheet()
      this.loadEnvironment()
    },
    confirmDelete(record) {
      if (!record?.id || this.deleting) return
      uni.showModal({
        title: '删除环境记录',
        content: `确认删除 ${this.formatRecordTime(record.recordTime)} 的环境记录？`,
        confirmText: '删除',
        confirmColor: '#ef4444',
        success: async (result) => {
          if (!result.confirm) return
          await this.deleteRecord(record)
        }
      })
    },
    async deleteRecord(record) {
      this.deleting = true
      try {
        const response = await deleteEnvironmentRecords({
          deviceId: this.selectedDeviceId,
          recordIds: [record.id]
        })
        if (!response?.success) throw new Error(response?.message || '删除失败')
        uni.showToast({ title: response.message || '已删除', icon: 'none' })
        await this.loadEnvironment({ silent: true })
      } catch (error) {
        uni.showToast({ title: error?.message || '删除失败', icon: 'none' })
      } finally {
        this.deleting = false
      }
    },
    exportRecords() {
      if (!this.selectedDeviceId) {
        uni.showToast({ title: '请先选择设备', icon: 'none' })
        return
      }
      const url = getEnvironmentExportUrl({
        deviceId: this.selectedDeviceId,
        startDate: this.filters.startDate,
        endDate: this.filters.endDate
      })

      // #ifdef H5
      window.open(url, '_blank')
      // #endif

      // #ifndef H5
      uni.setClipboardData({
        data: url,
        success: () => {
          uni.showModal({
            title: '导出链接已复制',
            content: '小程序/App 完整文件下载将在 Step 12 适配。当前可在浏览器中打开链接下载 CSV。',
            showCancel: false
          })
        }
      })
      // #endif
    },
    metricHint(key) {
      const value = this.toNumber(this.metrics[key])
      if (value === null) return '暂无实时数据'
      if (key === 'temperature') return value >= 30 ? '偏高，注意通风' : '适宜监测'
      if (key === 'humidity') return value >= 80 ? '湿度偏高' : '波动正常'
      return '气压稳定'
    },
    toNumber(value) {
      const number = Number(value)
      return Number.isFinite(number) ? number : null
    },
    formatNumber(value) {
      const number = this.toNumber(value)
      if (number === null) return '--'
      return Math.abs(number) >= 100 ? String(Math.round(number)) : String(Number(number.toFixed(1)))
    },
    formatDate(date) {
      const year = date.getFullYear()
      const month = `${date.getMonth() + 1}`.padStart(2, '0')
      const day = `${date.getDate()}`.padStart(2, '0')
      return `${year}-${month}-${day}`
    },
    formatForecastDate(value) {
      const text = String(value || '')
      return text.length >= 10 ? text.slice(5) : text || '--'
    },
    shortRecordTime(value) {
      const text = String(value || '')
      return text.length >= 16 ? text.slice(11, 16) : text
    },
    formatRecordTime(value) {
      const text = String(value || '')
      return text.length >= 16 ? `${text.slice(5, 10)} ${text.slice(11, 16)}` : text || '--'
    },
    shortTime(value) {
      const text = String(value || '')
      return text.length >= 16 ? text.slice(11, 16) : text || '--'
    }
  }
}
</script>

<style scoped>
.environment-page {
  padding-bottom: 112px;
}

.environment-loading {
  padding-top: 12px;
}

.device-strip-wrap {
  margin: 0 -20px 18px;
}

.device-strip {
  width: 100%;
  white-space: nowrap;
}

.device-chip {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 156px;
  margin-left: 20px;
  padding: 13px 14px;
  border: 1px solid rgba(17, 24, 39, 0.06);
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.78);
  box-shadow: 0 8px 22px rgba(15, 23, 42, 0.05);
}

.device-chip:last-child {
  margin-right: 20px;
}

.device-chip--active {
  border-color: rgba(37, 99, 235, 0.22);
  background: #ffffff;
  box-shadow: var(--am-shadow-card);
}

.device-chip__name,
.device-chip__status {
  display: block;
}

.device-chip__name {
  color: var(--am-color-text);
  font-size: 14px;
  font-weight: 850;
}

.device-chip__status {
  color: var(--am-color-warning);
  font-size: 12px;
  font-weight: 800;
}

.device-chip__status--online {
  color: var(--am-color-success);
}

.offline-banner,
.section-card,
.metric-card {
  border: 1px solid var(--am-color-border);
  border-radius: 24px;
  background: #ffffff;
  box-shadow: var(--am-shadow-card);
}

.offline-banner {
  margin-bottom: 16px;
  padding: 16px;
  background: #fff7ed;
}

.offline-banner__title,
.offline-banner__body {
  display: block;
}

.offline-banner__title {
  color: var(--am-color-warning);
  font-size: 15px;
  font-weight: 900;
}

.offline-banner__body {
  margin-top: 6px;
  color: var(--am-color-text-subtle);
  font-size: 13px;
  line-height: 1.55;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}

.metric-card {
  min-height: 118px;
  padding: 16px 12px;
}

.metric-card__label,
.metric-card__hint {
  display: block;
}

.metric-card__label {
  color: var(--am-color-text-muted);
  font-size: 12px;
  font-weight: 750;
}

.metric-card__value-row {
  display: flex;
  align-items: flex-end;
  gap: 3px;
  margin-top: 10px;
}

.metric-card__value {
  color: var(--am-color-text);
  font-size: 27px;
  font-weight: 900;
  letter-spacing: -0.04em;
}

.metric-card__unit {
  margin-bottom: 4px;
  color: var(--am-color-text-muted);
  font-size: 11px;
  font-weight: 800;
}

.metric-card__hint {
  margin-top: 9px;
  color: var(--am-color-text-subtle);
  font-size: 11px;
  line-height: 1.35;
}

.section-card {
  margin-bottom: 16px;
  padding: 18px;
}

.visual-card {
  padding: 18px;
}

.visual-header {
  align-items: center;
}

.visual-status-pill {
  flex: 0 0 auto;
  min-height: 30px;
  padding: 7px 11px;
  color: var(--am-color-warning);
  border-radius: 999px;
  background: var(--am-color-warning-soft);
  font-size: 12px;
  font-weight: 850;
}

.visual-status-pill--online {
  color: var(--am-color-success);
  background: var(--am-color-success-soft);
}

.video-frame {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 190px;
  padding: 22px;
  border-radius: 24px;
  background: #111827;
  text-align: center;
}

.video-frame__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  color: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.08);
  font-size: 24px;
  font-weight: 800;
}

.video-frame__title,
.video-frame__body {
  display: block;
}

.video-frame__title {
  margin-top: 14px;
  color: #ffffff;
  font-size: 18px;
  font-weight: 900;
}

.video-frame__body {
  max-width: 270px;
  margin-top: 8px;
  color: rgba(255, 255, 255, 0.66);
  font-size: 13px;
  line-height: 1.55;
}

.visual-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 12px;
}

.visual-stat {
  padding: 12px 10px;
  border-radius: 17px;
  background: #f8fafc;
}

.visual-stat__label,
.visual-stat__value {
  display: block;
}

.visual-stat__label {
  color: var(--am-color-text-muted);
  font-size: 11px;
  font-weight: 800;
}

.visual-stat__value {
  overflow: hidden;
  margin-top: 5px;
  color: var(--am-color-text);
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 900;
}

.visual-notice {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  margin-top: 12px;
  padding: 9px 14px;
  color: var(--am-color-text-subtle);
  border-radius: 999px;
  background: rgba(17, 24, 39, 0.04);
  font-size: 12px;
  font-weight: 750;
  line-height: 1.3;
  text-align: center;
}

.camera-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 9px;
  margin-top: 14px;
}

.camera-button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 104px;
  min-height: 36px;
  padding: 0 16px;
  color: var(--am-color-text-subtle);
  border-radius: 18px;
  background: rgba(17, 24, 39, 0.06);
  font-size: 12px;
  font-weight: 850;
  line-height: 1;
}

.camera-button--primary {
  color: #ffffff;
  background: var(--am-color-primary);
  box-shadow: var(--am-shadow-button);
}

.camera-button--plain {
  color: var(--am-color-primary);
  background: var(--am-color-primary-soft);
}

.camera-button[disabled] {
  opacity: 0.5;
}

.local-detection-card {
  overflow: hidden;
}

.local-detection-header {
  align-items: center;
}

.local-mode-pill,
.location-status-pill {
  flex: 0 0 auto;
  min-height: 30px;
  padding: 7px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 850;
}

.local-mode-pill {
  color: var(--am-color-primary);
  background: var(--am-color-primary-soft);
}

.local-upload-panel {
  border: 1px dashed rgba(37, 99, 235, 0.22);
  border-radius: 24px;
  background: #f8fafc;
}

.local-upload-panel--active {
  overflow: hidden;
  border-style: solid;
  background: #111827;
}

.local-preview-wrap {
  position: relative;
  overflow: hidden;
  height: 210px;
  border-radius: 24px;
  background: #111827;
}

.local-preview-image {
  width: 100%;
  height: 100%;
}

.local-preview-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  background: rgba(15, 23, 42, 0.46);
  font-size: 15px;
  font-weight: 900;
}

.local-error-card,
.detection-progress-card,
.review-notice,
.save-success-card {
  margin-top: 12px;
  padding: 14px;
  border-radius: 18px;
  font-size: 13px;
  line-height: 1.55;
}

.local-error-card {
  color: var(--am-color-danger);
  background: var(--am-color-danger-soft);
}

.local-actions,
.location-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
  margin-top: 14px;
}

.local-actions {
  justify-content: center;
}

.local-action,
.location-action {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 38px;
  padding: 0 15px;
  color: var(--am-color-text-subtle);
  border-radius: 999px;
  background: rgba(17, 24, 39, 0.06);
  font-size: 12px;
  font-weight: 850;
  line-height: 1;
}

.local-action--primary {
  color: #ffffff;
  background: var(--am-color-primary);
  box-shadow: var(--am-shadow-button);
}

.local-action--plain {
  color: var(--am-color-primary);
  background: var(--am-color-primary-soft);
}

.local-action[disabled],
.location-action[disabled],
.save-point-button[disabled] {
  opacity: 0.48;
}

.detection-progress-card {
  background: var(--am-color-primary-soft);
}

.detection-progress-card__title,
.detection-progress-card__body,
.save-success-card__title,
.save-success-card__body {
  display: block;
}

.detection-progress-card__title,
.save-success-card__title {
  color: var(--am-color-text);
  font-size: 15px;
  font-weight: 900;
}

.detection-progress-card__body,
.save-success-card__body {
  margin-top: 4px;
  color: var(--am-color-text-subtle);
  font-size: 13px;
  line-height: 1.55;
}

.detection-result-card {
  margin-top: 14px;
  padding: 14px;
  border-radius: 22px;
  background: #f8fafc;
}

.result-summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.result-summary {
  padding: 12px 10px;
  border-radius: 17px;
  background: #ffffff;
}

.result-summary--target {
  background: var(--am-color-success-soft);
}

.result-summary__label,
.result-summary__value {
  display: block;
}

.result-summary__label {
  color: var(--am-color-text-muted);
  font-size: 11px;
  font-weight: 800;
}

.result-summary__value {
  margin-top: 6px;
  color: var(--am-color-text);
  font-size: 24px;
  font-weight: 900;
  letter-spacing: -0.04em;
}

.detection-result-image {
  width: 100%;
  height: 190px;
  margin-top: 12px;
  border-radius: 20px;
  background: #111827;
}

.species-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.species-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  padding: 0 10px;
  color: var(--am-color-text-subtle);
  border-radius: 999px;
  background: #ffffff;
  font-size: 12px;
  font-weight: 800;
}

.species-chip__count {
  color: var(--am-color-text);
  font-weight: 900;
}

.review-notice {
  color: var(--am-color-warning);
  background: var(--am-color-warning-soft);
}

.location-complete-card {
  margin-top: 14px;
  padding: 14px;
  border-radius: 22px;
  background: #fff7ed;
}

.location-complete-card--ready {
  background: rgba(16, 185, 129, 0.08);
}

.location-complete-card__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.location-complete-card__title,
.location-complete-card__body,
.coordinate-card__label,
.coordinate-card__value {
  display: block;
}

.location-complete-card__title {
  color: var(--am-color-text);
  font-size: 15px;
  font-weight: 900;
}

.location-complete-card__body {
  margin-top: 4px;
  color: var(--am-color-text-subtle);
  font-size: 13px;
  line-height: 1.5;
}

.location-status-pill {
  color: var(--am-color-warning);
  background: var(--am-color-warning-soft);
}

.location-complete-card--ready .location-status-pill {
  color: var(--am-color-success);
  background: var(--am-color-success-soft);
}

.coordinate-card {
  margin-top: 12px;
  padding: 12px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.72);
}

.coordinate-card__label {
  color: var(--am-color-text-muted);
  font-size: 11px;
  font-weight: 800;
}

.coordinate-card__value {
  margin-top: 5px;
  color: var(--am-color-text);
  font-size: 13px;
  font-weight: 900;
}

.location-action {
  flex: 1;
  min-width: 92px;
  color: var(--am-color-primary);
  background: rgba(255, 255, 255, 0.72);
}

.save-success-card {
  color: var(--am-color-success);
  background: var(--am-color-success-soft);
}

.save-point-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 50px;
  margin-top: 14px;
  color: #ffffff;
  border-radius: 20px;
  background: var(--am-color-primary);
  box-shadow: var(--am-shadow-button);
  font-size: 15px;
  font-weight: 900;
  line-height: 1;
}

.detection-records-card {
  padding: 18px;
}

.records-review-header {
  align-items: center;
}

.record-source-tabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding: 5px;
  border-radius: 999px;
  background: rgba(17, 24, 39, 0.04);
}

.record-source-tab {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 34px;
  color: var(--am-color-text-subtle);
  border-radius: 999px;
  font-size: 12px;
  font-weight: 850;
  line-height: 1;
}

.record-source-tab--active {
  color: #ffffff;
  background: var(--am-color-primary);
  box-shadow: 0 8px 18px rgba(37, 99, 235, 0.16);
}

.record-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 14px;
  margin-bottom: 12px;
}

.record-toolbar__meta {
  color: var(--am-color-text-subtle);
  font-size: 12px;
  font-weight: 800;
}

.record-toolbar__actions,
.review-actions-row,
.record-chip-row {
  display: flex;
  gap: 8px;
}

.records-loading-card {
  padding: 16px;
  color: var(--am-color-text-subtle);
  border-radius: 18px;
  background: #f8fafc;
  font-size: 13px;
  font-weight: 800;
}

.detection-record-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.detection-record-card {
  display: flex;
  gap: 12px;
  padding: 12px;
  border: 1px solid rgba(17, 24, 39, 0.06);
  border-radius: 20px;
  background: #f8fafc;
}

.review-record-card {
  background: #fff7ed;
}

.detection-record-thumb {
  flex: 0 0 auto;
  width: 86px;
  height: 86px;
  border-radius: 18px;
  background: #111827;
}

.detection-record-main {
  min-width: 0;
  flex: 1;
}

.detection-record-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.detection-record-title,
.detection-record-meta,
.detection-record-subtle {
  display: block;
}

.detection-record-title {
  color: var(--am-color-text);
  font-size: 17px;
  font-weight: 900;
}

.detection-record-meta,
.detection-record-subtle {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.detection-record-meta {
  margin-top: 6px;
  color: var(--am-color-text-subtle);
  font-size: 12px;
  font-weight: 750;
}

.detection-record-subtle {
  margin-top: 4px;
  color: var(--am-color-text-muted);
  font-size: 11px;
  font-weight: 700;
}

.record-status-pill,
.mini-chip {
  flex: 0 0 auto;
  min-height: 26px;
  padding: 5px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 850;
}

.record-status-pill--located {
  color: var(--am-color-success);
  background: var(--am-color-success-soft);
}

.record-status-pill--pending,
.record-status-pill--review {
  color: var(--am-color-warning);
  background: var(--am-color-warning-soft);
}

.record-chip-row {
  margin-top: 8px;
}

.mini-chip {
  color: var(--am-color-text-subtle);
  background: #ffffff;
}

.review-actions-row {
  flex-wrap: wrap;
  margin-top: 10px;
}

.review-action {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 32px;
  padding: 0 12px;
  color: var(--am-color-text-subtle);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.78);
  font-size: 12px;
  font-weight: 850;
  line-height: 1;
}

.review-action--approve {
  color: var(--am-color-success);
  background: var(--am-color-success-soft);
}

.review-action--danger,
.sheet-button--danger {
  color: var(--am-color-danger);
  background: var(--am-color-danger-soft);
  box-shadow: none;
}

.detection-detail-sheet {
  padding-bottom: calc(28px + env(safe-area-inset-bottom));
}

.detail-preview-image {
  width: 100%;
  height: 210px;
  border-radius: 22px;
  background: #111827;
}

.detail-info-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 12px;
}

.detail-info-cell {
  padding: 12px 10px;
  border-radius: 16px;
  background: #f8fafc;
}

.detail-info-cell__label,
.detail-info-cell__value {
  display: block;
}

.detail-info-cell__label {
  color: var(--am-color-text-muted);
  font-size: 11px;
  font-weight: 800;
}

.detail-info-cell__value {
  margin-top: 5px;
  color: var(--am-color-text);
  font-size: 14px;
  font-weight: 900;
}

.coordinate-sheet {
  padding-bottom: calc(28px + env(safe-area-inset-bottom));
}

.coordinate-fields {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.coordinate-field {
  padding: 12px 14px;
  border-radius: 18px;
  background: #f8fafc;
}

.coordinate-field__label {
  display: block;
  color: var(--am-color-text-muted);
  font-size: 12px;
  font-weight: 800;
}

.coordinate-input {
  width: 100%;
  min-height: 34px;
  margin-top: 4px;
  color: var(--am-color-text);
  font-size: 16px;
  font-weight: 850;
}

.section-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.section-title,
.section-subtitle {
  display: block;
}

.section-title {
  color: var(--am-color-text);
  font-size: 18px;
  font-weight: 900;
}

.section-subtitle {
  margin-top: 4px;
  color: var(--am-color-text-subtle);
  font-size: 12px;
  line-height: 1.45;
}

.range-tabs {
  display: flex;
  gap: 5px;
  padding: 4px;
  border-radius: 999px;
  background: rgba(17, 24, 39, 0.04);
}

.range-tab {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 30px;
  padding: 0 10px;
  color: var(--am-color-text-subtle);
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  line-height: 1;
}

.range-tab--active {
  color: #ffffff;
  background: var(--am-color-primary);
}

.weather-notice {
  padding: 14px;
  color: var(--am-color-warning);
  border-radius: 18px;
  background: var(--am-color-warning-soft);
  font-size: 13px;
  line-height: 1.55;
}

.forecast-strip {
  width: 100%;
  white-space: nowrap;
}

.forecast-card {
  display: inline-flex;
  flex-direction: column;
  min-width: 104px;
  margin-right: 10px;
  padding: 14px;
  border: 1px solid rgba(17, 24, 39, 0.06);
  border-radius: 20px;
  background: #f8fafc;
}

.forecast-card__date,
.forecast-card__text,
.forecast-card__temp,
.forecast-card__meta {
  display: block;
}

.forecast-card__date {
  color: var(--am-color-text-muted);
  font-size: 12px;
  font-weight: 750;
}

.forecast-card__text {
  margin-top: 10px;
  color: var(--am-color-text);
  font-size: 15px;
  font-weight: 900;
}

.forecast-card__temp {
  margin-top: 8px;
  color: var(--am-color-primary);
  font-size: 14px;
  font-weight: 850;
}

.forecast-card__meta {
  margin-top: 5px;
  color: var(--am-color-text-subtle);
  font-size: 11px;
  font-weight: 700;
}

.summary-pill {
  min-height: 30px;
  padding: 7px 11px;
  color: var(--am-color-primary);
  border-radius: 999px;
  background: var(--am-color-primary-soft);
  font-size: 12px;
  font-weight: 850;
}

.records-header {
  align-items: center;
}

.record-actions {
  display: flex;
  gap: 8px;
}

.ghost-button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 34px;
  padding: 0 12px;
  color: var(--am-color-text-subtle);
  border-radius: 999px;
  background: rgba(17, 24, 39, 0.05);
  font-size: 13px;
  font-weight: 850;
  line-height: 1;
}

.ghost-button--primary {
  color: var(--am-color-primary);
  background: var(--am-color-primary-soft);
}

.record-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.detection-record-list--scroll,
.record-list--scroll {
  position: relative;
  overflow: hidden;
  padding-right: 2px;
}

.detection-record-list--scroll {
  max-height: min(430px, 48vh);
}

.record-list--scroll {
  max-height: min(420px, 46vh);
}

.detection-record-list--long,
.record-list--long {
  border-radius: 20px;
  box-shadow: inset 0 -18px 20px -22px rgba(17, 24, 39, 0.36);
}

.record-card {
  position: relative;
  padding: 15px;
  border: 1px solid rgba(17, 24, 39, 0.06);
  border-radius: 20px;
  background: #f8fafc;
}

.record-card__main {
  padding-right: 54px;
}

.record-card__time,
.record-card__device {
  display: block;
}

.record-card__time {
  color: var(--am-color-text);
  font-size: 15px;
  font-weight: 900;
}

.record-card__device {
  margin-top: 4px;
  color: var(--am-color-text-muted);
  font-size: 12px;
  font-weight: 750;
}

.record-card__metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 14px;
}

.record-metric {
  padding: 10px;
  border-radius: 15px;
  background: #ffffff;
}

.record-metric__value,
.record-metric__label {
  display: block;
}

.record-metric__value {
  color: var(--am-color-text);
  font-size: 16px;
  font-weight: 900;
}

.record-metric__label {
  margin-top: 3px;
  color: var(--am-color-text-muted);
  font-size: 11px;
  font-weight: 750;
}

.delete-button {
  position: absolute;
  right: 12px;
  top: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 30px;
  padding: 0 10px;
  color: var(--am-color-danger);
  border-radius: 999px;
  background: var(--am-color-danger-soft);
  font-size: 12px;
  font-weight: 850;
  line-height: 1;
}

.delete-button[disabled] {
  opacity: 0.45;
}

.sheet-mask {
  position: fixed;
  z-index: 60;
  inset: 0;
  display: flex;
  align-items: flex-end;
  background: rgba(15, 23, 42, 0.32);
}

.filter-sheet {
  width: 100%;
  padding: 10px 20px 28px;
  border-radius: 28px 28px 0 0;
  background: #ffffff;
  box-shadow: 0 -16px 48px rgba(15, 23, 42, 0.16);
}

.filter-sheet__handle {
  width: 42px;
  height: 5px;
  margin: 0 auto 16px;
  border-radius: 999px;
  background: rgba(17, 24, 39, 0.16);
}

.filter-sheet__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18px;
}

.filter-sheet__title {
  color: var(--am-color-text);
  font-size: 20px;
  font-weight: 900;
}

.filter-sheet__close {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 34px;
  padding: 0 10px;
  color: var(--am-color-text-subtle);
  font-size: 14px;
  font-weight: 800;
  line-height: 1;
}

.preset-row {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}

.preset-button {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  min-height: 40px;
  color: var(--am-color-primary);
  border-radius: 16px;
  background: var(--am-color-primary-soft);
  font-size: 14px;
  font-weight: 850;
  line-height: 1;
}

.date-fields {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.date-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px;
  border-radius: 18px;
  background: #f8fafc;
}

.date-field__label,
.date-field__value {
  font-size: 14px;
  font-weight: 850;
}

.date-field__label {
  color: var(--am-color-text-subtle);
}

.date-field__value {
  color: var(--am-color-text);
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
  background: var(--am-color-primary);
  box-shadow: var(--am-shadow-button);
  font-size: 15px;
  font-weight: 900;
  line-height: 1;
}

.sheet-button--secondary {
  color: var(--am-color-text-subtle);
  background: rgba(17, 24, 39, 0.06);
  box-shadow: none;
}

@media (max-width: 340px) {
  .metrics-grid {
    grid-template-columns: 1fr;
  }

  .metric-card {
    min-height: auto;
  }
}

/* Field operations refresh */
.device-strip-wrap {
  margin: 0 -16px 14px;
}

.device-chip {
  min-width: 142px;
  margin-left: 16px;
  border-color: var(--am-color-border);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.78);
  box-shadow: none;
}

.device-chip:last-child {
  margin-right: 16px;
}

.device-chip--active {
  border-color: rgba(15, 118, 110, 0.22);
  background: var(--am-color-primary-soft);
  box-shadow: none;
}

.offline-banner,
.section-card,
.metric-card {
  border-color: var(--am-color-border);
  border-radius: var(--am-radius-xl);
  background: rgba(255, 255, 255, 0.94);
  box-shadow: var(--am-shadow-card);
}

.metrics-grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.metric-card {
  min-height: 104px;
  background: var(--am-color-surface-field);
}

.metric-card__label,
.metric-card__hint {
  font-weight: 850;
}

.section-card {
  padding: 16px;
}

.section-title {
  font-size: 19px;
  font-weight: 950;
}

.section-subtitle {
  font-size: 13px;
}

.visual-card,
.local-detection-card,
.detection-records-card {
  position: relative;
}

.visual-card::before,
.local-detection-card::before,
.detection-records-card::before {
  display: block;
  margin-bottom: 10px;
  color: var(--am-color-primary);
  font-size: 12px;
  font-weight: 950;
  letter-spacing: 0.04em;
}

.visual-card::before {
  content: 'STEP 01 · CAMERA';
}

.local-detection-card::before {
  content: 'STEP 02 · DETECTION';
}

.detection-records-card::before {
  content: 'STEP 03 · RECORDS';
}

.video-frame,
.local-upload-panel--active,
.local-preview-wrap,
.detection-record-thumb,
.detail-preview-image,
.detection-result-image {
  background: #13201d;
}

.video-frame {
  min-height: 172px;
  border-radius: 22px;
}

.video-frame__icon {
  border-radius: 17px;
}

.visual-stats,
.result-summary-grid,
.detail-info-grid,
.record-card__metrics {
  gap: 8px;
}

.visual-stat,
.result-summary,
.detail-info-cell,
.record-metric,
.forecast-card,
.records-loading-card,
.detection-result-card,
.coordinate-field,
.date-field {
  background: var(--am-color-surface-field);
}

.camera-actions,
.local-actions,
.location-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

.camera-button,
.local-action,
.location-action {
  width: 100%;
  min-height: 44px;
  border-radius: 15px;
  background: var(--am-color-surface-soft);
  font-size: 13px;
}

.camera-button--primary,
.local-action--primary,
.save-point-button,
.sheet-button,
.record-source-tab--active {
  background: linear-gradient(180deg, var(--am-color-primary), var(--am-color-primary-strong));
  box-shadow: var(--am-shadow-button);
}

.camera-button--plain,
.local-action--plain,
.location-action,
.ghost-button--primary,
.summary-pill,
.preset-button {
  color: var(--am-color-primary);
  background: var(--am-color-primary-soft);
}

.local-upload-panel {
  border-color: rgba(15, 118, 110, 0.24);
  background: var(--am-color-surface-field);
}

.detection-record-card,
.record-card {
  border-color: var(--am-color-border);
  border-radius: 20px;
  background: var(--am-color-surface-field);
}

.review-record-card {
  background: #fff7ed;
}

.record-source-tabs,
.range-tabs {
  background: var(--am-color-surface-soft);
}

.record-source-tab--active,
.range-tab--active {
  background: var(--am-color-primary);
}

.save-point-button {
  border-radius: 16px;
}

.sheet-mask {
  background: rgba(15, 23, 42, 0.44);
}

.filter-sheet {
  background: rgba(255, 255, 255, 0.98);
}

@media (min-width: 720px) {
  .camera-actions,
  .local-actions,
  .location-actions {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
