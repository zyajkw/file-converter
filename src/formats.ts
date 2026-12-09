/**
 * 格式注册表
 * 定义应用支持的全部 20 种格式的元信息与转换能力。
 * 这是整个应用的数据核心：
 * - detect.ts 依据 extensions/mimes 识别文件类型
 * - SelectStep 依据 convertTo 列出可选目标
 * - convert.ts 依据 category 分派到对应转换器
 * - OUTPUT_MIME / OUTPUT_EXT 提供输出时的 MIME 与扩展名
 */
import type { FormatId, FormatInfo } from './types'

/**
 * 全部格式的注册表。
 * 键为格式 ID，值为该格式的完整元信息。
 * convertTo 字段定义了"该格式可以转成哪些格式"，是转换能力的单一事实来源。
 */
export const FORMATS: Record<FormatId, FormatInfo> = {
  /* ==================== 图片类 ==================== */
  png: {
    id: 'png',
    label: 'PNG',
    category: 'image',
    extensions: ['png'],
    mimes: ['image/png'],
    description: '无损压缩位图，支持透明通道，清晰度高、边缘锐利。常用于网页图形、图标、Logo 和截图。',
    // PNG 可转为有损格式（JPG/WebP）或无压缩格式（BMP）；不能转 GIF/SVG
    convertTo: ['jpg', 'webp', 'bmp'],
  },
  jpg: {
    id: 'jpg',
    label: 'JPG',
    category: 'image',
    extensions: ['jpg', 'jpeg'],
    mimes: ['image/jpeg'],
    description: '有损压缩位图，体积小、色彩丰富。最适合照片和复杂图像，是相机与网络最常用的格式。',
    // JPG 可转为无损格式（PNG/WebP）或无压缩格式（BMP）；本身不支持透明
    convertTo: ['png', 'webp', 'bmp'],
  },
  webp: {
    id: 'webp',
    label: 'WebP',
    category: 'image',
    extensions: ['webp'],
    mimes: ['image/webp'],
    description: '现代高效压缩格式，同等画质下体积更小，同时支持透明。广泛用于提升网页加载速度。',
    // WebP 可转为通用位图格式 PNG/JPG/BMP
    convertTo: ['png', 'jpg', 'bmp'],
  },
  gif: {
    id: 'gif',
    label: 'GIF',
    category: 'image',
    extensions: ['gif'],
    mimes: ['image/gif'],
    description: '支持简单动画的图像格式，色彩上限较低。常用于表情包、简单动图和短循环动画。',
    // GIF 仅取首帧转为静态图；不能转 BMP（Canvas 无法编码 GIF 动画）
    convertTo: ['png', 'jpg', 'webp', 'bmp'],
  },
  bmp: {
    id: 'bmp',
    label: 'BMP',
    category: 'image',
    extensions: ['bmp'],
    mimes: ['image/bmp', 'image/x-bmp'],
    description: '无压缩位图格式，数据完整、兼容性极强。常用于需要原始图像数据与老旧系统兼容的场景。',
    // BMP 体积大，通常转为压缩格式以瘦身
    convertTo: ['png', 'jpg', 'webp'],
  },
  svg: {
    id: 'svg',
    label: 'SVG',
    category: 'image',
    extensions: ['svg'],
    mimes: ['image/svg+xml'],
    description: '矢量图形格式，由 XML 描述，可无限缩放不失真。常用于图标、插画和响应式图形。',
    // SVG 栅格化为位图；不能转 BMP（需先栅格化再编码，当前未实现）
    convertTo: ['png', 'jpg', 'webp'],
  },

  /* ==================== 文档/数据类 ==================== */
  json: {
    id: 'json',
    label: 'JSON',
    category: 'document',
    extensions: ['json'],
    mimes: ['application/json', 'text/json'],
    description: '轻量级结构化数据交换格式，易于人机读写。广泛用于 API 接口、配置文件与前端数据。',
    // JSON 是数据类枢纽，可转为多种表格/配置格式
    convertTo: ['csv', 'yaml', 'xml', 'ini', 'tsv'],
  },
  csv: {
    id: 'csv',
    label: 'CSV',
    category: 'document',
    extensions: ['csv'],
    mimes: ['text/csv', 'application/csv'],
    description: '逗号分隔的纯文本表格格式，通用性极强。常用于在 Excel、数据库与分析工具间交换表格数据。',
    // CSV 可转为 JSON（程序消费）或 TSV（避免逗号歧义）
    convertTo: ['json', 'tsv'],
  },
  md: {
    id: 'md',
    label: 'Markdown',
    category: 'document',
    extensions: ['md', 'markdown'],
    mimes: ['text/markdown', 'text/x-markdown'],
    description: '轻量级标记语言，用简单符号排版文字。广泛用于文档编写、博客、README 和技术笔记。',
    // Markdown 仅支持转 HTML（渲染发布）
    convertTo: ['html'],
  },
  html: {
    id: 'html',
    label: 'HTML',
    category: 'document',
    extensions: ['html', 'htm'],
    mimes: ['text/html'],
    description: '网页标记语言，用来构建网页的内容与结构。是浏览器呈现一切网页的基础。',
    // HTML 可提取纯文本（去标签）
    convertTo: ['txt'],
  },
  txt: {
    id: 'txt',
    label: 'TXT',
    category: 'document',
    extensions: ['txt'],
    mimes: ['text/plain'],
    description: '纯文本格式，不含任何格式信息，任何设备都可打开。适合记录笔记、日志与简单文字内容。',
    // TXT 可加最小 HTML 包装用于网页展示
    convertTo: ['html'],
  },
  yaml: {
    id: 'yaml',
    label: 'YAML',
    category: 'document',
    extensions: ['yaml', 'yml'],
    mimes: ['application/yaml', 'text/yaml', 'application/x-yaml'],
    description: '以缩进表示层级、可读性强的数据序列化语言。广泛用于配置文件（如 Docker、CI/CD 流水线）。',
    // YAML 仅单向转 JSON（YAML 解析器少，JSON 更通用）
    convertTo: ['json'],
  },
  xml: {
    id: 'xml',
    label: 'XML',
    category: 'document',
    extensions: ['xml'],
    mimes: ['application/xml', 'text/xml'],
    description: '可扩展标记语言，用标签描述树形结构数据。广泛用于数据交换、配置与 Web 服务。',
    // XML 仅单向转 JSON（结构表达力不等价，无法无损反向）
    convertTo: ['json'],
  },
  ini: {
    id: 'ini',
    label: 'INI',
    category: 'document',
    extensions: ['ini', 'conf'],
    mimes: ['text/x-ini', 'text/ini'],
    description: '键值对加分段的简单配置文件格式。常见于 Windows 软件配置与各类轻量配置。',
    // INI 仅单向转 JSON
    convertTo: ['json'],
  },
  tsv: {
    id: 'tsv',
    label: 'TSV',
    category: 'document',
    extensions: ['tsv'],
    mimes: ['text/tab-separated-values', 'text/tsv'],
    description: '制表符分隔的表格文本格式，避免数据中含有逗号带来的歧义。常用于数据导出与基因组数据分析。',
    // TSV 可转为 CSV（Excel 通用）或 JSON（程序消费）
    convertTo: ['csv', 'json'],
  },

  /* ==================== 字幕/歌词类 ==================== */
  srt: {
    id: 'srt',
    label: 'SRT',
    category: 'subtitle',
    extensions: ['srt'],
    mimes: ['application/x-subrip', 'text/srt'],
    description: 'SubRip 字幕，最通用的外挂字幕格式，由序号、时间轴与文本组成。广泛被各类视频播放器支持。',
    // SRT 可转 VTT（网页）、LRC（歌词）、TXT（纯文本）
    convertTo: ['vtt', 'lrc', 'txt'],
  },
  vtt: {
    id: 'vtt',
    label: 'VTT',
    category: 'subtitle',
    extensions: ['vtt'],
    mimes: ['text/vtt'],
    description: 'WebVTT 字幕，专为网页视频设计的字幕格式。用于 HTML5 视频的字幕与章节展示。',
    // VTT 可转 SRT（通用）、LRC（歌词）、TXT（纯文本）
    convertTo: ['srt', 'lrc', 'txt'],
  },
  lrc: {
    id: 'lrc',
    label: 'LRC',
    category: 'subtitle',
    extensions: ['lrc'],
    mimes: ['text/x-lrc', 'text/lrc'],
    description: '带时间戳的歌词格式，逐行标注开始时间。广泛用于音乐播放器的歌词同步显示。',
    // LRC 可转 SRT/VTT（当字幕用）、TXT（纯歌词）
    convertTo: ['srt', 'vtt', 'txt'],
  },
  ass: {
    id: 'ass',
    label: 'ASS',
    category: 'subtitle',
    extensions: ['ass', 'ssa'],
    mimes: ['text/x-ssa', 'text/ass'],
    description: 'Advanced SubStation 字幕，支持字体、颜色、位置与特效的富文本字幕。常用于动漫与特效字幕。',
    // ASS 功能最全，可转 4 种（去样式后生成通用字幕）
    convertTo: ['srt', 'vtt', 'lrc', 'txt'],
  },
  sbv: {
    id: 'sbv',
    label: 'SBV',
    category: 'subtitle',
    extensions: ['sbv'],
    mimes: ['text/sbv', 'text/x-sbv'],
    description: 'YouTube 使用的字幕格式，由时间轴与文本组成，结构简洁。常用于视频平台字幕上传。',
    // SBV 可转 4 种通用字幕/歌词格式
    convertTo: ['srt', 'vtt', 'lrc', 'txt'],
  },
}

/** 全部格式的数组形式，便于遍历（如 detect.ts 中按顺序匹配） */
export const ALL_FORMATS: FormatInfo[] = Object.values(FORMATS)

/**
 * 按 ID 获取格式信息。
 * @param id 格式 ID
 * @returns 对应的 FormatInfo
 */
export function getFormat(id: FormatId): FormatInfo {
  return FORMATS[id]
}

/**
 * 输出格式的 MIME 类型映射。
 * 转换完成后，用于构造 Blob 的 type 字段与下载时的文件类型提示。
 */
export const OUTPUT_MIME: Record<FormatId, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
  json: 'application/json',
  csv: 'text/csv',
  md: 'text/markdown',
  html: 'text/html',
  txt: 'text/plain',
  srt: 'application/x-subrip',
  vtt: 'text/vtt',
  // 以下格式无标准 MIME，用 text/plain 保证浏览器可识别
  lrc: 'text/plain',
  ass: 'text/plain',
  sbv: 'text/plain',
  yaml: 'application/yaml',
  xml: 'application/xml',
  ini: 'text/plain',
  tsv: 'text/tab-separated-values',
}

/**
 * 输出格式的文件扩展名映射。
 * 转换完成后，用于拼接下载文件名（原文件名去扩展名 + 新扩展名）。
 */
export const OUTPUT_EXT: Record<FormatId, string> = {
  png: 'png',
  jpg: 'jpg',
  webp: 'webp',
  gif: 'gif',
  bmp: 'bmp',
  svg: 'svg',
  json: 'json',
  csv: 'csv',
  md: 'md',
  html: 'html',
  txt: 'txt',
  srt: 'srt',
  vtt: 'vtt',
  lrc: 'lrc',
  ass: 'ass',
  sbv: 'sbv',
  yaml: 'yaml',
  xml: 'xml',
  ini: 'ini',
  tsv: 'tsv',
}
