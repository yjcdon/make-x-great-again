(() => {
    'use strict';

    const modules = window.__mxgaBootstrap;
    const { textSelector, ownElement, readPostIdentity } = modules.dom;
    const nativeToggleSelector = ':is(div, span):has(> span > svg[data-icon="icon-logo-grok"]):has(> button)';
    const chineseCharacters = /[这们没个为对过让给仅还从该觉你您咱吗嗎哪啥嘛呢吧啊呀]/u;
    const chineseSentenceEnding = /也\p{Script=Han}{1,6}了[\p{Punctuation}\s]*$/u;
    const controls = new WeakMap();

    function languageCode(language) {
        const code = language?.trim().toLowerCase().split(/[-_]/)[0];
        if (!code || code === 'und' || code === 'zxx') return;
        return ['cmn', 'yue', 'wuu', 'nan', 'hak', 'lzh', 'zho'].includes(code) ? 'zh' : code;
    }

    /** 过滤链接、提及和标签后，用正文识别被 X 标成其他语言的中文。 */
    function looksChinese(text, source) {
        if (/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(text)) return false;
        if (source === 'ja' && !chineseCharacters.test(text) && !chineseSentenceEnding.test(text)) return false;
        const han = text.match(/\p{Script=Han}/gu)?.length ?? 0;
        return han >= 3 && han * 2 > (text.match(/\p{Letter}/gu)?.length ?? 0);
    }

    /** 沿用原生入口，给页面未提供翻译的外语列表帖和回复补一个入口。 */
    function canAddControl(post, body, data, language, canTranslate) {
        if (!body || !canTranslate(post) || ownElement(post, nativeToggleSelector)) return false;
        const source = languageCode(body.lang) ?? languageCode(data?.language);
        const target = languageCode(language);
        if (!source || !target || source === target) return false;

        const text = body.textContent.replace(/https?:\/\/\S+|[@#][\p{Letter}\p{Number}_]+/gu, '');
        if (!/\p{Letter}/u.test(text) || (target === 'zh' && looksChinese(text, source))) return false;
        // X 可能省略短回复的原生入口，用户仍可按需请求 Grok 译文。
        return data?.translatable !== false || Boolean(data.parentId);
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

        const state = { id, body, row, language, text, button };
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
            const eligible = id && context?.viewerScreenName && canAddControl(post, body, data, language, canTranslate);
            const previous = controls.get(post);
            if (previous && (!eligible || previous.body !== body || previous.id !== id || previous.language !== language
                || !previous.row.isConnected)) remove(post);
            if (eligible && !controls.has(post)) addControl(post, id, body, language);
        },
        remove
    });
})();
