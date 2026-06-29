# 小火蚁智能监测移动端

「小火蚁智能监测」移动端 demo，基于 uni-app + Vue 3 构建，可编译为 H5 和微信小程序。

## 功能概览

- 设备账号/密码登录与演示模式
- 实时监测总览与 AI 辅助分析
- 环境监测、视觉监测、本地图片识别
- 识别记录、审核记录、环境历史记录
- 腾讯地图风险图层与设备点位
- 风险分析、趋势图、预警记录
- 设备设置、模型配置、语言设置
- 导出中心：CSV、ZIP、趋势图图片

## 技术栈

- uni-app Vue 3
- Vite
- 微信小程序构建目标：`mp-weixin`
- H5 构建目标：`h5`
- 后端接口：Flask `/api/mobile/*`

## 目录结构

```text
mobile/
  components/        通用组件
  pages/             uni-app 页面
  src/api/           移动端 API 封装
  src/auth/          登录会话封装
  src/data/          导航与基础数据
  static/            静态资源
  styles/            全局设计 token 与基础样式
  scripts/           工程检查脚本
  manifest.json      uni-app 应用配置
  pages.json         页面路由配置
  package.json       npm 脚本与依赖
```

## 环境要求

- Node.js 22+
- npm 10+
- 微信开发者工具

当前服务器开发环境使用：

```bash
source /root/.nvm/nvm.sh
nvm use 22
```

## 安装依赖

```bash
npm install
```

## 本地检查

```bash
npm run check
```

## H5 预览

开发模式：

```bash
npm run dev:h5
```

生产构建：

```bash
npm run build:h5
```

构建产物位于：

```text
dist/build/h5/
```

## 微信小程序 demo

构建微信小程序：

```bash
npm run build:mp-weixin
```

构建产物位于：

```text
dist/build/mp-weixin/
```

用微信开发者工具查看：

1. 打开微信开发者工具
2. 选择「导入项目」
3. 项目目录选择 `dist/build/mp-weixin`
4. AppID 可填自己的小程序 AppID，或使用测试号/无 AppID 模式
5. 点击「编译」

开发者工具本地调试时，如接口请求被拦截，可在「详情」->「本地设置」中勾选：

```text
不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书
```

## 后端接口配置

移动端默认通过相对路径访问 Flask 后端接口：

```text
/api/mobile/*
```

正式发布小程序前需要确认：

- API 域名使用 HTTPS
- 微信 request 合法域名已配置
- 微信 downloadFile 合法域名已配置
- 腾讯地图 Key 已绑定对应域名和小程序 AppID
- Flask session cookie 在目标环境可用

## 腾讯地图 Key

仓库中不会提交真实腾讯地图 Key。需要地图能力时，请在本地编辑 `manifest.json`：

```json
{
  "h5": {
    "sdkConfigs": {
      "maps": {
        "qqmap": {
          "key": "你的腾讯地图Key"
        }
      }
    }
  }
}
```

建议在腾讯位置服务控制台配置域名白名单和小程序 AppID 绑定。

## 发布前检查

- `npm run build:h5` 通过
- `npm run build:mp-weixin` 通过
- 真机登录、演示模式、地图、识别、导出流程可用
- 微信小程序合法域名和腾讯地图 Key 已配置
- 不提交 `node_modules/`、`dist/`、`.env` 或密钥文件

## 备注

本仓库只包含移动端源码。模型文件、数据库、检测图片、文献资料和 Flask 后端不包含在此仓库中。
