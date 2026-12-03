# 📌 004-02 统一内置示例内容并恢复显式 `#bg-gradient` 语法示范

> **任务编号**：`docs/tasks/004-export-rendering-fix/02-unify-demo-cards.md`  
> **所属专题**：[`docs/tasks/004-export-rendering-fix/README.md`](./README.md)  
> **任务状态**：`已交付 (Completed)`  
> **涉及端与仓库**：`MDCard`（纯前端单仓）  
> **创建时间**：2026-12-03  
> **负责人 / Agent**：Antigravity  

---

## 一、 背景与目标

1. **移除双轨示例冗余**：此前首次进入无草稿时加载旧版 `demo.content`（含“16 款主题配色”“导出 PNG / JPG”等过时文案），而工具栏「示例」按钮加载 4 卡图文示例。现统一只保留 4 卡图文示例作为唯一默认与示例内容，并在切换语言且未修改示例时自动同步切换示例语言。
2. **恢复显式 `![#bg-gradient](img:1)` 示范**：将示例第 1 张卡片由隐式 `![](img:1)` + `>` 恢复为显式 `![#bg-gradient](img:1)` + `# 标题` + 正文，与第 4 张卡片中的 `#bg-gradient` 语法列表直观对应。

## 二、 变更清单

- `[ENHANCE]` [`src/app/image-demo.js`](file:///Users/white/github/MDCard/src/app/image-demo.js)：第 1 张恢复 `![#bg-gradient](img:1)`；新增 `isKnownDemoMarkdown()` 记录已生成的多语言示例文本并移除对 `demo.content` 的引用。
- `[ENHANCE]` [`src/app/main.js`](file:///Users/white/github/MDCard/src/app/main.js)：首次进入无草稿时直接导入 4 张内置 SVG 并写入 `getDemoMarkdown(t)`；切换语言时若内容仍为内置示例则同步更新对应语言示例。
- `[CLEANUP]` `src/locales/{zh-CN,zh-TW,en,ja,ko}.json`：移除过时的 `demo.content` 字段。
- `[ENHANCE]` [`tests/image-demo.test.js`](file:///Users/white/github/MDCard/tests/image-demo.test.js)：对齐显式 `![#bg-gradient](img:1)` 断言，补充跨语言 `isKnownDemoMarkdown` 无弹窗切换单测。

## 三、 验收结果

- [x] 首次打开页面（无历史草稿）直接渲染 4 张图文模式示例卡片，第 1 张源码为 `![#bg-gradient](img:1)`。
- [x] 全仓 5 套语言 JSON 已彻底移除旧版 `demo.content`。
- [x] `npm run lint` 0 Error，全部 8 个 Vitest 测试套件（`254/254`）100% PASS。
