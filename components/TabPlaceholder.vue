<template>
  <view class="tab-placeholder">
    <AppCard tone="primary">
      <view class="tab-placeholder__topline">
        <text class="tab-placeholder__eyebrow">{{ module.eyebrow }}</text>
        <StatusPill :label="module.status" :tone="statusTone" />
      </view>
      <text class="tab-placeholder__title">{{ module.title }}</text>
      <text class="tab-placeholder__description">{{ module.description }}</text>
      <view class="tab-placeholder__actions">
        <AppButton :label="module.primaryAction" @click="notify(module.primaryAction)" />
        <AppButton variant="secondary" :label="module.secondaryAction" @click="notify(module.secondaryAction)" />
      </view>
    </AppCard>

    <view v-if="showShowcase" class="tab-placeholder__section">
      <text class="tab-placeholder__section-title">基础组件状态</text>
      <AppCard>
        <view class="tab-placeholder__stats">
          <view v-for="item in foundationStats" :key="item.label" class="tab-placeholder__stat">
            <text class="tab-placeholder__stat-value mono-number">{{ item.value }}</text>
            <text class="tab-placeholder__stat-label">{{ item.label }}</text>
          </view>
        </view>
      </AppCard>
      <AppCard>
        <LoadingSkeleton />
      </AppCard>
      <AppCard>
        <EmptyState
          mark="空"
          title="暂无业务数据"
          description="Step 1 只展示基础壳子，真实数据会从 Step 2 之后逐步接入。"
          action-label="我知道了"
          @action="notify('空状态操作')"
        />
      </AppCard>
      <ErrorState
        title="接口尚未接入"
        description="这是用于验证错误状态的示例，不代表真实接口失败。"
        @retry="notify('错误状态重试')"
      />
    </view>
  </view>
</template>

<script>
import AppButton from './AppButton.vue'
import AppCard from './AppCard.vue'
import EmptyState from './EmptyState.vue'
import ErrorState from './ErrorState.vue'
import LoadingSkeleton from './LoadingSkeleton.vue'
import StatusPill from './StatusPill.vue'
import { foundationStats, placeholderModules } from '@/src/data/foundation.js'
import { showStepOneToast } from '@/src/platform/index.js'

export default {
  name: 'TabPlaceholder',
  components: {
    AppButton,
    AppCard,
    EmptyState,
    ErrorState,
    LoadingSkeleton,
    StatusPill
  },
  props: {
    tabKey: {
      type: String,
      required: true
    },
    showShowcase: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return { foundationStats }
  },
  computed: {
    module() {
      return placeholderModules[this.tabKey]
    },
    statusTone() {
      if (this.tabKey === 'home') return 'success'
      if (this.tabKey === 'map') return 'primary'
      if (this.tabKey === 'risk') return 'warning'
      return 'primary'
    }
  },
  methods: {
    notify(label) {
      showStepOneToast(`${label}：后续步骤接入`)
    }
  }
}
</script>

<style scoped>
.tab-placeholder {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tab-placeholder__topline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.tab-placeholder__eyebrow,
.tab-placeholder__title,
.tab-placeholder__description,
.tab-placeholder__section-title,
.tab-placeholder__stat-value,
.tab-placeholder__stat-label {
  display: block;
}

.tab-placeholder__eyebrow {
  color: var(--am-color-primary);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.tab-placeholder__title {
  color: var(--am-color-text);
  font-size: 22px;
  font-weight: 800;
  line-height: 1.2;
}

.tab-placeholder__description {
  margin-top: 10px;
  color: var(--am-color-text-subtle);
  font-size: 14px;
  line-height: 1.6;
}

.tab-placeholder__actions {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
  margin-top: 24px;
}

.tab-placeholder__section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 8px;
}

.tab-placeholder__section-title {
  color: var(--am-color-text-subtle);
  font-size: 13px;
  font-weight: 800;
}

.tab-placeholder__stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.tab-placeholder__stat {
  padding: 12px;
  border-radius: 18px;
  background: var(--am-color-surface-soft);
}

.tab-placeholder__stat-value {
  color: var(--am-color-text);
  font-size: 24px;
  font-weight: 800;
  line-height: 1;
}

.tab-placeholder__stat-label {
  margin-top: 8px;
  color: var(--am-color-text-muted);
  font-size: 12px;
  font-weight: 700;
}
</style>
