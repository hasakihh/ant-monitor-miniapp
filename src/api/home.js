import request from './request.js'

export function getHomeOverview(deviceId = '') {
  const query = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : ''
  return request({
    url: `/api/mobile/home${query}`,
    method: 'GET'
  })
}
