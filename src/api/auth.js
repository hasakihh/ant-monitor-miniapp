import request from './request.js'

export function loginWithDevice(credentials) {
  return request({
    url: '/api/mobile/login',
    method: 'POST',
    data: credentials
  })
}

export function enterDemoMode() {
  return request({
    url: '/api/mobile/demo',
    method: 'POST'
  })
}

export function getMobileSession() {
  return request({
    url: '/api/mobile/session',
    method: 'GET'
  })
}

export function logoutMobile() {
  return request({
    url: '/api/mobile/logout',
    method: 'POST'
  })
}
