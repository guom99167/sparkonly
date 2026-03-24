const fs = require('fs');
const Papa = require('papaparse');
const dayjs = require('dayjs');

// 模拟浏览器环境
global.window = {
  dayjs: dayjs,
  Papa: Papa
};

// 加载 CSVParser
const CSVParser = require('./src/lib/CSVParser.js');

console.log('=== 验证交易时间修复 ===\n');

// 读取测试文件
const buffer = fs.readFileSync('testbankdata/Transaction details information.csv');
const decoder = new TextDecoder('gb18030', { fatal: false });
const text = decoder.decode(buffer);

// 使用 PapaParse 解析
const results = Papa.parse(text, {
    header: true,
    skipEmptyLines: true,
    transform: function(value) {
        return value ? value.trim() : value;
    }
});

console.log('PapaParse 解析行数:', results.data.length);
console.log('表头:', results.meta.fields.slice(0, 10));
console.log('');

// 创建 CSVParser 实例并处理数据
const parser = new CSVParser();
const processedData = parser.processDataNew(
    results.data,
    { fields: results.meta.fields, header: true },
    'test_bank',
    true
);

console.log('\n=== 验证结果 ===');
console.log('处理后的数据行数:', processedData.length);

// 检查前5行数据
let successCount = 0;
let failCount = 0;

for (let i = 0; i < Math.min(5, processedData.length); i++) {
    const row = processedData[i];
    const hasDate = row.date && row.date.includes('/');
    const hasTransTime = row.transTime && row.transTime.includes('-');

    if (hasDate) {
        successCount++;
    } else {
        failCount++;
    }

    console.log(`\n第 ${i + 1} 行:`);
    console.log(`  原始交易时间: ${row._raw['交易时间']}`);
    console.log(`  parsedRow.transTime: ${row.transTime}`);
    console.log(`  标准化后 date: ${row.date}`);
    console.log(`  状态: ${hasDate ? '✅ 成功' : '❌ 失败'}`);
}

// 统计所有行
const totalWithDate = processedData.filter(r => r.date && r.date.includes('/')).length;
const totalWithoutDate = processedData.filter(r => !r.date || !r.date.includes('/')).length;

console.log(`\n=== 总体统计 ===`);
console.log(`总行数: ${processedData.length}`);
console.log(`有日期: ${totalWithDate}`);
console.log(`无日期: ${totalWithoutDate}`);
console.log(`成功率: ${(totalWithDate / processedData.length * 100).toFixed(2)}%`);

if (totalWithoutDate === 0) {
    console.log('\n✅ 交易时间修复成功！所有行都正确解析了交易时间。');
} else {
    console.log('\n⚠️ 仍有部分行无法解析交易时间，需要进一步检查。');
}
