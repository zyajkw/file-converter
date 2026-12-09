/**
 * 上传步骤组件（步骤一）
 * 提供三种文件导入方式：拖拽、点击选择、剪贴板粘贴。
 * 支持多文件批量上传。上传后通过 onFiles 回调将 File[] 传给父组件。
 * 还展示支持的格式标签（CHIPS）与错误提示。
 */
import { useEffect, useRef, useState } from 'react'
import type { DragEvent, KeyboardEvent } from 'react'
import { IconAlert, IconUpload } from './icons'

interface UploadStepProps {
  /** 文件选择回调，传入用户选择的文件数组 */
  onFiles: (files: File[]) => void
  /** 错误信息，非 null 时显示错误横幅 */
  error: string | null
}

/**
 * 文件选择器的 accept 属性值。
 * 列出所有支持的扩展名，逗号分隔，用于过滤文件选择对话框。
 */
const ACCEPT = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.bmp',
  '.svg',
  '.json',
  '.csv',
  '.md',
  '.markdown',
  '.html',
  '.htm',
  '.txt',
  '.srt',
  '.vtt',
  '.lrc',
  '.ass',
  '.ssa',
  '.sbv',
  '.yaml',
  '.yml',
  '.xml',
  '.ini',
  '.conf',
  '.tsv',
].join(',')

/**
 * 支持格式的展示标签列表。
 * 显示在拖拽区域底部，让用户一眼看到支持的格式。
 */
const CHIPS = [
  'PNG',
  'JPG',
  'WebP',
  'GIF',
  'BMP',
  'SVG',
  'JSON',
  'CSV',
  'TSV',
  'YAML',
  'XML',
  'INI',
  'SRT',
  'VTT',
  'LRC',
  'ASS',
  'SBV',
  'Markdown',
  'HTML',
  'TXT',
]

/**
 * 上传步骤组件。
 * 管理拖拽高亮状态，监听全局粘贴事件，渲染拖拽区与格式标签。
 */
export default function UploadStep({ onFiles, error }: UploadStepProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false) // 是否正在拖拽悬停

  // 监听全局粘贴事件：支持 Ctrl+V 粘贴文件
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      const files: File[] = []
      for (const item of items) {
        if (item.kind === 'file') {
          const file = item.getAsFile()
          if (file) files.push(file)
        }
      }
      if (files.length > 0) onFiles(files)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [onFiles])

  /** 打开文件选择对话框 */
  const openPicker = () => inputRef.current?.click()

  /** 处理拖拽放下 */
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    const files = Array.from(e.dataTransfer.files ?? [])
    if (files.length > 0) onFiles(files)
  }

  /** 键盘可访问性：Enter/Space 触发文件选择 */
  const handleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      openPicker()
    }
  }

  return (
    <div className="upload-center">
      <div className="upload-icon-badge">
        <IconUpload />
      </div>
      <h1 className="upload-title">将文件拖到此处</h1>
      <p className="upload-subtitle">支持批量操作用类文件，转换全程在本地完成，文件不会上传</p>

      {/* 拖拽区域：支持点击、拖拽、键盘三种交互 */}
      <div
        className={`dropzone${dragging ? ' dragging' : ''}`}
        onClick={openPicker}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        role="button"
        tabIndex={0}
        onKeyDown={handleKey}
      >
        <IconUpload />
        <div className="dropzone-main">
          拖拽文件到这里，或 <span>点击选择文件</span>
        </div>
        <div className="dropzone-sub">也可以将文件粘贴到此处（Ctrl + V）</div>
        {/* 支持格式标签 */}
        <div className="dropzone-formats">
          {CHIPS.map((c) => (
            <span key={c} className="chip">
              {c}
            </span>
          ))}
        </div>
      </div>

      {/* 隐藏的文件输入框，由 openPicker 触发 */}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        multiple
        style={{ display: 'none' }}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          if (files.length > 0) onFiles(files)
          e.target.value = '' // 重置以允许重复选择同一文件
        }}
      />

      {/* 错误提示横幅 */}
      {error && (
        <div className="error-banner" role="alert">
          <IconAlert />
          <span>{error}</span>
        </div>
      )}
    </div>
  )
}
