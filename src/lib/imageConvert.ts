/**
 * 图片转换模块
 * 通过 Canvas 2D API 实现图片格式互转：
 * - 加载源图片到 HTMLImageElement
 * - 绘制到 Canvas（按需填充白底以处理透明）
 * - 用 Canvas.toBlob 编码为 PNG/JPG/WebP
 * - BMP 格式因 Canvas 不支持，手写 24 位 BMP 编码器
 *
 * 注意：GIF 仅取首帧静态图；SVG 栅格化后丢失矢量信息。
 */
import type { FormatId } from '../types'

/**
 * 加载图片文件为 HTMLImageElement。
 * 使用 ObjectURL 异步加载，完成后立即释放 URL 避免内存泄漏。
 * @param file 图片文件
 * @returns 加载完成的 HTMLImageElement
 * @throws 图片解析失败时拒绝
 */
function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('图片解析失败，请确认文件未损坏'))
    }
    img.src = url
  })
}

/**
 * 将图片绘制到 Canvas。
 * @param img 源图片元素
 * @param fillWhite 是否用白色填充背景（JPG/BMP 不支持透明，需填白底）
 * @returns 绘制好的 Canvas 元素
 */
function drawToCanvas(img: HTMLImageElement, fillWhite: boolean): HTMLCanvasElement {
  // 获取图片原始尺寸；某些格式（如 SVG 无固有尺寸）回退到 512x512
  let w = img.naturalWidth
  let h = img.naturalHeight
  if (!w || !h) {
    w = 512
    h = 512
  }
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法创建绘图上下文')
  // JPG/BMP 不支持透明通道，先用白色填满背景
  if (fillWhite) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, h)
  }
  ctx.drawImage(img, 0, 0, w, h)
  return canvas
}

/**
 * 手写 24 位 BMP 编码器。
 * 浏览器 Canvas 不支持 toBlob('image/bmp')，故手动构造 BMP 文件。
 *
 * BMP 文件结构（24 位、无压缩）：
 * - 文件头（14 字节）：签名 "BM"、文件大小、保留位、像素数据偏移
 * - 信息头（40 字节）：头大小、宽高、色彩平面数、位深、压缩方式等
 * - 像素数据：从底到顶逐行存储，每行 4 字节对齐，像素顺序为 BGR
 *
 * @param canvas 含图像数据的 Canvas
 * @returns BMP 格式的 Blob
 */
function encodeBMP(canvas: HTMLCanvasElement): Blob {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法创建绘图上下文')
  const w = canvas.width
  const h = canvas.height
  const imageData = ctx.getImageData(0, 0, w, h)
  const data = imageData.data // RGBA 字节数组

  // 每行字节数 = floor((24*w + 31) / 32) * 4，确保 4 字节对齐
  const rowSize = Math.floor((24 * w + 31) / 32) * 4
  const pixelArraySize = rowSize * h
  const fileSize = 54 + pixelArraySize // 14（文件头）+ 40（信息头）+ 像素数据
  const buffer = new ArrayBuffer(fileSize)
  const dv = new DataView(buffer)

  /* ---------- 文件头（BITMAPFILEHEADER，14 字节）---------- */
  dv.setUint8(0, 0x42) // 'B'
  dv.setUint8(1, 0x4d) // 'M'
  dv.setUint32(2, fileSize, true) // 文件总大小
  dv.setUint32(6, 0, true) // 保留位
  dv.setUint32(10, 54, true) // 像素数据偏移量（14 + 40）

  /* ---------- 信息头（BITMAPINFOHEADER，40 字节）---------- */
  dv.setUint32(14, 40, true) // 信息头大小
  dv.setInt32(18, w, true) // 宽度
  dv.setInt32(22, h, true) // 高度（正数表示从底到顶）
  dv.setUint16(26, 1, true) // 色彩平面数（恒为 1）
  dv.setUint16(28, 24, true) // 位深（24 位真彩色）
  dv.setUint32(30, 0, true) // 压缩方式（0 = BI_RGB 无压缩）
  dv.setUint32(34, pixelArraySize, true) // 像素数据大小
  dv.setInt32(38, 2835, true) // 水平分辨率（2835 ≈ 72 DPI × 39.3701）
  dv.setInt32(42, 2835, true) // 垂直分辨率
  dv.setUint32(46, 0, true) // 调色板颜色数（24 位无调色板）
  dv.setUint32(50, 0, true) // 重要颜色数（0 表示全部重要）

  /* ---------- 像素数据（从底到顶，BGR 顺序，每行 4 字节对齐）---------- */
  let offset = 54
  for (let y = h - 1; y >= 0; y--) {
    // BMP 从下往上存储，而 Canvas 从上往下，故 y 反转
    let rowOffset = offset
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4 // Canvas 中该像素的 RGBA 索引
      dv.setUint8(rowOffset, data[i + 2]) // Blue
      dv.setUint8(rowOffset + 1, data[i + 1]) // Green
      dv.setUint8(rowOffset + 2, data[i]) // Red
      // 注意：24 位 BMP 无 Alpha 通道
      rowOffset += 3
    }
    offset += rowSize // 跳到下一行（含对齐填充）
  }

  return new Blob([buffer], { type: 'image/bmp' })
}

/**
 * Canvas 原生可编码的 MIME 类型映射。
 * BMP/GIF/SVG 无法通过 Canvas.toBlob 编码，需特殊处理。
 */
const CANVAS_MIME: Partial<Record<FormatId, string>> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
}

/**
 * 将 Canvas 编码为指定 MIME 类型的 Blob。
 * @param canvas 源 Canvas
 * @param mime 目标 MIME（image/png、image/jpeg、image/webp）
 * @returns 编码后的 Blob
 * @throws 编码失败时拒绝
 */
function canvasToBlob(canvas: HTMLCanvasElement, mime: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('图片编码失败'))),
      mime,
      0.92, // 默认质量 0.92，仅对有损格式（JPG/WebP）生效
    )
  })
}

/**
 * 图片格式转换主入口。
 * 1. 加载源图片
 * 2. 绘制到 Canvas（JPG/BMP 填白底以处理透明）
 * 3. BMP 走手写编码器，其余走 Canvas.toBlob
 * @param file 源图片文件
 * @param target 目标格式 ID
 * @returns 转换后的 Blob
 */
export async function convertImage(
  file: File,
  target: FormatId,
): Promise<Blob> {
  const image = await loadImage(file)
  // JPG/BMP 不支持透明，需用白色填充背景
  const fillWhite = target === 'jpg' || target === 'bmp'
  const canvas = drawToCanvas(image, fillWhite)

  // BMP 需走手写编码器（Canvas 不支持 image/bmp）
  if (target === 'bmp') return encodeBMP(canvas)

  const mime = CANVAS_MIME[target]
  if (!mime) throw new Error(`暂不支持将图片转换为 ${target.toUpperCase()}`)
  return canvasToBlob(canvas, mime)
}
