<template>
  <view class="loading-skeleton">
    <view class="loading-skeleton__line loading-skeleton__line--wide" />
    <view class="loading-skeleton__line" />
    <view class="loading-skeleton__grid">
      <view class="loading-skeleton__box" />
      <view class="loading-skeleton__box" />
    </view>
  </view>
</template>

<script>
export default {
  name: 'LoadingSkeleton'
}
</script>

<style scoped>
.loading-skeleton {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.loading-skeleton__line,
.loading-skeleton__box {
  overflow: hidden;
  position: relative;
  border-radius: 999px;
  background: #e8eee9;
}

.loading-skeleton__line::after,
.loading-skeleton__box::after {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.7), transparent);
  animation: shimmer 1.4s infinite;
  content: '';
}

.loading-skeleton__line {
  width: 62%;
  height: 14px;
}

.loading-skeleton__line--wide {
  width: 86%;
}

.loading-skeleton__grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.loading-skeleton__box {
  height: 72px;
  border-radius: 18px;
}

@keyframes shimmer {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(100%); }
}
</style>
