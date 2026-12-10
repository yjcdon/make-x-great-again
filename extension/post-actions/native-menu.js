(() => {
    'use strict';

    const modules = window.__mxgaBootstrap;
    const menuSelector = '[role="menu"][data-slot="xds-menu-content"][data-open]';
    const confirmationSelector = '[role="dialog"][data-slot="xds-modal-surface"]:has(.bg-btn-destructive)';
    const menuLabels = {
        follow: /^(?:关注|關注|跟隨|Follow)\s+@([\w]+)$/i,
        unfollow: /^(?:取消关注|取消關注|取消跟隨|Unfollow)\s+@([\w]+)$/i,
        block: /^(?:屏蔽|封鎖|Block)\s+@([\w]+)$/i,
        feedback: /^(?:这个帖子没有帮助|对此帖子不感兴趣|對此貼文不感興趣|對此帖子不感興趣|Not interested in this post|This post isn['’]t helpful|Show less often)$/i
    };
    let openingMenu = false;

    function feedbackLabel(text) {
        const label = typeof text === 'string' ? text.replace(/\p{Cf}/gu, '').trim() : '';
        return menuLabels.feedback.test(label) ? label : undefined;
    }

    /** 从卡片所属时间线读取 X 已加载的反馈选项。 */
    modules.readFeedbackLabel = ({ more, id }) => {
        const entryId = 'tweet-' + id;
        let keys;
        for (let fiber = modules.reactFiber(more); fiber; fiber = fiber.return) {
            const value = fiber.memoizedProps?.value;
            if (!keys && value && Object.hasOwn(value, 'feedbackKeys')) {
                if (typeof value.entryId !== 'string'
                    || (value.entryId !== entryId && !value.entryId.endsWith('-' + entryId))
                    || !Array.isArray(value.feedbackKeys) || !value.feedbackKeys.length) return;
                keys = value.feedbackKeys;
            } else if (keys && value instanceof Map && keys.some(key => value.has(key))) {
                const labels = keys.map(key => feedbackLabel(value.get(key)?.prompt)).filter(Boolean);
                return labels.length === 1 ? labels[0] : undefined;
            }
        }
    };

    function visibleMenus() {
        return Array.from(document.querySelectorAll(menuSelector)).filter(menu => menu.getClientRects().length);
    }

    function ownedMenu(trigger) {
        if (trigger.getAttribute('aria-expanded') !== 'true') return;
        const menus = visibleMenus();
        const controls = trigger.getAttribute('aria-controls');
        return menus.find(menu => (controls && controls === menu.id)
            || (trigger.id && trigger.id === menu.getAttribute('aria-labelledby')));
    }

    function waitForDom(check) {
        const ready = check();
        if (ready) return Promise.resolve(ready);
        return new Promise(resolve => {
            const observer = new MutationObserver(() => {
                const value = check();
                if (value) finish(value);
            });
            const timeout = setTimeout(() => finish(null), 1200);
            function finish(value) {
                clearTimeout(timeout);
                observer.disconnect();
                resolve(value);
            }
            observer.observe(document.body, {
                childList: true, subtree: true, characterData: true, attributes: true,
                attributeFilter: ['aria-expanded', 'aria-controls', 'aria-disabled', 'data-disabled', 'data-open', 'hidden']
            });
        });
    }

    function matchingItem(menu, action, handle) {
        const items = Array.from(menu.querySelectorAll('[role="menuitem"]:not([aria-disabled="true"]):not([data-disabled])'))
            .filter(item => {
                if (action === 'feedback') return Boolean(feedbackLabel(item.textContent));
                const match = menuLabels[action].exec(item.textContent.replace(/\p{Cf}/gu, '').trim());
                return match?.[1].toLowerCase() === handle;
            });
        return items.length === 1 ? items[0] : null;
    }

    /** 从当前卡片打开并校验原生菜单，再调用唯一匹配的操作。 */
    modules.invokeNativeMenu = async (post, canAct, action) => {
        const { more, handle } = post;
        if (!canAct() || openingMenu || visibleMenus().length
            || document.querySelector(confirmationSelector + '[data-open]')) return;
        openingMenu = true;
        let menu;
        try {
            more.click();
            const item = await waitForDom(() => {
                if (!canAct()) return true;
                const candidate = ownedMenu(more);
                if (!candidate || (menu && menu !== candidate)) return null;
                menu = candidate;
                if (!menu.classList.contains('mxga-shortcut-menu')) menu.classList.add('mxga-shortcut-menu');
                return matchingItem(menu, action, handle);
            });
            if (item === true || !menu || !canAct() || ownedMenu(more) !== menu) return;
            if (!item) return menu.querySelector('[role="menuitem"]') ? false : undefined;
            item.click();
            await waitForDom(() => ownedMenu(more) !== menu);
            return true;
        } finally {
            if (menu && ownedMenu(more) === menu) {
                menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            }
            menu?.classList.remove('mxga-shortcut-menu');
            openingMenu = false;
        }
    };
})();
