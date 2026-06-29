<template>
  <view class="workbench-line-chart" :style="{ height: `${height}px` }">
    <canvas
      :id="canvasId"
      :canvas-id="canvasId"
      class="workbench-line-chart__canvas"
      :width="canvasWidth"
      :height="height"
      :style="{ height: `${height}px` }"
    />
  </view>
</template>

<script>
const gridColor = 'rgba(17, 24, 39, 0.06)'
const axisTextColor = 'rgba(17, 24, 39, 0.48)'

export default {
  name: 'WorkbenchLineChart',
  props: {
    canvasId: {
      type: String,
      required: true
    },
    values: {
      type: Array,
      default: () => []
    },
    labels: {
      type: Array,
      default: () => []
    },
    color: {
      type: String,
      default: '#2563eb'
    },
    fillColor: {
      type: String,
      default: 'rgba(37, 99, 235, 0.14)'
    },
    unit: {
      type: String,
      default: ''
    },
    startAtZero: {
      type: Boolean,
      default: false
    },
    showPoints: {
      type: Boolean,
      default: false
    },
    height: {
      type: Number,
      default: 168
    }
  },
  data() {
    return {
      canvasWidth: 320
    }
  },
  watch: {
    values: {
      deep: true,
      handler() {
        this.scheduleDraw()
      }
    },
    labels: {
      deep: true,
      handler() {
        this.scheduleDraw()
      }
    },
    color() {
      this.scheduleDraw()
    }
  },
  mounted() {
    this.scheduleDraw()
  },
  methods: {
    scheduleDraw() {
      this.$nextTick(() => {
        const query = uni.createSelectorQuery().in(this)
        query.select(`#${this.canvasId}`).boundingClientRect((rect) => {
          if (!rect || !rect.width) return
          this.canvasWidth = Math.round(rect.width)
          this.drawChart(rect.width, rect.height || this.height)
        }).exec()
      })
    },
    numericValues() {
      return (this.values || [])
        .map((value, index) => ({ value: Number(value), index }))
        .filter((item) => Number.isFinite(item.value))
    },
    drawChart(width, height) {
      const ctx = uni.createCanvasContext(this.canvasId, this)
      ctx.clearRect(0, 0, width, height)

      const padding = {
        left: 36,
        right: 12,
        top: 14,
        bottom: 30
      }
      const chartWidth = Math.max(1, width - padding.left - padding.right)
      const chartHeight = Math.max(1, height - padding.top - padding.bottom)
      const items = this.numericValues()

      this.drawGrid(ctx, padding, chartWidth, chartHeight, items)
      this.drawXLabels(ctx, padding, chartWidth, height, items)

      if (items.length < 2) {
        ctx.draw()
        return
      }

      const range = this.valueRange(items)
      const points = items.map((item, position) => {
        const x = padding.left + (position / Math.max(1, items.length - 1)) * chartWidth
        const y = padding.top + (1 - ((item.value - range.min) / range.span)) * chartHeight
        return { x, y, value: item.value, index: item.index }
      })

      this.drawArea(ctx, points, padding.top + chartHeight)
      this.drawLine(ctx, points)
      ctx.draw()
    },
    valueRange(items) {
      const values = items.map((item) => item.value)
      let min = Math.min(...values)
      let max = Math.max(...values)
      if (this.startAtZero) min = Math.min(0, min)
      if (min === max) {
        min -= 1
        max += 1
      } else {
        const padding = (max - min) * 0.12
        min = this.startAtZero ? Math.min(0, min) : min - padding
        max += padding
      }
      return {
        min,
        max,
        span: Math.max(max - min, 1)
      }
    },
    drawGrid(ctx, padding, chartWidth, chartHeight, items) {
      const range = items.length ? this.valueRange(items) : { min: 0, max: 1, span: 1 }
      ctx.setFontSize(10)
      ctx.setFillStyle(axisTextColor)
      ctx.setStrokeStyle(gridColor)
      ctx.setLineWidth(1)

      for (let index = 0; index <= 3; index += 1) {
        const ratio = index / 3
        const y = padding.top + ratio * chartHeight
        const value = range.max - ratio * range.span
        ctx.beginPath()
        ctx.moveTo(padding.left, y)
        ctx.lineTo(padding.left + chartWidth, y)
        ctx.stroke()
        ctx.fillText(this.formatAxisValue(value), 0, y + 3)
      }
    },
    drawXLabels(ctx, padding, chartWidth, height, items) {
      if (!items.length) return
      const picks = items.length < 3 ? [0, items.length - 1] : [0, Math.floor((items.length - 1) / 2), items.length - 1]
      const uniquePicks = [...new Set(picks)]
      ctx.setFontSize(10)
      ctx.setFillStyle(axisTextColor)
      uniquePicks.forEach((position) => {
        const item = items[position]
        const label = this.labels[item.index] || ''
        if (!label) return
        const x = padding.left + (position / Math.max(1, items.length - 1)) * chartWidth
        const alignedX = position === items.length - 1 ? x - 34 : x - 4
        ctx.fillText(String(label), Math.max(padding.left - 4, alignedX), height - 8)
      })
    },
    drawArea(ctx, points, baseline) {
      const gradient = ctx.createLinearGradient(0, 12, 0, baseline)
      gradient.addColorStop(0, this.fillColor)
      gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')

      ctx.beginPath()
      ctx.moveTo(points[0].x, baseline)
      ctx.lineTo(points[0].x, points[0].y)
      this.drawSmoothPath(ctx, points)
      ctx.lineTo(points[points.length - 1].x, baseline)
      ctx.closePath()
      ctx.setFillStyle(gradient)
      ctx.fill()
    },
    drawLine(ctx, points) {
      ctx.beginPath()
      ctx.setLineWidth(2)
      ctx.setStrokeStyle(this.color)
      this.drawSmoothPath(ctx, points)
      ctx.stroke()

      if (!this.showPoints) return
      ctx.setFillStyle('#ffffff')
      ctx.setStrokeStyle(this.color)
      ctx.setLineWidth(2)
      points.forEach((point) => {
        ctx.beginPath()
        ctx.arc(point.x, point.y, 3, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      })
    },
    drawSmoothPath(ctx, points) {
      ctx.moveTo(points[0].x, points[0].y)
      for (let index = 1; index < points.length - 1; index += 1) {
        const current = points[index]
        const next = points[index + 1]
        const midX = (current.x + next.x) / 2
        const midY = (current.y + next.y) / 2
        ctx.quadraticCurveTo(current.x, current.y, midX, midY)
      }
      const last = points[points.length - 1]
      ctx.lineTo(last.x, last.y)
    },
    formatAxisValue(value) {
      const number = Math.abs(value) >= 10 ? Math.round(value) : Number(value.toFixed(1))
      return `${number}${this.unit}`
    }
  }
}
</script>

<style scoped>
.workbench-line-chart {
  width: 100%;
  overflow: hidden;
}

.workbench-line-chart__canvas {
  display: block;
  width: 100%;
}
</style>
