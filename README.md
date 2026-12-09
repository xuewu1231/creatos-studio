# Creatos Studio

开源复刻版 **Creatos**（可视化 AI 深度思考工作台）—— 基于无限画布的多源资料调研、多模型并排对比、内联 AI 编辑与本地优先 BYOK（自带密钥）全栈应用，预留 Electron 桌面端打包架构。

## 核心功能

- **无限可视化画布（React Flow）**：拖拽、缩放、连线、自动排版、小地图与节点尺寸自由调整。
- **四类核心节点**：
  1. **内容节点（Content Node）**：支持 Markdown 笔记、**PDF 全文解析**、**YouTube 视频元数据与字幕提取**、**网页正文抓取**、**图片/视觉多模态上传**、TXT/MD 导入，支持一键存入全局资料库。
  2. **浏览器节点（Browser Node）**：内嵌 URL 地址栏、后端智能提取「正文阅读视图」与实时 Iframe 视图，连线下游 AI 节点自动注入上下文。
  3. **AI 节点（AI Node）**：
     - 支持 **OpenAI、Anthropic Claude、Google Gemini、DeepSeek、Groq、Mistral、Ollama（本地模型）及自定义 OpenAI 兼容接口（如 OpenRouter / 硅基流动 / 中转站）**；
     - 智能上下文勾选（Cherry-pick Context）+ `{{节点名}}` 快捷引用补全 + 多模态图像视觉自动透传；
     - **一键多模型并排对比（Side-by-Side Compare）**：针对同一批文档同时向 2–4 个模型并行流式提问；
     - 一键将任意 AI 回复转为相连的 **编辑节点**。
  4. **编辑节点（Editor Node）**：支持编辑/预览双模式与**内联 AI 编辑（改写、扩写、精简、润色、中英互译、自定义指令）**，展示原文与 AI 建议对比视图并一键采纳，支持归档至产出库与导出 Markdown。
- **本地优先与可迁移**：
  - 所有画布、资料库、产出库、自定义模板及 API Key 均存储在本地 `server/data/` 目录下（已在 `.gitignore` 中排除，避免密钥泄露）。
  - 支持整张画布导出/导入 `.flow.json`（不含敏感密钥）与高清 `.png`。
- **双语 & 主题**：默认简体中文，一键切换中/英文与浅色/深色工作台主题。

## 快速开始

### 1. 安装依赖

```bash
npm run install:all
```

### 2. 启动开发环境

```bash
npm run dev
```

- 前端画布服务：`http://127.0.0.1:5173`
- 本地后端代理服务：`http://127.0.0.1:3188`

### 3. 配置自己的云端模型与 API 密钥

点击页面右上角 **「模型与密钥」**：
- 支持填入 OpenAI / Anthropic / Google Gemini / DeepSeek / Groq / Mistral / Custom（OpenRouter 等）的 API Key 与自定义 Base URL；
- 支持自由增删最新模型 ID，并点击 **「测试连接」** 实时验证；
- 支持配置本地 **Ollama** 地址并一键扫描已拉取的本地模型；
- 未填密钥前可保持 **「无密钥演示模式」** 开启，直接体验画布连线、多模型对比与内联改写流程。

### 4. 生产构建 / Electron 桌面端打包

```bash
npm run build
npm start
```

如需封装为 macOS / Windows 桌面客户端，项目已预留 [`electron/main.cjs`](./electron/main.cjs)：

```bash
npm install -D electron electron-builder
npx electron electron/main.cjs
```
