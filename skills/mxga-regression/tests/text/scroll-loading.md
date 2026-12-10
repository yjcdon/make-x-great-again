# 滚动加载

## SCROLL-01 纯视频回复

在 [OpenAI 讨论串](https://x.com/OpenAI/status/2123191365983248653) 向下滚到 [AthenaProxy 的纯视频回复](https://x.com/AthenaProxy/status/2123489556397789624)，也可使用同类回复。检查 X 已加载 MP4 地址、播放器仍未挂载时的首个快捷操作行。复制与屏蔽应同时出现，复制内容应为该回复的 MP4，播放器挂载后仍只有一个复制按钮。

延迟条件也可用受控回归重复验证：`node --test --test-name-pattern='纯视频' skills/mxga-regression/tests/script/scroll-loading.test.cjs`。

## SCROLL-02 滚动加载体验

- **前提与步骤**　进入普通回复区，连续向下滚到新回复，再向上滚回。出现明显延迟、闪动或布局跳动时记下对应回复。
- **预期结果**　滚动连贯，按钮随对应卡片出现，卡片布局稳定。
- **关联脚本**　`SCROLL-01`
