import request from './request.js'

function toFormBody(payload = {}) {
  return Object.entries(payload)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&')
}

function formRequest(options = {}) {
  return request({
    ...options,
    header: {
      'Content-Type': 'application/x-www-form-urlencoded',
      ...(options.header || {})
    },
    data: toFormBody(options.data || {})
  })
}

export function getSettingsDevices() {
  return request({
    url: '/api/mobile/settings/devices',
    method: 'GET'
  })
}

export function addSettingsDevice(payload) {
  return formRequest({
    url: '/api/mobile/settings/devices',
    method: 'POST',
    data: payload
  })
}

export function deleteSettingsDevice(deviceId) {
  return request({
    url: `/api/mobile/settings/devices/${encodeURIComponent(deviceId)}`,
    method: 'DELETE'
  })
}

export function updateSettingsDevicePassword(deviceId, newPassword) {
  return formRequest({
    url: `/api/mobile/settings/devices/${encodeURIComponent(deviceId)}/password`,
    method: 'POST',
    data: {
      new_password: newPassword
    }
  })
}

export function updateSettingsDeviceLocation(deviceId, newLocation) {
  return formRequest({
    url: `/api/mobile/settings/devices/${encodeURIComponent(deviceId)}/location`,
    method: 'POST',
    data: {
      new_location: newLocation
    }
  })
}

export function getLlmConfig() {
  return request({
    url: '/api/mobile/llm-config',
    method: 'GET'
  })
}

export function updateLlmConfig(payload) {
  return request({
    url: '/api/mobile/llm-config',
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: payload
  })
}

export function updateLanguage(lang) {
  return request({
    url: '/api/mobile/settings/language',
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: { lang }
  })
}
