const { spawnSync } = require('node:child_process');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { existsSync, readdirSync } = require('node:fs');
const { report } = require('./report.cjs');
const { plan } = require('./公共脚本/batch.cjs');

const [suite = 'pages', ...names] = process.argv.slice(2);
const source = process.env.MXGA_TEST_SOURCE || 'UNPACKED';
const clipboard = process.env.MXGA_CLIPBOARD || 'capture';
if (!['all', 'pages', 'functions', 'flows'].includes(suite) || !['UNPACKED', 'FROM_STORE'].includes(source)
    || !['capture', 'system'].includes(clipboard)) throw new Error('检查巡检类型、扩展来源与剪贴板方式');
const output = resolve(__dirname, '../results', new Date().toISOString().replaceAll(':', '-') + '.jsonl');
const options = { output, names, suite, source, clipboard };
plan(options);
const space = Number(process.env.MXGA_SPACE);
if (process.env.MXGA_SPACE && !Number.isSafeInteger(space)) throw new Error('请填写本轮的数字空间 ID');

function ego(input) {
    const result = spawnSync('ego-browser', ['nodejs'], { input, encoding: 'utf8', stdio: 'pipe' });
    process.stdout.write(result.stdout || '');
    process.stderr.write(result.stderr || '');
    if (result.error) throw result.error;
    if (result.status) throw new Error('Ego Lite 已停止，请保留现场并检查控制权及日志');
    return result.stdout + result.stderr;
}

const target = space || JSON.stringify('MXGA ' + Date.now());
const moduleUrl = pathToFileURL(require.resolve('./公共脚本/batch.cjs')).href;
console.log('日志', output);
function selfTest() {
    const files = readdirSync(__dirname, { recursive: true }).filter(f => f.endsWith('.test.cjs')).map(f => resolve(__dirname, f));
    if (!files.length) throw new Error('缺少离线自检');
    const tests = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...files], { stdio: 'inherit' });
    if (tests.status !== 0) throw new Error('离线自检失败，请检查用例与判定规则');
    return true;
}

if (suite === 'all') options.offline = selfTest();
try {
    const response = ego(`
    const task = await taskSpace(${target});
    console.log("MXGA_SPACE=" + task.spaceId);
    const { run } = await import(${JSON.stringify(moduleUrl)});
    await run(task, ${JSON.stringify(options)});
    `);
    const id = Number(response.match(/MXGA_SPACE=(\d+)/)?.[1]);
    if (!id) throw new Error('缺少空间回执');
    if (!space) ego(`const task = await taskSpace(${id}); await task.finish({ keep: [] });`);
} finally {
    if (existsSync(output) && report(output).issues.length) process.exitCode = 1;
}
