import { configureRequest } from '@/src/api/request.js'

const STORAGE_KEY = 'ant_monitor_mobile_session'

const emptySession = {
  token: '',
  username: '',
  deviceName: '',
  isAdmin: false,
  loginTime: '',
  demoMode: false
}

let sessionState = { ...emptySession }

function normalizeSession(payload = {}) {
  const user = payload.user || payload
  return {
    token: payload.token || sessionState.token || '',
    username: user.username || '',
    deviceName: user.deviceName || '',
    isAdmin: Boolean(user.isAdmin),
    loginTime: user.loginTime || '',
    demoMode: Boolean(user.demoMode)
  }
}

function persistSession() {
  uni.setStorageSync(STORAGE_KEY, sessionState)
  configureRequest({ token: sessionState.token })
}

export function restoreSession() {
  const cached = uni.getStorageSync(STORAGE_KEY)
  if (cached && typeof cached === 'object') {
    sessionState = {
      ...emptySession,
      ...cached
    }
    configureRequest({ token: sessionState.token })
  }
  return getSession()
}

export function getSession() {
  return { ...sessionState }
}

export function isAuthenticated() {
  return Boolean(sessionState.username) || sessionState.demoMode
}

export function saveSession(payload) {
  sessionState = normalizeSession(payload)
  persistSession()
  return getSession()
}

export function clearSession() {
  sessionState = { ...emptySession }
  uni.removeStorageSync(STORAGE_KEY)
  configureRequest({ token: '' })
}

export function getSessionLabel() {
  if (!isAuthenticated()) return '未登录'
  if (sessionState.demoMode) return '演示模式'
  return sessionState.deviceName || sessionState.username
}
