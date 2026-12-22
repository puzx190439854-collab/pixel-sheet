---
name: pixel-sheet
description: "Turn illustrations, AI art, hand-authored grids or Excel cells into editable pixel art, transparent sprites and integer-scale PNG previews. Use for Excel 像素画、逐格填色、角色转绘、统一像素网格、限色、修边、透明游戏素材、从工作簿还原 PNG，或用户明确指定 Pixel Sheet。"
---

# Pixel Sheet · 方格画室

## 确定成品

先看原图或读取第一张工作表。记录角色轮廓、关键饰品、眼神、光源、脚底落点与透明留白。沿用用户指定的构图、比例、尺寸、色数和透明要求。已有游戏帧要固定画布及锚点，避免各帧自动裁切。只有影响成品且无法推断的取舍才向用户提问。

用本目录的 `scripts/pixel-sheet.cjs` 运行本地转换。用实际 Skill 目录替换下文的 `$SKILL_DIR`。使用 Node.js 20 或更高版本，无需 npm 安装。每次选新的输出目录，源文件保持原样。先确认输入文件属于本次任务。

## 选择路径

- **手绘点阵**。从用户参考图或原创设定提取特征，直接设计下面的 JSON 格子。先排轮廓和负形，再画固有色、两到三档明暗、单像素高光及小饰品。复杂形状可在临时 JavaScript 中用局部字符图层叠加。字符对应颜色，连续同色格组成色块。画面要求逐格重绘时，完成这些设计与修整步骤，不能拿自动缩图代替。
- **从生图结果开始**。已有图片直接用原件。只有任务确实需要新图时才调用可用的生图工具。让主体完整入镜，避免文字、水印和背景杂物。为半透明边缘选择合适阈值，统一网格和色数后逐格修整。白底仍然是白色。用户要透明背景时优先取得带透明通道的参考图，或在点阵中明确标出背景与内部空隙。
- **Excel 回读**。用第一张表的单元格纯色填充，一格对应一个像素。A1 是左上角，未填充为透明，纯白为不透明。需要精确还原时不传尺寸和限色参数。忽略文字、公式、嵌入图片和条件格式。保留用户源文件，只交付新像素表。

## 执行

```sh
node "$SKILL_DIR/scripts/pixel-sheet.cjs" --demo --out ./moon-check
node "$SKILL_DIR/scripts/pixel-sheet.cjs" input.png --height 128 --colors 28 --threshold 128 --scale 8 --out ./draft
node "$SKILL_DIR/scripts/pixel-sheet.cjs" draft/grid.json --out ./refined
node "$SKILL_DIR/scripts/pixel-sheet.cjs" edited.xlsx --out ./from-cells
```

只运行适合当前任务的命令。示例 `assets/moon.png` 为 64 × 52、17 色、1,604 格，不应混入用户成品。脚本接受常见非交错 PNG、XLSX 和 JSON。JPG、WebP 需要可执行的 ImageMagick 7，缺少时使用 PNG 输入。

- `--width`、`--height` 各为 1–256。只指定一边可保留原比例。两边同时指定会铺满该尺寸。位图默认最长边不超过 152，默认 32 色。
- `--colors` 为 2–128，透明不计入。精确回读的格子不设此参数可保留原色。显式重采样会使用限色步骤。
- `--threshold` 为 0–255，默认 128。轮廓断裂先降低阈值，杂边过多再提高。输出只保留全透明和全不透明。
- `--scale` 为 2–12 的整数，默认 8。原尺寸 PNG 始终保留。

### 点阵格式

```json
{
  "palette": {"A": "#222146", "B": "#839CFF", "C": "#FFFFFF"},
  "rows": ["..A..", ".ABA.", "ABCBA", ".ABA.", "..A.."]
}
```

句点恒为透明。每行字符数相同，每个非透明字符都要在调色板中定义。修改 `grid.json` 时，移动字符可调整局部像素，修改颜色值会影响使用该符号的全部格子。缩放或修改行列数后同步更新宽高。

## 检查并交付

1. 看原尺寸和整数倍放大图，必要时分别在深浅底检查。优先修复眼睛、指尖、细线断点、漏底、孤立噪点和轮廓不规则台阶。保留有意的星光与高光。
2. 通过修改点阵修正问题并重新导出。若已有干净的像素稿，保持原样。颜色采样不能替代造型判断。
3. 检查脚本的 `verified` 以及宽高、色数和着色格数。脚本按像素回读新生成的 Excel、JSON、PNG 并检查放大图每个色块。若验证失败，排查输入、尺寸和颜色，修复后再交付。
4. 按用户要求提供 `sprite.xlsx`、`sprite.png` 与 `sprite-8x.png`（文件名随倍率变化）。需要继续编辑或程序协作时附上 `grid.json`。说明实际采用的绘制或采样方法。仅在做过的情况下说明手动修整、视觉检查及对比结果。
