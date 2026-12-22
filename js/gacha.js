// 明日方舟寻访模拟 - 抽卡核心（修正版）
// 概率：6★ 2% / 5★ 8% / 4★ 50% / 3★ 40%
// 保底：连续 50 抽无 6★ 后，下一抽概率 4%，此后每抽 +2%，直到 100%
// 前 10 抽内必定出现至少 1 名 5★ 以上干员（每期一次）
// 限定寻访：6★ UP 占 70%（每个 35%），有 5 倍权值，累计 300 抽额外赠送限定干员

window.pityCounts = window.pityCounts || {};
window.contractCounts = window.contractCounts || {};
window.sparkGranted = window.sparkGranted || {};

function getPoolById(id) {
    for (var i = 0; i < window.pools_json.pools.length; i++) {
        if (window.pools_json.pools[i].id == id) return window.pools_json.pools[i];
    }
    return null;
}

function currentPool() {
    return getPoolById(window.pool_id);
}

function pityKey(pool) {
    return pool.is_limit ? pool.id : 'standard';
}

function getPity(pool) {
    return window.pityCounts[pityKey(pool)] || 0;
}

function setPity(pool, v) {
    window.pityCounts[pityKey(pool)] = Math.max(0, v);
}

function weightedPick(ids, weights) {
    var total = 0, i;
    for (i = 0; i < weights.length; i++) total += weights[i];
    if (total <= 0) return ids[Math.floor(Math.random() * ids.length)];
    var r = Math.random() * total, acc = 0;
    for (i = 0; i < ids.length; i++) {
        acc += weights[i];
        if (r < acc) return ids[i];
    }
    return ids[ids.length - 1];
}

function pickFromStar(pool, star) {
    var rule = pool.rules[star] || {};
    var content = pool.content[star] || [];
    var rateUp = rule.rate_up || [];
    if (rateUp.length > 0) {
        var sumUp = 0, i;
        for (i = 0; i < rateUp.length; i++) sumUp += rateUp[i].rate;
        if (Math.random() < sumUp) {
            var r = Math.random() * sumUp, acc = 0;
            for (i = 0; i < rateUp.length; i++) {
                acc += rateUp[i].rate;
                if (r < acc) return rateUp[i].char_id;
            }
            return rateUp[rateUp.length - 1].char_id;
        }
    }
    // 普通池内干员（排除 UP 干员）
    var excluded = {};
    for (var j = 0; j < rateUp.length; j++) excluded[rateUp[j].char_id] = true;
    var avail = [], weights = [];
    for (var k = 0; k < content.length; k++) {
        var cid = content[k];
        if (excluded[cid]) continue;
        var w = 1;
        if (rule.weight_up) {
            for (var m = 0; m < rule.weight_up.length; m++) {
                if (rule.weight_up[m].char_id == cid) { w = rule.weight_up[m].weight || 1; break; }
            }
        }
        avail.push(cid);
        weights.push(w);
    }
    if (avail.length === 0) return content[Math.floor(Math.random() * content.length)];
    return weightedPick(avail, weights);
}

function gacha() {
    var pool = currentPool();
    if (!pool) return null;
    window.gacha_times += 1;
    window.real_gacha_times += 1;

    var n = getPity(pool);
    // 6★ 当前概率（连续 50 抽未出 6★ 后，下一抽 4%，之后每抽 +2%）
    var p6 = 0.02;
    // 连续 50 抽未出 6★ 后：第 51 抽 4%，之后每抽 +2%，第 99 抽 100%
    if (n >= 50) p6 = (n - 48) * 0.02;
    if (p6 > 1) p6 = 1;

    var isGuarantee10 = (window.real_gacha_times == 10 && window.six_num == 0 && window.five_num == 0);
    var star;
    if (isGuarantee10) {
        // 本次必定 5★ 或 6★；6★ 在 5★ 以上的条件概率按当前 6★ 概率折算
        var p6Among5Plus = p6 / (p6 + 0.08);
        if (p6Among5Plus > 1) p6Among5Plus = 1;
        star = (Math.random() < p6Among5Plus) ? 'six' : 'five';
    } else {
        var r = Math.random();
        var p5 = (1 - p6) * (0.08 / 0.98);
        var p4 = (1 - p6) * (0.50 / 0.98);
        if (r < p6) star = 'six';
        else if (r < p6 + p5) star = 'five';
        else if (r < p6 + p5 + p4) star = 'four';
        else star = 'three';
    }

    if (star === 'six') {
        setPity(pool, 0);
        window.last_six_star = 0;
        window.six_num += 1;
    } else {
        setPity(pool, n + 1);
        window.last_six_star = n + 1;
        if (star === 'five') window.five_num += 1;
        else if (star === 'four') window.four_num += 1;
        else window.three_num += 1;
    }

    // 限定寻访：寻访数据契约 + 300 抽赠送限定干员
    if (pool.is_limit) {
        var c = (window.contractCounts[pool.id] || 0) + 1;
        window.contractCounts[pool.id] = c;
        if (c >= 300 && !window.sparkGranted[pool.id] && pool.limited_char && pool.limited_char.length > 0) {
            window.sparkGranted[pool.id] = {
                char_id: pool.limited_char[0],
                at: c
            };
            window.lastSparkGrant = window.sparkGranted[pool.id];
        }
    }

    return pickFromStar(pool, star);
}

function gachaOnce() {
    var char_id = gacha();
    var char_obj = window.chars_json.characters[char_id];
    var gacha_result = [char_obj];
    window.last_gacha_result = gacha_result;
    window.gacha_results.push(gacha_result);
    return gacha_result;
}

function gachaTenTimes() {
    var char_arr = [];
    for (var i = 0; i < 10; i++) char_arr.push(gacha());
    var gacha_result = [];
    for (var j = 0; j < char_arr.length; j++) {
        gacha_result.push(window.chars_json.characters[char_arr[j]]);
    }
    window.last_gacha_result = gacha_result;
    window.gacha_results.push(gacha_result);
    return gacha_result;
}

function getRandom(min, max) {
    return parseInt(Math.random() * (max - min + 1) + min);
}
