import request, { getRequestUrl } from './request.js'

function buildQuery(params = {}) {
  const pairs = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
  if (!pairs.length) return ''
  return `?${pairs.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&')}`
}

export function getRiskAnalysis(params = {}) {
  return request({
    url: `/api/mobile/risk/analysis${buildQuery({
      device_id: params.deviceId,
      start_date: params.startDate,
      end_date: params.endDate
    })}`,
    method: 'GET'
  })
}

export function getRiskRecords(params = {}) {
  return request({
    url: `/api/mobile/risk/records${buildQuery({
      device_id: params.deviceId,
      start_date: params.startDate,
      end_date: params.endDate
    })}`,
    method: 'GET'
  })
}

export function updateRiskRecord(recordId, antCount) {
  return request({
    url: `/api/mobile/risk/records/${encodeURIComponent(recordId)}`,
    method: 'POST',
    header: { 'Content-Type': 'application/json' },
    data: { ant_count: antCount }
  })
}

export function deleteRiskRecords(payload) {
  return request({
    url: '/api/mobile/risk/records/delete',
    method: 'POST',
    header: { 'Content-Type': 'application/json' },
    data: {
      device_id: payload.deviceId,
      record_ids: payload.recordIds
    }
  })
}

export function getRiskExportUrl(params = {}) {
  return getRequestUrl(`/api/mobile/risk/export${buildQuery({
    device_id: params.deviceId,
    start_date: params.startDate,
    end_date: params.endDate
  })}`)
}
