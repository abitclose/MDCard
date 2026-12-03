# 📌 005-01 右侧预览区 Figma 画布化与卡片轮廓增强实施方案

> **任务编号**：`docs/tasks/005-figma-canvas-preview/01-figma-stage-and-card-outline.md`  
> **所属专题**：[`docs/tasks/005-figma-canvas-preview/README.md`](./README.md)  
> **任务状态**：`已交付 (Completed)`  
> **涉及端与仓库**：`MDCard`（纯前端单仓，Vite + Vanilla CSS/JS）  
> **创建时间**：2026-12-03  
> **负责人 / Agent**：Antigravity  

---

## 🏛️ 一、 任务背景、业务目标与基线锁定 (Context, Objectives & Baseline)

### 1.1 全局工程上下文与规范引用
- 📖 设计系统 Tokens 定义：[`src/styles/tokens.css`](file:///Users/white/github/MDCard/src/styles/tokens.css)
- 📖 桌面工作区与预览舞台样式：[`src/styles/workspace-pro.css`](file:///Users/white/github/MDCard/src/styles/workspace-pro.css)
- 📖 卡片基础盒模型与悬停样式：[`src/styles/components.css`](file:///Users/white/github/MDCard/src/styles/components.css)
- 📖 导出克隆清洗逻辑：[`src/app/renderer.js`](file:///Users/white/github/MDCard/src/app/renderer.js)

### 1.2 本次任务微观背景与痛点
1. **底色撞色导致边界消失**：浅色模式下页面背景 `--mc-bg-deep`（`#faf7f0`）与默认色板 `PALETTES[5]`（`#faf7f0`）完全同色；深色模式下深色色板（`#1A1A1A`、`#071712`）与深色背景（`#161616` / `#0d211a`）明度极近。
2. **预览区缺少画布容器感与画板轮廓**：左侧栏与中间编辑器均具备面板边框，而右侧 `.mc__preview` 无面板外框、`.mc__preview-stage` 全透明、`.mc__card` 无阴影无描边，导致 `3:4`、`9:16`、`1:1`、`16:9` 四种比例的卡片边界均无法直观感知。

### 1.3 核心交付目标 (Deliverables)
1. **三态完整的画布 Design Tokens（[`src/styles/tokens.css`](file:///Users/white/github/MDCard/src/styles/tokens.css)）**：在 `:root`（暗色）、`[data-appearance="light"]`（显式亮色）与 `@media (prefers-color-scheme: light) { [data-appearance="system"] }`（系统亮色）三处完整定义画布底色、点阵色、内嵌阴影及卡片轮廓环/悬浮阴影变量。
2. **Figma 点阵画布舞台与面板对齐（[`src/styles/workspace-pro.css`](file:///Users/white/github/MDCard/src/styles/workspace-pro.css)）**：为桌面端 `.mc__preview` 补齐与编辑器一致的圆角面板外框，为 `.mc__preview-stage` 注入中性对比底色 + `radial-gradient` 点阵网格（`background-attachment: local` 随画布滚动），并在移动端抽屉（`<=768px`）下去除双层外框但保留画布底纹。
3. **全色板自适应 Artboard 卡片轮廓与导出零污染验证（[`src/styles/workspace-pro.css`](file:///Users/white/github/MDCard/src/styles/workspace-pro.css) + [`tests/renderer.test.js`](file:///Users/white/github/MDCard/tests/renderer.test.js)）**：仅针对预览容器内的 `.mc__preview-cards .mc__card` 施加 `1px` 发丝边界环 + 多层自然悬浮阴影（自动贴合任意 `--c-br` 圆角），确保全部 10 套色板 × 4 种画幅轮廓清晰，且导出 PNG 100% 不带外部阴影与描边。

### 1.4 实施前 Baseline Commit ID 与分支锁定
- **当前仓库 `MDCard`**：分支 `feature/001-card-image-modes`（已拉取最新远端同步） | 基线 Commit ID `6caee3d34459fc8335eb2967cdb508a44498045f`（`feat(demo): unify default demo to 4-card showcase with explicit #bg-gradient tag (004-02)`）。
- **分支执行策略**：各阶段独立审查通过后本地提交（不推送），全部阶段验收完成后统一推送至 `origin/feature/001-card-image-modes`。

---

## 🔍 二、 【法定门禁】存量代码资产摸底事实表 (Codebase Grounding)

### 2.1 四维存量资产摸底日志
```bash
grep -rn "mc__preview\|mc__card-wrapper\|mc__card-badge\|mc__sheet\|boxShadow\|outline" src/ tests/
```
真实扫描事实：
1. 🖥️ **前端 DOM 与样式资产**：
   - `src/index.html:137-181`：`<div class="mc__sheet">` 包裹 `<section class="mc__preview" id="mc-preview">`，内部依次为 `.mc__preview-bar` 与 `.mc__preview-stage > (.mc__preview-empty + .mc__preview-cards#mc-cards)`。
   - `src/styles/layout.css:401-403`：桌面端 `.mc__sheet { display: contents; }`，移动端 `<=768px` 切换为 `position: fixed` 底部三态抽屉（`collapsed` / `peek` / `full`）。
   - `src/styles/workspace-pro.css:255-280,429-484`：定义 `.mc__preview`、`.mc__preview-bar`（`z-index: 10; overflow: visible` 以承载色板气泡 `.mc__pb-palette-pop`）与 `.mc__preview-stage`（`padding: 36px 40px 48px`）。
   - `src/styles/components.css:368-422`：定义 `.mc__card-wrapper`（含 `:hover { transform: scale(1.01) }`）、`.mc__card-badge` 与 `.mc__card` 基础盒模型。
   - `src/app/paginator.js:23` & `src/app/ui/toolbar.js:375`：离屏测量探针直接挂载在 `document.body` 下，类名为 `.mc__card`（不在 `.mc__preview-cards` 内）。
   - `src/app/renderer.js:45-46`：`onclone(clone)` 已明确执行 `clone.style.outline = 'none'; clone.style.boxShadow = 'none';`。
2. ⚙️ **服务端 / 🗄️ 数据库 / 🌐 路由**：`N/A`（纯前端 CSS 视觉层与渲染测试增强，无存储或路由变更）。

### 2.2 资产复用与重构决策矩阵 (Reusability Matrix)

| 目标功能点 / 模块 | 现有资产路径 | 决策 | 决策理由 |
| :--- | :--- | :--- | :--- |
| 明暗三态画布与轮廓 Token | `src/styles/tokens.css` | **`[ENHANCE]` 复用增强** | 统一纳入现有 `:root` / `light` / `system-light` 三态 Token 体系，严禁硬编码散落色值 |
| 预览面板外框、点阵画布与卡片轮廓 | `src/styles/workspace-pro.css` | **`[ENHANCE]` 复用增强** | `workspace-pro.css` 已是双层预览舞台样式的唯一归口文件，增量增强即可，无需新建 CSS 文件 |
| 导出防污染回归单测 | `tests/renderer.test.js` | **`[ENHANCE]` 复用增强** | 增量补充预览卡片带多层 `box-shadow` 轮廓环时 `onclone` 彻底清除的断言 |

---

## 🏗️ 三、 架构设计与方案深度审查（遗漏、缺陷与开发风险排查）

### 3.1 核心视觉与 Token 参数设计

| Token 名称 | 暗色模式 (`:root`) | 亮色模式 (`light` & `system-light`) | 设计意图 |
| :--- | :--- | :--- | :--- |
| `--mc-canvas-bg` | `#0b1410` | `#e6e3dc` | 暗色下比卡片更深邃，亮色下比 `#faf7f0`/`#fff` 下沉约 9% 明度，拉开底色反差 |
| `--mc-canvas-dot` | `rgba(255, 255, 255, 0.08)` | `rgba(0, 0, 0, 0.10)` | `1px` 点阵、`18px × 18px` 间距，提供 Figma 画布空间参照感且不抢正文视觉焦点 |
| `--mc-canvas-inset` | `inset 0 1px 4px rgba(0, 0, 0, 0.35)` | `inset 0 1px 3px rgba(0, 0, 0, 0.05)` | 顶栏下方轻微内凹阴影，强化“下沉画布工作台”深度层次 |
| `--mc-canvas-scrollbar` | `rgba(255, 255, 255, 0.16)` | `rgba(0, 0, 0, 0.18)` | 适配下沉画布底色的滚动条滑块对比度，避免亮色 `#e6e3dc` 下滑块隐形 |
| `--mc-card-stage-shadow` | `0 0 0 1px rgba(255, 255, 255, 0.14), 0 14px 32px -6px rgba(0, 0, 0, 0.58), 0 4px 10px -2px rgba(0, 0, 0, 0.38)` | `0 0 0 1px rgba(0, 0, 0, 0.08), 0 12px 28px -6px rgba(15, 23, 20, 0.14), 0 3px 8px -2px rgba(15, 23, 20, 0.07)` | `1px` 发丝轮廓环 + 双层环境/接触投影：无论浅色卡还是深色卡，四边与圆角均清晰锐利 |
| `--mc-card-stage-shadow-hover` | `0 0 0 1px rgba(27, 167, 132, 0.45), 0 18px 38px -6px rgba(0, 0, 0, 0.68), 0 6px 14px -2px rgba(0, 0, 0, 0.45)` | `0 0 0 1px rgba(27, 167, 132, 0.40), 0 16px 34px -6px rgba(15, 23, 20, 0.18), 0 5px 12px -2px rgba(15, 23, 20, 0.10)` | 悬停时外环微透品牌竹绿，类似 Figma 画板 hover 高亮反馈 |

### 3.2 方案审查：已识别并规避的 9 大遗漏、缺陷与开发风险

| # | 潜在遗漏 / 缺陷 / 风险点 | 风险等级 | 根因分析 | 方案内置规避措施 |
| :--- | :--- | :---: | :--- | :--- |
| 1 | **`[data-appearance="system"]` 亮色模式遗漏** | 高 | 页面默认属性为 `data-appearance="system"`，若只写 `:root` 与 `[data-appearance="light"]`，macOS/Windows 浅色系统用户首次打开会看到黑色画布配浅色顶栏的严重割裂 | 在 `tokens.css` 的 `:root`、`[data-appearance="light"]`、`@media (prefers-color-scheme: light) { [data-appearance="system"] }` 三处同步定义全部画布 Token |
| 2 | **轮廓实现方式污染导出 PNG 或冲突模板伪元素** | 高 | 若使用 `::before`/`::after` 画边框会与 `editorial-magazine`、`swiss-card`、`swiss-poster` 伪元素冲突并被导出；若使用 `filter: drop-shadow()`，`renderer.js` 未清除 `filter` 会泄漏进导出图 | 统一使用多层 `box-shadow`（`0 0 0 1px ...` + 悬浮阴影）：① 原生贴合任意 `--c-br` 圆角；② 不占盒模型尺寸（`offsetWidth` 不变）；③ 被 `renderer.js` 现有 `clone.style.boxShadow = 'none'` 100% 自动剥离 |
| 3 | **深色画布下深色卡片“纯黑投影看不见边”** | 中 | 暗色画布上如果只加黑色投影，`#1A1A1A` / `#071712` 等深色卡片依然难以辨识四边 | 暗色模式采用 `0 0 0 1px rgba(255, 255, 255, 0.14)` 微亮发丝外环 + 深色环境投影；亮色模式采用 `#e6e3dc` 石灰画布 + `0 0 0 1px rgba(0, 0, 0, 0.08)` 微暗外环，覆盖全部 10 套色板 |
| 4 | **污染 `paginator.js` / `toolbar.js` 离屏测量探针** | 中 | 离屏探针为 `body > .mc__card`，若直接改全局 `.mc__card` 样式，违反样式隔离最小范围原则 | 严格限定选择器为 `.mc__preview-cards .mc__card`，绝不触碰全局 `.mc__card` |
| 5 | **顶栏色板气泡被裁切 / 透底干扰 & 面板圆角错位漏底** | 中 | `.mc__preview` 加 `16px` 圆角外框后，原 `.mc__preview-bar` 为 `12px` 圆角会出现 `4px` 缝隙；且亮色下 `.mc__pb-palette-pop` 半透明底（`0.6`）叠在点阵画布上会透出杂点 | `.mc__preview-bar` 顶角对齐为 `calc(var(--mc-radius-lg) - 1px)` 并保持 `overflow: visible; z-index: 10`；`.mc__pb-palette-pop` 使用高不透明底色 `var(--mc-toast-bg)` 防止点阵透底 |
| 6 | **移动端底部抽屉（`<=768px`）双重边框与触屏悬停粘滞** | 中 | 移动端 `.mc__sheet` 自带圆角边框，若 `.mc__preview` 保留桌面外框会出现嵌套双边框；未加 `@media (hover: hover)` 会在触屏点击后残留竹绿 hover 环 | `@media (max-width: 768px)` 下重置 `.mc__sheet .mc__preview` 的外框/圆角/外阴影；卡片 hover 投影提升包裹在 `@media (hover: hover)` 内 |
| 7 | **中等桌面视口下 `16:9` 宽卡横向溢出 & 滚动摩尔纹** | 低 | `wide` 卡片宽 `360px`，固定左右 `40px` 内边距在窄分栏下偏紧；画布点阵若固定不动，滚动时易闪烁 | 舞台内边距改为 `padding: 36px clamp(20px, 3vw, 40px) 48px`；点阵设置 `background-attachment: local` 随内容自然平移 |
| 8 | **空草稿态 / 单张矮卡（`16:9`）时画布未铺满纵向高度** | 低 | 新建空白草稿或仅 1 张 `203px` 高宽屏卡时，若画布仅包裹内容高度会出现下半截断层 | 保持 `.mc__preview-stage` `flex: 1; min-height: 0` 撑满整个右侧视口高度，确保空状态与单卡状态下点阵画布均 100% 铺满 |
| 9 | **亮色下沉画布（`#e6e3dc`）上原滚动条滑块对比度过低** | 低 | 原滑块使用 `--mc-glass-border`（`rgba(0,0,0,0.08)`），在 `#e6e3dc` 底色上几乎不可见 | 新增 `--mc-canvas-scrollbar` 专供 `.mc__preview-stage` 滚动条使用，兼顾明暗可读性 |

---

## 📋 四、 分步实施清单 (带显式操作意图标记)

### 阶段 1：新增三态画布 Token 与 Figma 画布舞台样式（Commit: `252a9dd`）
- [x] 步骤 1.1：`[ENHANCE]` 在 [`src/styles/tokens.css`](file:///Users/white/github/MDCard/src/styles/tokens.css) 的 `:root`、`[data-appearance="light"]` 及 `@media (prefers-color-scheme: light) { [data-appearance="system"] }` 三处新增 `--mc-canvas-bg`、`--mc-canvas-dot`、`--mc-canvas-inset`、`--mc-canvas-scrollbar`、`--mc-card-stage-shadow`、`--mc-card-stage-shadow-hover`。
- [x] 步骤 1.2：`[ENHANCE]` 在 [`src/styles/workspace-pro.css`](file:///Users/white/github/MDCard/src/styles/workspace-pro.css) 完成桌面端 `.mc__preview` 面板外框、`.mc__preview-bar` 圆角对齐、`.mc__pb-palette-pop` 防透底、`.mc__preview-stage` `18px × 18px` Figma 点阵画布、`.mc__preview-cards .mc__card` 轮廓与 hover 高亮及移动端抽屉重置。

### 阶段 2：补充导出零污染单测与真实 Chrome 多模式视觉验收（Commit: `a7bcc42`）
- [x] 步骤 2.1：`[ENHANCE]` 在 [`tests/renderer.test.js`](file:///Users/white/github/MDCard/tests/renderer.test.js) 增加针对多层画布轮廓 `box-shadow`（含 `0 0 0 1px` 发丝环）在 `onclone` 中被彻底清空的回归断言（`14/14 PASS`）。
- [x] 步骤 2.2：在真实 Chrome 中完成亮色/暗色 × `3:4` / `16:9` × 浅色卡（`#faf7f0`）/ 深色卡（`#1A1A1A`）× 色板气泡 × 移动端底部抽屉截图核验及 PNG 导出零污染核验；`npm run lint` 0 Error，全套 8 个 Vitest 测试套件（`256/256 PASS`）100% 通过。

---

## 🛡️ 五、 影响面分析与回滚预案

- **影响面**：纯 CSS 样式与单测增量，不改动任何 HTML DOM 结构或 JS 业务逻辑；分页器高度计算（`scrollHeight`）与导出尺寸计算（`offsetWidth`）均完全不受 `box-shadow` 影响。
- **回滚预案**：实施前锁定基线 `6caee3d`，支持单提交原子 `git revert`。

---

## ✅ 六、 验收标准

- [x] 亮色界面（含 `light` 与 `system` 亮色）下，默认 `#faf7f0` 浅色卡片与深色卡片在 Figma 点阵画布上四边轮廓均清晰分明。
- [x] 暗色界面下，`#1A1A1A` / `#071712` 等深色卡片通过 `1px` 微亮发丝环与深色阴影在暗色点阵画布上边界清晰，浅色卡片无违和白边光晕。
- [x] `3:4`、`9:16`、`1:1`、`16:9` 四种比例及开启圆角（`br > 0`）时，轮廓环与投影均严密贴合卡片四边与圆角。
- [x] 预览顶栏色板弹窗展开不被裁切且无点阵透底；移动端底部抽屉无双层边框。
- [x] 导出 PNG 图像边缘干净，100% 不包含舞台背景点阵、悬浮阴影或 `1px` 外轮廓环。
