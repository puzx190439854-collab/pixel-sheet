# Pixel Sheet · 方格画室

**一格一像素。** 把 AI 生成的图、手绘草图或自己写的点阵变成可编辑的 Excel 方格画。改一格，再把它导回透明 PNG。

[下载完整项目](https://github.com/puzx190439854-collab/pixel-sheet/archive/refs/heads/main.zip) · [示例工作簿](examples/moon.xlsx) · [原尺寸 PNG](examples/moon.png) · [English](#english)

<p align="center">
  <img src="examples/moon-12x.png" alt="蓝紫色的小鲸鱼跃过浪花，头顶一弯月亮和几颗星星" width="384">
  <br>
  月下鲸 · 64 × 52 · 17 色 · 1,604 个着色单元格
</p>

## PixelSheet 2.0 · 技术演进 / Technical development

2.0 将原来的逐格编辑实验扩展为本地二维分层合成与程序化动画引擎。新开发项目与本仓库的早期浏览器版分开保存；以下是技术成果概览，不代表公开发行的 2.0 下载包。

- **Image:** editable bitmap, text and mask layers; pixel-level editing and PNG / PSD / Excel workflows.
- **Motion:** editable timeline, procedural deformation and lighting, and offline MP4 export.
- **Engine:** local Node.js pipeline, CPU fallback and optional native accelerators.
- **Verification:** source snapshot, frame-level QA, reproducibility records and SHA-256 manifests are maintained in a private development archive.

公开仓库继续保留原先的像素编辑器与研发札记。新版源素材、原始工程及完整 Windows 包不公开分发。

### 成品展示 / Final output

![Polar bear driving a red convertible](showcase/draft-A-final.webp)

*DeepSeek 成图（用户提供的最终结果）。仅展示最终画面，不公开原始素材或完整工程。*

## 研发札记 / Research notes

- [2026-12-22 至 12-23：像素级视频重建、感知重建与媒体标记实验](research/2026-12-22-23/README.md) · [历史实测指标 JSON](research/2026-12-22-23/metrics.json)

  探索档案：记录不同重建管线的正确性、性能、局限和待验证方向；不代表正式编辑器的新功能。

## 用 Skill 生成像素画

[完整离线包 · 网页与 Skill](https://github.com/puzx190439854-collab/pixel-sheet/raw/refs/heads/main/dist/pixel-sheet-bundle.zip) · [仅下载 Skill](https://github.com/puzx190439854-collab/pixel-sheet/raw/refs/heads/main/dist/pixel-sheet-skill.zip) · [查看 SKILL.md](skills/pixel-sheet/SKILL.md)

想让助手直接绘制、修改并检查格子，可以把下面这句话交给支持安装 Skill 的 Codex。

> 请从 https://github.com/puzx190439854-collab/pixel-sheet 安装 `skills/pixel-sheet` 目录中的 Skill。

也可以解压独立包，把包含 `SKILL.md` 的整个 `pixel-sheet` 目录放入本地助手的技能目录。注意保留 `scripts`、`assets` 和 `agents` 三个子目录。在新对话里试试以下指令。

> 用 $pixel-sheet 把这张角色图转绘成 96 格高、最多 24 色的透明像素画。保留人物的眼神与衣服图案，逐格调整轮廓，交付 Excel、原尺寸 PNG 和 8 倍预览。

> 用 $pixel-sheet 画一枚 16 × 16 的四芒星。金色，透明底，四周留一格。请回读 Excel 核对每一格。

### 在终端直接运行

使用 Node.js 20 或更高版本。PNG、JSON 与 XLSX 不需要安装 npm 包。读取 JPG 或 WebP 还需要 ImageMagick 7。下列命令从完整项目根目录运行。使用独立包时，在 `pixel-sheet` 目录中把脚本路径换成 `scripts/pixel-sheet.cjs`。

```sh
node skills/pixel-sheet/scripts/pixel-sheet.cjs --demo --out out-moon
node skills/pixel-sheet/scripts/pixel-sheet.cjs examples/moon.xlsx --out out-cells
node skills/pixel-sheet/scripts/pixel-sheet.cjs out-moon/grid.json --scale 4 --out out-edited
```

每次选一个新目录以保护已有文件。打开 `out-moon/grid.json`，可通过字符更改形状、通过调色板更改颜色。也可以在 Excel 中修改 `sprite.xlsx` 后再次作为输入。脚本会自动回读新生成的工作簿、字符点阵和两张 PNG，逐像素核对后才报告 `verified`。图案是否保留神态、轮廓是否清晰，仍需要看图判断。

## 先试着改一颗星星

1. 下载 ZIP，解压整个目录。用新版 Chrome 或 Edge 打开 `index.html`，无需安装依赖或登录。
2. 点击「Excel 方格」下载当前画布，也可以直接打开 [moon.xlsx](examples/moon.xlsx)。
3. 在 Excel 里给左上角的 **A1** 填上黄色，或者给月亮换一个颜色。选择「无填充」即可擦除。保存为 `.xlsx`。
4. 把保存的工作簿拖回画室，确认左上角多了一个像素。选择 **1×** 得到游戏素材，选择 **8×** 得到 512 × 416 的展示图。

每个有颜色的格子都是真实的单元格填充。表格里没有嵌入原图。导出时直接读取格子颜色，Excel 的缩放比例、行列标记和截图清晰度都不影响结果。

## 两种画法

### 直接在格子里画

想让 AI 帮你画时，可以把下面的要求交给能写代码或编辑工作簿的助手。

> 观察参考图，用 64 × 64 的方格画一个透明底角色，每格只能有一种纯色，最多 24 色。先画外轮廓，再分块画明暗，把眼睛、高光和小饰品留到最后。可以用字符数组安排色块，每个字符对应一个颜色，点号表示透明。把结果写入 Excel 的单元格填充，保留真正未填充的透明格。输出原尺寸 PNG 和最近邻放大的 8 倍预览。逐格检查透明度、色数与边缘，修正后再导出。

[demo.js](demo.js) 是可直接修改的例子。搜索 `stamp(` 可以看到鲸鱼、月亮、波浪等局部图案如何叠到同一张画布上。修改字符或调色板，保存后刷新页面即可。也可以在画室输入宽高，点「新建空白」，用画笔、取色和橡皮直接改格子。

### 从生图结果开始

1. 导入 PNG、JPG 或 WebP。画室默认按比例把较长的一边限制在 152 格内。优先选主体清楚、背景透明的原图。
2. 设定宽高、色数上限和透明阈值。点击「按原图重新生成」。每次都从载入的原图取样，重新生成会覆盖手动修改，可撤销。
3. 检查头发与背景之间的空隙、眼睛的高光和斜线的台阶。局部用画笔或 Excel 调整。若轮廓断裂，尝试降低透明阈值。若边缘有杂色，尝试提高阈值或减少色数。
4. 保存可编辑的 Excel，再导出 PNG。所有处理在浏览器本地完成，不需要模型 API。

## 怎么保证方格规整

- **采样**　按源图像素与目标格的重叠面积和透明度计算权重，在有效覆盖区域选择接近局部平均色的源像素。
- **限色**　色数过多时，根据颜色分布切分并优化调色板。透明像素不占色数，输出透明度为 0 或 255。
- **单元格**　A1 对应左上角的 (0, 0)。每种纯色使用可复用的填充样式，未填充处透明，白色仍为不透明白色。
- **放大**　整数倍导出关闭平滑插值。8 倍图中的每个逻辑像素都占 8 × 8 个同色像素。

规则网格可以保证输出整齐。源图中不等宽的色块、错误的轮廓和五官仍需人工判断。工具不会自动识别角色结构，也不会把纯白背景自动抠成透明。

## 格式和限制

- 画布每边 1–256 格，转换时可选 2–128 色。手动绘制可添加颜色。调色板展示最常用的 256 色。
- 输入文件上限 20 MB。仅导入第一张工作表。请使用普通纯色填充，避免合并单元格、条件格式、渐变和嵌入图片。
- 画室导出的是新的像素工作簿，不保留源工作簿里的公式、其他工作表或批注。保留原文件备份。
- 画布保存在当前页面内，刷新或载入另一张图前请导出。

## 验证

在项目目录运行 `node --test engine.test.cjs` 可检查采样、限色、透明边界、整数缩放和异常输入。测试使用 Node.js 内置模块。

浏览器手动验证可先导出示例的 1× PNG，再导出 Excel。把工作簿拖回画室，再保存一张 1× PNG。解码后比较两个 RGBA 数组，应逐字节一致。PNG 文件本身可能因压缩方式不同而有不同的字节内容。

## English

[Web editor + skill](https://github.com/puzx190439854-collab/pixel-sheet/raw/refs/heads/main/dist/pixel-sheet-bundle.zip) · [Standalone skill](https://github.com/puzx190439854-collab/pixel-sheet/raw/refs/heads/main/dist/pixel-sheet-skill.zip) · [Skill instructions](skills/pixel-sheet/SKILL.md)

For Codex, install the `skills/pixel-sheet` directory with its scripts and assets. Try `$pixel-sheet Draw a gold 16×16 star with a transparent border and verify the workbook against the PNG.` To run without an agent, use Node.js 20+ and run `node skills/pixel-sheet/scripts/pixel-sheet.cjs --demo --out out-moon-demo` from the project root. The demo draws the Moon Tide whale. PNG, grid JSON and XLSX work offline with Node alone. JPEG and WebP need ImageMagick 7.

**Pixel Sheet** is a local, spreadsheet-based pixel art editor. Each solid cell fill stores one pixel. An unfilled cell is transparent. The app supports original grid drawings and palette reduction for images created elsewhere, including AI artwork.

1. [Download the ZIP](https://github.com/puzx190439854-collab/pixel-sheet/archive/refs/heads/main.zip), extract the folder and open `index.html` in a recent Chrome or Edge browser. No server, build step or account is required.
2. Try the whale, drop in an image or load the [sample workbook](examples/moon.xlsx). Set width, height, palette size and alpha threshold. Use **按原图重新生成** to resample the original.
3. Export **Excel 方格**, change solid cell fills in the first worksheet and drop the saved workbook back into the editor. Choose **保存 PNG** at 1× for native pixels or an integer scale for a larger preview.

Maximum canvas size is 256 × 256. Only solid fills from the first sheet are imported. Keep the source workbook if it contains other data. The app does not call a generative model or upload your files.
