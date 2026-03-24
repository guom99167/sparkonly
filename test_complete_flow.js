const fs = require('fs');
const Papa = require('papaparse');

// 模拟 dayjs
const dayjs = require('dayjs');

// 模拟 CSVParser
class MockCSVParser {
    normalizeDateTime(dateStr) {
        if (!dateStr) return null;

        const str = String(dateStr).trim();
        console.log('📅 标准化日期:', str);

        try {
            // 使用 dayjs 解析
            const parsed = dayjs(str);
            if (parsed.isValid()) {
                const formatted = parsed.format('YYYY/MM/DD HH:mm:ss');
                console.log('📅 dayjs 标准化结果:', formatted);
                return formatted;
            }

            // 使用 Date 解析
            const date = new Date(str);
            if (!isNaN(date.getTime())) {
                const year = date.getFullYear();
                const month = String(date.getMonth() + 1).padStart(2, '0');
                const day = String(date.getDate()).padStart(2, '0');
                const hours = String(date.getHours()).padStart(2, '0');
                const minutes = String(date.getMinutes()).padStart(2, '0');
                const seconds = String(date.getSeconds()).padStart(2, '0');
                const formatted = `${year}/${month}/${day} ${hours}:${minutes}:${seconds}`;
                console.log('📅 Date 标准化结果:', formatted);
                return formatted;
            }
        } catch (e) {
            console.error('📅 日期解析错误:', e);
        }

        console.log('📅 无法解析，返回原值:', str);
        return str;
    }

    parseRowFromObject(row, indexMap, headers) {
        const get = (key) => {
            if (indexMap[key] === undefined) return "";
            const index = indexMap[key];
            if (index < 0 || index >= headers.length) return "";
            const headerKey = headers[index];
            const value = row[headerKey];
            return value !== undefined && value !== null ? String(value).trim() : "";
        };

        const transTime = get("transTime");
        const amountStr = get("amount") || "0";
        const balanceStr = get("balance") || "0";
        const opponent = get("opponent");
        const note = get("note");
        const type = get("type");

        // 清洗金额
        const amount = this.cleanNumber(amountStr);
        const balance = this.cleanNumber(balanceStr);

        return {
            transTime,
            amount: Math.abs(amount),
            type,
            opponent,
            note,
            balance: Math.abs(balance),
            raw: row
        };
    }

    cleanNumber(str) {
        if (!str) return 0;
        const numStr = str.replace(/[^\d\-.]/g, "");
        const num = parseFloat(numStr);
        return isNaN(num) ? 0 : num;
    }

    convertToStandardFields(parsedRow, headers) {
        const standardFields = {};

        if (parsedRow.transTime) standardFields.date = parsedRow.transTime;
        if (parsedRow.amount !== undefined && parsedRow.amount !== null) standardFields.amount = parsedRow.amount;
        if (parsedRow.balance !== undefined && parsedRow.balance !== null) standardFields.balance = parsedRow.balance;
        if (parsedRow.opponent) standardFields.counterparty = parsedRow.opponent;
        if (parsedRow.note) standardFields.description = parsedRow.note;
        if (parsedRow.type) standardFields.type = parsedRow.type;

        return standardFields;
    }

    processDataNew(data, meta, sourceName) {
        console.log('\n=== CSVParser.processDataNew ===');

        let headers = meta.fields || [];
        const isObjectArray = data.length > 0 && typeof data[0] === 'object' && !Array.isArray(data[0]);

        // 简单的字段映射（工行）
        const indexMap = {
            transTime: headers.indexOf('交易时间'),
            amount: headers.indexOf('交易金额'),
            balance: headers.indexOf('交易余额'),
            opponent: headers.indexOf('对手户名'),
            note: headers.indexOf('摘要说明'),
            type: headers.indexOf('收付标志')
        };

        console.log('字段映射:', indexMap);

        const processedData = data.slice(0, 5).map((row, index) => {
            console.log(`\n--- 处理第 ${index} 行 ---`);

            let parsedRow;
            if (isObjectArray) {
                parsedRow = this.parseRowFromObject(row, indexMap, headers);
            }

            console.log('parsedRow.transTime:', parsedRow.transTime);

            const processedRow = {
                _id: `${sourceName}_${index}`,
                _source: sourceName,
                _raw: { ...row },
                ...parsedRow,
                _standardFields: this.convertToStandardFields(parsedRow, headers)
            };

            // 关键：添加date字段
            if (parsedRow.transTime) {
                processedRow.date = this.normalizeDateTime(parsedRow.transTime);
            } else {
                processedRow.date = null;
            }

            console.log('processedRow.date:', processedRow.date);
            console.log('processedRow._standardFields:', processedRow._standardFields);

            return processedRow;
        });

        return processedData;
    }
}

// 模拟 DataProcessor
class MockDataProcessor {
    constructor() {
        this.dayjs = dayjs;
    }

    looksLikeDate(value) {
        if (!value) return false;
        if (value instanceof Date) return true;
        if (typeof value === 'number' && value.toString().length > 15) return false;
        if (typeof value !== 'string') return false;

        const str = String(value).trim();
        if (/^\d{16,}$/.test(str)) return false;

        const datePatterns = [
            /^\d{4}-\d{1,2}-\d{1,2}/,
            /^\d{4}\/\d{1,2}\/\d{1,2}/,
            /^\d{4}年\d{1,2}月\d{1,2}日/,
            /^\d{4}-\d{1,2}-\d{1,2}[T ]\d{1,2}:\d{2}/,
            /^\d{4}\/\d{1,2}\/\d{1,2}[T ]\d{1,2}:\d{2}/,
        ];

        return datePatterns.some(pattern => pattern.test(str));
    }

    normalizeDate(dateValue) {
        if (!dateValue) return null;
        if (dateValue instanceof Date) {
            return this.formatDate(dateValue);
        }

        const str = String(dateValue).trim();

        try {
            const dayjsDate = this.dayjs(str);
            if (dayjsDate.isValid()) {
                return dayjsDate.format('YYYY/MM/DD HH:mm:ss');
            }

            const date = new Date(str);
            if (!isNaN(date.getTime())) {
                return this.formatDate(date);
            }
        } catch (error) {
            console.error('日期标准化错误:', error);
        }

        return str;
    }

    formatDate(date) {
        if (!(date instanceof Date)) return null;
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        const seconds = String(date.getSeconds()).padStart(2, '0');
        return `${year}/${month}/${day} ${hours}:${minutes}:${seconds}`;
    }

    extractStandardFields(row) {
        console.log('\n=== DataProcessor.extractStandardFields ===');
        console.log('输入 row._standardFields:', row._standardFields);

        const standardFields = {
            date: null,
            time: null,
            amount: null,
            balance: null,
            counterparty: null,
            description: null,
        };

        // 优先使用 _standardFields 映射
        if (row._standardFields) {
            Object.keys(standardFields).forEach(field => {
                if (row._standardFields[field] === undefined || row._standardFields[field] === null) {
                    return;
                }

                const mappedValue = row._standardFields[field];
                let value;

                // 检查是否为字段名（旧版格式）
                if (typeof mappedValue === 'string' && row[mappedValue] !== undefined) {
                    value = row[mappedValue];
                    console.log(`字段 ${field}: 旧版格式，字段名="${mappedValue}"，值="${value}"`);
                } else {
                    // 新版格式：直接使用存储的值
                    value = mappedValue;
                    console.log(`字段 ${field}: 新版格式，值="${value}"`);
                }

                let isValid = true;

                switch (field) {
                    case 'date':
                        isValid = this.looksLikeDate(value);
                        if (!isValid) {
                            console.warn(`⚠️ 日期字段验证失败: ${value}`);
                            if (value !== null && value !== undefined && String(value).trim() !== '') {
                                isValid = true;
                            }
                        }
                        break;
                    case 'amount':
                    case 'balance':
                        isValid = typeof value === 'number' || !isNaN(parseFloat(value));
                        break;
                }

                if (isValid) {
                    standardFields[field] = value;
                }
            });
        }

        // 如果没有映射，直接使用 row.date
        if (!standardFields.date && row.date) {
            console.log('使用 row.date:', row.date);
            standardFields.date = row.date;
        }

        console.log('输出 standardFields:', standardFields);
        return standardFields;
    }

    processRow(row) {
        console.log('\n=== DataProcessor.processRow ===');

        const processedRow = { ...row };

        // 标准化字段
        processedRow._standard = this.extractStandardFields(row);

        // 设置标准化字段到根级别
        processedRow.date = processedRow._standard.date !== null ? processedRow._standard.date : (processedRow.date || null);

        // 确保日期是标准格式
        if (processedRow.date) {
            console.log('标准化前 date:', processedRow.date);
            processedRow.date = this.normalizeDate(processedRow.date);
            console.log('标准化后 date:', processedRow.date);
        }

        return processedRow;
    }
}

// 主流程测试
console.log('=== 完整流程测试 ===\n');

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

console.log('PapaParse 完成，数据行数:', results.data.length);

// 步骤1: CSVParser 处理
const csvParser = new MockCSVParser();
const csvProcessed = csvParser.processDataNew(results.data, { fields: results.meta.fields }, 'test');

console.log('\n=== CSVParser 输出（第一行）===');
console.log('csvProcessed[0].date:', csvProcessed[0].date);
console.log('csvProcessed[0]._standardFields:', csvProcessed[0]._standardFields);

// 步骤2: DataProcessor 处理
const dataProcessor = new MockDataProcessor();
const finalProcessed = csvProcessed.map(row => dataProcessor.processRow(row));

console.log('\n=== DataProcessor 输出（第一行）===');
console.log('finalProcessed[0].date:', finalProcessed[0].date);
console.log('finalProcessed[0]._standard:', finalProcessed[0]._standard);

console.log('\n=== 测试完成 ===');
