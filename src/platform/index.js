export function getPlatform() {
  // #ifdef MP-WEIXIN
  return 'mp-weixin'
  // #endif

  // #ifdef APP-PLUS
  return 'app'
  // #endif

  // #ifdef H5
  return 'h5'
  // #endif

  return 'unknown'
}

export function getPlatformCapabilities() {
  const platform = getPlatform()
  return {
    platform,
    mapProvider: 'tencent',
    hasNativeFileSystem: platform === 'app',
    requiresWhitelistedDomains: platform === 'mp-weixin',
    videoStreamReady: false
  }
}

export function showStepOneToast(message = 'Step 1 仅用于验证基础交互') {
  uni.showToast({
    title: message,
    icon: 'none',
    duration: 1600
  })
}
