# 第三方组件与字体许可声明（Third-Party Notices）

「新岁来信 · New Year Letter」的项目代码与原创文案采用 [MIT License](LICENSE)。
项目将以下开源组件与开源字体打包/内嵌在单文件 HTML 中，以便离线运行。感谢所有原作者的开放分享。

---

## 1. Three.js（3D 渲染引擎）
- 用途：粒子剧场、3D 宣纸与信笺、灯光、烟花与朱门场景渲染（打包进单文件 HTML 的 bundle 中）。
- 项目地址：https://github.com/mrdoob/three.js
- 许可证：MIT License
- 许可全文：见 [`licenses/Three-MIT.txt`](licenses/Three-MIT.txt)

```
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

---

## 2. mp4-muxer（MP4 容器封装）
- 用途：浏览器内导出视频时，将 WebCodecs 编码得到的 H.264 视频轨与 AAC 音频轨纯前端封装为 `.mp4` 文件（打包进单文件 HTML 中）。
- 项目地址：https://github.com/Vanilagy/mp4-muxer
- 许可证：MIT License
- 许可全文：见 [`licenses/Mp4-Muxer-MIT.txt`](licenses/Mp4-Muxer-MIT.txt)

```
MIT License

Copyright (c) 2023 Vanilagy

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

---

## 3. 内嵌开源字体（均为 SIL Open Font License 1.1）

内嵌字体均已做字符子集化并转换为 WOFF2 Web Font 格式，直接内嵌于 HTML 供浏览器渲染使用，**不作为可安装的桌面字体文件单独分发**。
OFL 1.1 全文见 [`licenses/OFL-1.1.txt`](licenses/OFL-1.1.txt)。

### 3.1 霞鹜文楷 LXGW WenKai（信笺正文、落款、印章与界面书法字）
- 项目地址：https://github.com/lxgw/LxgwWenKai
- 上游字型基础：Klee（FONTDASU / fontworks-fonts）
- 子集说明：依据霞鹜文楷 OFL 文件中的 `[ADDITIONAL PERMISSION]`，仅为网页字体交付（web font delivery）制作的 WOFF2 子集可保留 `'LXGW'` 字体名，且不作为可安装桌面字体单独分发。
- 原始版权与许可：

```
Copyright 2021-2026 LXGW (https://github.com/lxgw/LxgwWenKai), with Reserved Font Name '霞鹜', '霞鶩', '落霞孤鹜', '落霞孤鶩' and 'LXGW'. [ADDITIONAL PERMISSION] The Reserved Font Names '霞鹜', '霞鶩', '落霞孤鹜', '落霞孤鶩' and 'LXGW' may continue to be used in Modified Versions recompiled from the Original Version, without modifications to the font source code; or in Modified Versions subsetted or converted to other formats (e.g., WOFF/WOFF2) solely for web font delivery, provided such Modified Versions are not made available as installable desktop fonts (e.g., on mainstream platforms like Google Fonts, or third-party non-commercial platforms recognized by the author @lxgw; other web font platforms please contact the author @lxgw for confirmation).
Copyright 2020 The Klee Project Authors (https://github.com/fontworks-fonts/Klee)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
```

### 3.2 Noto Serif SC（思源宋体简体中文版，题名小笺标题与粗宋字）
- 项目地址：https://github.com/notofonts/noto-cjk
- 子集说明：仅做字符子集化与格式封装用于本软件内嵌显示，未作为独立字体品牌发行。
- 原始版权与许可：

```
Copyright 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'
This Font Software is licensed under the SIL Open Font License, Version 1.1.
```

### 3.3 Great Vibes（英文手写花体字 `Happy New Year` 等）
- 项目地址：https://github.com/googlefonts/great-vibes
- 字体作者：TypeSETit / Robert Leuschke
- 原始版权与许可：

```
Copyright 2010 The Great Vibes Pro Project Authors (https://github.com/googlefonts/great-vibes), with Reserved Font Name "Great Vibes".
This Font Software is licensed under the SIL Open Font License, Version 1.1.
```

---

---

## 4. 配乐与音效说明

配乐与音效（启封火漆、弦乐/民乐音色氛围铺底、钟声、烟花绽放声、笔尖划过宣纸的沙沙声等）全部由项目代码通过 Web Audio API **数学合成**（离线渲染音轨母带时通过 `OfflineAudioContext` 精确合成），不引用任何外部录音或第三方音频素材。网页内点击「开启声音」与浏览器内一键导出的 MP4 音轨，使用的都是同一条内嵌预合成配乐母带（导出时经 AAC 编码）。
