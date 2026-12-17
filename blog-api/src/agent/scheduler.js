// 【阶段⑥】定时任务：只跑便宜的「出选题卡」，绝不自动调研写稿。
// 默认每周一 09:30 出 3 张；CRON_TOPIC 关掉。出的卡进 agent_topics 等人 pick。
const cron = require('node-cron');
const { generateTopicsAsync } = require('./topics');

// 每周一 09:30（本地时区）——周初出题，一周内慢慢选
const DEFAULT_SPEC = '30 9 * * 1';

function log(...args) {
    console.log('[agent-cron]', ...args);
}

function startScheduler() {
    const spec = (process.env.CRON_TOPIC || '').trim();
    if (spec === 'off' || spec === '0') {
        log('定时选题已关闭（CRON_TOPIC=off）');
        return null;
    }
    const schedule = spec || DEFAULT_SPEC;
    if (!cron.validate(schedule)) {
        log('CRON_TOPIC 不合法，跳过定时：', schedule);
        return null;
    }

    const task = cron.schedule(schedule, async () => {
        try {
            const { list, source } = await generateTopicsAsync(3);
            log(`定时出卡 ${list.length} 张（source=${source}）`);
        } catch (e) {
            log('定时出卡失败：', e?.message || e);
        }
    });

    log(`已注册定时选题：${schedule}（出 3 张卡，不写稿）`);
    return task;
}

module.exports = { startScheduler, DEFAULT_SPEC };
