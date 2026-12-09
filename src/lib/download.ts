/**
 * 文件下载模块
 * 优先使用 File System Access API 的 showSaveFilePicker（让用户选择保存位置），
 * 不支持或用户取消时回退到传统的 <a download> 方式（保存到默认下载夹）。
 */

/**
 * 扩展 Window 接口以包含 File System Access API 的 showSaveFilePicker 方法。
 * 该 API 仅在 Chrome/Edge 等基于 Chromium 的浏览器中可用，
 * Firefox/Safari 不支持时会走回退路径。
 */
interface SaveFilePickerWindow extends Window {
  showSaveFilePicker?: (options?: unknown) => Promise<{
    createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void> }>
  }>
}

/**
 * 提取文件名的扩展名（不含点）。
 * @param fileName 文件名
 * @returns 扩展名，如 "png"；无扩展名时返回空字符串
 */
function extOf(fileName: string): string {
  const i = fileName.lastIndexOf('.')
  return i >= 0 ? fileName.slice(i + 1) : ''
}

/**
 * 将 Blob 保存为文件。
 * 1. 若浏览器支持 showSaveFilePicker，弹出"另存为"对话框让用户选位置
 * 2. 用户取消（AbortError）则抛出异常，调用方可据此中断批量下载
 * 3. 其他错误或不支持该 API 时，回退到 <a download> 触发浏览器下载
 * @param blob 要保存的二进制数据
 * @param fileName 建议的文件名
 * @param mime 文件 MIME 类型，用于 showSaveFilePicker 的文件类型过滤
 */
export async function saveBlobAs(blob: Blob, fileName: string, mime: string): Promise<void> {
  const win = window as SaveFilePickerWindow

  // 优先尝试 File System Access API（让用户选择保存位置）
  if (typeof win.showSaveFilePicker === 'function') {
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName: fileName,
        types: [{ description: '文件', accept: { [mime]: [`.${extOf(fileName)}`] } }],
      })
      // 写入数据并关闭句柄
      const writable = await handle.createWritable()
      await writable.write(blob)
      await writable.close()
      return
    } catch (err) {
      // 用户取消下载，向上抛出 AbortError 以便批量下载可中断
      if (err instanceof DOMException && err.name === 'AbortError') throw err
      // 其他错误回退到传统下载方式
    }
  }

  // 回退方案：创建临时 <a> 元素触发浏览器下载
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  // 延迟释放 Object URL，确保下载已开始
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}