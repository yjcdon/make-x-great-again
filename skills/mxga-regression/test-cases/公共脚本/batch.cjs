const { appendFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { pages } = require('../跨页巡检/pages.cjs');
const { visit } = require('../跨页巡检/patrol.cjs');

const { review, remaining } = require('./review.cjs');
const fixtures = require('./fixtures.cjs');
const { cases, flows, exercise } = require('./functions.cjs');

async function extension(page, source) {
    await page.goto('chrome://extensions/');
    await page.waitForFunction(() => !!document.querySelector('extensions-manager')?.shadowRoot
        ?.querySelector('extensions-item-list')?.shadowRoot?.querySelector('extensions-item'));
    const active = await page.evaluate(() => [...document.querySelector('extensions-manager').shadowRoot
        .querySelector('extensions-item-list').shadowRoot.querySelectorAll('extensions-item')]
        .map(i => i.data).filter(i => i.name === 'Make X Great Again' && i.state === 'ENABLED')
        .map(i => ({ version: i.version, source: i.location, path: i.path })));
    const [one] = active;
    if (active.length !== 1 || one.source !== source ||
        (source === 'UNPACKED' && one.path !== resolve(__dirname, '../../../../extension'))) {
        throw new Error('请检查启用的 MXGA 数量、来源及工作区路径');
    }
    return { version: one.version, source: one.source };
}

function plan({ names, suite }) {
    const groups = { pages: pages.map(p => p.name), functions: Object.keys(cases).sort(), flows: Object.keys(flows) };
    const all = suite === 'all' ? Object.values(groups).flat() : groups[suite];
    if (!all || (suite === 'all' && names.length)) throw new Error('全量执行请使用 all，选跑请指定分组');
    if (!names.length) return all;
    for (const name of names) {
        if (!all.includes(name)) throw new Error('未知场景或未自动化的编号 ' + name);
    }
    return [...new Set(names)];
}

async function checkPage(page, name) {
    const scene = pages.find(s => s.name === name);
    let result;
    try {
        result = await visit(page, scene);
    } catch (error) {
        if (!/timeout|timed out/i.test(error.message)) throw error;
        result = { status: '未验证', gaps: ['页面或操作超时'] };
    }
    return { flow: 'Flow-0001', func: scene.kind === 'surface' ? 'Func-0040' : 'Func-0039',
        name, path: scene.path, ...result };
}

/** 受控样本在单独空白页运行，避免替换真实站点的执行环境。 */
async function check(task, page, name, options) {
    if (fixtures[name]) {
        const blank = await task.newPage();
        try {
            return await exercise(blank, name, options);
        } finally {
            await blank.close();
        }
    }
    return cases[name] || flows[name] ? exercise(page, name, options) : checkPage(page, name);
}

/** 逐项落盘。中断时清单仍能指出尚未执行的场景。 */
async function run(task, options) {
    const [page] = await task.pages();
    if (page?.openedBy !== 'agent') throw new Error('请使用本轮独立测试页');
    const { output, source, suite, clipboard } = options;
    const planned = plan(options);
    const build = await extension(page, source);
    const manual = suite === 'all' ? Object.keys(review) : [];
    const header = { started: new Date(), ...build, suite, clipboard, planned, offline: options.offline,
        ...remaining([...planned, ...manual]) };
    writeFileSync(output, JSON.stringify(header) + '\n', { flag: 'wx' });
    const totals = {};
    for (const name of planned) {
        const start = Date.now();
        const result = await check(task, page, name, options);
        const row = { ...result, ms: Date.now() - start };
        appendFileSync(output, JSON.stringify(row) + '\n');
        totals[result.status] = (totals[result.status] || 0) + 1;
        console.log(name, result.status, result.reason || '');
    }
    console.log(output, totals);
}
module.exports = { run, plan };
