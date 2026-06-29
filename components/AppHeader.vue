<template>
  <view class="app-header">
    <view>
      <text class="app-header__eyebrow">{{ eyebrow }}</text>
      <text class="app-header__title">{{ title }}</text>
      <text v-if="description" class="app-header__description">{{ description }}</text>
    </view>
    <view class="app-header__actions">
      <slot name="action" />
      <view v-if="showSettings && sessionLabel" class="app-header__session" :class="{ 'app-header__session--demo': session.demoMode }">
        <text>{{ sessionLabel }}</text>
      </view>
      <button v-if="showSettings" class="app-header__settings tap-target" aria-label="打开用户设置" @click="openSettings">
        <text class="app-header__settings-dot" />
        <text class="app-header__settings-text">我</text>
      </button>
    </view>
  </view>
</template>

<script>
import { getSession, getSessionLabel, restoreSession } from '@/src/auth/session.js'

export default {
  name: 'AppHeader',
  props: {
    eyebrow: {
      type: String,
      default: '小火蚁智能监测'
    },
    title: {
      type: String,
      required: true
    },
    description: {
      type: String,
      default: ''
    },
    showSettings: {
      type: Boolean,
      default: true
    }
  },
  data() {
    return {
      session: getSession()
    }
  },
  computed: {
    sessionLabel() {
      if (!this.session.username && !this.session.demoMode) return ''
      return getSessionLabel()
    }
  },
  mounted() {
    this.session = restoreSession()
  },
  methods: {
    openSettings() {
      uni.reLaunch({ url: '/pages/me/index' })
    }
  }
}
</script>

<style scoped>
.app-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}

.app-header__actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
}

.app-header__settings {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  color: var(--am-color-primary);
  border: 1px solid var(--am-color-border);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: var(--am-shadow-card);
}

.app-header__session {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 32px;
  max-width: 96px;
  padding: 0 10px;
  color: var(--am-color-text-subtle);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.72);
  font-size: 12px;
  font-weight: 750;
  box-shadow: inset 0 0 0 1px rgba(17, 24, 39, 0.06);
}

.app-header__session text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-header__session--demo {
  color: var(--am-color-warning);
  background: var(--am-color-warning-soft);
}

.app-header__settings-dot {
  position: absolute;
  right: 5px;
  top: 5px;
  width: 9px;
  height: 9px;
  border: 2px solid #ffffff;
  border-radius: 50%;
  background: var(--am-color-success);
}

.app-header__settings-text {
  font-size: 16px;
  font-weight: 800;
  line-height: 1;
}

.app-header__eyebrow,
.app-header__title,
.app-header__description {
  display: block;
}

.app-header__eyebrow {
  margin-bottom: 7px;
  color: var(--am-color-primary);
  font-size: 12px;
  font-weight: 850;
  letter-spacing: 0.04em;
}

.app-header__title {
  color: var(--am-color-text);
  font-size: 27px;
  font-weight: 950;
  line-height: 1.16;
}

.app-header__description {
  max-width: 280px;
  margin-top: 8px;
  color: var(--am-color-text-subtle);
  font-size: 14px;
  line-height: 1.55;
}
</style>
