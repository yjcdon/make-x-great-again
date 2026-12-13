const { open, copyText, MissingSample } = require('./browser.cjs');
const { pages } = require('../跨页巡检/pages.cjs');
const flows = require('../跨页巡检/journeys.cjs');
const fixtures = require('./fixtures.cjs');
const { revisit } = require('../作者快捷操作/revisit.cjs');
const { more } = require('../全文复制/more.cjs');
const cases = {
    ...fixtures,
    ...revisit,
    ...more,
    ...require('../文章/metadata.cjs'),
    ...require('../外链直达/navigation.cjs'),
    ...require('../图片与视频/media.cjs'),
    ...require('../文章/article-markdown.cjs'),
    ...require('../作者快捷操作/author-actions.cjs'),
    ...require('../作者快捷操作/block.cjs'),
    ...require('../外链直达/direct-links.cjs'),
    ...require('../全文复制/post-copy.cjs'),
    ...require('../滚动加载/scroll-loading.cjs'),
    'Func-0037': require('../Grok翻译/reply-translation.cjs')['Func-0037']
};

// 仅记录检查项，避免把正文或剪贴板差异写入日志。控制权变化等非用例错误向上抛出。
function failure(error) {
    if (error.code === 'ERR_ASSERTION') {
        return { status: '失败', reason: error.generatedMessage ? '断言不符' : error.message.split('\n')[0] };
    }
    if (error instanceof MissingSample) return { status: '未验证', reason: error.message };
    if (/timed out|timeout/i.test(error.message)) return { status: '未验证', reason: '等待页面或操作超时' };
    if (/JavaScript evaluation failed|matched .* elements/.test(error.message)) {
        return { status: '未验证', reason: '页面结构与脚本不符' };
    }
    throw error;
}

async function exercise(page, id, { clipboard, source }) {
    let post;
    const samples = [];
    const steps = [];
    const entry = flows[id] ? { flow: id, steps } : { func: id, samples };
    const context = {
        page, source,
        async open(name) {
            samples.push(pages.find(scene => scene.name === name).path);
            post = await open(page, name);
            return post;
        },
        copy: (selector = post) => copyText(page, selector, clipboard)
    };
    try {
        const evidence = flows[id] ? await flows[id](page, steps) : await cases[id](context);
        return { ...entry, status: fixtures[id] ? '受控通过' : '通过', evidence };
    } catch (error) {
        return { ...entry, ...failure(error),
            at: error.stack.split('\n').find(l => l.includes('/test-cases/'))?.split('/test-cases/').at(-1).replace(/\)$/, '') };
    }
}

module.exports = { cases, flows, exercise };
