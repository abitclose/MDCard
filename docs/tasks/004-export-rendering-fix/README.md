# 004 导出渲染与封面解析修复专题

## 业务背景

在完成卡片图片模式（001）、内置示例卡片（002）与自动引用封面（003-03）后，真实浏览器导出走查暴露出两类高优先级缺陷：

1. **导出双重缩放缺陷**：`renderer.js` 向 `dom-to-image-more` 同时传入目标像素尺寸（`width`/`height`）与 `transform: scale()`，导致克隆体盒模型被拉大后再缩放，使依赖容器底边或居中定位的 Flex 布局（`#bg-gradient` 底部对齐、纯文字 `>` 居中封面、圆角/模板伪元素及窄屏导出）内容飞出画布或错位。
2. **自定义图片渲染器引发的空段落污染**：`main.js` 的自定义 `marked` 图片渲染器输出 `<p><div class="md-img-wrap">...</div></p>`，经浏览器 HTML5 解析器自动修复为 `<p></p><div class="md-img-wrap">...</div><p></p>`，导致 `image-modes.js` 在真实浏览器中无法识别 `![](img:1)` + `>` 封面且向正文注入多余空段落。

## 任务目录导航清单 (Task Manifest)

| 编号 | 任务方案文件 | 状态 | 职责摘要 |
| :--- | :--- | :--- | :--- |
| Task 004-01 | [01-export-layout-and-cover-parsing.md](./01-export-layout-and-cover-parsing.md) | 已交付 (Completed) | 修复 `renderer.js` 导出盒模型尺寸/窄屏缩放/边框保留与背景模式标题下划线，修复 `image-modes.js` 空 `<p>` 污染并补齐单测与真机验证 |
| Task 004-02 | [02-unify-demo-cards.md](./02-unify-demo-cards.md) | 已交付 (Completed) | 移除过时的旧版 `demo.content`，统一首次打开与「示例」按钮为单一 4 卡图文示例，并将第 1 张恢复为显式 `![#bg-gradient](img:1)` |
