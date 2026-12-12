# RDFZ 高考加油头像生成器

[打开网站](https://services.coderdiao.cn/) · [2026 届](https://services.coderdiao.cn/2026/) · [2025 届](https://services.coderdiao.cn/2025/)

原生 HTML、CSS、ES Modules 与 Canvas。网站可直接在域名根目录静态托管。预览、缩略图和 1024 × 1024 的 PNG、JPEG 导出复用同一个绘制函数。浏览器在本机读取和裁剪图片，切换届别时保留照片、缩放、位置和旋转角度，刷新后清空。圆形预览只改变显示形状。

## 每年更新

维护脚本需要 Node.js 20 或更高版本，无需安装依赖。在仓库根目录操作。以 2027 届为例，先在开发分支运行以下命令。

```sh
node tools/edition.mjs new 2027
python3 -m http.server 8000 --bind 127.0.0.1
```

1. 打开 [草稿预览](http://127.0.0.1:8000/?year=2027)。脚本按当前届创建 `2027/index.html`、`2027/theme.json` 和实际引用的 `cover/` 素材。也可用 `new 2027 2025` 指定来源。已有目录不会被覆盖。
2. 替换 `2027/cover/` 中的占位图，检查画面里的年份。各透明图层须为 **1024 × 1024 的静态 WebP 或 PNG**，全部按最终画布坐标导出。沿用文件名可直接替换。缩略图自动合成，无需单独制作。
3. 编辑 `2027/theme.json` 的署名、联系方式、文案、颜色和款式。新届默认不复制统计 ID。需要统计时单独设置 `analytics`，并核对隐私说明。
4. 在另一终端运行检查。用横图、竖图分别试做一遍，切换款式、关闭图层、旋转、检查圆形裁剪并下载图片。核对旧年份入口和手机长按保存。
5. 确认后运行 `use`，检查 Git 差异并提交。Vercel 项目跟踪 `main`，推送到该分支后检查正式域名。需要切回时执行 `node tools/edition.mjs use 2026` 并重新提交部署。

```sh
node tools/edition.mjs check
node --test tests/studio.test.mjs
node tools/edition.mjs use 2027
```

`check` 检查年份、入口、图层依赖、互斥状态、素材文件头与尺寸。`use` 先验证再切换默认值。`editions.json` 的 `current` 决定首页，`years` 决定菜单，`archive` 指向站外旧版，`drafts` 可通过直链预览。草稿只在菜单中隐藏，若素材需要保密，请留在本机。

## 添加款式与装饰

直接参考 [2026 配置](2026/theme.json) 和 [2025 配置](2025/theme.json)。例如增加一款全幅样式，在 `layers` 中注册素材，再向 `styles` 追加一项。下面展示需要合并的字段。

```json
{
  "layers": {
    "star": { "file": "star.webp", "label": "星星" },
    "message": { "file": "message.webp", "label": "寄语", "on": false }
  },
  "styles": [
    {
      "id": "wishes",
      "name": "星光寄语",
      "photo": [0, 0, 1024, 1024],
      "stack": ["star", "message"],
      "controls": ["star", "message"]
    }
  ]
}
```

| 字段 | 作用 |
| --- | --- |
| `year`、`greeting` | 年份使用四位字符串，文案中的 `{year}` 自动替换 |
| `accent`、`tint` | 主色和浅色背景，用六位十六进制颜色。检查按钮文字与背景对比度 |
| `credits` | `art` 美术、`code` 开发、`contact` 邮箱数组 |
| `styles[].photo` | 照片区域按左、上、宽、高填写，单位为像素。内嵌款沿用 `[88,87,850,850]` |
| `stack` | 从底到顶的叠放顺序，所有图层均位于照片上方 |
| `controls` | 开关列表和顺序，未列出的固定层无法被直接关闭。允许空列表 |
| `on` | 默认显示，写 `false` 则初始隐藏 |
| `exclusive` | 同组只能激活一层，例如左右年份气泡 |
| `requires` | 单层依赖。开启气泡会显示对应人物，隐藏人物时将气泡转交给仍显示的另一人 |
| `alternate` | 例 `{"whenOff":"slogan","file":"closed.webp"}`，关闭标语时换用闭合边框 |

## 目录与维护边界

- `index.html` 和 `studio/studio.css` 管理共享界面。`studio/app.mjs` 管理交互、图像读取、年份切换和导出。
- `studio/model.mjs` 管理图层规则、裁剪边界与配置校验。`studio/render.mjs` 负责合成和点击命中检测。业务逻辑中无写死的年份或款式。
- `YYYY/index.html` 兼容原有宣传链接，跳转到 `/?year=YYYY` 并保留其他查询参数与锚点。早期目录内的旧脚本、素材源文件和打包产物保留作历史参考。无需运行历年构建工具。
- [单元与维护脚本测试](tests/studio.test.mjs) 在临时目录演练下一届的创建、校验、发布和切回，不修改正式配置。
- 通过 HTTP 服务访问，以便加载模块和 JSON。Vercel 使用仓库根目录静态部署。请勿将输出目录指向历史年份中的 `public/`。

## 素材与隐私

原画与开发者按届别在「关于项目」中署名。2026 届原画来自追、猹与 Alan-Liang，2025 届来自追与 Alan-Liang。示例柴犬为 AI 生成的单张可替换头像，位于 `studio/assets/demo.webp`。标题使用 [站酷快乐体](https://github.com/googlefonts/zcool-kuaile) 的本地字形子集，随附 [SIL OFL 1.1](studio/assets/OFL.txt)。更换标题时需补齐新字形。

图片大小上限为 20 MB，宽高均须至少 64 像素。原图及文件名不会作为统计数据发送。2026 届保留 KEEER 的 Umami 访问与生成统计，尊重浏览器的请勿跟踪设置。本项目沿用原有地区使用范围，详见网站隐私说明。
