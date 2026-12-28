# DKU iOS Club 官网（Hugo 版）

静态站点，用 Hugo 构建，没有主题依赖，模板、样式和脚本都在本目录里。

## 本地预览

需要 Hugo **v0.158 或更新**（开发时用的是 v0.172.4）。macOS 上：

```sh
brew install hugo        # 已装过就 brew upgrade hugo
cd hugo-site
hugo server              # 打开 http://localhost:1313
hugo --gc --minify       # 生成到 public/，整个文件夹即可部署
```

## 内容在哪里改

| 内容 | 位置 |
| --- | --- |
| 首页文案（中英） | `i18n/en.yaml`、`i18n/zh.yaml` |
| Projects / People 卡片 | `data/home.yaml` |
| About、Join Us | `content/about/`、`content/join/`（`index.md` 英文，`index.zh.md` 中文） |
| 活动 / 博客 | `content/events/<活动名>/`：`index.md`、`index.zh.md`、`cover.jpg`、`gallery-*.jpg` |
| 邮箱、微信 | `hugo.toml` 的 `[params]` |

新增活动：复制一个活动文件夹，改 front matter。活动按 `date` 从新到旧排列，活动页按年份分组；填了 `start` 且时间在未来的活动会出现在首页「Upcoming」。只知道日期、不知道具体时间的活动加 `dateOnly: true`。图片放原图即可，构建时会自动生成多尺寸 WebP。

## 结构

- `layouts/home.html`：首页结构。3D 画布固定在内容后面，`.ribbon-tags` 是跟着丝带走的四个标签。
- `assets/js/peel3d.js`：首页 3D 场景（Three.js）。苹果是旋转体网格，果皮削开由着色器按滚动进度控制；丝带是一条贯穿整页的 3D 带子，按滚动位置逐段展开，滚得越快飘得越厉害。几何只在加载和页面高度变化时生成，每帧只改几个 uniform 和绘制范围；停止滚动 3 秒后降到约 30fps，标签页隐藏时不渲染。系统开启「减少动态效果」时不飘动。只在首页加载。
- `assets/js/vendor/three/`：Three.js r187（MIT），本地打包，不依赖 CDN。首页 3D 脚本压缩后约 570KB，gzip 后约 145KB，作为 module 异步加载，不阻塞文字显示。
- `assets/js/site.js`：导航、渐显等通用交互。
- `assets/css/main.css`：全部样式。配色变量在 `:root`。
- `static/fonts/`：Playfair Display（OFL 授权，仅拉丁字符子集，本地托管，不依赖 Google Fonts）。中文使用系统字体。
