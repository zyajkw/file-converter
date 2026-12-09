/**
 * 类型定义模块
 * 定义整个应用中使用的核心类型：格式分类、格式 ID、格式元信息、
 * 已识别文件、转换结果。这些类型贯穿数据层（formats.ts）、
 * 转换层（lib/）与 UI 层（components/），是各模块间通信的契约。
 */

/**
 * 格式大类。
 * - image:    图片类（PNG/JPG/WebP/GIF/BMP/SVG）
 * - document: 文档与数据类（JSON/CSV/Markdown/HTML/TXT/YAML/XML/INI/TSV）
 * - subtitle: 字幕与歌词类（SRT/VTT/LRC/ASS/SBV）
 */
export type Category = 'image' | 'document' | 'subtitle'

/**
 * 全部支持的格式 ID（字面量联合类型）。
 * 每个 ID 对应 formats.ts 中 FORMATS 表的一个条目。
 * 使用字面量联合而非 string，可在编译期获得完整的类型检查与自动补全。
 */
export type FormatId =
  | 'png'   // 无损位图，支持透明
  | 'jpg'   // 有损位图，体积小
  | 'webp'  // 现代高效压缩
  | 'gif'   // 动画图像
  | 'bmp'   // 无压缩位图
  | 'svg'   // 矢量图形
  | 'json'  // 结构化数据
  | 'csv'   // 逗号分隔表格
  | 'md'    // Markdown 标记
  | 'html'  // 超文本标记
  | 'txt'   // 纯文本
  | 'srt'   // SubRip 字幕
  | 'vtt'   // WebVTT 字幕
  | 'lrc'   // 歌词格式
  | 'ass'   // 高级字幕（带样式）
  | 'sbv'   // YouTube 字幕
  | 'yaml'  // YAML 配置
  | 'xml'   // XML 标记
  | 'ini'   // INI 配置
  | 'tsv'   // 制表符分隔表格

/**
 * 单个格式的完整元信息。
 * 这是 formats.ts 中 FORMATS 表的值类型，也是 UI 展示与转换调度的依据。
 */
export interface FormatInfo {
  /** 格式 ID，与 FORMATS 的键对应 */
  id: FormatId
  /** 展示名称，如 "PNG"、"WebP" */
  label: string
  /** 所属大类，用于选择图标与分组展示 */
  category: Category
  /** 可识别的文件扩展名列表（小写，不含点），如 jpg 格式含 ['jpg','jpeg'] */
  extensions: string[]
  /** 可识别的 MIME 类型列表，如 png 格式含 ['image/png'] */
  mimes: string[]
  /** 面向用户的格式说明文本，展示在"关于当前格式"区域 */
  description: string
  /** 该格式可转换成的目标格式 ID 列表（不含自身） */
  convertTo: FormatId[]
}

/**
 * 已识别的文件。
 * 由 lib/detect.ts 的 detectFile 产生：原始 File 对象 + 识别到的格式元信息。
 */
export interface DetectedFile {
  /** 浏览器原生 File 对象 */
  file: File
  /** 识别到的格式信息 */
  format: FormatInfo
}

/**
 * 转换结果。
 * 由 lib/convert.ts 的 convertFile 产生，包含转换后的二进制数据与下载所需信息。
 */
export interface ConvertResult {
  /** 转换后的二进制数据 */
  blob: Blob
  /** 建议的下载文件名（已替换扩展名） */
  fileName: string
  /** 输出 MIME 类型，用于下载与预览 */
  mime: string
  /** 目标格式元信息 */
  target: FormatInfo
}
