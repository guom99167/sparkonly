// 测试两步匹配逻辑

// 模拟 CSV 表头
const testHeaders = [
    '交易卡号',      // 索引 0 - 本方卡号
    '交易账号',      // 索引 1 - 本方账号
    '交易时间',      // 索引 2
    '交易金额',      // 索引 3
    '交易余额',      // 索引 4
    '收付标志',      // 索引 5
    '交易对手账卡号', // 索引 6 - 对手账卡号
    '对手户名',      // 索引 7
    '摘要说明'       // 索引 8
];

// 测试数据行
const testRow = {
    '交易卡号': '6222021234567890123',
    '交易账号': '1234567890',
    '交易时间': '2025/10/14 16:05:31',
    '交易金额': '1000.00',
    '交易余额': '5000.00',
    '收付标志': '收入',
    '交易对手账卡号': '6222029876543210987',
    '对手户名': '张三',
    '摘要说明': '转账'
};

// 第一步：表头匹配测试
function testHeaderMatching() {
    console.log('=== 第一步：表头匹配测试 ===\n');

    const fieldConfigs = {
        cardNo: {
            priorities: ['交易卡号', '本方卡号', '卡号'],
            exclude: ['对手', '对方', 'counterparty', 'opponent']
        },
        accountNo: {
            priorities: ['交易账号', '本方账号', '账号'],
            exclude: ['对手', '对方', 'counterparty', 'opponent']
        },
        transTime: {
            priorities: ['交易时间', '交易日期', '时间'],
            exclude: []
        },
        counterpartyAccount: {
            priorities: ['交易对手账卡号', '对手账卡号', '对方账号'],
            exclude: ['本方']
        },
        counterpartyName: {
            priorities: ['对手户名', '对方户名', '交易对方'],
            exclude: ['本方']
        }
    };

    const mapping = {};
    const lowerHeaders = testHeaders.map(h => h?.toLowerCase().trim() || '');

    for (const [fieldName, config] of Object.entries(fieldConfigs)) {
        const matchedIndex = findMatchingColumn(testHeaders, lowerHeaders, config.priorities, config.exclude);
        if (matchedIndex !== null) {
            mapping[fieldName] = matchedIndex;
            console.log(`✅ ${fieldName} -> "${testHeaders[matchedIndex]}" (索引: ${matchedIndex})`);
        } else {
            console.log(`❌ ${fieldName}: 未匹配`);
        }
    }

    return mapping;
}

function findMatchingColumn(headers, lowerHeaders, priorities, excludePatterns) {
    for (const keyword of priorities) {
        const keywordLower = keyword.toLowerCase();
        for (let i = 0; i < lowerHeaders.length; i++) {
            const headerText = lowerHeaders[i];
            if (headerText.includes(keywordLower)) {
                const isExcluded = excludePatterns.some(pattern =>
                    headerText.includes(pattern.toLowerCase())
                );
                if (!isExcluded) {
                    return i;
                }
            }
        }
    }
    return null;
}

// 第二步：数据同步测试
function testDataSync(mapping) {
    console.log('\n=== 第二步：数据同步测试 ===\n');

    const result = {};
    for (const [field, columnIndex] of Object.entries(mapping)) {
        const headerName = testHeaders[columnIndex];
        const value = testRow[headerName];
        result[field] = value;
        console.log(`${field} (列 ${columnIndex} "${headerName}"): ${value}`);
    }

    return result;
}

// 验证测试
function verifyResult(result) {
    console.log('\n=== 验证结果 ===\n');

    let passed = true;

    // 验证本方卡号是否正确
    if (result.cardNo === '6222021234567890123') {
        console.log('✅ 本方卡号正确');
    } else {
        console.log('❌ 本方卡号错误:', result.cardNo);
        passed = false;
    }

    // 验证对手账卡号是否正确
    if (result.counterpartyAccount === '6222029876543210987') {
        console.log('✅ 对手账卡号正确');
    } else {
        console.log('❌ 对手账卡号错误:', result.counterpartyAccount);
        passed = false;
    }

    // 验证对手户名是否正确
    if (result.counterpartyName === '张三') {
        console.log('✅ 对手户名正确');
    } else {
        console.log('❌ 对手户名错误:', result.counterpartyName);
        passed = false;
    }

    // 验证交易时间是否正确
    if (result.transTime === '2025/10/14 16:05:31') {
        console.log('✅ 交易时间正确');
    } else {
        console.log('❌ 交易时间错误:', result.transTime);
        passed = false;
    }

    console.log('\n' + (passed ? '🎉 所有测试通过！' : '⚠️ 有测试未通过'));
    return passed;
}

// 运行测试
const mapping = testHeaderMatching();
const result = testDataSync(mapping);
verifyResult(result);
