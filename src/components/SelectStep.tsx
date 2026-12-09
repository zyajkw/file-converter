/**
 * 选择步骤组件（步骤二）
 * 展示已上传的文件列表，并让用户选择目标转换格式。
 *
 * 批量模式核心逻辑：
 * - 计算所有文件可转目标的交集（commonTargets），只展示共同可转的格式
 * - 若交集为空，提示用户选择同类文件
 *
 * 还展示当前格式的说明文本，帮助用户理解格式特性。
 */
import { FORMATS } from '../formats'
import { formatFileSize } from '../lib/detect'
import type { DetectedFile, FormatId } from '../types'
import { IconArrowLeft, IconDoc, IconImage, IconSubtitle } from './icons'

interface SelectStepProps {
  /** 已识别的文件列表 */
  detecteds: DetectedFile[]
  /** 错误信息 */
  error: string | null
  /** 返回上传步骤 */
  onBack: () => void
  /** 确认转换，传入目标格式 ID */
  onConvert: (targetId: FormatId) => void
}

/**
 * 提取描述的第一句（到第一个句号为止）。
 * 用于目标格式卡片上的简短说明，避免过长。
 * @param text 完整描述
 * @returns 第一句
 */
function firstSentence(text: string): string {
  const i = text.indexOf('。')
  return i > 0 ? text.slice(0, i) : text
}

/**
 * 选择步骤组件。
 * 计算共同可转目标，渲染文件列表、格式说明、目标格式网格。
 */
export default function SelectStep({ detecteds, error, onBack, onConvert }: SelectStepProps) {
  const first = detecteds[0]

  // 计算所有文件可转目标的交集：批量模式下只展示共同可转的格式
  const commonTargets = detecteds
    .slice(1)
    .reduce(
      (acc, d) => acc.filter((id) => d.format.convertTo.includes(id)),
      first.format.convertTo, // 以第一个文件的可转目标为初始集合
    )
  const targets = commonTargets.map((id) => FORMATS[id])

  // 判断文件类型一致性，用于展示不同的说明文案
  const allSameCategory = detecteds.every((d) => d.format.category === first.format.category)
  const allSameFormat = detecteds.every((d) => d.format.id === first.format.id)

  // 生成文件列表的摘要标签，如 "3 个 PNG 文件" 或 "5 个混合类型文件"
  const summaryLabel = (() => {
    if (detecteds.length === 1) return `1 个 ${first.format.label} 文件`
    if (allSameFormat) return `${detecteds.length} 个 ${first.format.label} 文件`
    if (allSameCategory) {
      const cat =
        first.format.category === 'image'
          ? '图片'
          : first.format.category === 'subtitle'
            ? '字幕'
            : '文档'
      return `${detecteds.length} 个${cat}文件`
    }
    return `${detecteds.length} 个混合类型文件`
  })()

  // 文件列表最大展示数量，超出部分折叠
  const MAX_VISIBLE = 6
  const visibleFiles = detecteds.slice(0, MAX_VISIBLE)
  const overflow = detecteds.length - MAX_VISIBLE

  return (
    <div>
      {/* 顶部：返回按钮 + 摘要 + 标题 */}
      <div className="section-head">
        <button className="back-btn" onClick={onBack} aria-label="重新选择文件" title="重新选择文件">
          <IconArrowLeft />
        </button>
        <div>
          <div className="section-label">{summaryLabel}</div>
          <h2 className="section-title">选择要转换的格式</h2>
        </div>
      </div>

      {/* 文件列表：展示每个文件的图标、名称、大小、格式标签 */}
      <div className="file-list">
        {visibleFiles.map((d, i) => (
          <div className="file-list-row" key={i}>
            <div className={`file-icon ${d.format.category}`}>
              {d.format.category === 'image' ? (
                <IconImage />
              ) : d.format.category === 'subtitle' ? (
                <IconSubtitle />
              ) : (
                <IconDoc />
              )}
            </div>
            <span className="file-list-name">{d.file.name}</span>
            <span className="file-list-size">{formatFileSize(d.file.size)}</span>
            <span className="badge">{d.format.label}</span>
          </div>
        ))}
        {/* 超出部分提示 */}
        {overflow > 0 && (
          <div className="file-list-overflow">还有 {overflow} 个文件未展示</div>
        )}
      </div>

      {/* 当前格式说明区 */}
      <div className="desc-block">
        <h3>关于当前格式</h3>
        {allSameFormat ? (
          <p>{first.format.description}</p>
        ) : allSameCategory ? (
          <p>
            {first.format.category === 'image'
              ? '图片类文件'
              : first.format.category === 'subtitle'
                ? '字幕歌词类文件'
                : '文本数据类文件'}
            ，转换将统一应用同一目标格式。
          </p>
        ) : (
          <p>
            所选文件类型不同，下方仅展示它们可共同转换的格式。建议选择同类文件以获得更多选项。
          </p>
        )}
      </div>

      {/* 目标格式选择区 */}
      {targets.length === 0 ? (
        // 无共同可转目标时提示
        <div className="error-banner">
          所选文件的类型差异较大，没有可共同转换的格式。请选择同类文件重试。
        </div>
      ) : (
        <div className="desc-block">
          <h3>可以转换为</h3>
          <p className="target-caption">点击下方任一格式，将批量转换所有文件</p>
          {/* 目标格式网格：每个卡片点击即触发转换 */}
          <div className="target-grid">
            {targets.map((t) => (
              <button
                key={t.id}
                className="target-card"
                onClick={() => onConvert(t.id)}
                title={t.description}
              >
                <span className="target-badge">{t.label}</span>
                <span className="target-info">
                  <span className="target-name">{t.label}</span>
                  <span className="target-desc">{firstSentence(t.description)}</span>
                </span>
                <span className="target-arrow">→</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 错误提示 */}
      {error && <div className="error-banner">{error}</div>}
    </div>
  )
}
