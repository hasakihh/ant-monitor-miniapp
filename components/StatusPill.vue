<template>
  <view class="status-pill" :class="[`status-pill--${tone}`]">
    <text class="status-pill__dot" />
    <text>{{ label }}</text>
  </view>
</template>

<script>
export default {
  name: 'StatusPill',
  props: {
    label: {
      type: String,
      required: true
    },
    tone: {
      type: String,
      default: 'primary'
    }
  }
}
</script>

<style scoped>
.status-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 30px;
  padding: 0 11px;
  border: 1px solid currentColor;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 850;
  line-height: 1;
}

.status-pill__dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: currentColor;
}

.status-pill--primary {
  color: var(--am-color-primary);
  background: var(--am-color-primary-soft);
  border-color: rgba(15, 118, 110, 0.16);
}

.status-pill--success {
  color: var(--am-color-success);
  background: var(--am-color-success-soft);
  border-color: rgba(16, 185, 129, 0.18);
}

.status-pill--warning {
  color: var(--am-color-warning);
  background: var(--am-color-warning-soft);
  border-color: rgba(249, 115, 22, 0.2);
}

.status-pill--danger {
  color: var(--am-color-danger);
  background: var(--am-color-danger-soft);
  border-color: rgba(239, 68, 68, 0.2);
}
</style>
