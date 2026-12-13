# MXGA 回归记录

每批原始日志和现场报告保留在本地，发布时在[版本复盘](../../../docs/versions/README.md)记录验证范围和结论。

2026-12-13 的本地记录包括 `2026-12-13-fixes.md`（修复与复测）、`2026-12-13-automation.md`（自动回归与 AI 复核）和 `2026-12-13.md`（页面矩阵）。

## 读取一批结果

[运行命令](../references/preparation.md)生成同名 Markdown 报告和 JSONL 明细。用 [report.cjs](../test-cases/report.cjs) 在本地汇总，不启动浏览器。多份日志分别统计，首次失败和复测均保留。

```sh
node skills/mxga-regression/test-cases/report.cjs skills/mxga-regression/results/2026-12-13T03-40-10.647Z.jsonl
```

首行包含 UTC 时间、版本、来源和本批计划。每个结果占一行。通过、失败、未验证、未执行分别表示断言满足、明确不符、缺前提、计划中缺结果。受控通过仅表示固定样本在本地源码上通过。失败、未验证或未执行会令脚本返回非零状态。待 AI 复核和实际授权范围单列，不计入脚本通过数。

| 字段 | 复核用途 |
| --- | --- |
| offline、review、authorization | 离线自检、待 AI 复核场景和真实操作的授权边界 |
| planned、name、func、flow | 将计划与实际入口、功能和流程编号对齐，核对遗漏 |
| path、landed、samples、steps | 检查起点、实际落地路径、样本及中间交接 |
| metrics.cards、content、copies | 对比完整卡片、有可复制内容的卡片和可见复制按钮数量 |
| author、block、follow、counts | 对比预期有作者操作的卡片、屏蔽、关注和人数字段。详情可能混排其他帖子 |
| translation、native、feedback、metadata | 分别统计补充翻译、原生翻译、快捷反馈和文章信息行 |
| summaries、tiles、links | 通知摘要数、带帖子路径的容器数及残留短链数。短链需核对是否有可用目标地址 |
| initialStatus、scroll.added、scroll.metrics | 首批结论、滚动新增 ID 数及滚动后整批计数。两批可能重叠 |
| failures、gaps、reason、at | 异常位置、前提缺口、功能断言及脚本位置。#1 表示该批第一张完整卡片 |
| version、ms | 首行版本是扩展版本，页面行版本是 X 构建标识。耗时含导航和等待 |

AI 先看计划缺口，再按首屏和滚动分别比较同类入口，优先核对同一对象在不同页面出现的差异。用同一条件复跑异常，结合原生入口、业务预期和脚本断言区分产品故障、加载时机和样本变化。功能结论限于实际执行的步骤。
