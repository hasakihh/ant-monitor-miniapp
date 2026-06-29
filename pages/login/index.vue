<template>
  <view class="login-page">
    <view class="login-page__content">
      <view class="login-page__hero">
        <view class="login-page__brand-mark">
          <text>蚁</text>
        </view>
        <text class="login-page__eyebrow">小火蚁智能监测</text>
        <text class="login-page__title">设备接入与现场监测</text>
        <text class="login-page__description">使用设备账号进入实时监测、风险地图和导出工具。</text>
      </view>

      <view class="login-card">
        <view class="login-card__field">
          <text class="login-card__label">设备账号</text>
          <input
            v-model.trim="form.username"
            class="login-card__input"
            placeholder="例如 000001"
            placeholder-class="login-card__placeholder"
            confirm-type="next"
            :disabled="loading"
          />
        </view>

        <view class="login-card__field">
          <text class="login-card__label">密码</text>
          <view class="login-card__password-row">
            <input
              v-model="form.password"
              class="login-card__input login-card__input--password"
              placeholder="输入设备密码"
              placeholder-class="login-card__placeholder"
              :password="!passwordVisible"
              confirm-type="done"
              :disabled="loading"
              @confirm="handleLogin"
            />
            <button class="login-card__visibility tap-target" @click="passwordVisible = !passwordVisible">
              <text>{{ passwordVisible ? '隐藏' : '显示' }}</text>
            </button>
          </view>
        </view>

        <text v-if="errorMessage" class="login-card__error">{{ errorMessage }}</text>

        <button class="login-card__submit tap-target" :disabled="loading" @click="handleLogin">
          <text>{{ loading ? '正在登录...' : '登录' }}</text>
        </button>

        <button class="login-card__demo tap-target" :disabled="loading" @click="handleDemo">
          <text>查看演示模式</text>
        </button>
      </view>

      <view class="login-page__note">
        <text>首版暂不接入微信登录，设备账号由管理端维护。</text>
      </view>
    </view>
  </view>
</template>

<script>
import { enterDemoMode, loginWithDevice } from '@/src/api/auth.js'
import { saveSession } from '@/src/auth/session.js'

export default {
  data() {
    return {
      form: {
        username: '',
        password: ''
      },
      passwordVisible: false,
      loading: false,
      errorMessage: ''
    }
  },
  methods: {
    validateForm() {
      if (!this.form.username) return '请输入设备账号'
      if (!this.form.password) return '请输入密码'
      return ''
    },
    async handleLogin() {
      if (this.loading) return
      const error = this.validateForm()
      if (error) {
        this.errorMessage = error
        return
      }

      this.loading = true
      this.errorMessage = ''
      try {
        const response = await loginWithDevice(this.form)
        saveSession(response.data)
        uni.reLaunch({ url: '/pages/home/index' })
      } catch (error) {
        this.errorMessage = error.message || '登录失败，请稍后重试'
        this.form.password = ''
      } finally {
        this.loading = false
      }
    },
    async handleDemo() {
      if (this.loading) return
      this.loading = true
      this.errorMessage = ''
      try {
        const response = await enterDemoMode()
        saveSession(response.data)
        uni.reLaunch({ url: '/pages/home/index' })
      } catch (error) {
        this.errorMessage = error.message || '暂时无法进入演示模式'
      } finally {
        this.loading = false
      }
    }
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  background:
    radial-gradient(circle at 18% -10%, rgba(15, 118, 110, 0.12), transparent 34%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.62), transparent 260px),
    var(--am-color-bg);
}

.login-page__content {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 100vh;
  max-width: 520px;
  margin: 0 auto;
  padding: 52px 20px calc(32px + env(safe-area-inset-bottom));
}

.login-page__hero {
  margin-bottom: 32px;
}

.login-page__brand-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  margin-bottom: 24px;
  color: #ffffff;
  border-radius: 20px;
  background: linear-gradient(180deg, var(--am-color-primary), var(--am-color-primary-strong));
  box-shadow: var(--am-shadow-raised);
}

.login-page__brand-mark text {
  font-size: 24px;
  font-weight: 800;
}

.login-page__eyebrow,
.login-page__title,
.login-page__description,
.login-page__note text {
  display: block;
}

.login-page__eyebrow {
  margin-bottom: 8px;
  color: var(--am-color-primary);
  font-size: 14px;
  font-weight: 850;
}

.login-page__title {
  max-width: 320px;
  color: var(--am-color-text);
  font-size: 33px;
  font-weight: 950;
  line-height: 1.12;
}

.login-page__description {
  max-width: 300px;
  margin-top: 12px;
  color: var(--am-color-text-subtle);
  font-size: 15px;
  line-height: 1.55;
}

.login-card {
  padding: 22px;
  border: 1px solid var(--am-color-border);
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: var(--am-shadow-card);
}

.login-card__field + .login-card__field {
  margin-top: 18px;
}

.login-card__label,
.login-card__error {
  display: block;
}

.login-card__label {
  margin-bottom: 8px;
  color: var(--am-color-text-subtle);
  font-size: 13px;
  font-weight: 850;
}

.login-card__input {
  width: 100%;
  height: 52px;
  padding: 0 16px;
  color: var(--am-color-text);
  border: 1px solid var(--am-color-divider);
  border-radius: 16px;
  background: var(--am-color-surface-field);
  font-size: 16px;
  font-weight: 750;
}

.login-card__placeholder {
  color: rgba(17, 24, 39, 0.34);
}

.login-card__password-row {
  position: relative;
}

.login-card__input--password {
  padding-right: 76px;
}

.login-card__visibility {
  position: absolute;
  right: 6px;
  top: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0 12px;
  color: var(--am-color-primary);
  font-size: 13px;
  font-weight: 750;
}

.login-card__error {
  margin-top: 14px;
  color: var(--am-color-danger);
  font-size: 13px;
  font-weight: 700;
  line-height: 1.45;
}

.login-card__submit {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 52px;
  margin-top: 22px;
  color: #ffffff;
  border-radius: 16px;
  background: linear-gradient(180deg, var(--am-color-primary), var(--am-color-primary-strong));
  box-shadow: var(--am-shadow-button);
  font-size: 16px;
  font-weight: 900;
}

.login-card__submit[disabled],
.login-card__demo[disabled] {
  opacity: 0.58;
}

.login-card__demo {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 48px;
  margin-top: 10px;
  color: var(--am-color-primary);
  font-size: 15px;
  font-weight: 850;
}

.login-page__note {
  margin-top: 20px;
  padding: 0 8px;
  color: var(--am-color-text-muted);
  font-size: 13px;
  line-height: 1.5;
}
</style>
