// 测试日期解析逻辑

class DateParserTest {
    normalizeDate(dateValue, dateFormat) {
        if (!dateValue) return null;
        if (dateValue instanceof Date) return this.formatDate(dateValue);

        const str = String(dateValue).trim();

        try {
            if (dateFormat) {
                const parsedDate = this.parseDateByFormat(str, dateFormat);
                if (parsedDate) {
                    return this.formatDate(parsedDate);
                }
            }

            const parsedDate = this.smartParseDate(str);
            if (parsedDate) {
                return this.formatDate(parsedDate);
            }

            const date = new Date(str);
            if (!isNaN(date.getTime())) {
                return this.formatDate(date);
            }

        } catch (error) {
            console.error('日期标准化错误:', error, dateValue);
        }

        console.warn('⚠️ 无法解析日期格式:', str);
        return str;
    }

    smartParseDate(dateString) {
        if (!dateString || typeof dateString !== 'string') return null;

        const str = dateString.trim();

        const parsers = [
            { pattern: /^(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], m[6]), name: 'yyyy-MM-dd HH:mm:ss' },
            { pattern: /^(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], 0), name: 'yyyy-MM-dd HH:mm' },
            { pattern: /^(\d{4})-(\d{1,2})-(\d{1,2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], 0, 0, 0), name: 'yyyy-MM-dd' },
            { pattern: /^(\d{4})\/(\d{1,2})\/(\d{1,2})[T ](\d{1,2}):(\d{2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], m[6]), name: 'yyyy/MM/dd HH:mm:ss' },
            { pattern: /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], 0, 0, 0), name: 'yyyy/MM/dd' },
            { pattern: /^(\d{4})年(\d{1,2})月(\d{1,2})日$/, fn: (m) => this.createDate(m[1], m[2], m[3], 0, 0, 0), name: '中文日期' },
        ];

        for (const parser of parsers) {
            const match = str.match(parser.pattern);
            if (match) {
                try {
                    const date = parser.fn(match);
                    if (date && !isNaN(date.getTime())) {
                        console.log(`✅ [${parser.name}] 成功: ${str} -> ${this.formatDate(date)}`);
                        return date;
                    }
                } catch (e) {
                    console.warn(`⚠️ [${parser.name}] 失败: ${str}`, e.message);
                }
            }
        }

        return null;
    }

    createDate(year, month, day, hours = 0, minutes = 0, seconds = 0) {
        const y = parseInt(year, 10);
        const m = parseInt(month, 10);
        const d = parseInt(day, 10);
        const h = parseInt(hours, 10);
        const min = parseInt(minutes, 10);
        const s = parseInt(seconds, 10);

        if (y < 1900 || y > 2100) return null;
        if (m < 1 || m > 12) return null;
        if (d < 1 || d > 31) return null;
        if (h < 0 || h > 23) return null;
        if (min < 0 || min > 59) return null;
        if (s < 0 || s > 59) return null;

        const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        const isLeapYear = (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
        if (m === 2 && isLeapYear) {
            if (d > 29) return null;
        } else {
            if (d > daysInMonth[m - 1]) return null;
        }

        return new Date(y, m - 1, d, h, min, s);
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

    parseDateByFormat(dateString, format) {
        // 简化版实现
        return null;
    }
}

// 运行测试
const tester = new DateParserTest();

const testCases = [
    '2023-07-06 11:23:10',
    '2023-07-08 04:15:34',
    '2024-03-21 00:00:00',
    '2015-03-21 14:18:36',
    '2023/07/06 11:23:10',
    '2023年07月06日',
    '2023-07-06',
    'invalid',
];

console.log('=== 日期解析测试 ===\n');

for (const testCase of testCases) {
    const result = tester.normalizeDate(testCase);
    const isValid = result && result.includes('/');
    console.log(`输入: "${testCase}" -> 输出: "${result}" ${isValid ? '✅' : '❌'}`);
}
