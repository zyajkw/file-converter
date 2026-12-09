/**
 * SVG 图标组件库
 * 提供应用中使用的所有线性图标，统一风格：24×24 viewBox+ 描边。
 * 所有图标接受 size（尺寸，默认 24）和 className（样式类）属性。
 */
interface IconProps {
  /** 图标尺寸（像素），默认 24 */
  size?: number
  /** 附加 CSS 类名 */
  className?: string
}

/**
 * 生成 SVG 的基础属性对象。
 * 统一设置 viewBox、描边样式、圆角端点等，保证所有图标视觉一致。
 * @param size 尺寸
 * @param className 类名
 * @returns SVG 属性对象
 */
function base(size: number, className?: string) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none' as const,
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
  }
}

/** 应用 Logo：双向转换符号 */
export function IconLogo({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M7 7h9l2.5 2.5L7 20" />
      <path d="M17 17H8L5.5 14.5 17 4" />
    </svg>
  )
}

/** 上传图标：向上箭头 + 底部托盘 */
export function IconUpload({ size = 24, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 16V4" />
      <path d="M7.5 8.5 12 4l4.5 4.5" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </svg>
  )
}

/** 图片图标：相框 + 山 + 太阳 */
export function IconImage({ size = 24, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-4.5-4.5L7 20" />
    </svg>
  )
}

/** 文档图标：文件 + 折角 + 文本行 */
export function IconDoc({ size = 24, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6M9 17h6" />
    </svg>
  )
}

/** 字幕图标：屏幕 + 字幕条 */
export function IconSubtitle({ size = 24, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <rect x="2" y="5" width="20" height="14" rx="3" />
      <path d="M5 11h5M14 11h5M5 15h3M12 15h7" />
    </svg>
  )
}

/** 下载图标：向下箭头 + 底部托盘 */
export function IconDownload({ size = 24, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 4v11" />
      <path d="M7.5 10.5 12 15l4.5-4.5" />
      <path d="M4 17v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1" />
    </svg>
  )
}

/** 勾选图标：对勾，用于步骤完成状态 */
export function IconCheck({ size = 24, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  )
}

/** 左箭头：返回按钮 */
export function IconArrowLeft({ size = 24, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M19 12H5" />
      <path d="m12 19-7-7 7-7" />
    </svg>
  )
}

/** 右箭头：转换路径指示 */
export function IconArrowRight({ size = 24, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  )
}

/** 警告图标：感叹号圆圈，用于错误提示 */
export function IconAlert({ size = 24, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
  )
}
