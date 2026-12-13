const { activate } = require('../公共脚本/browser.cjs');
const assert = require('node:assert/strict');

module.exports = {
    async 'Func-0017'({ page, open }) {
        const post = await open('正文外链');
        const button = post + ' .mxga-block:not([hidden])';
        assert.equal(await page.evaluate(s => document.querySelector(s)?.ariaLabel, button), '屏蔽 @karpathy');
        await activate(page, button);
        const dialog = '[role=dialog][data-open]:has(.bg-btn-destructive)';
        await page.waitForSelector(dialog, { timeout: 4000 });
        try {
            assert.ok(await page.evaluate(s => /@karpathy\b/i.test(document.querySelector(s).innerText), dialog),
                '确认框应列出目标作者');
        } finally {
            await page.keyboard.press('Escape');
        }
        await page.waitForSelector(dialog, { state: 'hidden' });
        await page.waitForFunction(s => !!document.querySelector(s + ':not([aria-disabled=true])')?.offsetWidth, button);
        assert.ok(await page.evaluate(() => !document.querySelector('[role=menu][data-open]')), '菜单应已关闭');
    }
};
