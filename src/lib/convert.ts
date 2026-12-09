/**
 * 转换调度模块
 * 统一的转换入口：根据源格式的大类（image/document）分派到对应转换器，
 * 然后组装出含下载信息的 ConvertResult。
 * 这是 App.tsx 调用的唯一转换函数。
 */
import { getFormat, OUTPUT_EXT, OUTPUT_MIME } from '../formats'
import { baseNameWithoutExt } from './detect'
import { convertDocument } from './documentConvert'
import { convertImage } from './imageConvert'
import type { ConvertResult, DetectedFile, FormatId } from '../types'

/**
 * 转换单个文件到目标格式。
 * 1. 根据源格式 category 分派：image → convertImage，其余 → convertDocument
 * 2. 用原文件主名 + 目标扩展名拼出下载文件名
 * 3. 返回含 blob/fileName/mime/target 的完整结果
 * @param detected 已识别的源文件
 * @param targetId 目标格式 ID
 * @returns 转换结果
 */
export async function convertFile(
  detected: DetectedFile,
  targetId: FormatId,
): Promise<ConvertResult> {
  const source = detected.format
  const target = getFormat(targetId)

  let blob: Blob
  if (source.category === 'image') {
    // 图片类：走 Canvas 转换管线
    blob = await convertImage(detected.file, targetId)
  } else {
    // 文档/字幕/数据类：走文本转换管线
    blob = await convertDocument(detected.file, source.id, targetId)
  }

  // 拼接下载文件名：原主名 + 新扩展名
  const base = baseNameWithoutExt(detected.file.name)
  const fileName = `${base}.${OUTPUT_EXT[targetId]}`

  return { blob, fileName, mime: OUTPUT_MIME[targetId], target }
}