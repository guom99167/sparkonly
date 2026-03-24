// 文本文件解析模块
// 解析固定宽度或分隔符的文本文件

class TextParser {
    constructor() {
        this.encodings = ['UTF-8', 'GBK', 'GB2312', 'ISO-8859-1'];
    }

    // 解析文本文件
    async parseFile(file, options = {}) {
        const defaultOptions = {
            encoding: 'auto', // 自动检测编码
            delimiter: 'auto', // 自动检测分隔符
            hasHeader: true, // 是否有表头
            skipLines: 0, // 跳过的行数
            trimFields: true, // 修剪字段空白
            normalizeDates: true, // 标准化日期
            ...options
        };

        try {
            // 检测编码
            const encoding = defaultOptions.encoding === 'auto'
                ? await this.detectEncoding(file)
                : defaultOptions.encoding;

            // 读取文件
            const text = await this.readFileAsText(file, encoding);

            // 检测分隔符
            const delimiter = defaultOptions.delimiter === 'auto'
                ? this.detectDelimiter(text)
                : defaultOptions.delimiter;

            // 解析文本
            const result = this.parseText(text, {
                ...defaultOptions,
                encoding,
                delimiter
            });

            return {
                success: true,
                data: result.data,
                headers: result.headers,
                meta: {
                    encoding,
                    delimiter,
                    lineCount: result.lineCount,
                    hasHeader: defaultOptions.hasHeader,
                    fileInfo: {
                        name: file.name,
                        size: file.size,
                        type: file.type
                    }
                }
            };

        } catch (error) {
            console.error('文本解析错误:', error);
            return {
                success: false,
                error: error.message,
                data: [],
                headers: []
            };
        }
    }

    // 解析文本内容
    parseText(text, options) {
        const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');

        // 跳过指定行数
        let dataLines = lines.slice(options.skipLines);

        if (dataLines.length === 0) {
            throw new Error('文件内容为空');
        }

        let headers = [];
        let data = [];

        // 处理表头
        if (options.hasHeader && dataLines.length > 0) {
            const headerLine = dataLines.shift();
            headers = this.parseLine(headerLine, options.delimiter, options.trimFields);
        }

        // 解析数据行
        data = dataLines.map((line, index) => {
            const fields = this.parseLine(line, options.delimiter, options.trimFields);

            // 创建数据对象
            const row = {
                _id: `row_${index}`,
                _source: options.fileName || 'text',
                _rowNumber: index + options.skipLines + (options.hasHeader ? 2 : 1),
                _raw: line
            };

            // 如果有表头，使用表头作为字段名
            if (headers.length > 0) {
                headers.forEach((header, i) => {
                    if (i < fields.length) {
                        const value = fields[i];

                        // 处理日期
                        if (options.normalizeDates && this.looksLikeDate(value)) {
                            row[header] = this.normalizeDate(value);
                        } else {
                            row[header] = value;
                        }

                        // 尝试转换为数字
                        if (this.looksLikeNumber(value)) {
                            row[`${header}_num`] = this.parseNumber(value);
                        }
                    }
                });
            } else {
                // 没有表头，使用列索引
                fields.forEach((field, i) => {
                    row[`Column${i + 1}`] = field;
                });
            }

            // 添加标准字段映射
            row._standardFields = this.mapToStandardFields(row, headers);

            return row;
        });

        return {
            data,
            headers: headers.length > 0 ? headers : this.generateDefaultHeaders(data[0]),
            lineCount: lines.length
        };
    }

    // 解析单行
    parseLine(line, delimiter, trimFields = true) {
        if (delimiter === 'fixed') {
            // 固定宽度解析（简化版）
            return this.parseFixedWidth(line);
        }

        // 分隔符解析
        let fields = line.split(delimiter);

        if (trimFields) {
            fields = fields.map(field => field.trim());
        }

        return fields;
    }

    // 固定宽度解析（简化版）
    parseFixedWidth(line) {
        // 这是一个简化的固定宽度解析
        // 实际实现可能需要更复杂的列宽检测
        const widths = [10, 15, 10, 15, 20]; // 示例列宽
        let pos = 0;
        const fields = [];

        for (const width of widths) {
            if (pos >= line.length) break;
            const field = line.substr(pos, width).trim();
            fields.push(field);
            pos += width;
        }

        // 添加剩余内容
        if (pos < line.length) {
            fields.push(line.substr(pos).trim());
        }

        return fields;
    }

    // 检测分隔符
    detectDelimiter(text, sampleSize = 1024) {
        const sample = text.slice(0, Math.min(text.length, sampleSize));

        // 常见分隔符
        const delimiters = [
            { char: ',', name: 'comma', count: 0 },
            { char: ';', name: 'semicolon', count: 0 },
            { char: '\t', name: 'tab', count: 0 },
            { char: '|', name: 'pipe', count: 0 },
            { char: ' ', name: 'space', count: 0 }
        ];

        // 统计分隔符出现次数
        delimiters.forEach(delimiter => {
            delimiter.count = (sample.match(new RegExp(`\\${delimiter.char}`, 'g')) || []).length;
        });

        // 选择出现次数最多的分隔符
        const bestDelimiter = delimiters.reduce((best, current) =>
            current.count > best.count ? current : best
        );

        // 如果出现次数太少，可能没有明确的分隔符
        if (bestDelimiter.count < 3) {
            return 'fixed'; // 固定宽度
        }

        return bestDelimiter.char;
    }

    // 检测编码
    async detectEncoding(file) {
        try {
            // 读取文件开头部分
            const buffer = await this.readFileHeader(file, 1024);

            // 检查UTF-8 BOM
            if (buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF) {
                return 'UTF-8';
            }

            // 检查UTF-16 BOM
            if (buffer[0] === 0xFE && buffer[1] === 0xFF) {
                return 'UTF-16BE';
            }
            if (buffer[0] === 0xFF && buffer[1] === 0xFE) {
                return 'UTF-16LE';
            }

            // 简化的编码检测
            if (this.isValidUTF8(buffer)) {
                return 'UTF-8';
            }

            // 尝试GBK检测
            try {
                const decoder = new TextDecoder('gbk');
                const text = decoder.decode(buffer);
                if (this.containsChinese(text)) {
                    return 'GBK';
                }
            } catch (e) {
                // 忽略错误
            }

        } catch (error) {
            console.error('编码检测失败:', error);
        }

        // 默认返回UTF-8
        return 'UTF-8';
    }

    // 读取文件为文本
    readFileAsText(file, encoding = 'UTF-8') {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(new Error('文件读取失败'));
            reader.readAsText(file, encoding);
        });
    }

    // 读取文件头部
    readFileHeader(file, bytes) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const buffer = new Uint8Array(e.target.result.slice(0, bytes));
                resolve(buffer);
            };
            reader.onerror = reject;
            reader.readAsArrayBuffer(file.slice(0, bytes));
        });
    }

    // 检查UTF-8有效性
    isValidUTF8(buffer) {
        try {
            const decoder = new TextDecoder('utf-8');
            decoder.decode(buffer.slice(0, Math.min(buffer.length, 1024)));
            return true;
        } catch {
            return false;
        }
    }

    // 检查是否包含中文
    containsChinese(text) {
        const chineseRegex = /[\u4e00-\u9fff]/;
        return chineseRegex.test(text);
    }

    // 生成默认表头
    generateDefaultHeaders(firstRow) {
        if (!firstRow) return [];
        return Object.keys(firstRow)
            .filter(key => !key.startsWith('_'))
            .map((_, index) => `Column${index + 1}`);
    }

    // 映射到标准字段
    mapToStandardFields(row, headers) {
        const standardFields = {};

        // 常见的标准字段名称
        const fieldPatterns = {
            date: ['日期', '交易日期', '时间', '交易时间', 'date', 'time', 'Date', 'Time', 'DATE', 'TIME'],
            amount: ['金额', '交易金额', '收入', '支出', '借方', '贷方', 'amount', '交易金额', '收入金额', '支出金额'],
            balance: ['余额', '账户余额', 'balance', '余额'],
            counterparty: ['对方', '对方户名', '对方账号', '对手方', 'counterparty', '对方名称'],
            description: ['摘要', '备注', '描述', '用途', 'description', '摘要'],
            type: ['类型', '交易类型', 'type'],
            incomeExpenseType: ['收支类型', '收付类型', '收付标志', '收入支出类型']
        };

        headers.forEach(header => {
            const headerName = header.toLowerCase().replace(/\s/g, '');

            for (const [standardField, patterns] of Object.entries(fieldPatterns)) {
                for (const pattern of patterns) {
                    const normalizedPattern = pattern.toLowerCase().replace(/\s/g, '');
                    if (headerName.includes(normalizedPattern) || normalizedPattern.includes(headerName)) {
                        // 对日期字段进行额外验证，避免误匹配
                        if (standardField === 'date') {
                            // 如果字段名包含"交易"但不包含"日期"或"时间"，则跳过
                            if (headerName.includes('交易') && !headerName.includes('日期') && !headerName.includes('时间')) {
                                continue; // 可能是"交易卡号"、"交易类型"等
                            }
                        }
                        standardFields[standardField] = header;
                        break;
                    }
                }
                if (standardFields[standardField]) break;
            }
        });

        return standardFields;
    }

    // 检查字符串是否像日期
    looksLikeDate(str) {
        if (typeof str !== 'string') return false;

        const datePatterns = [
            /^\d{4}-\d{2}-\d{2}/, // YYYY-MM-DD
            /^\d{4}\/\d{2}\/\d{2}/, // YYYY/MM/DD
            /^\d{2}-\d{2}-\d{4}/, // DD-MM-YYYY
            /^\d{2}\/\d{2}\/\d{4}/, // DD/MM/YYYY
            /^\d{8}/, // YYYYMMDD
            /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/, // 包含时间
            /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/, // ISO格式
            /^\d{4}年\d{2}月\d{2}日/, // 中文日期
            /^\d{2}\.\d{2}\.\d{4}/, // DD.MM.YYYY
            /^\d{1,2}月\d{1,2}日/ // 中文简写日期
        ];

        return datePatterns.some(pattern => pattern.test(str.trim()));
    }

    // 标准化日期格式
    normalizeDate(dateStr) {
        if (!dateStr) return dateStr;

        // 尝试解析日期
        const date = new Date(dateStr);
        if (!isNaN(date.getTime())) {
            return this.formatDate(date);
        }

        // 处理常见的中文日期格式
        const chineseDate = dateStr
            .replace(/年/g, '-')
            .replace(/月/g, '-')
            .replace(/日/g, '')
            .replace(/时/g, ':')
            .replace(/分/g, ':')
            .replace(/秒/g, '')
            .replace(/\s+/g, ' ');

        const date2 = new Date(chineseDate);
        if (!isNaN(date2.getTime())) {
            return this.formatDate(date2);
        }

        // 处理点分隔的日期
        const dotDate = dateStr.replace(/\./g, '-');
        const date3 = new Date(dotDate);
        if (!isNaN(date3.getTime())) {
            return this.formatDate(date3);
        }

        // 无法解析，返回原字符串
        return dateStr;
    }

    // 格式化日期
    formatDate(date) {
        if (!(date instanceof Date)) return date;

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        const seconds = String(date.getSeconds()).padStart(2, '0');

        return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
    }

    // 检查字符串是否像数字
    looksLikeNumber(str) {
        if (typeof str !== 'string') return false;
        const trimmed = str.trim();

        // 空字符串
        if (trimmed === '') return false;

        // 检查是否包含数字
        if (!/\d/.test(trimmed)) return false;

        // 检查是否是有效的数字格式
        const numberPattern = /^-?\d*\.?\d+$/;
        if (numberPattern.test(trimmed)) return true;

        // 检查中文数字格式（如1,234.56）
        const formattedPattern = /^-?\d{1,3}(,\d{3})*(\.\d+)?$/;
        if (formattedPattern.test(trimmed)) return true;

        // 检查带货币符号的数字
        const currencyPattern = /^[¥￥€£\$]?\s*-?\d{1,3}(,\d{3})*(\.\d+)?\s*[¥￥€£\$]?$/;
        if (currencyPattern.test(trimmed)) return true;

        return false;
    }

    // 解析数字
    parseNumber(str) {
        if (typeof str !== 'string') return str;

        // 移除货币符号和千位分隔符
        const cleaned = str
            .replace(/[¥￥€£\$]/g, '')
            .replace(/,/g, '')
            .trim();

        // 解析为浮点数
        const num = parseFloat(cleaned);
        return isNaN(num) ? str : num;
    }

    // 数据验证
    validateData(data, headers) {
        const errors = [];

        if (!data || data.length === 0) {
            errors.push({ type: 'empty', message: '数据为空' });
            return { valid: false, errors };
        }

        // 检查列数一致性
        const firstRowCols = Object.keys(data[0]).filter(key => !key.startsWith('_')).length;
        data.forEach((row, index) => {
            const rowCols = Object.keys(row).filter(key => !key.startsWith('_')).length;
            if (rowCols !== firstRowCols) {
                errors.push({
                    type: 'column_mismatch',
                    row: index + 1,
                    expected: firstRowCols,
                    actual: rowCols,
                    message: `第${index + 1}行列数不一致: 期望${firstRowCols}列, 实际${rowCols}列`
                });
            }
        });

        // 检查必需字段
        const requiredFields = ['date', 'amount'];
        const firstRow = data[0];
        requiredFields.forEach(field => {
            if (!firstRow._standardFields || !firstRow._standardFields[field]) {
                errors.push({
                    type: 'missing_field',
                    field: field,
                    message: `缺少必需字段: ${field}`
                });
            }
        });

        return {
            valid: errors.length === 0,
            errors: errors,
            stats: {
                rowCount: data.length,
                columnCount: firstRowCols,
                errorCount: errors.length
            }
        };
    }

    // 提取特定格式的数据（如银行对账单）
    extractBankStatementData(text, format = 'auto') {
        // 常见银行对账单格式的正则表达式
        const patterns = {
            // 日期 金额 余额 对方账户 摘要
            generic: /(\d{4}[-/]\d{1,2}[-/]\d{1,2})\s+([-+]?\d+\.?\d*)\s+(\d+\.?\d*)\s+(\S+)\s+(.+)/,

            // 中文格式：2024年01月15日 收入 1000.00 余额 5000.00 张三 工资
            chinese: /(\d{4}年\d{1,2}月\d{1,2}日)\s+(收入|支出)\s+(\d+\.?\d*)\s+余额\s+(\d+\.?\d*)\s+(\S+)\s+(.+)/,

            // 带时间的格式：2024-01-15 14:30:00 -500.00 4500.00 李四 消费
            withTime: /(\d{4}[-/]\d{1,2}[-/]\d{1,2}\s+\d{1,2}:\d{2}:\d{2})\s+([-+]?\d+\.?\d*)\s+(\d+\.?\d*)\s+(\S+)\s+(.+)/
        };

        const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');
        const data = [];

        lines.forEach((line, index) => {
            let match = null;

            if (format === 'auto') {
                // 尝试所有模式
                for (const [key, pattern] of Object.entries(patterns)) {
                    match = line.match(pattern);
                    if (match) break;
                }
            } else if (patterns[format]) {
                match = line.match(patterns[format]);
            }

            if (match) {
                data.push({
                    line: index + 1,
                    raw: line,
                    date: this.normalizeDate(match[1]),
                    amount: parseFloat(match[2]) || 0,
                    balance: parseFloat(match[3]) || 0,
                    counterparty: match[4] || '',
                    description: match[5] || ''
                });
            }
        });

        return data;
    }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TextParser;
}

// 浏览器全局变量
if (typeof window !== 'undefined') {
    window.TextParser = TextParser;
}