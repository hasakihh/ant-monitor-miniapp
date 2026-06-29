import request, { getRequestUrl } from './request.js'

function buildQuery(params = {}) {
  const pairs = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
  if (!pairs.length) return ''
  return `?${pairs.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&')}`
}

export function getEnvironmentOverview(params = {}) {
  return request({
    url: `/api/mobile/environment${buildQuery({
      device_id: params.deviceId,
      start_date: params.startDate,
      end_date: params.endDate
    })}`,
    method: 'GET'
  })
}

export function deleteEnvironmentRecords({ deviceId, recordIds }) {
  return request({
    url: '/api/mobile/environment/delete',
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: {
      device_id: deviceId,
      record_ids: recordIds
    }
  })
}

export function getEnvironmentExportUrl(params = {}) {
  return getRequestUrl(`/api/mobile/environment/export${buildQuery({
    device_id: params.deviceId,
    start_date: params.startDate,
    end_date: params.endDate
  })}`)
}
