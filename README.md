# <img src="extension/icons/mxga-128.png" width="32" height="32" alt=""> Make X Great Again

Make X Great Again（MXGA）是 X（Twitter）网页版的 Chrome 扩展。它默认过滤广告，为时间线和评论区补上 Grok 翻译入口，支持复制帖子全文、将 X 文章复制为 Markdown、直开外链，以及在帖子旁管理关注和屏蔽。

[从 Chrome 应用商店安装](https://chromewebstore.google.com/detail/make-x-great-again/hhnjogcifjdjdpjkhfkbhiechbhecpdl) · [从 GitHub 下载 ZIP](https://github.com/yjcdon/make-x-great-again/releases/tag/v0.7.5) · [更新日志](CHANGELOG.md) · [版本复盘](docs/versions/README.md)

## 安装

新版 X 网页使用 [0.7.5](https://github.com/yjcdon/make-x-great-again/releases/tag/v0.7.5)，旧版 X 网页使用 [0.6.2](https://github.com/yjcdon/make-x-great-again/releases/tag/v0.6.2)。按当前网页版本选择一个安装包，切换时先停用之前的版本。

需要 Chrome 111 或更高版本。在 [Chrome 应用商店](https://chromewebstore.google.com/detail/make-x-great-again/hhnjogcifjdjdpjkhfkbhiechbhecpdl) 点击「添加至 Chrome」，再登录 X 并刷新已打开的页面。

### 手动安装 GitHub 版本

1. 在 [GitHub Release](https://github.com/yjcdon/make-x-great-again/releases/tag/v0.7.5) 的 **Assets** 中下载 `make-x-great-again-v*.zip` 并解压。
2. 打开 `chrome://extensions`，开启「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的文件夹。
4. 登录 `x.com`，刷新已打开的 X 网页。

从源码安装时，在第 3 步选择仓库里的 [`extension/`](extension/) 文件夹。

## 广告过滤

0.7.5 默认过滤新版 X 首页、搜索和讨论串里的推广，收起侧栏的 Premium 订阅卡。普通帖子、引用和导航里的 Premium 入口保留。

推广与普通帖子共用请求。扩展在页面读取时间线前移除推广，减少后续广告图片和视频请求。直接打开搜索或帖子时，X 可能把广告放进首屏 HTML，浏览器可能提前加载其中的图片或视频封面。

## Grok 翻译

在时间线、搜索结果等帖子列表，以及帖子和文章的评论区，优先使用 X 提供的翻译入口。符合语言条件的帖子和回复可以在原位置请求 Grok 译文并切回原文，单独打开一条外语回复也可以使用。界面语言为中文时，扩展补充的翻译入口只用于外语正文。

![Grok 翻译功能图，上方是首页时间线的「显示翻译」，下方是文章评论区的中文译文](docs/screenshots/01-grok-translation.jpg)

## 复制帖子和文章

- **普通帖子。** 点击复制图标，复制当前显示的原文或译文。X 已加载长帖全文时，折叠状态下也能直接复制。完整外链、图片和视频随正文一起复制。
- **X 文章。** 复制为 Markdown，保留标题、段落、列表、引用、代码和链接。封面放在标题后，正文的图片和视频保留在原位置。文章先显示视频缩略图时，复制按钮会等视频地址就绪后再出现。文章标题下还显示原生的发布时间和查看次数。

图片以 Markdown 图片语法复制，视频使用 X 已提供的 MP4 地址。粘贴到 Typora 后可以直接查看图片、播放视频。复制成功后，图标会短暂显示勾。

![复制全文功能图，展示文章作者旁的复制图标、文章封面和标题](docs/screenshots/02-copy-full-content.jpg)

## 直开外链

X 已提供完整网址时，可以直接打开正文、个人简介、相关用户和悬浮资料卡里的外链，跳过 `t.co` 短链。

![直开外链功能图，展示 X 个人主页上的网站链接](docs/screenshots/03-direct-links.jpg)

## 作者信息和关注

在主页、搜索、个人资料、书签、社群和帖子详情等页面，作者名下显示正在关注和关注者人数，可以直接关注或取关。推荐社群、社群探索和社群详情中的帖子都支持作者快捷操作。详情页的上游帖子、回复和「发现更多」推荐帖也支持作者快捷操作。自己的普通帖在 Grok 旁显示复制图标。

![作者信息和关注功能图，展示关注、取关按钮和两种关注人数](docs/screenshots/04-author-actions.jpg)

## 屏蔽与帖子反馈

点击快捷按钮可打开 X 原生屏蔽确认。X 为帖子提供「不感兴趣」等反馈选项时，快捷按钮随帖子显示，点击后执行同帖的原生操作。

![屏蔽与反馈功能图，展示帖子快捷图标和 X 的不感兴趣、屏蔽选项](docs/screenshots/05-post-feedback.jpg)
