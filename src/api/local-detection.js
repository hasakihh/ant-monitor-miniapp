import request, { getRequestUrl } from './request.js'

export function uploadLocalDetectionImage({ filePath, deviceId, latitude, longitude }) {
  return new Promise((resolve, reject) => {
    const formData = {
      device_id: deviceId || 'local_upload'
    }

    if (latitude !== undefined && latitude !== null && latitude !== '') formData.latitude = latitude
    if (longitude !== undefined && longitude !== null && longitude !== '') formData.longitude = longitude

    uni.uploadFile({
      url: getRequestUrl('/api/mobile/local-detection/upload'),
      filePath,
      name: 'image',
      formData,
      withCredentials: true,
      timeout: 90000,
      success(response) {
        let data = response.data
        try {
          data = typeof data === 'string' ? JSON.parse(data) : data
        } catch (error) {
          reject({ statusCode: response.statusCode || 0, message: '识别响应异常', data: response.data })
          return
        }

        if (response.statusCode >= 200 && response.statusCode < 300 && data?.success) {
          resolve(data)
          return
        }

        reject({ statusCode: response.statusCode || 0, message: data?.message || '图片识别失败', data })
      },
      fail(error) {
        reject({ statusCode: 0, message: error.errMsg || '图片上传失败', data: error })
      }
    })
  })
}

export function saveLocalDetectionPoint(payload) {
  return request({
    url: '/api/mobile/local-detection/save',
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: payload
  })
}

function buildQuery(params = {}) {
  const pairs = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
  if (!pairs.length) return ''
  return `?${pairs.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&')}`
}

export function getDetectionRecords(params = {}) {
  return request({
    url: `/api/mobile/detection-records${buildQuery({
      device_id: params.deviceId,
      source_type: params.sourceType,
      start_date: params.startDate,
      end_date: params.endDate
    })}`,
    method: 'GET'
  })
}

export function correctDetectionRecord(recordId, antCount) {
  return request({
    url: `/api/mobile/detection-records/${encodeURIComponent(recordId)}/correct`,
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: {
      ant_count: antCount
    }
  })
}

export function deleteDetectionRecords(payload) {
  return request({
    url: '/api/mobile/detection-records/delete',
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: payload
  })
}

export function getDetectionReviews(params = {}) {
  return request({
    url: `/api/mobile/detection-records/reviews${buildQuery({ status: params.status || 'pending', limit: params.limit || 200 })}`,
    method: 'GET'
  })
}

export function approveDetectionReview(payload) {
  return request({
    url: '/api/mobile/detection-records/reviews/approve',
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: payload
  })
}

export function rejectDetectionReview(payload) {
  return request({
    url: '/api/mobile/detection-records/reviews/reject',
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: payload
  })
}

export function deleteDetectionReview(reviewId) {
  return request({
    url: '/api/mobile/detection-records/reviews/delete',
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: {
      review_id: reviewId
    }
  })
}

export function toAssetUrl(path = '') {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  return getRequestUrl(path)
}
