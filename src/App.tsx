/**
 * 应用根组件
 * 管理整个应用的状态机与步骤编排，是三个步骤组件的父组件。
 *
 * 状态机流转：
 *   upload → select → converting → done
 *     ↑________|___________|
 *     返回     转换其它格式/重新开始
 *
 * 职责：
 * - 管理已识别文件（detecteds）、转换结果（results）、错误信息
 * - 编排批量转换（串行执行，逐个更新进度）
 * - 编排批量下载（串行执行，支持用户取消中断）
 * - 渲染顶部步骤指示器（stepper）与底部提示
 */
import { Fragment, useState } from 'react'
import UploadStep from './components/UploadStep'
import SelectStep from './components/SelectStep'
import ConvertStep from './components/ConvertStep'
import { IconCheck, IconLogo } from './components/icons'
import { detectFile } from './lib/detect'
import { convertFile } from './lib/convert'
import { saveBlobAs } from './lib/download'
import type { ConvertResult, DetectedFile, FormatId } from './types'

/** 应用阶段 */
type Stage = 'upload' | 'select' | 'converting' | 'done'

/** 步骤指示器标签 */
const STEPS = ['导入文件', '选择格式', '下载结果']

/** 各阶段的用户提示文本 */
const HINTS: Record<Stage, string> = {
  upload: '提示：支持批量操作用类文件，也支持图片、文本文档、数据表格、配置文件与字幕歌词等 20 种格式',
  select: '提示：选择目标格式后，将依次批量转换所有文件',
  converting: '提示：正在进行批量转换，处理大尺寸图片可能需要几秒钟',
  done: '提示：点击下载可将文件保存到你选择的位置',
}

/**
 * 应用根组件。
 * 持有全部状态，通过回调将处理函数传给子步骤组件。
 */
export default function App() {
  const [stage, setStage] = useState<Stage>('upload') // 当前阶段
  const [detecteds, setDetecteds] = useState<DetectedFile[]>([]) // 已识别的文件
  const [results, setResults] = useState<ConvertResult[]>([]) // 转换结果
  const [error, setError] = useState<string | null>(null) // 错误信息
  const [convertingIndex, setConvertingIndex] = useState(0) // 正在转换的文件索引
  const [downloadingIndex, setDownloadingIndex] = useState<number | null>(null) // 正在下载的文件索引

  /**
   * 处理文件上传。
   * 逐个识别文件类型，全部无法识别时报错，否则进入选择步骤。
   * @param files 用户选择的文件数组
   */
  const handleFiles = (files: File[]) => {
    const list: DetectedFile[] = []
    for (const file of files) {
      const d = detectFile(file)
      if (d) list.push(d)
    }
    if (list.length === 0) {
      setError('无法识别所选文件的类型。请上传当前支持的格式文件（见上方标签）。')
      return
    }
    setError(null)
    setDetecteds(list)
    setResults([])
    setStage('select')
  }

  /**
   * 返回上传步骤（重新开始）。
   * 清空所有状态。
   */
  const handleBack = () => {
    setDetecteds([])
    setResults([])
    setError(null)
    setStage('upload')
  }

  /**
   * 执行批量转换。
   * 串行转换每个文件，更新进度索引；任一失败则回退到选择步骤。
   * @param targetId 目标格式 ID
   */
  const handleConvert = async (targetId: FormatId) => {
    setError(null)
    setStage('converting')
    const buffer: ConvertResult[] = []
    for (let i = 0; i < detecteds.length; i++) {
      setConvertingIndex(i) // 更新进度
      try {
        const res = await convertFile(detecteds[i], targetId)
        buffer.push(res)
      } catch (err) {
        const msg = err instanceof Error ? err.message : '未知错误'
        setError(`转换第 ${i + 1} 个文件失败：${msg}`)
        setStage('select') // 失败回退
        return
      }
    }
    setResults(buffer)
    setStage('done')
  }

  /**
   * 下载单个文件。
   * @param idx 结果索引
   */
  const handleDownloadOne = async (idx: number) => {
    const r = results[idx]
    if (!r) return
    setDownloadingIndex(idx)
    try {
      await saveBlobAs(r.blob, r.fileName, r.mime)
    } catch (err) {
      void err // 忽略下载错误（如用户取消）
    } finally {
      setDownloadingIndex(null)
    }
  }

  /**
   * 批量下载全部文件。
   * 串行下载，用户取消（AbortError）时中断后续下载。
   */
  const handleDownloadAll = async () => {
    for (let i = 0; i < results.length; i++) {
      setDownloadingIndex(i)
      try {
        await saveBlobAs(results[i].blob, results[i].fileName, results[i].mime)
      } catch (err) {
        // 用户取消保存则中断整个批量下载
        if (err instanceof DOMException && err.name === 'AbortError') break
      }
    }
    setDownloadingIndex(null)
  }

  /**
   * 转换为其它格式。
   * 保留已上传文件，回到选择步骤。
   */
  const handleConvertAnother = () => {
    setResults([])
    setError(null)
    setStage('select')
  }

  /**
   * 计算步骤指示器中某步骤的状态。
   * @param index 步骤索引（0/1/2）
   * @returns 'done'（已完成）、'active'（进行中）、'pending'（未开始）
   */
  const stepState = (index: number): 'done' | 'active' | 'pending' => {
    const doneUntil =
      stage === 'upload' ? -1 : stage === 'select' ? 0 : stage === 'converting' ? 1 : 2
    if (index <= doneUntil) return 'done'
    const activeIndex = stage === 'upload' ? 0 : stage === 'select' ? 1 : 2
    if (index === activeIndex) return 'active'
    return 'pending'
  }

  return (
    <div className="app">
      {/* 顶部导航栏 */}
      <header className="app-header">
        <div className="app-logo">
          <IconLogo />
        </div>
        <span className="app-title">格式转换器</span>
        <span className="app-header-tag">本地处理 · 隐私安全</span>
      </header>

      <main className="app-main">
        {/* 步骤指示器 */}
        <div className="stepper">
          {STEPS.map((label, i) => {
            const state = stepState(i)
            return (
              <Fragment key={label}>
                <div className={`step-item ${state}`}>
                  <span className="step-dot">
                    {state === 'done' ? <IconCheck size={13} /> : i + 1}
                  </span>
                  <span className="step-label">{label}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <span className={`step-line${state === 'done' ? ' done' : ''}`} />
                )}
              </Fragment>
            )
          })}
        </div>

        {/* 主卡片：根据阶段渲染对应步骤组件 */}
        <div className="card">
          {stage === 'upload' && <UploadStep onFiles={handleFiles} error={error} />}
          {stage === 'select' && detecteds.length > 0 && (
            <SelectStep
              detecteds={detecteds}
              error={error}
              onBack={handleBack}
              onConvert={handleConvert}
            />
          )}
          {(stage === 'converting' || stage === 'done') && (
            <ConvertStep
              converting={stage === 'converting'}
              detecteds={detecteds}
              results={results}
              convertingIndex={convertingIndex}
              downloadingIndex={downloadingIndex}
              onDownloadAll={handleDownloadAll}
              onDownloadOne={handleDownloadOne}
              onConvertAnother={handleConvertAnother}
              onRestart={handleBack}
            />
          )}
        </div>

        {/* 阶段提示文本 */}
        <p className="app-main-hint">{HINTS[stage]}</p>
      </main>

      {/* 底部隐私声明 */}
      <footer className="app-footer">
        所有转换均在浏览器本地完成，你的文件不会被上传到任何服务器
      </footer>
    </div>
  )
}
