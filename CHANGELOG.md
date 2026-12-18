# 更新日志

每个版本的背景、目标、做法与结果见 [版本复盘](docs/versions/README.md)。

## 0.7.5 · 2026-12-18

- 修复详情页「发现更多」里的推荐帖只显示复制按钮的问题。现在可以查看关注人数、关注或取关作者、打开屏蔽确认框。带引用的帖子也能正确操作外层作者。
- 推荐帖沿用列表页的翻译规则。

[下载 0.7.5](https://github.com/yjcdon/make-x-great-again/releases/tag/v0.7.5)

## 0.7.4 · 2026-12-18

- 新版 X 首页、搜索和讨论串默认过滤推广，保留普通帖子、引用和分页加载。收起侧栏的 Premium 订阅卡。
- 页面加载完成后才显示的首屏回复也会过滤推广。

[下载 0.7.4](https://github.com/yjcdon/make-x-great-again/releases/tag/v0.7.4)

## 0.7.3 · 2026-12-13

- 推荐社群里的帖子也能查看作者的关注人数、关注或取关作者、打开屏蔽确认框。
- 帖子和文章就绪后再显示快捷操作，修复刚打开详情时首次点击复制偶尔无响应的问题。
- 文章中的视频先显示缩略图时，等视频地址可用再显示复制按钮，避免复制结果漏掉视频。

[与 0.7.2 比较](https://github.com/yjcdon/make-x-great-again/compare/v0.7.2...v0.7.3) · [下载 0.7.3](https://github.com/yjcdon/make-x-great-again/releases/tag/v0.7.3)

## 0.7.2 · 2026-12-10

- 纯视频回复使用 X 已加载的 MP4 数据，在播放器挂载前也能显示复制按钮。
- 打开回复详情时，讨论串上游的帖子也显示作者信息和快捷操作。
- 中文界面下，「bro我也受用了」「你是老人了」等被 X 标成日语的中文短回复跳过扩展翻译入口。
- 原生菜单开始收起后，可以继续使用另一张卡片的快捷按钮。

[与 0.7.1 比较](https://github.com/yjcdon/make-x-great-again/compare/v0.7.1...v0.7.2) · [下载 0.7.2](https://github.com/yjcdon/make-x-great-again/releases/tag/v0.7.2)

## 0.7.1 · 2026-12-10

- 「不感兴趣」等快捷反馈随支持该操作的帖子显示，点击后调用同一条帖子的原生菜单。
- 中文界面下扩展根据正文判断翻译语言，为需要翻译的外语回复补充入口，包括单独打开的短回复。
- 打开或关闭发帖弹窗时，背景帖保留作者信息、快捷操作和当前的原文或译文。

[与 0.7.0 比较](https://github.com/yjcdon/make-x-great-again/compare/v0.7.0...v0.7.1) · [下载 0.7.1](https://github.com/yjcdon/make-x-great-again/releases/tag/v0.7.1)

## 0.7.0 · 2026-12-10

- 适配新版 X 网页的帖子、回复和文章，继续提供复制正文与媒体、外链直达和作者快捷操作。
- X 文章按正文结构复制为 Markdown，保留原文格式。标题下显示与原帖一致的发布时间和浏览量。
- 沿用 X 已提供的翻译入口。在时间线和回复中，扩展也可按需请求 Grok 译文。
- 屏蔽继续使用 X 的原生确认。帖子的反馈快捷入口在原生三点菜单显示过对应选项后出现。

[与 0.6.1 比较](https://github.com/yjcdon/make-x-great-again/compare/v0.6.1...v0.7.0) · [下载 0.7.0](https://github.com/yjcdon/make-x-great-again/releases/tag/v0.7.0)

## 0.6.1 · 2026-11-27

- 安装包采用红色 X、白色 M、G、A 图标，与 Chrome 应用商店和 GitHub 首页的图标一致。

[与 0.6 比较](https://github.com/yjcdon/make-x-great-again/compare/v0.6...v0.6.1) · [下载 0.6.1](https://github.com/yjcdon/make-x-great-again/releases/tag/v0.6.1)

## 0.6 · 2026-11-26

### 复制帖子与文章

- 普通帖子增加复制图标，复制当前显示的原文或 Grok 译文。X 已加载对应版本全文时，折叠长帖无需点「查看更多」即可复制。
- 正文外链补全为完整网址。附带外链预览的帖子会复制预览的目标网址，正文已含该网址时保留正文中的链接。
- 文章复制为 Markdown，保留标题、段落、列表、引用、代码和链接。封面放在标题后，正文图片和视频保留在原位置。
- 帖子的多张图片按原顺序复制，图片保留原有描述，默认使用 `picture`。视频使用 X 已加载的 MP4 地址，粘贴到 Typora 后可在文档中播放。
- 复制成功后，图标变为勾，约一秒后恢复。

### 快捷操作

- 关注、取关、关注人数和屏蔽扩展到帖子详情的主帖、个人主页、书签和帖子活动的「引用」等页面。
- 主帖详情把 `@账号` 放在名字后面，快捷操作紧接在作者下方。自己的普通帖只显示复制图标，位置在 Grok 旁。
- 有「不感兴趣」等原生反馈菜单项的帖子会显示对应快捷入口。

### 外链

- 统一处理帖子正文、个人简介、相关用户和悬浮资料卡里的 `t.co` 短链接。X 已提供完整网址时，点击可直接打开目标网站。
- 外链按帧处理，滚动时只检查新增内容。复制直接使用 X 已加载的链接和媒体地址。

### 验证

- 在 macOS Chrome 实测普通视频帖、折叠图文帖、外链预览、三图帖和两篇文章。
- 在 Typora 验证多图顺序，以及同一篇文章内三段视频可以在原位置点击播放。

[与 0.5.1 比较](https://github.com/yjcdon/make-x-great-again/compare/v0.5.1...v0.6) · [下载 0.6](https://github.com/yjcdon/make-x-great-again/releases/tag/v0.6)

此前版本见 [GitHub Releases](https://github.com/yjcdon/make-x-great-again/releases)。
