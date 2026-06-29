<template>
  <view class="app-page">
    <view v-if="fullBleed" class="app-page__full-bleed">
      <slot />
    </view>
    <scroll-view v-else class="app-page__scroll" scroll-y :show-scrollbar="false">
      <view class="app-page__content safe-bottom-pad">
        <slot />
      </view>
    </scroll-view>
    <AppTabBar v-if="showTabBar" :active="activeTab" />
  </view>
</template>

<script>
import AppTabBar from './AppTabBar.vue'
import { isAuthenticated, restoreSession } from '@/src/auth/session.js'

export default {
  name: 'AppPage',
  components: { AppTabBar },
  props: {
    activeTab: {
      type: String,
      default: ''
    },
    showTabBar: {
      type: Boolean,
      default: true
    },
    fullBleed: {
      type: Boolean,
      default: false
    }
  },
  mounted() {
    restoreSession()
    if (!isAuthenticated()) {
      uni.reLaunch({ url: '/pages/login/index' })
    }
  }
}
</script>

<style scoped>
.app-page {
  min-height: 100vh;
  background:
    radial-gradient(circle at 12% -6%, rgba(15, 118, 110, 0.08), transparent 30%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.36), transparent 220px),
    var(--am-color-bg);
}

.app-page__scroll {
  min-height: 100vh;
}

.app-page__full-bleed {
  min-height: 100vh;
}

.app-page__content {
  max-width: 760px;
  margin: 0 auto;
  padding: 52px 16px 0;
}

@media (min-width: 768px) {
  .app-page__content {
    padding-right: 24px;
    padding-left: 24px;
  }
}
</style>
