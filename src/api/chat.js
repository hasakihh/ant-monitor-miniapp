import request, { getRequestUrl } from './request.js'

export function sendChatMessage(payload) {
  return request({
    url: '/api/mobile/chat',
    method: 'POST',
    data: payload,
    timeout: 90000
  })
}

export function confirmRemoteControl(actionId) {
  return request({
    url: '/api/mobile/chat/remote-control/confirm',
    method: 'POST',
    data: { action_id: actionId }
  })
}

export function cancelRemoteControl(actionId) {
  return request({
    url: '/api/mobile/chat/remote-control/cancel',
    method: 'POST',
    data: { action_id: actionId }
  })
}

export function uploadChatImage(filePath, name = 'image.jpg') {
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: getRequestUrl('/api/mobile/chat/upload'),
      filePath,
      name: 'file',
      formData: {},
      withCredentials: true,
      success(response) {
        let data = response.data
        try {
          data = typeof data === 'string' ? JSON.parse(data) : data
        } catch (error) {
          reject({ statusCode: response.statusCode || 0, message: '附件上传响应异常', data: response.data })
          return
        }
        if (response.statusCode >= 200 && response.statusCode < 300 && data?.success) {
          resolve({ ...data, displayName: data.original_filename || name })
          return
        }
        reject({ statusCode: response.statusCode || 0, message: data?.message || '附件上传失败', data })
      },
      fail(error) {
        reject({ statusCode: 0, message: error.errMsg || '附件上传失败', data: error })
      }
    })
  })
}

export function getLlmConfig() {
  return request({
    url: '/api/mobile/llm-config',
    method: 'GET'
  })
}
