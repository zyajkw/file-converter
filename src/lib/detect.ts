/**
 * 文件类型识别模块
 * 根据文件扩展名与 MIME 类型，将浏览器原生 File 对象映射为应用支持的 FormatInfo。
 * 识别策略：优先按扩展名匹配（更可靠），再按 MIME 匹配（兜底）。
 * 还提供文件名处理与体积格式化工具函数。
 */
import { ALL_FORMATS } from '../formats'
import type { DetectedFile, FormatInfo } from '../types'

/**
 * 提取文件扩展名（小写，不含点）。
 * @param fileName 文件名
 * @returns 扩展名，如 "png"；无扩展名时返回空字符串
 */
function extName(fileName: string): string {
  const i = fileName.lastIndexOf('.')
  if (i < 0) return ''
  return fileName.slice(i + 1).toLowerCase()
}

/**
 * 识别文件的格式。
 * 先按扩展名在 ALL_FORMATS 中查找，找不到再按 MIME 查找。
 * @param file 浏览器原生 File 对象
 * @returns 匹配到的 FormatInfo，或 null（不支持的格式）
 */
export function detectFormat(file: File): FormatInfo | null {
  const mime = (file.type || '').toLowerCase()
  const ext = extName(file.name)

  // 优先按扩展名匹配（扩展名通常更可靠）
  for (const fmt of ALL_FORMATS) {
    if (ext && fmt.extensions.includes(ext)) return fmt
  }
  // 扩展名未命中，再按 MIME 类型兜底
  for (const fmt of ALL_FORMATS) {
    if (mime && fmt.mimes.includes(mime)) return fmt
  }
  return null
}

/**
 * 识别文件并包装为 DetectedFile。
 * @param file 浏览器原生 File 对象
 * @returns 含格式信息的 DetectedFile，或 null（不支持的格式）
 */
export function detectFile(file: File): DetectedFile | null {
  const format = detectFormat(file)
  if (!format) return null
  return { file, format }
}

/**
 * 去掉文件名的扩展名，返回主名部分。
 * 如 "photo.png" → "photo"；".gitignore" → ".gitignore"（隐藏文件保留）。
 * @param fileName 文件名
 * @returns 不含扩展名的主名
 */
export function baseNameWithoutExt(fileName: string): string {
  const i = fileName.lastIndexOf('.')
  if (i <= 0) return fileName
  return fileName.slice(0, i)
}

/**
 * 将字节数格式化为人类可读的体积字符串。
 * <1KB 显示 B，<1MB 显示 KB，否则显示 MB。
 * @param bytes 字节数
 * @returns 如 "1.5 KB"、"2.34 MB"
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}