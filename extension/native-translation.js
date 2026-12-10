(() => {
    'use strict';

    const modules = window.__mxgaBootstrap;
    const { textSelector, ownElement, readPostIdentity } = modules.dom;
    const nativeToggleSelector = ':is(div, span):has(> span > svg[data-icon="icon-logo-grok"]):has(> button)';
    const controls = new WeakMap();

    function languageCode(language) {
        return language?.toLowerCase().split(/[-_]/)[0];
    }

    function setTranslated(state, translated) {
        state.body.toggleAttribute('data-mxga-original-hidden', translated);
        state.text.hidden = !translated;
        state.button.textContent = translated ? '显示原文' : '显示翻译';
        state.button.setAttribute('aria-expanded', String(translated));
    }

    /** 插入帖子内的翻译开关，保留原文和其原生链接节点。 */
    function addControl(post, id, body, language) {
        const row = document.createElement('div');
        row.className = 'mxga-translation';
        const button = document.createElement('button');
        button.className = 'mxga-translate';
        button.type = 'button';
        button.textContent = '显示翻译';
        button.setAttribute('aria-expanded', 'false');
        const text = document.createElement('div');
        text.className = 'mxga-translated-text';
        text.lang = language;
        text.dir = 'auto';
        text.hidden = true;
        row.append(button, text);
        body.before(row);

        const state = { id, body, row, text, button };
        controls.set(post, state);
        button.addEventListener('click', async event => {
            event.preventDefault();
            event.stopPropagation();
            if (!event.isTrusted || button.disabled) return;
            if (text.textContent) {
                setTranslated(state, text.hidden);
                return;
            }

            const data = modules.readPostData(id);
            button.disabled = true;
            button.textContent = '翻译中';
            try {
                const cached = data?.translatedLanguage === language && data.translation;
                const value = cached ? modules.directLinks.expandCopyLinks(cached, data.translationUrls)
                    : await modules.translatePost(id, language);
                if (!row.isConnected || readPostIdentity(post)?.id !== id) return;
                text.textContent = value;
                setTranslated(state, true);
            } catch {
                button.textContent = '重试翻译';
            } finally {
                button.disabled = false;
            }
        });
    }

    function remove(post) {
        const state = controls.get(post);
        if (!state) return;
        state.body.removeAttribute('data-mxga-original-hidden');
        state.row.remove();
        controls.delete(post);
    }

    /** 新版已有原生翻译时沿用 X 的入口，其余可翻译的列表帖和回复补一个开关。 */
    modules.createNativeTranslation = ({ canTranslate }) => ({
        refresh(post, id, data, context) {
            const body = ownElement(post, textSelector);
            const language = context?.language ?? document.documentElement.lang;
            const source = languageCode(data?.language);
            const eligible = id && body && context?.viewerScreenName && canTranslate(post)
                && source && source !== 'und' && source !== 'zxx' && source !== languageCode(language)
                && data.translatable !== false && !ownElement(post, nativeToggleSelector);
            const previous = controls.get(post);
            if (previous && (!eligible || previous.body !== body || previous.id !== id || !previous.row.isConnected)) remove(post);
            if (eligible && !controls.has(post)) addControl(post, id, body, language);
        },
        remove
    });
})();
