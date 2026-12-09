/**
 * Vite 构建配置
 * 使用 @vitejs/plugin-react 提供 React Fast Refresh 与 JSX 转换。
 * Vite 8 使用 rolldown 作为打包器（替代 esbuild，解决 Node 24 兼容问题）。
 */
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
})