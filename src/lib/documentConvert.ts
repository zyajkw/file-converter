/**
 * 文档/字幕/数据转换模块
 * 处理所有非图片类的文本格式转换，包括：
 * - 文档互转：Markdown→HTML、HTML→TXT、TXT→HTML
 * - 数据互转：JSON↔CSV/TSV/YAML/XML/INI（委托 dataConvert）
 * - 字幕互转：SRT/VTT/LRC/ASS/SBV 互转（委托 subtitle）
 *
 * 核心设计：用 DOCUMENT_CONVERTERS 分发表将所有转换对映射到具体函数，
 * convertDocument 读取文件文本后查表执行，实现统一调度。
 */
import { OUTPUT_MIME } from '../formats'
import type { FormatId } from '../types'
import {
  csvToTsv,
  iniToJson,
  jsonToIni,
  jsonToTsv,
  jsonToXml,
  jsonToYaml,
  tsvToCsv,
  tsvToJson,
  xmlToJson,
  yamlToJson,
} from './dataConvert'
import { delimitedToJson, jsonToDelimited } from './delimited'
import { convertSubtitle } from './subtitle'

/**
 * HTML 特殊字符转义（仅转义 & < >，不含引号）。
 * 用于将用户文本安全嵌入 HTML 标签内容。
 */
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

// CSV 与 JSON 的互转委托给参数化的 delimited 工具（分隔符为逗号）
const jsonToCsv = (text: string) => jsonToDelimited(text, ',')
const csvToJson = (text: string) => delimitedToJson(text, ',')

/**
 * Markdown 行内格式转换。
 * 处理行内代码、图片、链接、粗体、斜体等行内标记。
 * 注意：这是简化实现，不支持嵌套和所有 Markdown 语法。
 * @param s 单行 Markdown 文本
 * @returns 转换后的 HTML 行内内容
 */
function inlineMd(s: string): string {
  let t = escapeHtml(s)
  t = t.replace(/`([^`]+)`/g, '<code>$1</code>') // 行内代码
  t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1">') // 图片
  t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>') // 链接
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>') // 粗体
  t = t.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>') // 斜体
  return t
}

/**
 * Markdown 转 HTML。
 * 支持的语法：代码块(三反引号)、标题(#~######)、无序列表(-、*、+)、
 * 有序列表(数字.)、段落、行内格式。
 * 输出完整的 HTML 文档（含 DOCTYPE、html、head、body）。
 * @param md Markdown 源文本
 * @returns 完整 HTML 文档字符串
 */
export function mdToHtml(md: string): string {
  const lines = md.split(/\r?\n/)
  let html = ''
  let inCode = false // 是否在代码块内
  let inList: false | 'ul' | 'ol' = false // 当前列表类型

  /** 关闭当前打开的列表标签 */
  const closeList = () => {
    if (inList) {
      html += `</${inList}>\n`
      inList = false
    }
  }

  for (const line of lines) {
    // 代码块围栏 ``` 切换状态
    if (line.trim().startsWith('```')) {
      if (inCode) {
        html += '</code></pre>\n'
        inCode = false
      } else {
        closeList()
        html += '<pre><code>\n'
        inCode = true
      }
      continue
    }
    // 代码块内原样输出（仅转义 HTML 特殊字符）
    if (inCode) {
      html += `${escapeHtml(line)}\n`
      continue
    }

    // 标题：# ~ ######
    const h = line.match(/^(#{1,6})\s+(.*)$/)
    if (h) {
      closeList()
      const level = h[1].length
      html += `<h${level}>${inlineMd(h[2])}</h${level}>\n`
      continue
    }

    // 无序列表：- * +
    const ul = line.match(/^\s*[-*+]\s+(.*)$/)
    if (ul) {
      if (inList !== 'ul') {
        closeList()
        html += '<ul>\n'
        inList = 'ul'
      }
      html += `<li>${inlineMd(ul[1])}</li>\n`
      continue
    }

    // 有序列表：数字. 或 数字)
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/)
    if (ol) {
      if (inList !== 'ol') {
        closeList()
        html += '<ol>\n'
        inList = 'ol'
      }
      html += `<li>${inlineMd(ol[1])}</li>\n`
      continue
    }

    // 空行：关闭列表，不输出段落
    if (line.trim() === '') {
      closeList()
      continue
    }

    // 普通段落
    closeList()
    html += `<p>${inlineMd(line)}</p>\n`
  }

  // 收尾：关闭可能未闭合的列表和代码块
  closeList()
  if (inCode) html += '</code></pre>\n'

  return `<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n</head>\n<body>\n${html}</body>\n</html>\n`
}

/**
 * HTML 转纯文本。
 * 1. 移除 script/style 标签内容
 * 2. 将块级标签闭合转为换行
 * 3. 去除所有 HTML 标签
 * 4. 反转义 HTML 实体（&nbsp; &lt; &gt; 等）
 * 5. 清理多余空白和连续空行
 * @param htmlSource HTML 源文本
 * @returns 提取的纯文本
 */
export function htmlToTxt(htmlSource: string): string {
  let s = htmlSource
    // 先移除 script 和 style 标签的全部内容（避免脚本/样式污染文本）
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')

  // 块级标签闭合处转为换行，保留文本结构
  s = s.replace(/<br\s*\/?\s*>/gi, '\n')
  s = s.replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
  // 移除所有剩余 HTML 标签
  s = s.replace(/<[^>]+>/g, '')
  // 反转义 HTML 实体
  s = s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&') // & 最后处理，避免二次转义

  // 清理行尾空白和连续空行
  s = s.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n')
  return s.trim()
}

/**
 * 纯文本转 HTML。
 * 每行包装为 <p> 标签，空行输出空字符串（产生空行间隔）。
 * @param text 纯文本
 * @returns 完整 HTML 文档
 */
export function txtToHtml(text: string): string {
  const body = escapeHtml(text)
    .split(/\r?\n/)
    .map((l) => (l === '' ? '' : `<p>${l}</p>`))
    .join('\n')
  return `<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="UTF-8">\n</head>\n<body>\n${body}</body>\n</html>\n`
}

/**
 * 文档转换器分发表。
 * 键为 "源格式->目标格式"，值为对应的转换函数。
 * 字幕转换通过 lambda 委托给 convertSubtitle。
 * 这是 convertDocument 查表调用的核心数据。
 */
const DOCUMENT_CONVERTERS: Record<string, (text: string) => string> = {
  // 数据类：JSON 作为枢纽
  'json->csv': jsonToCsv,
  'json->tsv': jsonToTsv,
  'json->yaml': jsonToYaml,
  'json->xml': jsonToXml,
  'json->ini': jsonToIni,
  'csv->json': csvToJson,
  'csv->tsv': csvToTsv,
  'tsv->csv': tsvToCsv,
  'tsv->json': tsvToJson,
  'yaml->json': yamlToJson,
  'xml->json': xmlToJson,
  'ini->json': iniToJson,
  // 文档类
  'md->html': mdToHtml,
  'html->txt': htmlToTxt,
  'txt->html': txtToHtml,
  // 字幕类：委托给 convertSubtitle
  'srt->vtt': (t) => convertSubtitle(t, 'srt', 'vtt'),
  'srt->lrc': (t) => convertSubtitle(t, 'srt', 'lrc'),
  'srt->txt': (t) => convertSubtitle(t, 'srt', 'txt'),
  'vtt->srt': (t) => convertSubtitle(t, 'vtt', 'srt'),
  'vtt->lrc': (t) => convertSubtitle(t, 'vtt', 'lrc'),
  'vtt->txt': (t) => convertSubtitle(t, 'vtt', 'txt'),
  'lrc->srt': (t) => convertSubtitle(t, 'lrc', 'srt'),
  'lrc->vtt': (t) => convertSubtitle(t, 'lrc', 'vtt'),
  'lrc->txt': (t) => convertSubtitle(t, 'lrc', 'txt'),
  'ass->srt': (t) => convertSubtitle(t, 'ass', 'srt'),
  'ass->vtt': (t) => convertSubtitle(t, 'ass', 'vtt'),
  'ass->lrc': (t) => convertSubtitle(t, 'ass', 'lrc'),
  'ass->txt': (t) => convertSubtitle(t, 'ass', 'txt'),
  'sbv->srt': (t) => convertSubtitle(t, 'sbv', 'srt'),
  'sbv->vtt': (t) => convertSubtitle(t, 'sbv', 'vtt'),
  'sbv->lrc': (t) => convertSubtitle(t, 'sbv', 'lrc'),
  'sbv->txt': (t) => convertSubtitle(t, 'sbv', 'txt'),
}

/**
 * 文档转换主入口。
 * 1. 读取文件文本
 * 2. 查 DOCUMENT_CONVERTERS 表获取对应转换函数
 * 3. 执行转换，CSV/TSV 加 BOM 头（确保 Excel 正确识别编码）
 * 4. 包装为 Blob 返回
 * @param file 源文件
 * @param source 源格式 ID
 * @param target 目标格式 ID
 * @returns 转换后的 Blob
 * @throws 不支持的转换对或转换失败时抛出
 */
export async function convertDocument(
  file: File,
  source: FormatId,
  target: FormatId,
): Promise<Blob> {
  const text = await file.text()
  const converter = DOCUMENT_CONVERTERS[`${source}->${target}`]
  if (!converter) throw new Error(`暂不支持 ${source.toUpperCase()} 转换为 ${target.toUpperCase()}`)
  const result = converter(text)
  // CSV/TSV 加 UTF-8 BOM，确保 Excel 打开时正确识别编码
  const addBom = target === 'csv' || target === 'tsv'
  const content = addBom ? `\ufeff${result}` : result
  return new Blob([content], { type: OUTPUT_MIME[target] })
}
