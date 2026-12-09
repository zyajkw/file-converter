/**
 * 数据配置格式转换模块
 * 实现 YAML、XML、INI 与 JSON 之间的互转，以及 CSV↔TSV 互转。
 * JSON 是所有转换的枢纽：YAML/XML/INI 先转为 JSON，再按需转出。
 *
 * 依赖：
 * - js-yaml: YAML 解析与生成
 * - DOMParser: XML 解析（浏览器内置）
 * - delimited.ts: CSV/TSV 的参数化处理
 */
import { dump, load } from 'js-yaml'
import {
  delimitedToJson,
  escapeDelimitedField,
  jsonToDelimited,
  parseDelimited,
} from './delimited'

/* ------------------------- YAML ------------------------- */

/**
 * YAML 转 JSON。
 * 使用 js-yaml 的 load 解析 YAML，再 JSON.stringify 输出。
 * @param text YAML 源文本
 * @returns JSON 字符串（2 空格缩进）
 * @throws YAML 解析失败时抛出
 */
export function yamlToJson(text: string): string {
  let data: unknown
  try {
    data = load(text)
  } catch {
    throw new Error('YAML 解析失败，请确认文件内容是否为合法的 YAML')
  }
  return JSON.stringify(data ?? null, null, 2)
}

/**
 * JSON 转 YAML。
 * 使用 js-yaml 的 dump 生成 YAML，禁用引用和行宽限制以保持可读性。
 * @param text JSON 源文本
 * @returns YAML 字符串
 * @throws JSON 解析失败时抛出
 */
export function jsonToYaml(text: string): string {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('JSON 解析失败，请确认文件内容是否为合法的 JSON')
  }
  // noRefs: 不使用引用(&/*)，lineWidth: -1 不自动换行
  return dump(data ?? null, { noRefs: true, lineWidth: -1 })
}

/* ------------------------- XML ------------------------- */

/**
 * 递归将 XML Element 转为 JS 值。
 * 转换规则：
 * - 属性以 @前缀存入对象
 * - 子元素按标签名分组，同名多个转为数组
 * - 纯文本叶节点返回字符串
 * - 有属性+文本时，文本存入 #text
 * @param el DOM Element
 * @returns JS 值（字符串或对象）
 */
function elementToValue(el: Element): unknown {
  // 收集属性，以 @ 前缀存储
  const attrs: Record<string, string> = {}
  for (const attr of Array.from(el.attributes)) {
    attrs[`@${attr.name}`] = attr.value
  }
  const hasAttrs = Object.keys(attrs).length > 0
  const children = Array.from(el.children)

  // 叶节点：无子元素
  if (children.length === 0) {
    const text = el.textContent?.trim() ?? ''
    if (!hasAttrs) return text // 纯文本
    if (text) return { ...attrs, '#text': text } // 属性+文本
    return attrs // 仅属性
  }

  // 有子元素：递归处理，同名子元素合并为数组
  const obj: Record<string, unknown> = { ...attrs }
  const groups: Record<string, Element[]> = {}
  for (const c of children) {
    if (!groups[c.nodeName]) groups[c.nodeName] = []
    groups[c.nodeName].push(c)
  }
  for (const [name, list] of Object.entries(groups)) {
    const vals = list.map((child) => elementToValue(child))
    obj[name] = list.length === 1 ? vals[0] : vals // 同名多个转数组
  }
  return obj
}

/**
 * XML 转 JSON。
 * 用 DOMParser 解析 XML，递归转为 JS 对象，再 JSON.stringify 输出。
 * @param text XML 源文本
 * @returns JSON 字符串
 * @throws XML 解析失败时抛出
 */
export function xmlToJson(text: string): string {
  const doc = new DOMParser().parseFromString(text, 'text/xml')
  if (doc.querySelector('parsererror')) {
    throw new Error('XML 解析失败，请确认文件内容是否为合法的 XML')
  }
  const root = doc.documentElement
  const data = { [root.nodeName]: elementToValue(root) }
  return JSON.stringify(data, null, 2)
}

/**
 * 清理标签名使其合法 XML 元素名。
 * 移除非法字符，确保以字母或下划线开头。
 * @param name 原始名称
 * @returns 合法 XML 标签名
 */
function xmlName(name: string): string {
  const clean = name.replace(/[^A-Za-z0-9_.-]/g, '_')
  return /^[A-Za-z_]/.test(clean) ? clean : `_${clean}`
}

/** XML 字符转义（& < > "） */
function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * 递归将 JS 值转为 XML 字符串。
 * - null/undefined → 自闭合标签
 * - 数组 → 每个元素用 <item> 包裹
 * - 对象 → 键作为子标签递归
 * - 基本类型 → 转义后作为标签内容
 * @param name 标签名
 * @param value JS 值
 * @returns XML 片段字符串
 */
function valueToXml(name: string, value: unknown): string {
  if (value === null || value === undefined) return `<${name}/>`
  if (Array.isArray(value)) {
    // 数组：每个元素用 <item> 标签
    return value.map((v) => valueToXml('item', v)).join('')
  }
  if (typeof value === 'object') {
    // 对象：键作为子标签递归
    const inner = Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => valueToXml(xmlName(k), v))
      .join('')
    return `<${name}>${inner}</${name}>`
  }
  // 基本类型：转义后作为文本内容
  return `<${name}>${escapeXml(String(value))}</${name}>`
}

/**
 * JSON 转 XML。
 * 解析 JSON 后递归生成 XML，根标签为 <root>。
 * @param text JSON 源文本
 * @returns XML 字符串（含声明头）
 * @throws JSON 解析失败时抛出
 */
export function jsonToXml(text: string): string {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('JSON 解析失败，请确认文件内容是否为合法的 JSON')
  }
  const body = valueToXml('root', data)
  return `<?xml version="1.0" encoding="UTF-8"?>\n${body}\n`
}

/* ------------------------- INI ------------------------- */

/**
 * 解析 INI 标量值。
 * 将字符串转为合适的 JS 类型：布尔、数字、或原字符串。
 * @param v 字符串值
 * @returns 解析后的标量
 */
function parseIniScalar(v: string): unknown {
  const t = v.trim()
  if (t === '') return ''
  if (/^(true|false)$/i.test(t)) return t.toLowerCase() === 'true'
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t)
  return t
}

/**
 * INI 转 JSON。
 * 解析 [section] 分段与 key=value 键值对，构建嵌套对象。
 * 支持 # 和 ; 开头的注释行。
 * @param text INI 源文本
 * @returns JSON 字符串
 */
export function iniToJson(text: string): string {
  const result: Record<string, unknown> = {}
  let current: Record<string, unknown> | null = null // 当前 section
  const lines = text.replace(/^\ufeff/, '').replace(/\r\n/g, '\n').split('\n')

  for (const raw of lines) {
    const line = raw.trim()
    // 跳过空行和注释
    if (!line || line.startsWith('#') || line.startsWith(';')) continue
    // [section] 行：开启新段
    const sec = line.match(/^\[(.+)\]$/)
    if (sec) {
      const name = sec[1].trim()
      current = {}
      result[name] = current
      continue
    }
    // key=value 行
    const kv = line.match(/^([^=]+)=(.*)$/)
    if (kv) {
      const key = kv[1].trim()
      const val = parseIniScalar(kv[2])
      const target = current ?? result // 无 section 时写入顶层
      target[key] = val
    }
  }
  return JSON.stringify(result, null, 2)
}

/**
 * 将 JS 标量转为 INI 字符串值。
 * 对象序列化为 JSON，null/undefined 转为空串。
 * @param v JS 值
 * @returns INI 字符串
 */
function iniScalar(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

/**
 * JSON 转 INI。
 * 顶层对象的键若值为对象，则作为 [section]；否则作为顶层键值对。
 * @param text JSON 源文本
 * @returns INI 字符串
 * @throws JSON 解析失败时抛出
 */
export function jsonToIni(text: string): string {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('JSON 解析失败，请确认文件内容是否为合法的 JSON')
  }

  const lines: string[] = []
  if (data !== null && typeof data === 'object' && !Array.isArray(data)) {
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
      if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
        // 嵌套对象 → [section] + 键值对
        lines.push(`[${k}]`)
        for (const [ik, iv] of Object.entries(v as Record<string, unknown>)) {
          lines.push(`${ik}=${iniScalar(iv)}`)
        }
      } else {
        // 标量 → 顶层键值对
        lines.push(`${k}=${iniScalar(v)}`)
      }
    }
  } else {
    // 非对象 → 单个 value= 行
    lines.push(`value=${iniScalar(data)}`)
  }
  return `${lines.join('\n')}\n`
}

/* ------------------------- TSV ------------------------- */

/** TSV 转 JSON：委托给 delimitedToJson，分隔符为 Tab */
export function tsvToJson(text: string): string {
  return delimitedToJson(text, '\t')
}

/** JSON 转 TSV：委托给 jsonToDelimited，分隔符为 Tab */
export function jsonToTsv(text: string): string {
  return jsonToDelimited(text, '\t')
}

/**
 * TSV 转 CSV。
 * 先按 Tab 解析为行数组，再用逗号重新转义拼接。
 * @param text TSV 源文本
 * @returns CSV 字符串
 */
export function tsvToCsv(text: string): string {
  const rows = parseDelimited(text, '\t')
  return rows.map((r) => r.map((c) => escapeDelimitedField(c, ',')).join(',')).join('\n') + '\n'
}

/**
 * CSV 转 TSV。
 * 先按逗号解析为行数组，再用 Tab 重新转义拼接。
 * @param text CSV 源文本
 * @returns TSV 字符串
 */
export function csvToTsv(text: string): string {
  const rows = parseDelimited(text, ',')
  return rows.map((r) => r.map((c) => escapeDelimitedField(c, '\t')).join('\t')).join('\n') + '\n'
}
