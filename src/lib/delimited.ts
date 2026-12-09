/**
 * 分隔符文本工具模块（参数化的 CSV/TSV 处理）
 * 将 CSV 与 TSV 的共同逻辑参数化：分隔符作为参数传入，同一套代码处理两种格式。
 * 提供四个核心能力：
 * - escapeDelimitedField: 字段转义（含分隔符/引号/换行时加双引号包裹）
 * - parseDelimited:       文本解析为二维数组（行×字段）
 * - jsonToDelimited:      JSON 转分隔符文本（数组对象 → 表格）
 * - delimitedToJson:      分隔符文本转 JSON（表格 → 数组对象）
 */

/**
 * 转义分隔符文本的字段值。
 * 当字段含分隔符、双引号、换行时，用双引号包裹并将内部双引号翻倍。
 * 这是 RFC 4180 标准的 CSV 转义规则，TSV 同样适用。
 * @param v 字段值
 * @param delimiter 分隔符（"," 或 "\t"）
 * @returns 转义后的字段
 */
export function escapeDelimitedField(v: string, delimiter: string): string {
  const needQuote =
    v.includes(delimiter) || v.includes('"') || v.includes('\n') || v.includes('\r')
  if (needQuote) return `"${v.replace(/"/g, '""')}"`
  return v
}

/**
 * 解析分隔符文本为二维数组。
 * 实现标准 RFC 4180 解析：支持引号包裹、引号内分隔符原样保留、双引号转义。
 * @param text 源文本
 * @param delimiter 分隔符
 * @returns 行数组，每行为字段数组
 */
export function parseDelimited(text: string, delimiter: string): string[][] {
  const s = text.replace(/^\ufeff/, '') // 移除 BOM
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false // 是否在引号包裹内
  let i = 0

  while (i < s.length) {
    const c = s[i]
    if (inQuotes) {
      // 引号内：只有引号需要特殊处理
      if (c === '"') {
        if (s[i + 1] === '"') {
          // 连续两个引号 → 转义为一个引号
          field += '"'
          i++
        } else {
          // 单个引号 → 结束引号包裹
          inQuotes = false
        }
      } else {
        // 引号内其他字符原样保留（含分隔符、换行）
        field += c
      }
    } else if (c === '"') {
      // 非引号内遇到引号 → 开始引号包裹
      inQuotes = true
    } else if (c === delimiter) {
      // 分隔符 → 字段结束
      row.push(field)
      field = ''
    } else if (c === '\n') {
      // 换行 → 行结束
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (c !== '\r') {
      // 普通字符（忽略 \r）
      field += c
    }
    i++
  }

  // 处理最后一行（无尾换行的情况）
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

/**
 * JSON 转分隔符文本。
 * JSON 应为数组（每元素为对象，代表一行）或单个对象。
 * 自动收集所有行的键作为表头，嵌套对象序列化为 JSON 字符串。
 * @param text JSON 源文本
 * @param delimiter 分隔符
 * @returns 分隔符文本（含表头行）
 * @throws JSON 解析失败或无字段时抛出
 */
export function jsonToDelimited(text: string, delimiter: string): string {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('JSON 解析失败，请确认文件内容是否为合法的 JSON')
  }

  // 将输入归一化为行数组
  const rows: Record<string, unknown>[] = []
  if (Array.isArray(data)) {
    for (const item of data) {
      if (item !== null && typeof item === 'object') rows.push(item as Record<string, unknown>)
      else rows.push({ value: item }) // 基本类型包装为 { value: x }
    }
  } else if (data !== null && typeof data === 'object') {
    rows.push(data as Record<string, unknown>) // 单对象作为一行
  } else {
    rows.push({ value: data })
  }

  // 收集所有行的键作为表头（保持首次出现顺序）
  const keys: string[] = []
  for (const r of rows) {
    for (const k of Object.keys(r)) {
      if (!keys.includes(k)) keys.push(k)
    }
  }
  if (keys.length === 0) throw new Error('无法从 JSON 中提取表格字段')

  // 生成表头行
  const header = keys.map((k) => escapeDelimitedField(k, delimiter)).join(delimiter)
  // 生成数据行
  const body = rows
    .map((r) =>
      keys
        .map((k) => {
          const v = r[k]
          let s: string
          if (v === null || v === undefined) s = ''
          else if (typeof v === 'object') s = JSON.stringify(v) // 嵌套对象序列化
          else s = String(v)
          return escapeDelimitedField(s, delimiter)
        })
        .join(delimiter),
    )
    .join('\n')

  return `${header}\n${body}`
}

/**
 * 分隔符文本转 JSON。
 * 第一行作为表头（键名），后续每行转为一个对象。
 * @param text 源文本
 * @param delimiter 分隔符
 * @returns JSON 字符串（对象数组，2 空格缩进）
 * @throws 内容为空时抛出
 */
export function delimitedToJson(text: string, delimiter: string): string {
  const rows = parseDelimited(text, delimiter)
  if (rows.length === 0) throw new Error('内容为空')
  const header = rows[0] // 第一行作为表头
  // 每行转为对象，键来自表头
  const result = rows.slice(1).map((row) => {
    const obj: Record<string, string> = {}
    header.forEach((h, idx) => {
      obj[h] = row[idx] ?? '' // 缺失字段补空字符串
    })
    return obj
  })
  return JSON.stringify(result, null, 2)
}
