const fs = require('fs');
const Papa = require('papaparse');

// 模拟 CSVParser 的关键部分
const bankMap = {
    icbc: {
        transTime: '交易时间',
        amount: '交易金额',
        balance: '交易余额',
        opponent: '对手户名',
        note: '摘要说明',
        type: '收付标志'
    },
    general: {
        transTime: '时间',
        amount: '金额',
        balance: '余额',
        opponent: '对方',
        note: '摘要',
        type: '类型'
    }
};

function buildIndexMap(headers, fieldMap) {
    console.log('\n=== buildIndexMap ===');
    console.log('输入表头:', headers.slice(0, 6));
    console.log('输入 fieldMap:', fieldMap);

    const indexMap = {};
    for (const [stdKey, fileKeyword] of Object.entries(fieldMap)) {
        if (!fileKeyword) continue;

        const keywordLower = fileKeyword.toString().toLowerCase().trim();
        let matchedIndex = -1;
        let matchType = '';

        // 1. 完全匹配
        matchedIndex = headers.findIndex(h => {
            if (!h) return false;
            return h.trim().toLowerCase() === keywordLower;
        });
        matchType = '完全匹配';

        // 2. 前缀匹配
        if (matchedIndex < 0) {
            matchedIndex = headers.findIndex(h => {
                if (!h) return false;
                const headerLower = h.trim().toLowerCase();
                return headerLower.startsWith(keywordLower);
            });
            matchType = '前缀匹配';
        }

        // 3. 后缀匹配
        if (matchedIndex < 0) {
            matchedIndex = headers.findIndex(h => {
                if (!h) return false;
                const headerLower = h.trim().toLowerCase();
                return headerLower.endsWith(keywordLower);
            });
            matchType = '后缀匹配';
        }

        // 4. 包含匹配
        if (matchedIndex < 0) {
            matchedIndex = headers.findIndex(h => {
                if (!h) return false;
                const headerLower = h.trim().toLowerCase();
                return headerLower.includes(keywordLower);
            });
            matchType = '包含匹配';
        }

        if (matchedIndex >= 0) {
            indexMap[stdKey] = matchedIndex;
            console.log(`✅ 字段映射 [${matchType}]: ${stdKey} -> "${headers[matchedIndex]}" (索引: ${matchedIndex})`);
        } else {
            console.log(`❌ 字段未找到: ${stdKey} -> "${fileKeyword}"`);
        }
    }

    console.log('生成的索引映射:', indexMap);
    return indexMap;
}

function parseRow(rowArray, indexMap) {
    console.log('\n=== parseRow ===');
    console.log('输入 rowArray (前6项):', rowArray.slice(0, 6));
    console.log('输入 indexMap:', indexMap);

    const get = (key) => {
        if (indexMap[key] === undefined) {
            console.log(`❌ 索引映射中未找到字段: ${key}`);
            return "";
        }
        const index = indexMap[key];
        if (index < 0 || index >= rowArray.length) {
            console.log(`❌ 索引越界: ${key} -> ${index}, row长度: ${rowArray.length}`);
            return "";
        }
        const value = rowArray[index];
        const result = value !== undefined && value !== null ? String(value).trim() : "";
        console.log(`✅ ${key} -> "${result}" (索引: ${index})`);
        return result;
    };

    const transTime = get("transTime");
    const amountStr = get("amount") || "0";
    const balanceStr = get("balance") || "0";
    const opponent = get("opponent");
    const note = get("note");

    console.log('\n解析结果:');
    console.log({ transTime, amountStr, balanceStr, opponent, note });

    return { transTime, amountStr, balanceStr, opponent, note };
}

function detectBank(headers) {
    console.log('\n=== detectBank ===');
    const lowerHeaders = headers.map(h => h?.trim().toLowerCase() || "");

    for (const [bank, map] of Object.entries(bankMap)) {
        const requiredFields = Object.values(map);
        const matchCount = requiredFields.filter(f =>
            lowerHeaders.some(h => h.includes(f.toLowerCase()))
        ).length;

        console.log(`银行 ${bank} 匹配度: ${matchCount}/${requiredFields.length}`);

        if (matchCount >= 3) {
            console.log(`✅ 识别到银行: ${bank}`);
            return map;
        }
    }

    console.log('⚠️ 未识别到特定银行，使用通用映射');
    return bankMap.general;
}

// 主流程测试
const buffer = fs.readFileSync('testbankdata/Transaction details information.csv');
const decoder = new TextDecoder('gb18030', { fatal: false });
const text = decoder.decode(buffer);

const results = Papa.parse(text, {
    header: true,
    skipEmptyLines: true,
    transform: function(value) {
        return value ? value.trim() : value;
    }
});

const headers = results.meta.fields;
console.log('表头:', headers);

// 检测银行并建立映射
const fieldMap = detectBank(headers);
const indexMap = buildIndexMap(headers, fieldMap);

// 处理第一行数据
console.log('\n=== 处理第一行数据 ===');
const firstRow = results.data[0];
console.log('原始数据对象:', firstRow);

// 将对象转换为数组（按照表头顺序）
const rowArray = headers.map(header => {
    const value = firstRow[header];
    return value !== undefined && value !== null ? String(value).trim() : '';
});

console.log('\n转换为数组 (前6项):', rowArray.slice(0, 6));

// 解析行
const parsedRow = parseRow(rowArray, indexMap);
console.log('\n最终解析结果:', parsedRow);
