const fs = require('fs');
const Papa = require('papaparse');

// 读取CSV文件
const buffer = fs.readFileSync('testbankdata/Transaction details information.csv');
const decoder = new TextDecoder('gb18030', { fatal: false });
const text = decoder.decode(buffer);

console.log('文件前200字符:');
console.log(text.substring(0, 200));
console.log('\n---\n');

// 使用 PapaParse 解析
const results = Papa.parse(text, {
    header: true,
    skipEmptyLines: true,
    transform: function(value) {
        return value ? value.trim() : value;
    }
});

console.log('PapaParse 解析结果:');
console.log('Meta fields:', results.meta.fields.slice(0, 5));
console.log('数据行数:', results.data.length);
console.log('\n第一行数据对象:');
const firstRow = results.data[0];
console.log(firstRow);

console.log('\n--- 日期解析测试 ---');

// 查找包含时间的字段
const dateFields = results.meta.fields.filter(f =>
    f.includes('时间') || f.includes('日期')
);
console.log('找到的日期字段:', dateFields);

if (dateFields.length > 0) {
    const dateField = dateFields[0];
    console.log(`\n使用字段 "${dateField}" 进行测试:\n`);

    // 测试前5行的日期解析
    for (let i = 0; i < Math.min(5, results.data.length); i++) {
        const row = results.data[i];
        const rawDate = row[dateField];
        console.log(`行${i+1}: 原始值="${rawDate}", 类型=${typeof rawDate}`);
    }
}
