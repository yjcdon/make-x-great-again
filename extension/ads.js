(() => {
    'use strict';

    const modules = window.__mxgaBootstrap;
    const timeline = /\/(?:Home(?:Latest)?Timeline(?:Query)?|TweetDetail|SearchByRawQuery|UserTweets(?:AndReplies)?|ListLatestTweetsTimeline|CommunityTweetsTimeline|exploreSidebarQuery)$/;
    const parse = JSON.parse;
    let readingInitialData = true;

    /** 推广属于当前展示位置，同一帖子的普通展示、引用和单独打开不受影响。 */
    function promoted(entry) {
        return entry.entry_id?.startsWith('promoted-')
            || Boolean((entry.content ?? entry.item)?.itemContent?.promotedMetadata);
    }

    /** 讨论串可以把广告和普通回复放进一组。只删除广告以及由此变空的组。 */
    function keepEntry(entry) {
        if (promoted(entry)) return false;
        const items = entry.content?.items;
        if (!Array.isArray(items) || !items.length) return true;
        entry.content.items = items.filter(item => !promoted(item));
        return entry.content.items.length > 0;
    }

    /** 沿时间线容器找到展示指令，到达指令后不再遍历正文、引用和媒体。 */
    function filterTimeline(node) {
        if (!node || typeof node !== 'object') return;
        if (!Array.isArray(node.instructions)) {
            for (const child of Object.values(node)) filterTimeline(child);
            return;
        }
        node.instructions = node.instructions.filter(instruction => {
            if (instruction.entry && !keepEntry(instruction.entry)) return false;
            if (Array.isArray(instruction.entries)) instruction.entries = instruction.entries.filter(keepEntry);
            if (Array.isArray(instruction.moduleItems)) instruction.moduleItems = instruction.moduleItems.filter(keepEntry);
            return true;
        });
    }

    function hasAds(text) {
        return /"promotedMetadata"\s*:|"entry_id"\s*:\s*"promoted-/.test(text);
    }

    function restoreParser() {
        // 其他扩展也可能接管解析器。只还原自己的函数，仍被引用时直接透传。
        readingInitialData = false;
        if (JSON.parse === parseInitialData) JSON.parse = parse;
    }

    /** 首屏随 HTML 下发。只在 X 启动时处理首份时间线，解码完立即恢复原解析器。 */
    function parseInitialData(text, reviver) {
        const value = parse(text, reviver);
        if (!readingInitialData || typeof text !== 'string' || !text.startsWith('{"data":') || !text.includes('"instructions"')) return value;
        restoreParser();
        if (hasAds(text)) filterTimeline(value?.data);
        return value;
    }

    JSON.parse = parseInitialData;
    // X 有时在 load 之后才解码首屏。没有内嵌时间线时，按页面接管的等待窗口退出。
    window.addEventListener('load', () => {
        if (readingInitialData) setTimeout(restoreParser, 15_000);
    }, { once: true });

    /** 首页、站内跳转和翻页共用原来的请求，在 Relay 读取数据前移除广告。 */
    modules.filterTimelineResponse = async response => {
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return response;
        try {
            const text = await response.clone().text();
            if (!hasAds(text)) return response;
            const payload = parse(text);
            filterTimeline(payload.data);
            const filtered = new Response(JSON.stringify(payload), response);
            Object.defineProperty(filtered, 'url', { value: response.url });
            return filtered;
        } catch {
            return response;
        }
    };

    modules.isTimelineRequest = path => timeline.test(path);
})();
