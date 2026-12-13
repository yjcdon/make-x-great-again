# 维护用例

功能从 Func-0041、流程从 Flow-0004 继续递增。编号只在用例标题定义，保留同名锚点。换页面、账号或脚本沿用原号，拆分保留原行为编号，合并保留主号，停用号不再分配。

新页面先在 Ego Lite 观察原生卡片、跳转和页签，再更新[页面清单](../test-cases/跨页巡检/pages.cjs)。同一行为增加参数，只有独立选跑的新行为才另编号。核对脚本、索引、引用和负例测试后保留首轮、复测和未覆盖条件。发布时补齐已验证行为与漏测场景。

## 旧编号与新编号

迁移前的历史记录沿用当时编号。

- `ARTICLE-01` → [Func-0001](../test-cases/文章/Func-0001.md#Func-0001)
- `ARTICLE-02` → [Func-0002](../test-cases/文章/Func-0002.md#Func-0002)
- `ARTICLE-03` → [Func-0003](../test-cases/文章/Func-0003.md#Func-0003)
- `ARTICLE-04` → [Func-0004](../test-cases/文章/Func-0004.md#Func-0004)
- `ARTICLE-05` → [Func-0005](../test-cases/文章/Func-0005.md#Func-0005)
- `ARTICLE-06` → [Func-0006](../test-cases/文章/Func-0006.md#Func-0006)
- `ARTICLE-07` → [Func-0007](../test-cases/文章/Func-0007.md#Func-0007)
- `ARTICLE-08` → [Func-0008](../test-cases/文章/Func-0008.md#Func-0008)
- `ARTICLE-09` → [Func-0009](../test-cases/文章/Func-0009.md#Func-0009)
- `AUTHOR-01` → [Func-0010](../test-cases/作者快捷操作/Func-0010.md#Func-0010)
- `AUTHOR-02` → [Func-0011](../test-cases/作者快捷操作/Func-0011.md#Func-0011)
- `AUTHOR-03` → [Func-0012](../test-cases/作者快捷操作/Func-0012.md#Func-0012)
- `AUTHOR-04` → [Func-0013](../test-cases/作者快捷操作/Func-0013.md#Func-0013)
- `AUTHOR-05` → [Func-0014](../test-cases/作者快捷操作/Func-0014.md#Func-0014)
- `AUTHOR-06` → [Func-0015](../test-cases/作者快捷操作/Func-0015.md#Func-0015)
- `AUTHOR-07` → [Func-0016](../test-cases/作者快捷操作/Func-0016.md#Func-0016)
- `BLOCK-01` → [Func-0017](../test-cases/作者快捷操作/Func-0017.md#Func-0017)
- `LINK-01` → [Func-0018](../test-cases/外链直达/Func-0018.md#Func-0018)
- `LINK-02` → [Func-0019](../test-cases/外链直达/Func-0019.md#Func-0019)
- `LINK-03` → [Func-0020](../test-cases/外链直达/Func-0020.md#Func-0020)
- `LINK-04` → [Func-0021](../test-cases/外链直达/Func-0021.md#Func-0021)
- `MEDIA-01` → [Func-0022](../test-cases/图片与视频/Func-0022.md#Func-0022)
- `MEDIA-02` → [Func-0023](../test-cases/图片与视频/Func-0023.md#Func-0023)
- `MEDIA-03` → [Func-0024](../test-cases/图片与视频/Func-0024.md#Func-0024)
- `COPY-01` → [Func-0025](../test-cases/全文复制/Func-0025.md#Func-0025)
- `COPY-02` → [Func-0026](../test-cases/全文复制/Func-0026.md#Func-0026)
- `COPY-03` → [Func-0027](../test-cases/全文复制/Func-0027.md#Func-0027)
- `COPY-04` → [Func-0028](../test-cases/全文复制/Func-0028.md#Func-0028)
- `COPY-05` → [Func-0029](../test-cases/全文复制/Func-0029.md#Func-0029)
- `COPY-06` → [Func-0030](../test-cases/全文复制/Func-0030.md#Func-0030)
- `COPY-07` → [Func-0031](../test-cases/全文复制/Func-0031.md#Func-0031)
- `COPY-08` → [Func-0032](../test-cases/全文复制/Func-0032.md#Func-0032)
- `COPY-FEEDBACK-01` → [Func-0033](../test-cases/全文复制/Func-0033.md#Func-0033)
- `FEEDBACK-01` → [Func-0034](../test-cases/帖子反馈/Func-0034.md#Func-0034)
- `SCROLL-01` → [Func-0035](../test-cases/滚动加载/Func-0035.md#Func-0035)
- `SCROLL-02` → [Func-0036](../test-cases/滚动加载/Func-0036.md#Func-0036)
- `GROK-01` → [Func-0037](../test-cases/Grok翻译/Func-0037.md#Func-0037)
- `GROK-02` → [Func-0038](../test-cases/Grok翻译/Func-0038.md#Func-0038)

## 验证

在仓库根目录运行以下命令检查回归脚本，不打开浏览器。核对页面名称唯一、单卡缺失可检出、空列表不会被当作有帖通过、批次中断可追踪。纯视频测试只模拟播放器挂载前后的数据。

```sh
node --test --test-concurrency=1 skills/mxga-regression/test-cases/*/*.test.cjs
```
