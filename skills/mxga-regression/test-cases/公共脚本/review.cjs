// 脚本完成局部断言后仍要单列的验收范围。AI 可直接复用同批证据。
const review = {
    'Func-0016': '沿上游和回复往返，复核视觉位置与快速切换。仅在可拦截真实动作的环境尝试连续关注。',
    'Func-0022': '结合 Func-0006、0029 的复制结果，在 Typora 核对图片顺序和文章配图位置。',
    'Func-0024': '结合 Func-0007 和视频检查结果，在 Typora 逐段核对位置与播放进度。',
    'Func-0034': '从首页、搜索和回复抽取有无快捷反馈的帖子，与同帖原生菜单比对，止于菜单。',
    'Func-0036': '复用 Func-0035 的讨论串，往返滚动观察闪动、延迟和布局跳动。',
    'Func-0038': '复用 Flow-0003 和 Func-0037，抽查列表、文章回复、语言误标和相邻卡片。'
};
const authorization = {
    'Func-0014': '真实关注与恢复需要获准的测试对象。本次只在受控菜单验证。',
    'Func-0034': '真实反馈会改变推荐，仅在明确授权后提交。'
};

function remaining(planned) {
    const include = items => Object.entries(items).filter(([id]) => planned.includes(id));
    return { review: include(review), authorization: include(authorization) };
}
module.exports = { review, remaining };
