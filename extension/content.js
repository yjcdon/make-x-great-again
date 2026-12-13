(() => {
    'use strict';

    const modules = window.__mxgaBootstrap;
    delete window.__mxgaBootstrap;

    const { primarySelector, postSelector, quoteSelector, readPostIdentity } = modules.dom;
    const links = modules.directLinks;
    const extensionUiSelector = '.mxga-action-row, .mxga-article-metadata, .mxga-card-copy-inline, .mxga-translation';
    const pendingPosts = new Set();
    const waitingPosts = new WeakSet();
    const frameBudget = 4;
    const beforePaintBudget = 1.5;
    let actions;
    let translation;
    let primary;
    let frame = 0;
    let beforePaintWork = 0;
    let pageChanged = true;
    let xContext;

    function scheduleFrame() {
        if (!frame && document.body) frame = requestAnimationFrame(refresh);
    }

    function queuePost(post) {
        pendingPosts.add(post);
        scheduleFrame();
    }

    /** 文章正文独立于外层卡片加载。接管前的正文可能被整体替换。 */
    function hydrated(post) {
        if (!modules.reactFiber(post)) return false;
        const body = modules.dom.ownElement(post, modules.dom.articleBodySelector);
        return !body || Boolean(modules.reactFiber(body));
    }

    /** X 分批接管服务端卡片。同一张卡片只保留一个定时检查，被替换的节点由观察器重新发现。 */
    function postReady(post) {
        if (hydrated(post)) return true;
        if (waitingPosts.has(post)) return false;
        waitingPosts.add(post);
        const deadline = performance.now() + 15_000;
        function check() {
            const connected = primary.contains(post);
            const ready = connected && hydrated(post);
            if (connected && !ready && performance.now() < deadline) {
                setTimeout(check, 150);
                return;
            }
            waitingPosts.delete(post);
            if (ready) queuePost(post);
        }
        setTimeout(check, 150);
        return false;
    }

    /** 等到具体帖子可交互再挂载按钮，避免第一次点击被 X 的页面初始化拦截。 */
    function refreshPosts(deadline) {
        for (const post of pendingPosts) {
            if (performance.now() >= deadline) break;
            pendingPosts.delete(post);
            if (!primary.contains(post) || !post.matches(postSelector) || post.closest(quoteSelector)) {
                actions.removePost(post);
                translation.remove(post);
                continue;
            }
            if (!postReady(post)) continue;
            const id = readPostIdentity(post)?.id;
            const data = id ? modules.readPostData(id) : undefined;
            links.rememberPostLinks(data);
            const main = actions.refreshPost(post, data);
            translation.refresh(post, id, data, xContext);
            if (main) modules.refreshArticleMetadata(post);
        }
    }

    /** 合并 DOM 更新并分帧处理卡片。路由或账号变化时重新检查当前时间线。 */
    function refresh() {
        const deadline = performance.now() + Math.max(0, frameBudget - beforePaintWork);
        beforePaintWork = 0;
        if (pageChanged) {
            primary = document.querySelector(primarySelector) ?? document;
            xContext = modules.readXContext(primary);
            actions.updatePage(primary);
            for (const post of primary.querySelectorAll(postSelector)) pendingPosts.add(post);
            pageChanged = false;
        }

        if (xContext) refreshPosts(deadline);
        if (xContext) links.refresh(deadline);
        frame = 0;
        if (xContext && (pendingPosts.size || links.hasPendingWork())) scheduleFrame();
    }

    function queuePage() {
        pageChanged = true;
        scheduleFrame();
    }

    function noteAttributeChange({ target, attributeName }) {
        if (target.localName === 'a') links.queueLink(target);
        if (attributeName === 'data-href' || attributeName === 'tabindex') {
            for (const post of target.querySelectorAll(':scope > article, :scope > article > article')) pendingPosts.add(post);
        }
        const post = target.closest(postSelector);
        if (post) pendingPosts.add(post);
    }

    function noteChildChanges({ target, addedNodes, removedNodes }) {
        const post = target.closest(postSelector);
        for (const node of [...addedNodes, ...removedNodes]) {
            if (node.nodeType !== Node.ELEMENT_NODE || node.matches(extensionUiSelector)) continue;
            if (node.matches(primarySelector) || node.querySelector(primarySelector)) pageChanged = true;
            if (node.localName === 'article') pendingPosts.add(node);
            for (const nested of node.querySelectorAll('article')) pendingPosts.add(nested);
            if (post) pendingPosts.add(post);
        }
        for (const node of addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE && !node.matches(extensionUiSelector)) links.queueRoot(node);
        }
        if (removedNodes.length) links.retryUnresolved();
    }

    /** 新版服务端先输出 HTML，等 React 接管页面后再挂载插件。 */
    function waitForHydration(deadline) {
        if (xContext) return;
        queuePage();
        if (performance.now() < deadline) setTimeout(() => waitForHydration(deadline), 150);
    }

    function start() {
        new MutationObserver(records => {
            for (const record of records) {
                const { target } = record;
                if (target.nodeType !== Node.ELEMENT_NODE || target.closest(extensionUiSelector)) continue;
                if (record.type === 'attributes') noteAttributeChange(record);
                else noteChildChanges(record);
            }
            if (pageChanged || (xContext && (pendingPosts.size || links.hasPendingWork()))) scheduleFrame();
            if (xContext && !pageChanged && pendingPosts.size && beforePaintWork < beforePaintBudget && actions.isCurrentPage()) {
                const start = performance.now();
                refreshPosts(start + beforePaintBudget - beforePaintWork);
                beforePaintWork += performance.now() - start;
            }
        }).observe(document.body, {
            childList: true, subtree: true, attributes: true,
            attributeFilter: ['href', 'title', 'data-href', 'tabindex', 'lang', 'data-expanded-url']
        });

        window.navigation?.addEventListener('navigatesuccess', () => {
            links.queueUnresolved();
            queuePage();
        });
        waitForHydration(performance.now() + 15_000);
    }

    function initialize() {
        if (!document.documentElement?.hasAttribute('data-app-version')) return;
        actions = modules.createPostActions(queuePost);
        translation = modules.createNativeTranslation(actions);
        modules.observeXRequests(queuePage);
        window.addEventListener('click', links.openLink, true);
        window.addEventListener('auxclick', links.openLink, true);
        if (document.body) start();
        else document.addEventListener('DOMContentLoaded', start, { once: true });
    }

    if (document.documentElement?.hasAttribute('data-app-version')) initialize();
    else document.addEventListener('DOMContentLoaded', initialize, { once: true });
})();
