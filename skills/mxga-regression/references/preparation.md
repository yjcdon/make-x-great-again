# 执行准备

在仓库根目录使用 Node.js 22 和已登录中文 X 的 Ego Lite。AI 执行前读 ego-browser Skill，运行 `ego-browser skill`。使用独立后台任务空间，遇到验证、权限提示或需要人工登录时按 Ego Lite 指引暂停并交接。

## 一次跑完

```sh
node skills/mxga-regression/test-cases/run.cjs all
```

[统一入口](../test-cases/run.cjs)先跑离线自检，再串行访问[页面清单](../test-cases/跨页巡检/pages.cjs)、执行功能脚本和站内往返。每项结果写入同一份 JSONL，结束后在[结果目录](../results/README.md)生成同名 Markdown 报告。脚本遇到断言失败或样本缺失会继续其他独立场景。批次异常中断时可用 report.cjs 读取已落盘的结果和未执行项。

- 个人主页样本要求以样本作者登录。访问通知可能改变已读状态。首页切换后恢复原页签。
- 来源默认 `UNPACKED`（当前工作区的本地扩展）。修改插件源码后先在扩展管理页重载。测商店版时在命令前加 `MXGA_TEST_SOURCE=FROM_STORE`。数量、目录或来源不符会停止。商店版不执行本地源码样本。
- 默认 `capture` 临时截取当前页面复制参数并还原。需要验证 macOS 系统剪贴板时加 `MXGA_CLIPBOARD=system`，此时会覆盖剪贴板。受控样本始终使用内存剪贴板。
- 脚本会请求翻译、滚动、打开原生菜单、打开屏蔽确认框并取消、打开空白发帖框再关闭。外链首请求检查在测试页记录首个文档请求，阻止目标站加载。真实关系变更、提交反馈、发帖均不在命令内。
- 独立运行时脚本创建专用空间，正常完成后自动关闭。AI 同一任务多轮执行时用 `MXGA_SPACE` 指定本轮已创建、由代理控制且首个托管页为测试页的空间号，最后在单独一轮执行 `task.finish({ keep: [] })`。发生控制权变化时遵循 Ego Lite 的暂停规则。

## 选跑

```sh
node skills/mxga-regression/test-cases/run.cjs pages 历史书签 推荐社群
node skills/mxga-regression/test-cases/run.cjs functions Func-0027 Func-0037
node skills/mxga-regression/test-cases/run.cjs flows Flow-0002
```

省略名称或编号时执行整个分组。pages 覆盖逐页巡检，functions 对应索引中带脚本标记的功能，flows 对应两条站内往返。AI 主查的用例从[索引](../test-cases/README.md)直达。

## 判定和 AI 接手

非零退出表示脚本失败、证据缺失、运行中断或自检失败。退出码为零仅表示所选脚本检查通过。脚本不会启动模型。AI 在回归任务中直接读取同批报告，处理异常和列出的体验检查。证据足够的入口无需挨个重走。只测局部时按改动和风险选取，版本全测逐条处理待复核项。把复核结论、样本、未覆盖原因和复测批次写入该批记录，保留原始日志。
