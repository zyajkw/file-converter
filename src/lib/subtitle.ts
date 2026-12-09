/**
 * 字幕/歌词转换模块
 * 支持 SRT、VTT、LRC、ASS、SBV 五种格式的互转（及转纯文本）。
 *
 * 设计模式：解析-渲染两阶段
 * 1. 解析阶段：各格式解析器将源文本解析为统一的 Cue[]（字幕条目数组）
 * 2. 渲染阶段：各格式渲染器将 Cue[] 输出为目标格式文本
 * 这样 N 种格式互转只需 N 个解析器 + M 个渲染器，而非 N×M 个直接转换器。
 *
 * Cue 结构：{ start, end, text }，时间以毫秒为单位。
 * LRC 无 end 时间，用下一行的 start 推断（见 normalizeCues）。
 */
export type SubtitleSource = 'srt' | 'vtt' | 'lrc' | 'ass' | 'sbv'
export type SubtitleTarget = 'srt' | 'vtt' | 'lrc' | 'txt'

/**
 * 统一的字幕条目模型。
 * - start: 开始时间（毫秒）
 * - end:   结束时间（毫秒），LRC 源可能为 0，由 normalizeCues 补全
 * - text:  字幕文本（可含换行）
 */
interface Cue {
  start: number
  end: number
  text: string
}

/** 数字左侧补零到指定长度 */
function pad(n: number, len: number): string {
  return String(n).padStart(len, '0')
}

/**
 * 解析 HH:MM:SS 或 MM:SS 或 SS 格式的时间为秒数。
 * @param s 时间字符串，如 "01:23:45"
 * @returns 秒数
 */
function parseHms(s: string): number {
  const parts = s.trim().split(':').map((p) => Number(p) || 0)
  if (parts.length >= 3) return parts[0] * 3600 + parts[1] * 60 + parts[2]
  if (parts.length === 2) return parts[0] * 60 + parts[1]
  return parts[0] || 0
}

/**
 * 将小数部分转换为毫秒。
 * 根据小数位数自动判断精度：1 位→百分秒，2 位→十毫秒，3+位→毫秒。
 * @param s 小数字符串，如 "500"、"50"
 * @returns 毫秒数
 */
function fracToMs(s: string): number {
  const d = s.length
  const v = parseInt(s || '0', 10) || 0
  if (d === 1) return v * 100 // 如 "5" → 500ms
  if (d === 2) return v * 10 // 如 "50" → 500ms
  return v // 如 "500" → 500ms
}

/**
 * 解析时间字符串为毫秒数。
 * 支持三种格式：
 * - HH:MM:SS,mmm（SRT 风格，逗号分隔毫秒）
 * - HH:MM:SS.mmm（VTT 风格，点分隔毫秒）
 * - HH:MM:SS（无毫秒）
 * @param t 时间字符串
 * @returns 毫秒数
 */
function parseTime(t: string): number {
  const s = t.trim()
  if (s.includes(',')) {
    // SRT 风格：00:01:23,456
    const [main, frac] = s.split(',')
    return parseHms(main) * 1000 + fracToMs(frac)
  }
  if (s.includes('.')) {
    // VTT 风格：00:01:23.456
    const idx = s.lastIndexOf('.')
    return parseHms(s.slice(0, idx)) * 1000 + fracToMs(s.slice(idx + 1))
  }
  // 无毫秒：00:01:23
  return parseHms(s) * 1000
}

/** 将毫秒格式化为 SRT 时间戳：HH:MM:SS,mmm */
function formatSrtTime(ms: number): string {
  const h = Math.floor(ms / 3600000)
  const m = Math.floor(ms / 60000) % 60
  const s = Math.floor(ms / 1000) % 60
  const mm = ms % 1000
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)},${pad(mm, 3)}`
}

/** 将毫秒格式化为 VTT 时间戳：HH:MM:SS.mmm */
function formatVttTime(ms: number): string {
  const h = Math.floor(ms / 3600000)
  const m = Math.floor(ms / 60000) % 60
  const s = Math.floor(ms / 1000) % 60
  const mm = ms % 1000
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)}.${pad(mm, 3)}`
}

/** 将毫秒格式化为 LRC 时间戳：[MM:SS.cc]（cc 为百分秒） */
function formatLrcTime(ms: number): string {
  const m = Math.floor(ms / 60000)
  const s = Math.floor(ms / 1000) % 60
  const cs = Math.floor((ms % 1000) / 10)
  return `[${pad(m, 2)}:${pad(s, 2)}.${pad(cs, 2)}]`
}

/** 移除字符串开头的 UTF-8 BOM */
const stripBom = (s: string) => s.replace(/^\ufeff/, '')

/* ------------------------- 解析器（各格式 → Cue[]） ------------------------- */

/**
 * 解析 SRT 字幕。
 * SRT 结构：序号 + 时间轴（start --> end）+ 文本，块间用空行分隔。
 * @param text SRT 源文本
 * @returns Cue 数组
 */
function parseSrt(text: string): Cue[] {
  const blocks = stripBom(text).replace(/\r\n/g, '\n').split(/\n{2,}/)
  const cues: Cue[] = []
  for (const block of blocks) {
    const lines = block.trim().split('\n').filter((l) => l.trim() !== '')
    if (lines.length === 0) continue
    let i = 0
    // 第一行可能是序号（纯数字），跳过
    if (/^\d+$/.test(lines[0].trim())) i = 1
    const timeLine = lines[i]
    if (!timeLine || !timeLine.includes('-->')) continue
    const idx = timeLine.indexOf('-->')
    const start = parseTime(timeLine.slice(0, idx))
    // end 时间后可能带额外信息（如位置），只取第一个 token
    const end = parseTime(timeLine.slice(idx + 3).trim().split(/\s+/)[0])
    const text = lines.slice(i + 1).join('\n')
    cues.push({ start, end, text })
  }
  return cues
}

/**
 * 解析 VTT 字幕。
 * VTT 结构：可选的 "WEBVTT" 头 + 时间轴（start --> end）+ 文本，块间空行分隔。
 * @param text VTT 源文本
 * @returns Cue 数组
 */
function parseVtt(text: string): Cue[] {
  const lines = stripBom(text).replace(/\r\n/g, '\n').split('\n')
  const cues: Cue[] = []
  let i = 0
  // 跳过可选的 WEBVTT 头行
  if (lines[0] && /^WEBVTT/.test(lines[0].trim())) i = 1
  while (i < lines.length) {
    const line = lines[i]
    if (line.includes('-->')) {
      const idx = line.indexOf('-->')
      const start = parseTime(line.slice(0, idx))
      const end = parseTime(line.slice(idx + 3).trim().split(/\s+/)[0])
      // 收集后续非空行作为字幕文本
      const textLines: string[] = []
      i++
      while (i < lines.length && lines[i].trim() !== '') {
        textLines.push(lines[i])
        i++
      }
      cues.push({ start, end, text: textLines.join('\n') })
    }
    i++
  }
  return cues
}

/**
 * 解析 LRC 歌词。
 * LRC 结构：每行以 [MM:SS.xx] 开头标注开始时间，后跟歌词文本。
 * 一行可能有多个时间标签（表示多行歌词共享文本）。
 * LRC 无 end 时间，暂用 start 填充，由 normalizeCues 用下一行推断。
 * @param text LRC 源文本
 * @returns Cue 数组
 */
function parseLrc(text: string): Cue[] {
  const cues: Cue[] = []
  // 匹配 [MM:SS.xx] 或 [MM:SS:xx] 格式的时间标签
  const re = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g
  for (const line of stripBom(text).replace(/\r\n/g, '\n').split('\n')) {
    const matches = [...line.matchAll(re)]
    if (matches.length === 0) continue
    // 取第一个时间标签作为 start
    const first = matches[0]
    const min = parseInt(first[1], 10)
    const sec = parseInt(first[2], 10)
    let start = (min * 60 + sec) * 1000
    if (first[3]) start += fracToMs(first[3])
    // 若有第二个时间标签，用作 end（少见格式）
    let end = start
    if (matches.length > 1) {
      const second = matches[1]
      const min2 = parseInt(second[1], 10)
      const sec2 = parseInt(second[2], 10)
      end = (min2 * 60 + sec2) * 1000
      if (second[3]) end += fracToMs(second[3])
    }
    // 移除所有时间标签，剩余为歌词文本
    const text = line.replace(re, '').trim()
    cues.push({ start, end, text })
  }
  return cues
}

/**
 * 清理 ASS 字幕文本中的样式标记。
 * - 移除 {...} 样式覆盖块
 * - \N 转为换行
 * - \h 转为空格
 * @param t ASS 格式的字幕文本
 * @returns 纯文本
 */
function cleanAssText(t: string): string {
  return t
    .replace(/\{[^}]*\}/g, '') // 移除样式覆盖块 {...}
    .replace(/\\N/gi, '\n') // \N 转换行
    .replace(/\\h/gi, ' ') // \h 转空格
}

/**
 * 解析 ASS/SSA 字幕。
 * ASS 结构：[Events] 段下的 Dialogue 行，格式为
 * Dialogue: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text
 * @param text ASS 源文本
 * @returns Cue 数组
 */
function parseAss(text: string): Cue[] {
  const cues: Cue[] = []
  let inEvents = false
  for (const line of stripBom(text).replace(/\r\n/g, '\n').split('\n')) {
    // 进入 [Events] 段
    if (/^\s*\[Events\]/i.test(line)) {
      inEvents = true
      continue
    }
    // 遇到其他段标记则离开 Events
    if (/^\s*\[/.test(line)) {
      inEvents = false
      continue
    }
    if (!inEvents) continue
    // 匹配 Dialogue 行
    const m = line.match(/^\s*Dialogue:\s*(.+)$/i)
    if (!m) continue
    const parts = m[1].split(',')
    // 至少需要 10 个字段：Layer~Effect + Text
    if (parts.length < 10) continue
    const start = parseTime(parts[1])
    const end = parseTime(parts[2])
    // Text 可能含逗号，故用 slice 合并剩余部分
    const text = cleanAssText(parts.slice(9).join(','))
    cues.push({ start, end, text })
  }
  return cues
}

/**
 * 解析 SBV 字幕（YouTube 格式）。
 * SBV 结构：start,end + 文本，块间空行分隔。时间格式为 H:MM:SS.mmm
 * @param text SBV 源文本
 * @returns Cue 数组
 */
function parseSbv(text: string): Cue[] {
  const blocks = stripBom(text).replace(/\r\n/g, '\n').split(/\n{2,}/)
  const cues: Cue[] = []
  for (const block of blocks) {
    const lines = block.trim().split('\n').filter((l) => l.trim() !== '')
    if (lines.length === 0) continue
    const first = lines[0]
    // 第一行是 start,end 时间轴
    if (!first.includes(',')) continue
    const idx = first.indexOf(',')
    const start = parseTime(first.slice(0, idx))
    const end = parseTime(first.slice(idx + 1))
    cues.push({ start, end, text: lines.slice(1).join('\n') })
  }
  return cues
}

/* ------------------------- 渲染器（Cue[] → 各格式） ------------------------- */

/**
 * 规范化 Cue 数组：补全缺失的 end 时间。
 * LRC 源无 end 时间，用下一行的 start 推断；
 * 最后一行无下一行时，默认持续 3 秒。
 * @param cues 原始 Cue 数组
 * @returns 补全后的 Cue 数组
 */
function normalizeCues(cues: Cue[]): Cue[] {
  return cues.map((cue, i) => {
    let end = cue.end
    if (!end || end <= cue.start) {
      const next = cues[i + 1]
      end = next ? next.start : cue.start + 3000 // 默认 3 秒
    }
    return { ...cue, end }
  })
}

/** 渲染为 SRT 格式：序号 + 时间轴 + 文本 */
function renderSrt(cues: Cue[]): string {
  return (
    cues
      .map(
        (c, i) =>
          `${i + 1}\n${formatSrtTime(c.start)} --> ${formatSrtTime(c.end)}\n${c.text}`,
      )
      .join('\n\n') + '\n'
  )
}

/** 渲染为 VTT 格式：WEBVTT 头 + 时间轴 + 文本 */
function renderVtt(cues: Cue[]): string {
  return (
    'WEBVTT\n\n' +
    cues
      .map((c) => `${formatVttTime(c.start)} --> ${formatVttTime(c.end)}\n${c.text}`)
      .join('\n\n') +
    '\n'
  )
}

/** 渲染为 LRC 格式：每行 [MM:SS.xx] + 歌词文本（换行转空格） */
function renderLrc(cues: Cue[]): string {
  return cues.map((c) => `${formatLrcTime(c.start)}${c.text.replace(/\n/g, ' ')}`).join('\n') + '\n'
}

/** 渲染为纯文本：仅保留字幕文本，每条一行 */
function renderTxt(cues: Cue[]): string {
  return cues.map((c) => c.text).join('\n') + '\n'
}

/* ------------------------- 入口 ------------------------- */

/**
 * 字幕格式转换主入口。
 * 1. 根据源格式调用对应解析器，得到 Cue[]
 * 2. normalizeCues 补全缺失的 end 时间
 * 3. 根据目标格式调用对应渲染器，输出目标文本
 * @param text 源字幕文本
 * @param from 源格式
 * @param to 目标格式
 * @returns 转换后的字幕文本
 * @throws 解析结果为空时抛出
 */
export function convertSubtitle(
  text: string,
  from: SubtitleSource,
  to: SubtitleTarget,
): string {
  // 阶段一：解析源格式为统一 Cue 模型
  let cues: Cue[]
  switch (from) {
    case 'srt':
      cues = parseSrt(text)
      break
    case 'vtt':
      cues = parseVtt(text)
      break
    case 'lrc':
      cues = parseLrc(text)
      break
    case 'ass':
      cues = parseAss(text)
      break
    case 'sbv':
      cues = parseSbv(text)
      break
  }

  // 补全缺失的 end 时间（主要针对 LRC 源）
  cues = normalizeCues(cues)
  if (cues.length === 0) {
    throw new Error(`未从 ${from.toUpperCase()} 中解析出任何字幕内容`)
  }

  // 阶段二：将 Cue 模型渲染为目标格式
  switch (to) {
    case 'srt':
      return renderSrt(cues)
    case 'vtt':
      return renderVtt(cues)
    case 'lrc':
      return renderLrc(cues)
    case 'txt':
      return renderTxt(cues)
  }
}
