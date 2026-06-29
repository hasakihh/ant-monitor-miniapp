import request, { getRequestUrl } from './request.js'

function buildQuery(params = {}) {
  const pairs = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
  if (!pairs.length) return ''
  return `?${pairs.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&')}`
}

export function getVisualStatus(deviceId = '') {
  return request({
    url: `/api/mobile/visual${buildQuery({ device_id: deviceId })}`,
    method: 'GET'
  })
}

export function controlCamera({ deviceId, action }) {
  return request({
    url: '/api/mobile/visual/control',
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: {
      device_id: deviceId,
      action
    }
  })
}

export function getSnapshotDownloadUrl(deviceId = '') {
  return getRequestUrl(`/api/mobile/visual/snapshot${buildQuery({ device_id: deviceId })}`)
}
