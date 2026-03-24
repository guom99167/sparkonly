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

// 加载 DataProcessor
const DataProcessor = require('./src/lib/DataProcessor.js');

console.log('=== 开始调试交易时间问题 ===\n');

// 读取测试文件
const buffer = fs.readFileSync('testbankdata/Transaction details information.csv');
const decoder = new TextDecoder('gb18030', { fatal: false });
const text = decoder.decode(buffer);

console.log('文件编码: GB18030');
console.log('文件前100字符:', text.substring(0, 100));
console.log('');

// 使用 PapaParse 解析
const results = Papa.parse(text, {
    header: true,
    skipEmptyLines: true,
    transform: function(value) {
        return value ? value.trim() : value;
    }
});

console.log('PapaParse 解析结果:');
console.log('- 数据行数:', results.data.length);
console.log('- 表头:', results.meta.fields.slice(0, 10));
console.log('');

// 检查第一行的交易时间
const firstRow = results.data[0];
console.log('第一行原始数据 (关键字段):');
console.log('- 交易时间:', firstRow['交易时间']);
console.log('- 交易金额:', firstRow['交易金额']);
console.log('- 对手户名:', firstRow['对手户名']);
console.log('');

// 创建 CSVParser 实例并处理数据
console.log('=== CSVParser 处理 ===');
const parser = new CSVParser();

// 模拟 File 对象
const mockFile = {
    name: 'Transaction details information.csv',
    size: buffer.length,
    type: 'text/csv'
};

// 直接调用 processDataNew 方法
const processedData = parser.processDataNew(
    results.data,
    { fields: results.meta.fields, header: true },
    'test_bank',
    true
);

console.log('\n处理后的第一行数据:');
const firstProcessed = processedData[0];
console.log('- _id:', firstProcessed._id);
console.log('- date:', firstProcessed.date);
console.log('- transTime (parsedRow):', firstProcessed.transTime);
console.log('- _standardFields:', JSON.stringify(firstProcessed._standardFields, null, 2));
console.log('');

// 检查 DataProcessor 处理
console.log('=== DataProcessor 处理 ===');
const dataProcessor = new DataProcessor();
const finalData = processedData.map((row, index) => {
    if (index === 0) {
        console.log('\n处理第一行:');
        console.log('- 输入 row.date:', row.date);
        console.log('- 输入 row._standardFields:', row._standardFields);
    }
    const result = dataProcessor.processRow(row);
    if (index === 0) {
        console.log('- 输出 result.date:', result.date);
        console.log('- 输出 result._standard:', result._standard);
    }
    return result;
});

console.log('\n=== 最终结果 ===');
console.log('第一行最终数据:');
console.log('- date:', finalData[0].date);
console.log('- _standard.date:', finalData[0]._standard?.date);
console.log('- _standardFields.date:', finalData[0]._standardFields?.date);

// 统计有多少行有交易时间
const withDate = finalData.filter(r => r.date && r.date !== '').length;
const withoutDate = finalData.filter(r => !r.date || r.date === '').length;
console.log(`\n数据统计: ${withDate} 行有日期, ${withoutDate} 行无日期`);

console.log('\n=== 调试完成 ===');
