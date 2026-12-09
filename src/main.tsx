/**
 * 应用入口
 * 将根组件 App 挂载到 index.html 的 #root 节点。
 * 使用 StrictMode 包裹以启用开发模式下的额外检查与警告。
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

// 挂载 React 根到 #root 元素（! 断言表示该元素一定存在）
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
