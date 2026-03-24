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
const DataProcessor = require('./src/lib/DataProcessor.js');

console.log('=== 验证标准化表头 ===\n');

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
console.log('表头:', results.meta.fields.slice(0, 10), '...');
console.log('');

// 创建 CSVParser 实例并处理数据
const parser = new CSVParser();
const processedData = parser.processDataNew(
    results.data,
    { fields: results.meta.fields, header: true },
    'icbc',
    true
);

console.log('CSVParser 处理完成，行数:', processedData.length);

// 使用 DataProcessor 处理
const dataProcessor = new DataProcessor();
const finalData = processedData.slice(0, 3).map((row, index) => {
    return dataProcessor.processRow(row, 'test', { normalizeFields: true });
});

console.log('\n=== 验证核心字段 ===');
finalData.forEach((row, i) => {
    console.log(`\n第 ${i + 1} 行:`);
    console.log('  【账户信息】');
    console.log(`    交易卡号: ${row.cardNo || '-'}`);
    console.log(`    交易账号: ${row.accountNo || '-'}`);
    console.log('  【交易信息】');
    console.log(`    交易时间: ${row.date || '-'}`);
    console.log(`    交易金额: ${row.amount || '-'}`);
    console.log(`    收付标志: ${row.direction || '-'}`);
    console.log(`    交易余额: ${row.balance || '-'}`);
    console.log(`    交易类型: ${row.transType || '-'}`);
    console.log(`    摘要说明: ${row.summary || '-'}`);
    console.log(`    是否成功: ${row.isSuccess || '-'}`);
    console.log('  【对手信息】');
    console.log(`    对手户名: ${row.counterparty || '-'}`);
    console.log(`    对手账号: ${row.counterpartyAccount || '-'}`);
    console.log(`    对手银行: ${row.counterpartyBank || '-'}`);
    console.log('  【辅助字段】');
    console.log(`    交易地点: ${row.location || '-'}`);
    console.log(`    IP地址: ${row.ipAddress || '-'}`);
    console.log(`    MAC地址: ${row.macAddress || '-'}`);
    console.log(`    流水号: ${row.serialNo || '-'}`);
    console.log(`    商户名称: ${row.merchantName || '-'}`);
});

console.log('\n=== 验证计算字段 ===');
finalData.forEach((row, i) => {
    console.log(`\n第 ${i + 1} 行计算字段:`);
    console.log('  【时间维度】');
    console.log(`    交易日期: ${row._transDate || '-'}`);
    console.log(`    交易小时: ${row._transHour !== undefined ? row._transHour : '-'}`);
    console.log(`    交易时段: ${row._timePeriod || '-'}`);
    console.log(`    星期: ${row._weekDay || '-'}`);
    console.log(`    是否周末: ${row._isWeekend !== undefined ? (row._isWeekend ? '是' : '否') : '-'}`);
    console.log('  【金额维度】');
    console.log(`    资金流向: ${row._flowDirection || '-'}`);
    console.log(`    净额: ${row._netAmount !== undefined ? row._netAmount.toFixed(2) : '-'}`);
    console.log(`    金额级别: ${row._amountLevel || '-'}`);
    console.log(`    是否大额: ${row._isLargeAmount !== undefined ? (row._isLargeAmount ? '是' : '否') : '-'}`);
    console.log('  【风险标记】');
    console.log(`    是否夜间交易: ${row._isNightTrans !== undefined ? (row._isNightTrans ? '是' : '否') : '-'}`);
    console.log(`    是否现金交易: ${row._isCash !== undefined ? (row._isCash ? '是' : '否') : '-'}`);
    console.log(`    是否跨行: ${row._isCrossBank !== undefined ? (row._isCrossBank ? '是' : '否') : '-'}`);
    console.log(`    对手类型: ${row._counterpartyType || '-'}`);
    console.log(`    交易成功(标准化): ${row._isSuccessStd !== undefined ? (row._isSuccessStd ? '是' : '否') : '-'}`);
});

// 统计
console.log('\n=== 总体统计 ===');
console.log(`总行数: ${processedData.length}`);

// 检查关键字段
const withDate = processedData.filter(r => r.date).length;
const withAmount = processedData.filter(r => r.amount !== null).length;
const withCounterparty = processedData.filter(r => r.counterparty).length;
const withCardNo = processedData.filter(r => r.cardNo).length;

console.log(`\n字段填充率:`);
console.log(`  交易时间: ${withDate}/${processedData.length} (${(withDate/processedData.length*100).toFixed(1)}%)`);
console.log(`  交易金额: ${withAmount}/${processedData.length} (${(withAmount/processedData.length*100).toFixed(1)}%)`);
console.log(`  对手户名: ${withCounterparty}/${processedData.length} (${(withCounterparty/processedData.length*100).toFixed(1)}%)`);
console.log(`  交易卡号: ${withCardNo}/${processedData.length} (${(withCardNo/processedData.length*100).toFixed(1)}%)`);

console.log('\n✅ 标准化表头验证完成！');
