/**
 * 转换结果步骤组件（步骤三）
 * 展示转换进度与结果，支持预览与下载。
 *
 * 三种展示模式：
 * 1. converting: 转换进行中，显示 spinner + 进度
 * 2. single:     单文件结果，居中展示转换路径 + 预览 + 下载
 * 3. batch:      批量结果，列表展示每个文件 + 逐个/全部下载
 *
 * 预览功能：
 * - 图片：ObjectURL 渲染 <img>，点击可放大（lightbox）
 * - 文本：blob.text() 读取后 <pre> 展示，限高滚动
 * - 预览结果缓存（previewCache），避免重复加载
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ConvertResult, DetectedFile } from '../types'
import { IconArrowRight, IconCheck, IconDownload } from './icons'

interface ConvertStepProps {
  /** 是否正在转换中 */
  converting: boolean
  /** 已识别的源文件列表（用于展示转换路径） */
  detecteds: DetectedFile[]
  /** 转换结果列表 */
  results: ConvertResult[]
  /** 当前正在转换的文件索引（进度指示） */
  convertingIndex: number
  /** 当前正在下载的文件索引（null 表示无） */
  downloadingIndex: number | null
  /** 下载全部文件 */
  onDownloadAll: () => void
  /** 下载单个文件 */
  onDownloadOne: (index: number) => void
  /** 转换为其它格式（回到选择步骤） */
  onConvertAnother: () => void
  /** 重新开始（回到上传步骤） */
  onRestart: () => void
}

/**
 * 批量结果中的单行组件。
 * 展示文件名、格式、下载按钮、预览切换，以及内联预览内容。
 */
function ResultRow({
  result,
  index,
  downloading,
  onDownload,
  onTogglePreview,
  expanded,
  previewUrl,
  previewText,
  previewLoading,
  onLightbox,
}: {
  result: ConvertResult
  index: number
  downloading: boolean
  onDownload: (index: number) => void
  onTogglePreview: (index: number) => void
  expanded: boolean
  previewUrl: string | null
  previewText: string | null
  previewLoading: boolean
  onLightbox: (url: string) => void
}) {
  // 判断是否为图片结果（用于选择预览方式）
  const isImage = result.mime.startsWith('image/')
  return (
    <div className="result-item">
      <div className="result-item-main">
        <div className="result-item-info">
          <span className="result-item-name" title={result.fileName}>
            {result.fileName}
          </span>
          <span className="result-item-format">{result.target.label}</span>
        </div>
        <div className="result-item-actions">
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => onDownload(index)}
            disabled={downloading}
          >
            <IconDownload />
            {downloading ? '保存中…' : '下载'}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => onTogglePreview(index)}>
            {expanded ? '收起' : '预览'}
          </button>
        </div>
      </div>
      {/* 内联预览区：展开时显示 */}
      {expanded && (
        <div className="result-preview-inline">
          {previewLoading ? (
            <div className="preview-loading">加载预览…</div>
          ) : isImage && previewUrl ? (
            // 图片预览：点击触发 lightbox 放大
            <div className="preview-image" onClick={() => onLightbox(previewUrl)}>
              <img src={previewUrl} alt={result.fileName} />
              <span className="preview-image-hint">点击图片可放大</span>
            </div>
          ) : (
            // 文本预览：等宽字体展示
            <pre className="preview-text">{previewText}</pre>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * 转换结果步骤主组件。
 * 管理预览缓存、展开状态、lightbox 状态。
 */
export default function ConvertStep({
  converting,
  detecteds,
  results,
  convertingIndex,
  downloadingIndex,
  onDownloadAll,
  onDownloadOne,
  onConvertAnother,
  onRestart,
}: ConvertStepProps) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null) // 当前展开预览的行
  // 预览缓存：索引 → { url?: 图片ObjectURL, text?: 文本内容 }
  const [previewCache, setPreviewCache] = useState<
    Record<number, { url?: string; text?: string }>
  >({})
  const [loadingPreview, setLoadingPreview] = useState<number | null>(null) // 正在加载预览的行
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null) // lightbox 图片 URL
  const urlRefs = useRef<Set<string>>(new Set()) // 已创建的 ObjectURL 集合，用于卸载时释放

  // 组件卸载时释放所有 ObjectURL，避免内存泄漏
  useEffect(() => {
    return () => {
      urlRefs.current.forEach((u) => URL.revokeObjectURL(u))
      urlRefs.current.clear()
    }
  }, [])

  /**
   * 切换某行的预览展开状态。
   * 首次展开时生成预览内容并缓存：
   * - 图片：创建 ObjectURL
   * - 文本：异步读取 blob.text()
   * @param idx 结果行索引
   */
  const togglePreview = useCallback(
    async (idx: number) => {
      // 已展开则收起
      if (expandedIndex === idx) {
        setExpandedIndex(null)
        return
      }
      // 已有缓存则直接展开
      if (previewCache[idx]) {
        setExpandedIndex(idx)
        return
      }
      const r = results[idx]
      if (!r) return

      const isImage = r.mime.startsWith('image/')
      if (isImage) {
        // 图片：创建 ObjectURL 并缓存
        const url = URL.createObjectURL(r.blob)
        urlRefs.current.add(url)
        setPreviewCache((c) => ({ ...c, [idx]: { url } }))
      } else {
        // 文本：异步读取内容
        setLoadingPreview(idx)
        setExpandedIndex(idx)
        try {
          const text = await r.blob.text()
          setPreviewCache((c) => ({ ...c, [idx]: { text } }))
        } catch {
          setPreviewCache((c) => ({ ...c, [idx]: { text: '预览失败' } }))
        } finally {
          setLoadingPreview(null)
        }
      }
      setExpandedIndex(idx)
    },
    [expandedIndex, previewCache, results],
  )

  /* ---------- 模式一：转换进行中 ---------- */
  if (converting) {
    return (
      <div className="converting-wrap">
        <div className="spinner" />
        <div className="converting-title">
          {detecteds.length > 1
            ? `正在批量转换 ${convertingIndex + 1} / ${detecteds.length}`
            : '正在转换…'}
        </div>
        <div className="converting-sub">
          {detecteds[convertingIndex]?.file.name ?? '请稍候'}
        </div>
      </div>
    )
  }

  /* ---------- 结果尚未就绪 ---------- */
  if (results.length === 0) {
    return (
      <div className="converting-wrap">
        <div className="spinner" />
        <div className="converting-title">准备中…</div>
      </div>
    )
  }

  const single = results.length === 1

  /* ---------- 模式二：单文件结果 ---------- */
  if (single) {
    const r = results[0]
    const cache = previewCache[0]
    const showPreview = expandedIndex === 0
    const isPreviewImage = r.mime.startsWith('image/')

    return (
      <div className="result-center">
        <div className="result-icon">
          <IconCheck />
        </div>
        <h2 className="result-title">转换完成</h2>
        <p className="result-subtitle">文件已准备就绪，可下载保存到你的设备</p>

        {/* 转换路径展示：源文件 → 目标文件 */}
        <div className="convert-path">
          <div className="convert-from">
            <span>{detecteds[0]?.file.name ?? ''}</span>
            <span>{detecteds[0]?.format.label}</span>
          </div>
          <div className="convert-arrow">
            <IconArrowRight />
          </div>
          <div className="convert-to">
            <span>{r.fileName}</span>
            <span>{r.target.label}</span>
          </div>
        </div>

        {/* 预览区 */}
        <div className="preview-area">
          <button className="preview-toggle" onClick={() => togglePreview(0)} type="button">
            {showPreview ? '收起预览' : '预览文件内容'}
          </button>
          {showPreview && (
            <div className="preview-section">
              {isPreviewImage && cache?.url ? (
                // 图片预览：点击放大
                <div className="preview-image" onClick={() => setLightboxUrl(cache.url!)}>
                  <img src={cache.url} alt={r.fileName} />
                  <span className="preview-image-hint">点击图片可放大查看</span>
                </div>
              ) : (
                // 文本预览
                <div className="preview-text-wrap">
                  {loadingPreview === 0 ? (
                    <div className="preview-loading">加载预览…</div>
                  ) : (
                    <pre className="preview-text">{cache?.text}</pre>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 操作按钮 */}
        <div className="result-actions">
          <button
            className="btn btn-primary"
            onClick={() => onDownloadOne(0)}
            disabled={downloadingIndex === 0}
          >
            <IconDownload />
            {downloadingIndex === 0 ? '正在保存…' : `下载 ${r.fileName}`}
          </button>
          <div className="actions-row">
            <button className="btn btn-secondary" onClick={onConvertAnother}>
              转换其它格式
            </button>
            <button className="btn btn-ghost" onClick={onRestart}>
              重新开始
            </button>
          </div>
        </div>

        {/* Lightbox 放大遮罩 */}
        {lightboxUrl && (
          <div
            className="lightbox-overlay"
            onClick={() => setLightboxUrl(null)}
            role="dialog"
            aria-modal="true"
          >
            <button className="lightbox-close" onClick={() => setLightboxUrl(null)} aria-label="关闭">
              ×
            </button>
            <img
              className="lightbox-image"
              src={lightboxUrl}
              alt={r.fileName}
              onClick={(e) => e.stopPropagation()} // 点击图片不关闭
            />
          </div>
        )}
      </div>
    )
  }

  /* ---------- 模式三：批量结果列表 ---------- */
  return (
    <div className="result-batch">
      <div className="result-icon">
        <IconCheck />
      </div>
      <h2 className="result-title">批量转换完成</h2>
      <p className="result-subtitle">{results.length} 个文件已就绪，可逐个下载或下载全部</p>

      {/* 结果列表 */}
      <div className="result-list">
        {results.map((r, i) => (
          <ResultRow
            key={r.fileName}
            result={r}
            index={i}
            downloading={downloadingIndex === i}
            onDownload={onDownloadOne}
            onTogglePreview={togglePreview}
            expanded={expandedIndex === i}
            previewUrl={previewCache[i]?.url ?? null}
            previewText={previewCache[i]?.text ?? null}
            previewLoading={loadingPreview === i}
            onLightbox={setLightboxUrl}
          />
        ))}
      </div>

      {/* 操作按钮 */}
      <div className="result-actions">
        <button className="btn btn-primary" onClick={onDownloadAll}>
          <IconDownload />
          下载全部文件
        </button>
        <div className="actions-row">
          <button className="btn btn-secondary" onClick={onConvertAnother}>
            转换其它格式
          </button>
          <button className="btn btn-ghost" onClick={onRestart}>
            重新开始
          </button>
        </div>
      </div>

      {/* Lightbox 放大遮罩 */}
      {lightboxUrl && (
        <div
          className="lightbox-overlay"
          onClick={() => setLightboxUrl(null)}
          role="dialog"
          aria-modal="true"
        >
          <button className="lightbox-close" onClick={() => setLightboxUrl(null)} aria-label="关闭">
            ×
          </button>
          <img
            className="lightbox-image"
            src={lightboxUrl}
            alt="预览"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  )
}
