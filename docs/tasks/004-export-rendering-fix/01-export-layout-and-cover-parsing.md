# 📌 004-01 导出布局渲染与自动封面解析修复方案

> **任务编号**：`docs/tasks/004-export-rendering-fix/01-export-layout-and-cover-parsing.md`  
> **所属专题**：[`docs/tasks/004-export-rendering-fix/README.md`](./README.md)  
> **任务状态**：`已交付 (Completed)`  
> **涉及端与仓库**：`MDCard`（纯前端单仓，Vite + Vanilla JS/CSS）  
> **创建时间**：2026-12-03  
> **负责人 / Agent**：Antigravity  

---

## 🏛️ 一、 任务背景、业务目标与基线锁定 (Context, Objectives & Baseline)

### 1.1 全局工程上下文与规范引用
- 📖 项目工程指南与渲染管线说明：[`CLAUDE.md`](file:///Users/white/github/MDCard/CLAUDE.md)
- 📖 卡片图片模式 SSOT 注册表：[`src/app/image-modes.js`](file:///Users/white/github/MDCard/src/app/image-modes.js)
- 📖 导出渲染实现：[`src/app/renderer.js`](file:///Users/white/github/MDCard/src/app/renderer.js)

### 1.2 本次任务微观背景与痛点
1. **核心导出缺陷（`#bg-gradient` 与纯文字封面内容丢失）**：`renderToImage()` 向 `dom-to-image-more` 传入 `width: cfg.w, height: cfg.h`（如 `1080×1440`）同时又叠加 `style.transform = scale(3.6)`。由于 `dom-to-image-more` 的 `applyOptions()` 会把 `options.width/height` 直接写入 `clone.style.width/height`，克隆卡片在缩放前盒模型就被拉大至 `1080×1440`，导致 Flex 底部对齐（`.mc__card--img-bg-gradient`）和居中对齐（`.mc__card--cover:not(.mc__card--has-image)`）的 `.mc__card-body` 在缩放 3.6 倍后彻底掉出 `<foreignObject>` 画布（文字消失/白板）。
2. **导出伴生缺陷（窄屏缩放错位与用户边框被抹除）**：`renderer.js` 硬编码 `cfg.w / cfg.pw` 计算缩放比，未考虑 `<=1024px` / `<=480px` 响应式卡片尺寸缩小；同时 `onclone` 无条件执行 `clone.style.border = 'none'` 与 `overflow = 'visible'`，会清除用户主动设置的边框（`bw > 0`）并破坏圆角裁切。
3. **浏览器真实环境封面解析缺陷（空 `<p></p>` 污染）**：`main.js` 自定义 `marked.Renderer().image` 返回 `<div class="md-img-wrap">...</div>`，导致 `marked.parse()` 输出 `<p><div class="md-img-wrap">...</div></p>`。真实浏览器 HTML5 解析器自动将其拆分为 `<p></p><div class="md-img-wrap">...</div><p></p>`；`image-modes.js` 未过滤空 `<p></p>`，造成示例第 1 张卡片 `![](img:1)\n\n> # ...` 在真实浏览器中退化为行内图，且所有卡片图片模式正文顶部均残留空 `<p></p>` 边距。

### 1.3 核心交付目标 (Deliverables)
1. **导出渲染精确还原（[src/app/renderer.js](file:///Users/white/github/MDCard/src/app/renderer.js)）**：锁定克隆体为实际预览宽高并按真实布局尺寸与目标画幅精确计算 `scale` 与逻辑高度，消除 `#bg-gradient`、纯文字封面、圆角/伪元素及窄屏/移动端的导出错位；仅在零边框时移除边框以防暗色卡片白边回归，同时保留用户配置的非零边框与 `overflow: hidden`。
2. **HTML5 空段落防御与封面解析对齐（[src/app/image-modes.js](file:///Users/white/github/MDCard/src/app/image-modes.js)）**：在 `splitSectionByCardImage` 节点遍历及封面判定中过滤空 `<p></p>` 占位节点，确保真实浏览器与单测环境对 `![](img:1)` + `>` 封面及各类 `#mode` 卡片解析 100% 一致，且正文不残留多余空段落。
3. **自动化单元测试与真实浏览器视觉回归验证（[tests/renderer.test.js](file:///Users/white/github/MDCard/tests/renderer.test.js)、[tests/image-modes.test.js](file:///Users/white/github/MDCard/tests/image-modes.test.js)、[tests/image-demo.test.js](file:///Users/white/github/MDCard/tests/image-demo.test.js)）**：补齐 `renderToImage` 契约单测与自定义 `mdRenderer.image` HTML5 拆分场景单测，并在 Headless Chrome 中验证全模式 PNG 导出像素结果。

### 1.4 实施前 Baseline Commit ID 与分支锁定 (Baseline Locking)
- **当前仓库 `MDCard`**：分支 `feature/001-card-image-modes`（已与远端同步） | 基线 Commit ID `d65c929215e8b10918d59f30c482aedfcc94d7c7`（`feat(cover): add blockquote automatic cover card syntax, styling and unit tests (003-03)`）。
- **已确认分支策略**：选项 A — 继续在 `feature/001-card-image-modes` 上分阶段提交并推送。
- **已确认可选范围**：顺带纳入 `src/styles/image-modes.css` 中 `bg-dark` / `bg-gradient` 下的 `h1` 浅色下划线优化。

---

## 🔍 二、 【法定门禁】存量代码资产摸底事实表 (Codebase Grounding)

### 2.1 四维存量资产摸底日志

> 注：MDCard 为纯前端单仓项目（无独立后端服务、无服务端数据库与后端路由表，草稿持久化为浏览器端 IndexedDB）。以下为真实代码库四维核查结果：

1. 🖥️ **前端渲染、样式与导出模块摸底**：
   ```bash
   grep -rn "renderToImage\|onclone\|splitSectionByCardImage\|md-img-wrap\|bg-gradient" src/ tests/
   ```
   真实命中事实：
   - `src/app/renderer.js:10,21`：`renderToImage(cardEl, fmt)` 与 `onclone(clone)` 唯一导出实现入口。
   - `src/app/ui/toolbar.js:5,46`：导出批量调度唯一调用方 `await renderToImage(cards[i], fmt)`。
   - `src/app/image-modes.js:168-194,224-425`：`extractStandaloneImage`、`isCoverCandidate`、`finalizeChunk`、`splitSectionByCardImage`。
   - `src/app/main.js:18-24`：自定义 `mdRenderer.image` 返回 `<div class="md-img-wrap"><img ... /></div>`。
   - `src/app/paginator.js:2,37,213`：调用 `splitSectionByCardImage`，并将 `.md-img-wrap` 视为不可拆分块。
   - `src/styles/image-modes.css:155-207`：`.mc__card--img-bg-gradient` 使用 `display: flex; flex-direction: column; justify-content: flex-end;`。
   - `src/styles/workspace-pro.css:491-564`：`.mc__card--cover:not(.mc__card--has-image)` 使用 `display: flex; justify-content: center; align-items: center;`。
   - `src/styles/layout.css:635-651`：`<=1024px` 与 `<=480px` 媒体查询缩小了 `.mc__card--*` 预览宽高。
   - `node_modules/dom-to-image-more/src/dom-to-image-more.js:404-418`：`applyOptions()` 先执行 `clone.style.width/height = options.width/height + 'px'`，后执行 `Object.assign(clone.style, options.style)`，最后调用 `options.onclone(clone)`。
2. ⚙️ **服务端业务逻辑摸底**：`N/A`（本项目无服务端目录，仅静态构建部署）。
3. 🗄️ **数据库 / 本地存储摸底**：仅浏览器端 `localStorage`（[src/app/storage.js](file:///Users/white/github/MDCard/src/app/storage.js)）与 IndexedDB（[src/app/draft.js](file:///Users/white/github/MDCard/src/app/draft.js)），本次不涉及 Schema 变更。
4. 🌐 **路由与构建配置摸底**：单页应用入口 [src/index.html](file:///Users/white/github/MDCard/src/index.html) 与 [vite.config.js](file:///Users/white/github/MDCard/vite.config.js)，无路由中间件变更。

### 2.2 现有资产能力与差距评估
- **现有已具备能力**：
  - `renderer.js` 已封装 `dom-to-image-more` 导出、`dataUrlToBlob` 与 `triggerDownload`，历史提交 `d2339fd` 处理了暗色卡片 `bw=0` 白边问题。
  - `image-modes.js` 已有完整的 5 种图片模式注册表、`#mode-variant` 解析及 `>` 封面识别，已有 33 条单测与 7 条示例集成单测。
- **本次缺失/缺陷能力**：
  - `renderer.js` 未抵消 `dom-to-image-more` 对 `clone.style.width/height` 的覆写，未读取卡片实际渲染宽高，且无条件抹除了非零边框与 `overflow: hidden`。
  - `tests/renderer.test.js` 仅覆盖 `dataUrlToBlob` 与 `triggerDownload`，完全缺少 `renderToImage` 单测。
  - `image-modes.js` 未处理 HTML5 自动拆分 `<p><div class="md-img-wrap">...</div></p>` 产生的空 `<p></p>` 兄弟节点；单测也未覆盖该真实 HTML 形态。

### 2.3 资产复用与重构决策矩阵 (Reusability Matrix)

| 目标功能点 / 模块 | 现有资产路径 | 决策 | 决策理由 |
| :--- | :--- | :--- | :--- |
| 卡片 PNG 导出渲染器 | `src/app/renderer.js` | **`[ENHANCE]` 复用增强** | 保持唯一导出入口 `renderToImage(cardEl, fmt)` 签名不变，内部修正克隆体尺寸、响应式缩放与条件边框清理 |
| 图片模式拆分与封面检测 | `src/app/image-modes.js` | **`[ENHANCE]` 复用增强** | 在现有 `splitSectionByCardImage` / `isCoverCandidate` / `finalizeChunk` 中增量过滤空 `<p></p>` 节点，兼容自定义与默认 `marked` 渲染器 |
| 导出单测覆盖 | `tests/renderer.test.js` | **`[ENHANCE]` 复用增强** | 在现有测试文件中补齐 `renderToImage` 选项契约、响应式尺寸与 `onclone` 边框/溢出断言 |
| 图片模式与示例回归单测 | `tests/image-modes.test.js`<br>`tests/image-demo.test.js` | **`[ENHANCE]` 复用增强** | 补充 `<p><div class="md-img-wrap">...</div></p>` HTML5 拆分后的封面升级与无空段落回归用例 |

---

## 🏗️ 三、 单一可信源 (SSOT) 与全局架构设计 (Architecture & SSOT)

### 3.1 开发范式与信任源定性
- **前端核心物理落点**：`src/app/renderer.js`、`src/app/image-modes.js`
- **唯一导出入口 (SSOT)**：
  - 导出渲染 SSOT：`src/app/renderer.js`（`renderToImage`）
  - 卡片图片模式解析 SSOT：`src/app/image-modes.js`（`splitSectionByCardImage`）

### 3.2 核心修复设计与边界推演

#### 1. `renderToImage(cardEl, fmt)` 尺寸与缩放数学模型
```mermaid
flowchart LR
    Card["预览 DOM cardEl\n(offsetWidth × offsetHeight)"] --> Calc["计算实际缩放比\npw = cardEl.offsetWidth || cfg.pw\nscale = cfg.w / pw\nph = cfg.h / scale"]
    Calc --> Opts["domtoimage.toPng(cardEl, options)\n画布: width=cfg.w, height=cfg.h\nstyle: width=pw, height=ph, scale(scale)"]
    Opts --> OnClone["onclone(clone)\noverflow='hidden'\n仅当 borderWidth===0 时 border='none'\noutline='none', boxShadow='none'"]
    OnClone --> Output["PNG (cfg.w × cfg.h)\nFlex 底部/居中/圆角/边框 100% 对齐"]
```

关键边界审查结论：
- **消除双重放大**：在 `options.style` 中显式设置 `width: `${pw}px``、`height: `${ph}px``，覆盖 `dom-to-image-more` 在 `applyOptions()`（L404-409）写入的 `1080px × 1440px`。
- **消除 `wide`（16:9）与移动端 `<=480px` 取整误差**：
  - `wide` 预览为 `360×203`，输出为 `1920×1080`，`scale = 1920 / 360 = 5.3333`，若 `height` 取 `203px`，缩放后为 `1082.67px` 会超出画布 `2.67px`；取 `ph = cfg.h / scale`（即 `202.5px`）可保证 `pw * scale === cfg.w` 且 `ph * scale === cfg.h` 零裁切、零白边、零形变。
  - 移动端 `<=480px` 的 `portrait` 为 `200×267`，同理 `pw = 200`, `scale = 5.4`, `ph = 1440 / 5.4 = 266.6667px`，保证满画幅输出。
- **免疫 `:hover` 缩放干扰**：使用 `cardEl.offsetWidth` 而非 `getBoundingClientRect().width`，避免鼠标悬停在 `.mc__card-wrapper:hover { transform: scale(1.01) }` 上点击导出时测得偏大宽度。
- **暗色卡片白边防回归 + 保留用户边框**：通过 `getComputedStyle(cardEl)` 读取四边 `border-*-width`；仅当卡片无边框（所有边宽度为 `0`）时在 `onclone` 中设 `clone.style.border = 'none'`（守住 `d2339fd` 修复成果），当用户设置 `bw > 0` 时保留边框。
- **圆角与溢出裁切**：将 `clone.style.overflow` 保持为 `'hidden'`（不再强制改为 `'visible'`），确保圆角卡片与 `top-bleed` / `bg-blur` 子元素裁切与预览完全一致。

#### 2. `splitSectionByCardImage()` 空 `<p></p>` 过滤设计
- 新增内部判定函数 `isEmptyParagraph(node)`：
  - 条件：`node.nodeType === Node.ELEMENT_NODE && node.tagName === 'P'`，且其所有子节点均为空白文本节点（不含 `<img>`、`<br>` 等任何元素子节点，且 `textContent.trim() === ''`）。
- 统一内部过滤函数 `isIgnorableNode(node)`：
  - 空白文本节点 **或** `isEmptyParagraph(node)`。
- 在 `splitSectionByCardImage` 主循环入口、以及 `isCoverCandidate` / `finalizeChunk` 的 `meaningful` 过滤处统一使用 `isIgnorableNode(node)`：
  - HTML5 拆解 `<p><div class="md-img-wrap">...</div></p>` 产生的左右两个 `<p></p>` 会被自动跳过。
  - `![](img:1)\n\n> # Dusk Horizon` 在真实浏览器中 `otherNodes.length === 0`，正确升级为 `mode: 'bg', variant: 'gradient', cover: true`。
  - `![#top-bleed]` / `![#polaroid-tilt]` / `![#sticker-br]` / `![#bg-gradient]` / `inline` 卡片不再在 `.mc__card-body` 顶部注入幽灵 `<p></p>` 边距。
- **不改动 `main.js` 的 `mdRenderer.image` 输出结构**：保持 `.md-img-wrap` 现有 CSS 选择器与 `paginator.js` 的 `isImageWrap` 100% 向下兼容。

---

## 📋 四、 分步实施清单 (带显式操作意图标记)

### 阶段 1：修复导出渲染器 `renderer.js`、背景标题下划线与单测（Commit: `5cf598f`）
- [x] 步骤 1.1：`[ENHANCE]` 修改 [`src/app/renderer.js`](file:///Users/white/github/MDCard/src/app/renderer.js)，锁定克隆体预览宽高、按 `offsetWidth` 计算 `scale`/`ph`、条件清零边框并保留 `overflow: hidden`。
- [x] 步骤 1.2：`[ENHANCE]` 修改 [`src/styles/image-modes.css`](file:///Users/white/github/MDCard/src/styles/image-modes.css)，补充 `bg-dark` / `bg-gradient` 下 `h1` 浅色半透明下划线与 `h1::after` 装饰条。
- [x] 步骤 1.3：`[ENHANCE]` 更新 [`tests/renderer.test.js`](file:///Users/white/github/MDCard/tests/renderer.test.js)，补齐全画幅、响应式 `offsetWidth`、`offsetWidth=0` 兜底及 `onclone` 边框/溢出单测（12/12 PASS）。

### 阶段 2：修复 `image-modes.js` 空段落过滤与回归单测（Commit: `116d6d6`）
- [x] 步骤 2.1：`[ENHANCE]` 修改 [`src/app/image-modes.js`](file:///Users/white/github/MDCard/src/app/image-modes.js)，新增 `isEmptyParagraph` / `isIgnorableNode`，在 `splitSectionByCardImage`、`isCoverCandidate`、`finalizeChunk` 中统一过滤空 `<p></p>`。
- [x] 步骤 2.2：`[ENHANCE]` 更新 [`tests/image-modes.test.js`](file:///Users/white/github/MDCard/tests/image-modes.test.js) 与 [`tests/image-demo.test.js`](file:///Users/white/github/MDCard/tests/image-demo.test.js)，补齐生产 `mdRenderer.image` HTML5 拆分场景回归单测（69/69 PASS）。

### 阶段 3：真实浏览器视觉回归验证与静态检查
- [x] 步骤 3.1：在真实 Chrome 中验证：4 张示例卡片（第 1 张自动升级为 `bg-gradient` 封面，全部无空 `<p></p>` 且 4 张完整无溢出）、显式 `![#bg-gradient](img:1)`、纯文字 `>` 居中封面、暗色色板 `bw=0`（无白边回归）、`bw=5px` + `br=12px` 边框圆角、`wide` 16:9 画幅及移动端 `390×844` 视口，逐图核验全部通过。
- [x] 步骤 3.2：运行 `npm run lint`（0 Error / 0 Warning）与全部 8 个 Vitest 测试套件（`254/254` PASS）。

---

## 🛡️ 五、 影响面分析、向下兼容与回滚预案

### 5.1 影响面评估
- `renderToImage(cardEl, fmt)` 仅由 `src/app/ui/toolbar.js:46` 调用，入参/返回值契约完全不变。
- `splitSectionByCardImage(html, globalMode, globalVariant)` 仅由 `src/app/paginator.js:37` 调用，入参/返回值契约完全不变。
- 过滤空 `<p></p>` 仅影响完全无内容且无子元素的空段落，不会误删任何包含 `<br>`、图片或文本的段落。

### 5.2 回滚预案
- 实施前锁定 Baseline Commit ID；若需回滚，可通过 `git revert` 对应阶段提交或 `git reset --hard <baseline-commit>` 一键原子回滚，无数据结构迁移风险。

---

## ✅ 六、 验收标准与观察项

### 6.1 必过验收清单
- [x] `![#bg-gradient](img:1)` 导出 PNG 包含完整背景图、底部渐变遮罩、底部白色标题/正文、浅色半透明下划线及水印，与预览像素对齐。
- [x] 纯文字 `>` 封面导出 PNG 文字居中完整渲染，不再白板。
- [x] 点击「示例」后，第 1 张卡片在真实浏览器中自动呈现为 `bg-gradient` 封面而非行内图，且 4 张卡片全部导出正常无溢出。
- [x] 暗色背景卡片 `bw=0` 导出无白边；`bw>0` 与 `br>0` 卡片正确保留边框与圆角。
- [x] 窄屏/移动端视口及 `wide` 16:9 画幅导出无裁切、无左上角缩角留白。
- [x] 单元测试 100% PASS（254/254），ESLint 0 Error。

### 6.2 二次审查记录的非阻塞观察项（暂不扩大本次变更范围）
1. **浅色色板 + `editorial-default` 模板下 `bg-gradient` / `bg-dark` 标题下划线对比度偏暗**：`.mc--editorial-default .mc__card-body h1` 的 `border-bottom` 使用了 `var(--c-head)`（浅色色板下为 `#1A1A1A`），在深色渐变遮罩上对比度较弱；可按需决定是否顺手在 `image-modes.css` 中将 `bg-dark`/`bg-gradient` 下的 `h1` 边框色改为 `rgba(255, 255, 255, 0.35)`。
2. **存量测试历史债务**：`tests/manual-integration.test.js` 无 `test()` 用例会导致全量 `npm test` 报 1 个空套件失败，`e2e/*.spec.js` 选择器滞后于当前 UI（仍引用 `#mc-input`）；建议另立测试治理任务处理，不混入本次修复。
