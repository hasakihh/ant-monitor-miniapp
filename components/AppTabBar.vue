<template>
  <view class="tab-bar">
    <button
      v-for="item in tabs"
      :key="item.key"
      class="tab-bar__item tap-target"
      :class="{ 'tab-bar__item--active': item.key === active }"
      @click="handleSwitch(item)"
    >
      <view class="tab-bar__icon" :class="`tab-bar__icon--${item.icon}`" aria-hidden="true">
        <view class="tab-bar__icon-mark" />
      </view>
      <text class="tab-bar__label">{{ item.title }}</text>
    </button>
  </view>
</template>

<script>
import { tabs } from '@/src/data/foundation.js'

export default {
  name: 'AppTabBar',
  props: {
    active: {
      type: String,
      required: true
    }
  },
  data() {
    return { tabs }
  },
  methods: {
    handleSwitch(item) {
      if (item.key === this.active) return
      uni.reLaunch({ url: item.route })
    }
  }
}
</script>

<style scoped>
.tab-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  display: flex;
  min-height: calc(74px + env(safe-area-inset-bottom));
  padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
  border-top: 1px solid rgba(17, 24, 39, 0.07);
  background: rgba(255, 255, 255, 0.86);
  backdrop-filter: blur(22px);
  box-shadow: 0 -10px 30px rgba(34, 79, 84, 0.08);
}

.tab-bar__item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  color: var(--am-color-text-muted);
  border-radius: 18px;
  -webkit-tap-highlight-color: transparent;
  transition: color 0.2s ease, background 0.2s ease;
}

.tab-bar__item:active {
  opacity: var(--am-press-opacity);
}

.tab-bar__item--active {
  color: var(--am-color-primary);
  background: var(--am-color-primary-soft);
}

.tab-bar__icon {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: currentColor;
}

.tab-bar__icon::before,
.tab-bar__icon::after,
.tab-bar__icon-mark,
.tab-bar__icon-mark::before,
.tab-bar__icon-mark::after {
  position: absolute;
  box-sizing: border-box;
  content: '';
}

.tab-bar__icon--overview::before {
  left: 5px;
  top: 5px;
  width: 18px;
  height: 18px;
  border: 2px solid currentColor;
  border-radius: 5px;
}

.tab-bar__icon--overview::after {
  left: 9px;
  top: 10px;
  width: 10px;
  height: 2px;
  border-radius: 2px;
  background: currentColor;
  box-shadow: 0 5px 0 currentColor;
}

.tab-bar__icon--monitor::before {
  left: 4px;
  right: 4px;
  bottom: 6px;
  height: 15px;
  border: 2px solid currentColor;
  border-top: 0;
  border-radius: 0 0 8px 8px;
}

.tab-bar__icon--monitor::after {
  left: 7px;
  top: 5px;
  width: 14px;
  height: 8px;
  border: 2px solid currentColor;
  border-bottom: 0;
  border-radius: 12px 12px 0 0;
}

.tab-bar__icon--monitor .tab-bar__icon-mark {
  left: 12px;
  top: 12px;
  width: 4px;
  height: 9px;
  border-radius: 4px;
  background: currentColor;
}

.tab-bar__icon--map::before {
  left: 4px;
  top: 5px;
  width: 20px;
  height: 18px;
  border: 2px solid currentColor;
  border-radius: 6px;
}

.tab-bar__icon--map::after {
  left: 9px;
  top: 5px;
  width: 2px;
  height: 18px;
  border-radius: 2px;
  background: currentColor;
  box-shadow: 8px 0 0 currentColor;
}

.tab-bar__icon--map .tab-bar__icon-mark {
  left: 14px;
  top: 9px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.tab-bar__icon--risk::before {
  left: 7px;
  top: 5px;
  width: 14px;
  height: 17px;
  border: 2px solid currentColor;
  border-radius: 8px 8px 6px 6px;
}

.tab-bar__icon--risk::after {
  left: 10px;
  bottom: 4px;
  width: 8px;
  height: 2px;
  border-radius: 2px;
  background: currentColor;
}

.tab-bar__icon--risk .tab-bar__icon-mark {
  left: 13px;
  top: 9px;
  width: 2px;
  height: 7px;
  border-radius: 2px;
  background: currentColor;
}

.tab-bar__icon--risk .tab-bar__icon-mark::after {
  left: 0;
  top: 9px;
  width: 2px;
  height: 2px;
  border-radius: 50%;
  background: currentColor;
}

.tab-bar__label {
  font-size: 11px;
  font-weight: 800;
  line-height: 1.2;
}
</style>
