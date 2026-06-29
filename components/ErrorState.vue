<template>
  <view class="error-state">
    <view>
      <text class="error-state__title">{{ title }}</text>
      <text class="error-state__description">{{ description }}</text>
    </view>
    <AppButton variant="danger" :label="actionLabel" @click="$emit('retry')" />
  </view>
</template>

<script>
import AppButton from './AppButton.vue'

export default {
  name: 'ErrorState',
  components: { AppButton },
  props: {
    title: {
      type: String,
      default: '暂时无法加载'
    },
    description: {
      type: String,
      default: '请检查网络或稍后重试。'
    },
    actionLabel: {
      type: String,
      default: '重试'
    }
  },
  emits: ['retry']
}
</script>

<style scoped>
.error-state {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 14px;
  border: 1px solid rgba(239, 68, 68, 0.16);
  border-radius: var(--am-radius-xl);
  background: var(--am-color-danger-soft);
}

.error-state__title,
.error-state__description {
  display: block;
}

.error-state__title {
  color: var(--am-color-danger);
  font-size: 14px;
  font-weight: 900;
}

.error-state__description {
  margin-top: 4px;
  color: rgba(127, 29, 29, 0.72);
  font-size: 12px;
  line-height: 1.5;
}
</style>
