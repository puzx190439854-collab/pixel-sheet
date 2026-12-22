# Pixel Sheet · 方格画室

**一格一像素。** 把 AI 生成的图、手绘草图或自己写的点阵变成可编辑的 Excel 方格画。改一格，再把它导回透明 PNG。

[下载完整项目](https://github.com/puzx190439854-collab/pixel-sheet/archive/refs/heads/main.zip) · [示例工作簿](examples/moon.xlsx) · [原尺寸 PNG](examples/moon.png) · [English](#english)

<p align="center">
  <img src="examples/moon-12x.png" alt="蓝紫色的小鲸鱼跃过浪花，头顶一弯月亮和几颗星星" width="384">
  <br>
  月下鲸 · 64 × 52 · 17 色 · 1,604 个着色单元格
</p>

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

**Pixel Sheet** is a local, spreadsheet-based pixel art editor. Each solid cell fill stores one pixel. An unfilled cell is transparent. The app supports original grid drawings and palette reduction for images created elsewhere, including AI artwork.

1. [Download the ZIP](https://github.com/puzx190439854-collab/pixel-sheet/archive/refs/heads/main.zip), extract the folder and open `index.html` in a recent Chrome or Edge browser. No server, build step or account is required.
2. Try the whale, drop in an image or load the [sample workbook](examples/moon.xlsx). Set width, height, palette size and alpha threshold. Use **按原图重新生成** to resample the original.
3. Export **Excel 方格**, change solid cell fills in the first worksheet and drop the saved workbook back into the editor. Choose **保存 PNG** at 1× for native pixels or an integer scale for a larger preview.

Maximum canvas size is 256 × 256. Only solid fills from the first sheet are imported. Keep the source workbook if it contains other data. The app does not call a generative model or upload your files.
