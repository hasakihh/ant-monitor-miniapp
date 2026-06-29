import request from './request.js'

function buildQuery(params = {}) {
  const pairs = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
  if (!pairs.length) return ''
  return `?${pairs.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&')}`
}

export function getMapDeviceLocations() {
  return request({
    url: '/api/mobile/map/device-locations',
    method: 'GET'
  })
}

export function getMapRiskLayer(range = 'monthly') {
  return request({
    url: `/api/mobile/map/risk${buildQuery({ range })}`,
    method: 'GET'
  })
}

export function saveDeviceCoordinates(payload) {
  return request({
    url: '/api/mobile/map/device-coordinates',
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: payload
  })
}
