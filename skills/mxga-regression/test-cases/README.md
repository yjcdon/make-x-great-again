# 测试用例索引

[一条命令执行](../references/preparation.md)后读取报告。受控脚本检查固定样本。标有 AI 复核的场景由 AI 直接按步骤观察，保留已完成的脚本证据。

## 跨页流程

- [Flow-0001 逐页巡检](跨页巡检/flows.md#Flow-0001)
  - 在[页面清单](跨页巡检/pages.cjs)中按名称选择入口，按页面类型选择检查项
    - [Func-0039 帖子卡片的快捷操作与归属](跨页巡检/checks.md#Func-0039)
    - [Func-0040 无帖入口与媒体网格](跨页巡检/checks.md#Func-0040)
- [Flow-0002 搜索进入详情再返回](跨页巡检/flows.md#Flow-0002)
  - 搜索定位折叠长帖 → 进入同帖详情 → 返回原搜索卡片
- [Flow-0003 短回复翻译与发帖弹窗](跨页巡检/flows.md#Flow-0003)
  - 翻译短回复 → 打开空白弹窗 → 关闭后切回原文

[执行准备](../references/preparation.md) · [样本](../references/samples.md) · [历次记录](../results/README.md)

## 文章

- [Func-0001 文章的标题复制为 Markdown 一级标题](文章/Func-0001.md#Func-0001) · 脚本
- [Func-0002 文章的正文链接复制为具名 Markdown 链接](文章/Func-0002.md#Func-0002) · 脚本
- [Func-0003 文章小标题保留相对层级和顺序](文章/Func-0003.md#Func-0003) · 脚本
- [Func-0004 文章相邻段落之间保留 Markdown 空行](文章/Func-0004.md#Func-0004) · 脚本
- [Func-0005 文章列表按原顺序复制](文章/Func-0005.md#Func-0005) · 脚本
- [Func-0006 文章的封面和正文图保留在原位置](文章/Func-0006.md#Func-0006) · 脚本
- [Func-0007 文章视频在原段落位置复制为 MP4](文章/Func-0007.md#Func-0007) · 脚本
- [Func-0008 文章结构](文章/Func-0008.md#Func-0008) · 脚本 · 受控
- [Func-0009 文章时间和查看次数](文章/Func-0009.md#Func-0009) · 脚本

## 作者快捷操作

- [Func-0010 他人主页的复制和屏蔽按钮同排](作者快捷操作/Func-0010.md#Func-0010) · 脚本
- [Func-0011 自己主页的复制按钮位于 Grok 旁](作者快捷操作/Func-0011.md#Func-0011) · 脚本
- [Func-0012 关注状态与 X 原生菜单一致](作者快捷操作/Func-0012.md#Func-0012) · 脚本
- [Func-0013 取关状态与 X 原生菜单一致](作者快捷操作/Func-0013.md#Func-0013) · 脚本
- [Func-0014 切换并恢复关注关系](作者快捷操作/Func-0014.md#Func-0014) · 脚本 · 受控
- [Func-0015 作者人数](作者快捷操作/Func-0015.md#Func-0015) · 脚本
- [Func-0016 切页后的卡片](作者快捷操作/Func-0016.md#Func-0016) · 脚本 · 另有 AI 复核
- [Func-0017 屏蔽确认框显示目标账号且取消后原帖可见](作者快捷操作/Func-0017.md#Func-0017) · 脚本

## 外链直达

- [Func-0018 帖子中的外链指向完整网址](外链直达/Func-0018.md#Func-0018) · 脚本
- [Func-0019 动态悬浮卡中的简介链接指向展开地址](外链直达/Func-0019.md#Func-0019) · 脚本
- [Func-0020 外链首次请求](外链直达/Func-0020.md#Func-0020) · 脚本
- [Func-0021 只有短链](外链直达/Func-0021.md#Func-0021) · 脚本 · 受控

## 图片与视频

- [Func-0022 Typora 图片展示](图片与视频/Func-0022.md#Func-0022) · AI 复核
- [Func-0023 作者自填图片描述](图片与视频/Func-0023.md#Func-0023) · 脚本 · 受控
- [Func-0024 视频播放](图片与视频/Func-0024.md#Func-0024) · 脚本 · 另有 AI 复核

## 全文复制

- [Func-0025 帖子复制完整外部网址](全文复制/Func-0025.md#Func-0025) · 脚本
- [Func-0026 原文和译文均补入预览卡网址](全文复制/Func-0026.md#Func-0026) · 脚本
- [Func-0027 搜索卡片折叠时复制原文全文](全文复制/Func-0027.md#Func-0027) · 脚本
- [Func-0028 搜索卡片折叠时复制译文全文](全文复制/Func-0028.md#Func-0028) · 脚本
- [Func-0029 三图帖按页面顺序复制 Markdown 图片](全文复制/Func-0029.md#Func-0029) · 脚本
- [Func-0030 引用帖的复制范围只包含主帖正文](全文复制/Func-0030.md#Func-0030) · 脚本
- [Func-0031 自己的折叠图文帖](全文复制/Func-0031.md#Func-0031) · 脚本
- [Func-0032 正文与预览卡同址](全文复制/Func-0032.md#Func-0032) · 脚本 · 受控
- [Func-0033 复制按钮位置与反馈](全文复制/Func-0033.md#Func-0033) · 脚本

## 帖子反馈

- [Func-0034 反馈入口](帖子反馈/Func-0034.md#Func-0034) · AI 复核

## 滚动加载

- [Func-0035 滚动加载的新回复各显示一个复制按钮和正确的屏蔽目标](滚动加载/Func-0035.md#Func-0035) · 脚本
- [Func-0036 滚动加载体验](滚动加载/Func-0036.md#Func-0036) · AI 复核

## Grok 翻译

- [Func-0037 Grok 回复能翻译、复制译文并切回原文](Grok翻译/Func-0037.md#Func-0037) · 脚本
- [Func-0038 翻译入口与切换](Grok翻译/Func-0038.md#Func-0038) · AI 复核

## 脚本对应的扩展源码

| 功能脚本 | 相关扩展源码 |
| --- | --- |
| [帖子复制](全文复制/post-copy.cjs) | [copy.js](../../../extension/copy.js)、[direct-links.js](../../../extension/direct-links.js) |
| [文章 Markdown](文章/article-markdown.cjs) | [article-markdown.js](../../../extension/articles/article-markdown.js)、[copy.js](../../../extension/copy.js) |
| [外链](外链直达/direct-links.cjs) | [direct-links.js](../../../extension/direct-links.js) |
| [作者操作](作者快捷操作/author-actions.cjs) | [post-card-actions.js](../../../extension/post-actions/post-card-actions.js)、[native-menu.js](../../../extension/post-actions/native-menu.js) |
| [屏蔽确认和取消](作者快捷操作/block.cjs) | [native-menu.js](../../../extension/post-actions/native-menu.js) |
| [Grok 回复翻译](Grok翻译/reply-translation.cjs) | [native-translation.js](../../../extension/native-translation.js)、[copy.js](../../../extension/copy.js) |
| [滚动加载](滚动加载/scroll-loading.cjs) | [content.js](../../../extension/content.js)、[post-card-actions.js](../../../extension/post-actions/post-card-actions.js) |
