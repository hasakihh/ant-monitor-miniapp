<template>
  <view class="empty-state">
    <view class="empty-state__mark">
      <text>{{ mark }}</text>
    </view>
    <text class="empty-state__title">{{ title }}</text>
    <text class="empty-state__description">{{ description }}</text>
    <AppButton v-if="actionLabel" variant="secondary" :label="actionLabel" @click="$emit('action')" />
  </view>
</template>

<script>
import AppButton from './AppButton.vue'

export default {
  name: 'EmptyState',
  components: { AppButton },
  props: {
    mark: {
      type: String,
      default: '空'
    },
    title: {
      type: String,
      required: true
    },
    description: {
      type: String,
      required: true
    },
    actionLabel: {
      type: String,
      default: ''
    }
  },
  emits: ['action']
}
</script>

<style scoped>
.empty-state {
  display: flex;
  align-items: center;
  flex-direction: column;
  gap: 10px;
  padding: 26px 16px;
  text-align: center;
}

.empty-state__mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border: 1px solid rgba(15, 118, 110, 0.12);
  border-radius: 17px;
  color: var(--am-color-primary);
  background: var(--am-color-primary-soft);
  font-size: 14px;
  font-weight: 800;
}

.empty-state__title {
  color: var(--am-color-text);
  font-size: 16px;
  font-weight: 900;
}

.empty-state__description {
  max-width: 260px;
  color: var(--am-color-text-subtle);
  font-size: 13px;
  line-height: 1.55;
}
</style>
