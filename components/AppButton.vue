<template>
  <button class="app-button tap-target" :class="buttonClass" :disabled="disabled" @click="$emit('click')">
    <text>{{ label }}</text>
  </button>
</template>

<script>
export default {
  name: 'AppButton',
  props: {
    label: {
      type: String,
      required: true
    },
    variant: {
      type: String,
      default: 'primary'
    },
    disabled: {
      type: Boolean,
      default: false
    }
  },
  emits: ['click'],
  computed: {
    buttonClass() {
      return [`app-button--${this.variant}`, { 'app-button--disabled': this.disabled }]
    }
  }
}
</script>

<style scoped>
.app-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 0 18px;
  border-radius: 15px;
  font-size: 14px;
  font-weight: 850;
  line-height: 1;
}

.app-button--primary {
  color: #ffffff;
  background: linear-gradient(180deg, var(--am-color-primary), var(--am-color-primary-strong));
  box-shadow: var(--am-shadow-button);
}

.app-button--secondary {
  color: var(--am-color-primary);
  border: 1px solid rgba(15, 118, 110, 0.12);
  background: var(--am-color-primary-soft);
}

.app-button--danger {
  color: var(--am-color-danger);
  background: var(--am-color-danger-soft);
}

.app-button--ghost {
  color: var(--am-color-text-subtle);
  background: var(--am-color-surface-soft);
}

.app-button--disabled {
  opacity: 0.55;
}
</style>
