# 格式转换器 · File Converter

一个**纯前端、本地处理**的文件格式转换工具。支持图片、文档/数据、字幕/歌词三大类共 **20 种格式**、**51 条转换路径**，所有转换都在浏览器内完成，文件不会上传到任何服务器。

基于 React 18 + TypeScript + Vite 8 构建，界面采用 Apple Minimalist 风格：白色主调、柔和阴影、大圆角与毛玻璃导航栏。

---

## ✨ 功能特性

- **20 种格式、51 条转换路径**：图片、文档/数据、字幕/歌词一站式互转
- **三种导入方式**：拖拽、点击选择、剪贴板粘贴（Ctrl + V）
- **批量转换**：一次导入多个文件，自动求取共同可转格式，逐个转换并展示进度
- **结果预览**：图片支持内联预览与点击放大（Lightbox），文本结果可直接查看内容
- **灵活的保存方式**：优先调用 File System Access API 让用户选择保存位置，不支持时自动回退到浏览器下载；支持单个下载与"下载全部"
- **零上传、零后端**：没有服务器、没有接口请求，转换全程在浏览器内存中完成
- **响应式界面**：桌面与移动端均可使用，步骤指示器清晰展示当前进度

---

## 📦 支持的格式

### 图片类

| 源格式 | 可转换为 | 说明 |
| --- | --- | --- |
| PNG | JPG、WebP、BMP | 无损位图，支持透明通道 |
| JPG | PNG、WebP、BMP | 有损压缩，体积小，不支持透明 |
| WebP | PNG、JPG、BMP | 现代高效压缩，支持透明 |
| GIF | PNG、JPG、WebP、BMP | 仅取首帧转换为静态图 |
| BMP | PNG、JPG、WebP | 无压缩位图，体积大 |
| SVG | PNG、JPG、WebP | 矢量图栅格化为位图 |

### 文档 / 数据类

| 源格式 | 可转换为 | 说明 |
| --- | --- | --- |
| JSON | CSV、YAML、XML、INI、TSV | 数据类转换枢纽 |
| CSV | JSON、TSV | 逗号分隔表格，RFC 4180 解析 |
| TSV | CSV、JSON | 制表符分隔表格 |
| YAML | JSON | 以 js-yaml 解析 |
| XML | JSON | 基于 DOMParser 解析 |
| INI | JSON | 支持 `[section]` 与 `key=value` |
| Markdown | HTML | 轻量渲染器，支持标题、列表、代码块与行内格式 |
| HTML | TXT | 去除标签与脚本，提取纯文本 |
| TXT | HTML | 按行包装为段落，生成完整 HTML 文档 |

### 字幕 / 歌词类

| 源格式 | 可转换为 | 说明 |
| --- | --- | --- |
| SRT | VTT、LRC、TXT | SubRip 字幕，最通用的外挂字幕格式 |
| VTT | SRT、LRC、TXT | WebVTT，网页视频字幕 |
| LRC | SRT、VTT、TXT | 带时间戳的歌词格式 |
| ASS | SRT、VTT、LRC、TXT | 富文本字幕，转换时样式特效会丢失 |
| SBV | SRT、VTT、LRC、TXT | YouTube 字幕格式 |

> 批量导入多个文件时，只会展示所有文件**共同支持**的目标格式；若所选文件类型差异过大导致交集为空，界面会给出提示。

---

## 🚀 快速开始

### 环境要求

- Node.js **20.19+**（Vite 8 要求，推荐使用 22 或 24 LTS）
- npm 10+（或 pnpm / yarn）

### 本地开发

```bash
# 安装依赖
npm install

# 启动开发服务器（默认 http://localhost:5173）
npm run dev

# 生产构建（TypeScript 类型检查 + Vite 打包，输出到 dist/）
npm run build

# 预览构建产物
npm run preview
```

### 构建与部署

```bash
npm run build
```

产物是 `dist/` 目录下的纯静态文件，可直接部署到任意静态托管服务（Nginx、对象存储、Vercel、Netlify、GitHub Pages 等），无需任何后端。

> 部署到 GitHub Pages 等子路径站点时，需要在 `vite.config.ts` 中配置 `base: '/仓库名/'`，否则静态资源会 404。

---

## 🧭 使用流程

```
导入文件  →  选择格式  →  批量转换  →  预览 / 下载
   ↑                                        │
   └────────── 转换其它格式 / 重新开始 ──────┘
```

1. **导入文件**：拖拽到虚线区域、点击选择，或直接粘贴文件到页面
2. **选择格式**：查看文件列表与当前格式说明，点击目标格式卡片即开始转换
3. **等待转换**：批量模式下逐个转换，界面显示当前进度
4. **预览与下载**：单文件结果展示转换路径，批量结果以列表展示；可逐个下载或一键下载全部

---

## 🗂 项目结构

```
FileChange/
├── index.html                  # HTML 入口
├── vite.config.ts              # Vite 构建配置
├── tsconfig.json               # TypeScript 项目引用入口
├── tsconfig.app.json           # 应用源码编译配置
├── tsconfig.node.json          # 构建脚本编译配置
├── package.json
└── src/
    ├── main.tsx                # React 挂载入口
    ├── App.tsx                 # 根组件：状态机与步骤编排
    ├── index.css               # 全局样式与设计令牌
    ├── types.ts                # 核心类型定义（格式、文件、结果）
    ├── formats.ts              # 格式注册表：识别、目标、MIME、扩展名
    ├── components/
    │   ├── UploadStep.tsx      # 步骤一：拖拽 / 选择 / 粘贴导入
    │   ├── SelectStep.tsx      # 步骤二：文件列表与目标格式选择
    │   ├── ConvertStep.tsx     # 步骤三：进度、结果、预览与下载
    │   └── icons.tsx           # 内置 SVG 图标库
    └── lib/
        ├── detect.ts           # 文件类型识别与文件名/体积工具
        ├── convert.ts          # 转换调度：按分类分派到图片/文本管线
        ├── imageConvert.ts     # Canvas 图片转换 + 手写 24 位 BMP 编码器
        ├── documentConvert.ts  # 文档/字幕/数据转换分发表
        ├── dataConvert.ts      # YAML / XML / INI / CSV / TSV ↔ JSON
        ├── delimited.ts        # 参数化 CSV/TSV 解析与生成
        ├── subtitle.ts         # 字幕解析-渲染两阶段转换
        └── download.ts         # 保存文件（File System Access API + 回退）
```

---

## ⚙️ 工作原理

### 类型识别

`lib/detect.ts` 先按扩展名匹配 `formats.ts` 中的注册表，未命中时再用 MIME 类型兜底，保证不同来源的文件都能被正确识别。

### 转换调度

`lib/convert.ts` 根据源格式的 `category` 分派：

- **图片类** → `lib/imageConvert.ts`：把图片绘制到 Canvas，用 `canvas.toBlob()` 编码为 PNG/JPG/WebP；BMP 由于浏览器不支持编码，使用手写的 24 位 BMP 编码器（BGR、自底向上、4 字节行对齐）。
- **文档 / 数据 / 字幕类** → `lib/documentConvert.ts`：读取文本后查 `DOCUMENT_CONVERTERS` 分发表执行转换。CSV/TSV 输出会附加 UTF-8 BOM，确保 Excel 正确识别中文。

### 数据格式转换

以 **JSON 为枢纽**：YAML / XML / INI 先解析为 JSON，再按需生成目标格式；XML 采用 `@属性`、`#text`、数组转 `<item>` 的约定，INI 支持 `[section]` 分段与 `#` / `;` 注释。CSV 与 TSV 共用 `delimited.ts` 中的参数化解析器，遵循 RFC 4180 的引号转义规则。

### 字幕转换

采用**解析 → 统一模型 → 渲染**两阶段设计：各格式解析器把字幕转换为统一的 `Cue { start, end, text }` 数组（时间以毫秒计），再由目标格式渲染器输出。N 种格式互转只需 N 个解析器 + 4 个渲染器，而不是 N×M 个转换器。LRC 缺少结束时间，会用下一行开始时间推断，最后一行默认持续 3 秒。

### 下载

`lib/download.ts` 优先使用 `showSaveFilePicker`（Chromium 内核）让用户选择保存位置；浏览器不支持或发生异常时，回退到临时 `<a download>` 触发下载。用户取消保存会中断批量下载。

---

## ⚠️ 限制与已知问题

- **GIF**：仅转换首帧，动画会丢失
- **SVG**：栅格化为位图后不可逆，矢量信息丢失
- **透明通道**：JPG 与 BMP 不支持透明，转换时会用白色填充背景
- **Markdown → HTML**：轻量实现，暂不支持表格、引用块、嵌套列表等完整语法
- **HTML → TXT**：基于正则提取，不执行脚本、不渲染 CSS
- **ASS → 其它字幕**：仅保留时间轴与文本，字体、颜色、位置、特效等样式丢失
- **CSV/TSV → JSON**：第一行视为表头，所有单元格按字符串处理
- **JSON → CSV/TSV**：嵌套对象会被序列化为 JSON 字符串；表头取所有行键的并集
- **XML ↔ JSON**：基于约定映射，无法保证无损往返
- **超大文件**：转换在浏览器内存中完成，体积特别大的文件可能受浏览器内存限制
- 暂不支持 PDF、DOCX、XLSX 等二进制复合文档格式

---

## 🧱 技术栈

| 类别 | 技术 |
| --- | --- |
| 框架 | React 18 |
| 语言 | TypeScript 5（strict） |
| 构建 | Vite 8（rolldown 打包器） |
| 数据解析 | js-yaml |
| 图片处理 | Canvas 2D API + 手写 BMP 编码器 |
| 字幕解析 | 自研解析/渲染器（SRT / VTT / LRC / ASS / SBV） |
| 样式 | 原生 CSS + CSS 变量设计令牌 |

---

## 🔒 隐私说明

所有转换均在浏览器本地完成：

- 不会上传文件到任何服务器
- 不会发起与转换相关的网络请求
- 不使用 Cookie、localStorage 或第三方统计

---

## 🤝 贡献

欢迎提交 Issue 和 Pull Request。新增格式时，通常只需要：

1. 在 `src/types.ts` 的 `FormatId` 中加入格式 ID
2. 在 `src/formats.ts` 的 `FORMATS`、`OUTPUT_MIME`、`OUTPUT_EXT` 中注册元信息
3. 在 `src/lib/documentConvert.ts` 的 `DOCUMENT_CONVERTERS` 中登记转换函数（图片格式则扩展 `imageConvert.ts`）
4. 在 `UploadStep.tsx` 的 `ACCEPT` 与 `CHIPS` 中补充扩展名与展示标签
