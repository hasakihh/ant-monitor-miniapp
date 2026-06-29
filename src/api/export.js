import { getRequestUrl } from './request.js'

function buildQuery(params = {}) {
  const pairs = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
  if (!pairs.length) return ''
  return `?${pairs.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&')}`
}

function inferFilename(url, fallback) {
  const cleanUrl = String(url || '').split('?')[0]
  const filename = decodeURIComponent(cleanUrl.slice(cleanUrl.lastIndexOf('/') + 1) || '')
  return filename && filename.includes('.') ? filename : fallback
}

export function getEnvironmentCsvUrl(params = {}) {
  return getRequestUrl(`/api/mobile/environment/export${buildQuery({
    device_id: params.deviceId,
    start_date: params.startDate,
    end_date: params.endDate
  })}`)
}

export function getRiskCsvUrl(params = {}) {
  return getRequestUrl(`/api/mobile/risk/export${buildQuery({
    device_id: params.deviceId,
    start_date: params.startDate,
    end_date: params.endDate
  })}`)
}

export function getDetectImagesZipUrl(params = {}) {
  return getRequestUrl(`/api/mobile/export/detect-images${buildQuery({
    device_id: params.deviceId,
    start_date: params.startDate,
    end_date: params.endDate,
    filenames: params.filenames?.length ? JSON.stringify(params.filenames) : ''
  })}`)
}

export function createExportResult({ type, title, url, filename, mimeType }) {
  return {
    type,
    title,
    url,
    filename: filename || inferFilename(url, `${type}_${Date.now()}`),
    mimeType: mimeType || 'application/octet-stream',
    createdAt: new Date().toLocaleString()
  }
}

export function openDownloadUrl(url) {
  // #ifdef H5
  window.open(url, '_blank')
  return Promise.resolve({ success: true, method: 'window.open' })
  // #endif

  // #ifndef H5
  return new Promise((resolve, reject) => {
    uni.downloadFile({
      url,
      success(downloadResponse) {
        if (downloadResponse.statusCode < 200 || downloadResponse.statusCode >= 300) {
          reject(new Error(`下载失败：${downloadResponse.statusCode || '未知状态'}`))
          return
        }
        const filePath = downloadResponse.tempFilePath
        uni.openDocument({
          filePath,
          showMenu: true,
          success() {
            resolve({ success: true, method: 'openDocument', filePath })
          },
          fail(error) {
            reject(new Error(error.errMsg || '文件已下载，但当前平台无法打开'))
          }
        })
      },
      fail(error) {
        reject(new Error(error.errMsg || '下载失败，请检查平台下载域名配置'))
      }
    })
  })
  // #endif
}

export function exportDetectImagesZip({ deviceId, startDate, endDate, filenames = [] } = {}) {
  const downloadUrl = getDetectImagesZipUrl({ deviceId, startDate, endDate, filenames })
  const postUrl = getRequestUrl('/api/mobile/export/detect-images')

  // #ifdef H5
  const form = document.createElement('form')
  form.method = 'POST'
  form.action = postUrl
  form.target = '_blank'
  const payload = {
    device_id: deviceId,
    start_date: startDate,
    end_date: endDate,
    filenames: JSON.stringify(filenames)
  }
  Object.entries(payload).forEach(([name, value]) => {
    if (value === undefined || value === null || value === '') return
    const input = document.createElement('input')
    input.type = 'hidden'
    input.name = name
    input.value = value
    form.appendChild(input)
  })
  document.body.appendChild(form)
  form.submit()
  document.body.removeChild(form)
  return Promise.resolve({ success: true, method: 'form', url: downloadUrl })
  // #endif

  // #ifndef H5
  return openDownloadUrl(downloadUrl)
  // #endif
}

export function copyExportUrl(url) {
  return new Promise((resolve, reject) => {
    uni.setClipboardData({
      data: url,
      success() {
        resolve({ success: true })
      },
      fail(error) {
        reject(new Error(error.errMsg || '复制链接失败'))
      }
    })
  })
}
