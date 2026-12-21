// 【脚本】站主白名单冒烟测试：验证 is_owner 标记 + 非站主发文被 403 + 站主发文正常。
// 用法：node scripts/test-owner.mjs（需服务已在 3000 端口运行）
const BASE = 'http://127.0.0.1:3000/api';
let failures = 0;

function check(name, ok, extra = '') {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  -- ' + extra : ''}`);
    if (!ok) failures++;
}

async function api(path, { method = 'GET', token, data } = {}) {
    const res = await fetch(BASE + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: data ? JSON.stringify(data) : undefined,
    });
    const body = await res.json().catch(() => ({}));
    return { status: res.status, body };
}

async function main() {
    // 1. 站主登录（测试号 user2026 在 OWNER_USERNAMES 白名单里）
    const ownerLogin = await api('/auth/login', { method: 'POST', data: { username: 'user2026', password: 'pass12345' } });
    check('站主登录 200', ownerLogin.status === 200, `status=${ownerLogin.status}`);
    check('站主 is_owner=true', ownerLogin.body.is_owner === true, JSON.stringify(ownerLogin.body.is_owner));
    const ownerToken = ownerLogin.body.token;
    if (!ownerToken) { console.log('站主登录失败，无法继续'); return; }

    // 2. 临时游客账号（存在就登录，不存在就注册）
    const reg = await api('/auth/register', { method: 'POST', data: { username: 'demo_owner_test', password: 'test1234' } });
    const demoLogin = await api('/auth/login', { method: 'POST', data: { username: 'demo_owner_test', password: 'test1234' } });
    check('游客登录 200', demoLogin.status === 200, `status=${demoLogin.status}`);
    check('游客 is_owner=false', demoLogin.body.is_owner === false, JSON.stringify(demoLogin.body.is_owner));
    const demoTok = demoLogin.body.token;

    // 3. /auth/me 双端 is_owner
    const ownerMe = await api('/auth/me', { token: ownerToken });
    const demoMe = await api('/auth/me', { token: demoTok });
    check('站主 /me is_owner=true', ownerMe.body.is_owner === true);
    check('游客 /me is_owner=false', demoMe.body.is_owner === false);

    // 4. 游客发文 → 403
    const demoPost = await api('/posts', { method: 'POST', token: demoTok, data: { title: 'demo owner test', content: 'should be rejected', tags: [] } });
    check('游客发文被 403', demoPost.status === 403, `status=${demoPost.status} msg=${demoPost.body.message}`);

    // 5. 游客发 TIL → 403
    const demoTil = await api('/til', { method: 'POST', token: demoTok, data: { title: 'demo til', content: 'x', tags: [] } });
    check('游客发 TIL 被 403', demoTil.status === 403, `status=${demoTil.status}`);

    // 6. 站主发文 → 201，随后删除清理
    const ownerPost = await api('/posts', { method: 'POST', token: ownerToken, data: { title: 'owner whitelist test', content: 'temporary post for whitelist test', tags: [] } });
    check('站主发文 201', ownerPost.status === 201, `status=${ownerPost.status} id=${ownerPost.body.id}`);
    if (ownerPost.body.id) {
        const del = await api(`/posts/${ownerPost.body.id}`, { method: 'DELETE', token: ownerToken });
        check('站主删文 200', del.status === 200, `status=${del.status}`);
    }

    // 7. 游客删他人文章（不存在也走 ownerOnly）→ 403
    const delByDemo = await api('/posts/1', { method: 'DELETE', token: demoTok });
    check('游客删文被 403', delByDemo.status === 403, `status=${delByDemo.status}`);

    console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILED`);
    process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
