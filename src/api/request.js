const defaultConfig = {
  baseURL: '',
  timeout: 15000,
  token: ''
}

let runtimeConfig = { ...defaultConfig }

export function configureRequest(config = {}) {
  runtimeConfig = {
    ...runtimeConfig,
    ...config
  }
}

export function getRequestConfig() {
  return { ...runtimeConfig }
}

export function getRequestUrl(path = '') {
  return `${runtimeConfig.baseURL}${path}`
}

export function request(options = {}) {
  const url = `${runtimeConfig.baseURL}${options.url || ''}`
  const headers = {
    ...(options.header || {})
  }

  if (runtimeConfig.token) {
    headers.Authorization = `Bearer ${runtimeConfig.token}`
  }

  return new Promise((resolve, reject) => {
    uni.request({
      ...options,
      url,
      timeout: options.timeout || runtimeConfig.timeout,
      header: headers,
      withCredentials: true,
      success(response) {
        const statusCode = response.statusCode || 0
        if (statusCode >= 200 && statusCode < 300) {
          resolve(response.data)
          return
        }
        const message = response.data?.message || (statusCode === 401 ? '登录状态无效或入口需要认证' : '请求失败')
        reject({
          statusCode,
          message,
          data: response.data
        })
      },
      fail(error) {
        reject({
          statusCode: 0,
          message: error.errMsg || '网络不可用',
          data: error
        })
      }
    })
  })
}

export default request
