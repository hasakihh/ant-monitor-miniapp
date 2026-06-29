export const tabs = [
  {
    key: 'home',
    title: '总览',
    route: '/pages/home/index',
    icon: 'overview'
  },
  {
    key: 'monitor',
    title: '监测',
    route: '/pages/monitor/index',
    icon: 'monitor'
  },
  {
    key: 'map',
    title: '地图',
    route: '/pages/map/index',
    icon: 'map'
  },
  {
    key: 'risk',
    title: '预警',
    route: '/pages/risk/index',
    icon: 'risk'
  }
]

export const settingsEntry = {
  key: 'me',
  title: '我的',
  route: '/pages/me/index'
}

export const placeholderModules = {
  home: {
    eyebrow: 'Mobile Foundation',
    title: '总览工作台',
    description: '后续展示风险状态、设备在线、实时指标和 AI 快捷入口。',
    primaryAction: '预览基础组件',
    secondaryAction: '查看开发规划',
    status: '基础框架'
  },
  monitor: {
    eyebrow: 'Field Monitor',
    title: '监测中心',
    description: '环境监测已接入，后续继续整合视觉监测、本地识别和识别记录。',
    primaryAction: '查看环境监测',
    secondaryAction: '等待 Step 6',
    status: '环境已接入'
  },
  map: {
    eyebrow: 'Tencent Map',
    title: '地图与风险图层',
    description: '后续使用腾讯地图承载设备点位、热力图、风险栅格和预警抽屉。',
    primaryAction: '查看图层规划',
    secondaryAction: '等待 Step 9',
    status: '接口预留'
  },
  risk: {
    eyebrow: 'Risk Decision',
    title: '风险预警',
    description: '后续突出风险等级、趋势变化、阈值分析和环境相关性。',
    primaryAction: '查看分析占位',
    secondaryAction: '等待 Step 10',
    status: '待计算'
  },
  me: {
    eyebrow: 'Settings',
    title: '我的与系统设置',
    description: '后续管理设备、密码、位置、语言、LLM 配置和导出中心。',
    primaryAction: '查看设置占位',
    secondaryAction: '等待 Step 11',
    status: '待登录'
  }
}

export const foundationStats = [
  { label: '主入口', value: '4', tone: 'primary' },
  { label: '基础组件', value: '8', tone: 'success' },
  { label: '真实接口', value: '0', tone: 'warning' }
]
