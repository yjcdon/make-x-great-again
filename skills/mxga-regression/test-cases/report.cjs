const { readFileSync, writeFileSync } = require('node:fs');
const { basename, resolve } = require('node:path');

function notes(stage) {
    const totals = new Map();
    for (const issue of [...stage.failures || [], ...stage.gaps || []]) {
        const message = issue.replace(/^#\d+ /, '');
        totals.set(message, (totals.get(message) || 0) + 1);
    }
    return [...totals].map(([message, count]) => count > 1 ? message + ' × ' + count : message).join('，');
}

/** 从原始结果重新核对清单，保留首屏、滚动、受控与未执行的区别。 */
function summarize(batch) {
    const [header, ...rows] = batch.trim().split('\n').map(line => JSON.parse(line));
    const pending = new Set(header.planned);
    if (!pending.size || pending.size !== header.planned.length) throw new Error('计划为空或重复');
    const counts = { 通过: 0, 受控通过: 0, 失败: 0, 未验证: 0 };
    const issues = [];
    for (const row of rows) {
        const key = row.name || row.flow || row.func;
        if (!pending.delete(key) || !Object.hasOwn(counts, row.status)) throw new Error('结果与批次清单不符 ' + key);
        const reason = [row.reason, notes(row), row.scroll && notes(row.scroll) && '滚动后 ' + notes(row.scroll)]
            .filter(Boolean).join('。');
        const ok = ['通过', '受控通过'].includes(row.status);
        if (ok && (reason || row.scroll && row.scroll.status !== '通过')) throw new Error('结论与异常记录冲突 ' + key);
        counts[row.status]++;
        if (!ok) issues.push([key, row.status, reason].join('  '));
    }
    for (const key of pending) issues.push(key + '  未执行');
    const scroll = rows.filter(r => r.scroll);
    return { started: header.started, version: header.version, source: header.source,
        planned: header.planned.length, ...counts, 未执行: pending.size,
        滚动入口: scroll.length, 出现新帖的入口: scroll.filter(r => r.scroll.added).length, issues };
}

function caseLinks() {
    const index = readFileSync(resolve(__dirname, 'README.md'), 'utf8');
    return new Map([...index.matchAll(/\[((?:Func|Flow)-\d+) ([^\]]+)\]\(([^)]+)\)/g)]
        .map(([, id, title, target]) => [id, '[' + id + ' ' + title + '](../test-cases/' + target + ')']));
}

/** 各组按同一份批次计划统计，缺项和受控检查分别列出。 */
function breakdown(header, rows) {
    const key = r => r.name || r.flow || r.func;
    const groups = new Map();
    for (const id of header.planned) {
        const group = id.startsWith('Func-') ? '功能脚本' : id.startsWith('Flow-') ? '跨页往返' : '页面入口';
        if (!groups.has(group)) groups.set(group, []);
        groups.get(group).push(rows.find(row => key(row) === id)?.status || '未执行');
    }
    const lines = ['', '| 范围 | 计划 | 网页通过 | 受控通过 | 失败 | 未验证 | 未执行 |',
        '| --- | ---: | ---: | ---: | ---: | ---: | ---: |'];
    for (const [name, statuses] of groups) {
        const counts = ['通过', '受控通过', '失败', '未验证', '未执行'].map(s => statuses.filter(v => v === s).length);
        lines.push('| ' + [name, statuses.length, ...counts].join(' | ') + ' |');
    }
    return lines;
}

function markdown(file, batch, summary) {
    const [header, ...rows] = batch.trim().split('\n').map(line => JSON.parse(line));
    const { review = [], authorization = [] } = header;
    const links = caseLinks();
    const lines = ['# MXGA 自动检查', '',
        `[${header.started}](${basename(file)}) · ${header.source === 'UNPACKED' ? '工作区' : '商店'} ${header.version}`,
        '', summary.issues.length ? '本批有异常或缺口，请先看下方明细。' : '本批脚本断言通过。',
        ...breakdown(header, rows)];
    if (rows.some(row => row.name)) {
        lines.push('', `${summary.滚动入口} 个入口检查了滚动，${summary.出现新帖的入口} 个观察到新帖。无帖入口仅核对页面类型。`);
    }
    if (header.offline) lines.push('', '离线自检通过。');
    if (header.clipboard === 'capture' && rows.some(row => row.func && !row.name)) lines.push('', '复制检查使用页面内截取，系统剪贴板未纳入验证。');
    if (summary.issues.length) lines.push('', '## 异常与缺口', '', ...summary.issues.map(issue => '- ' + issue));
    for (const [heading, items] of [['待 AI 复核', review], ['真实操作的授权边界', authorization]]) {
        if (!items.length) continue;
        lines.push('', '## ' + heading, '', ...items.map(([id, task]) => '- ' + (links.get(id) || id) + '　' + task));
    }
    const controlled = rows.filter(r => r.status === '受控通过').map(r => r.func);
    if (controlled.length) lines.push('', '仅使用本地源码和受控样本的项目包括 ' + controlled.join('、') + '。');
    lines.push('', '[用例索引](../test-cases/README.md) · [证据说明](README.md)', '');
    return lines.join('\n');
}

function report(file) {
    const batch = readFileSync(file, 'utf8');
    const summary = summarize(batch);
    const path = file.replace(/\.jsonl$/, '.md');
    if (path === file) throw new Error('报告需使用 JSONL 输入');
    writeFileSync(path, markdown(file, batch, summary));
    console.log('报告', path, summary);
    return summary;
}

if (require.main === module) {
    const files = process.argv.slice(2);
    if (!files.length) throw new Error('请指定一个或多个批次日志');
    for (const file of files) {
        const summary = summarize(readFileSync(file, 'utf8'));
        console.log(file, summary);
        if (summary.issues.length) process.exitCode = 1;
    }
}
module.exports = { summarize, report, markdown };
