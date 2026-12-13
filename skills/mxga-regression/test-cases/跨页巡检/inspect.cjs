/** 仅从 X 原生卡片取样，扩展全部消失时仍能统计分母。原始标识仅在本次内存中用于比对。 */
function inspect() {
    const all = (root, selector) => [...root.querySelectorAll(selector)];
    const quote = '[data-slot="embedded-tweet-frame"]';
    const viewer = document.querySelector('a[aria-label="个人资料"],a[aria-label="Profile"]')?.pathname.toLowerCase();
    const cards = [];
    let summaries = 0;
    for (const post of all(document, 'main article')) {
        if (post.closest(quote) || post.querySelector(':scope > article')) continue;
        const own = selector => all(post, selector).filter(node => node.closest('article') === post && !node.closest(quote));
        const visible = selector => own(selector).filter(n => n.getClientRects().length && n.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true }));
        const link = own('a[href*="/status/"][data-base-ui-tooltip-trigger]').find(a => /\/status\/\d+$/.test(a.pathname));
        if (post.parentElement.matches('[role=link]') && !link && !own('[data-post-avatar]').length) {
            summaries++;
            continue;
        }
        const path = post.closest('[data-href*="/status/"]')?.dataset.href || link?.pathname;
        const match = path?.match(/^\/(\w+)\/status\/(\d+)$/);
        const body = own('div[dir="auto"].whitespace-pre-wrap.letterforms-chirp')[0];
        const article = Boolean(own('[data-article-part="body"]').length);
        const media = own('video,img[src*="twimg.com/media/"],img[src*="twimg.com/card_img/"]').length;
        const copy = visible('.mxga-card-copy');
        const blocks = visible('.mxga-block');
        const handle = match?.[1].toLowerCase();
        const native = visible('button').filter(b => !b.closest('.mxga-translation') &&
            /^(显示翻译|显示原文|翻译帖子|Translate post|Show translation|Show original)$/i.test(b.innerText.trim()));
        cards.push({
            id: match?.[2], own: viewer && '/' + handle === viewer,
            more: own('button:has(use[href="#icon-more-dots-hor"]),button[aria-label="更多"],button[aria-label="More"]').length > 0,
            content: Boolean(body || media || article), article, lang: body?.lang,
            copies: copy.length, copyLabel: copy[0]?.ariaLabel, inline: !!copy[0]?.matches('.mxga-card-copy-inline'),
            block: blocks.length, target: blocks[0]?.ariaLabel?.toLowerCase() === '屏蔽 @' + handle,
            follow: visible('.mxga-follow').length, counts: visible('.mxga-counts').length,
            feedback: visible('.mxga-feedback').length, translation: visible('.mxga-translate').length,
            native: native.length, metadata: visible('.mxga-article-metadata').length
        });
    }
    return {
        path: location.pathname + location.search, version: document.documentElement.dataset.appVersion,
        loggedIn: !!viewer, cards, summaries, tab: document.querySelector('main [role="tab"][aria-selected="true"]')?.innerText,
        nested: all(document, 'main ' + quote + ' :is(.mxga-card-copy,.mxga-action-row,.mxga-translation)').length,
        links: all(document, 'main a[href^="https://t.co/"]').length,
        tiles: all(document, 'main [data-href*="/status/"]').length,
        error: /出错了|出现错误|重试|Something went wrong|Try again/.test(document.querySelector('main')?.innerText.slice(0,180)),
        ready: document.querySelector('main')?.innerText.trim().length > 10
    };
}

module.exports = { inspect };
