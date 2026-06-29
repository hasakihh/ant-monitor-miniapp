<template>
  <view class="app-card" :class="[`app-card--${tone}`]">
    <slot />
  </view>
</template>

<script>
export default {
  name: 'AppCard',
  props: {
    tone: {
      type: String,
      default: 'default'
    }
  }
}
</script>

<style scoped>
.app-card {
  padding: 24px;
  border: 1px solid var(--am-color-border);
  border-radius: var(--am-radius-xl);
  background: var(--am-color-surface);
  box-shadow: var(--am-shadow-card);
}

.app-card--soft {
  background: #fdfefb;
}

.app-card--primary {
  border-color: rgba(37, 99, 235, 0.1);
  background: linear-gradient(180deg, rgba(37, 99, 235, 0.08), rgba(255, 255, 255, 0.96));
}
</style>
