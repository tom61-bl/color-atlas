> **Part of the [Visual Atlas](https://github.com/tom61-bl/visual-atlas) 18-Volume Interactive Visual Aesthetics Flagship** ([Open Portal](https://tom61-bl.github.io/visual-atlas/) · [Issue 00 Manifesto](https://tom61-bl.github.io/visual-atlas/manifesto/))

# 色彩志 · Color Atlas

[![Live Demo](https://img.shields.io/badge/Live%20Demo-打开即玩-c83e2b?style=for-the-badge)](https://tom61-bl.github.io/color-atlas/)
[![Visual Atlas](https://img.shields.io/badge/Visual%20Atlas-Issue%2002%20of%2018-141416?style=for-the-badge)](https://github.com/tom61-bl/visual-atlas)
[![Code License: MIT](https://img.shields.io/badge/Code-MIT-1d6f5a?style=for-the-badge)](./LICENSE)
[![Content License: CC BY-SA 4.0](https://img.shields.io/badge/Content-CC%20BY--SA%204.0-545550?style=for-the-badge)](./LICENSE-CONTENT)

**中文** | **English**

> 同样设成 `HSL L = 50%`，为什么蓝底白字清清楚楚，黄底白字直接瞎眼？为什么色卡看着高级，铺上产品就变土？打开即玩的互动色彩实验室，用精确色度学和真实载体把配色讲透。
>
> *Why does `HSL L = 50%` make blue legible with white text while yellow completely fails contrast? An interactive colorimetry magazine with exact sRGB ⇄ OKLCH math, live 60-30-10 carrier previews, and zero-build 60fps sliders.*

---

## 10 秒实录 / Demo Preview

<!-- Replace with recorded 10s 60fps GIF/WebM of OKLCH toggle + 配色一键上墙 -->
> **[GIF / WebM Showcase Slot]** `docs/demo-oklch-wall.gif`
> 建议录制节奏：0–4s 点击「一键切到 OKLCH 拉平感知亮度」与「去色验真」→ 4–8s 拖动 OKLCH 色轮联动海报、咖啡杯、App UI 实时变色 → 8–10s 打开「截图分享卡模式」。

**在线体验 / Live Demo:** https://tom61-bl.github.io/color-atlas/

---

## 核心交互实验 / Interactive Labs

1. **OKLCH vs HSL 感知亮度翻车现场 (Perceptual Lightness Crash Lab)**
   - 并排展示明黄、翠绿、正红、紫罗兰、钴蓝在 `HSL L = 50%` 下的真实 CIE `L*` 断层与 WCAG 2.1 / APCA-W3 Lc 对比度崩坏。
   - **一键切到 OKLCH 拉平感知亮度** + **去色验真**灰度视图 + 连续 `L` / `C` 滑块，底层由 [`js/color-math.js`](./js/color-math.js) 执行精确 `sRGB (IEC 61966-2-1) ⇄ Linear sRGB ⇄ OKLab (Björn Ottosson) ⇄ OKLCH` 运算与恒定明度色域二分裁剪。
2. **配色一键上墙 (Live 60-30-10 Carrier Preview + Share Card)**
   - OKLCH 色轮与 5 种和谐规则（互补、邻近、三角、分裂互补、四角）及 16 种中国传统色实时联动三大真实载体：**① 艺术展海报**、**② 精品咖啡杯包装**、**③ 移动 App 界面**。
   - 支持一键轮换 `60/30/10` 面积角色、切换深浅底色、实时 WCAG/APCA 对比度校验、一键复制 CSS 变量与**截图分享卡模式**。
3. **60fps 顺滑架构 (Zero-Build 60fps Architecture)**
   - 所有滑块与色轮拖拽均经 `requestAnimationFrame` 合批写入 CSS 自定义属性，移动端 `390px` 零横向溢出，完整适配 `prefers-reduced-motion`。

---

## Visual Atlas 五部曲 / The 5-Part Series

| 刊号 | 书名 / Title | 核心主题 | 在线阅读 / Live |
| :--- | :--- | :--- | :--- |
| **00** | 美的宣言 · Manifesto of Beauty | 古今中西美学坐标与「无用之用」 | [在线阅读](https://tom61-bl.github.io/visual-atlas/manifesto/) |
| **01** | 字体志 · Type Atlas | 字形解剖放大镜、违和感喜剧与排版节奏 | [在线阅读](https://tom61-bl.github.io/font-magazine-v1/) |
| **02** | **色彩志 · Color Atlas（本期）** | **OKLCH 感知亮度、60-30-10 上墙、传统色与名画** | **[在线阅读](https://tom61-bl.github.io/color-atlas/)** |
| **03** | 光影志 · Light & Shadow | 本影半影、平方反比衰减与一盏台灯布光 | [在线阅读](https://tom61-bl.github.io/light-shadow/) |
| **04** | 品牌美学解构 · Brand Anatomy | G2 连续超椭圆蓝图 X 光与像素眼盲测 | [在线阅读](https://tom61-bl.github.io/brand-aesthetics-deconstruction/) |

---

## 本地运行与数学验证 / Local Dev & Verification

纯静态零依赖，任意 HTTP 服务即可打开：

```bash
python -m http.server 8000
# 打开 http://localhost:8000
```

运行语法检查与 OKLCH 色度学自检：

```bash
node --check js/color-math.js
node --check js/app.js
node -e "const cm=require('./js/color-math.js'); console.log(cm.oklchToRgb(0.54, 0.16, 95), cm.inspectColor(245, 224, 15));"
```

---

## GitHub 仓库元数据参考 / Repository Metadata & Topics

| 字段 | 建议配置 |
| :--- | :--- |
| **Description** | Interactive colorimetry magazine: OKLCH vs HSL perceptual lightness lab, live 60-30-10 poster/coffee/UI preview & traditional Chinese colors. |
| **Homepage** | `https://tom61-bl.github.io/color-atlas/` |
| **Topics** | `color-theory`, `oklch`, `color-science`, `wcag`, `apca`, `interactive-learning`, `design-system`, `chinese-colors`, `vanilla-js`, `visual-atlas`, `css-custom-properties`, `aesthetics` |

---

## 双重许可 / Dual License

- **代码（HTML / CSS / JS）**：采用 [MIT License](./LICENSE)。
- **文章文本与原创矢量示意图（`images/geometric-blocks.svg`、`images/palace-colors.svg`）**：采用 **CC BY-SA 4.0**（署名-相同方式共享 4.0 国际）。
- **历史名画对照图**：梵高《星月夜》、莫奈《睡莲》、维米尔《戴珍珠耳环的少女》、王希孟《千里江山图》原作均已进入公有领域（Public Domain），页面已注明非美术馆官方扫描件。
