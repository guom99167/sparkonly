// Excel解析模块
// 使用SheetJS库解析Excel文件

class ExcelParser {
    constructor() {
        this.XLSX = window.XLSX; // 依赖全局XLSX对象
        if (!this.XLSX) {
            throw new Error('SheetJS (XLSX) 库未加载。请确保在ExcelParser之前加载xlsx.full.min.js');
        }
    }

    // 解析Excel文件
    async parseFile(file, options = {}) {
        const defaultOptions = {
            sheetName: null, // 默认解析第一个工作表
            range: null, // 数据范围
            header: 1, // 第一行作为表头
            dateNF: 'yyyy-mm-dd', // 日期格式
            raw: false, // 是否返回原始值
            skipHidden: true, // 跳过隐藏行/列
            ...options
        };

        try {
            // 读取文件
            const data = await this.readFileAsArrayBuffer(file);

            // 解析工作簿
            const workbook = this.XLSX.read(data, {
                type: 'array',
                cellDates: true,
                cellStyles: true
            });

            // 获取工作表
            const sheetName = defaultOptions.sheetName || workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];

            if (!worksheet) {
                throw new Error(`工作表 "${sheetName}" 不存在`);
            }

            // 转换为JSON
            const jsonData = this.XLSX.utils.sheet_to_json(worksheet, defaultOptions);

            // 提取表头
            const headers = this.extractHeaders(worksheet);

            // 处理数据
            const processedData = this.processData(jsonData, headers, file.name);

            return {
                success: true,
                data: processedData,
                headers: headers,
                sheetName: sheetName,
                workbook: workbook,
                worksheet: worksheet,
                rawJson: jsonData,
                fileInfo: {
                    name: file.name,
                    size: file.size,
                    type: file.type,
                    lastModified: file.lastModified
                }
            };

        } catch (error) {
            console.error('Excel解析错误:', error);
            return {
                success: false,
                error: error.message,
                data: [],
                headers: []
            };
        }
    }

    // 解析多个工作表
    async parseMultipleSheets(file, options = {}) {
        try {
            const data = await this.readFileAsArrayBuffer(file);
            const workbook = this.XLSX.read(data, { type: 'array', cellDates: true });

            const results = {};

            for (const sheetName of workbook.SheetNames) {
                const worksheet = workbook.Sheets[sheetName];
                const jsonData = this.XLSX.utils.sheet_to_json(worksheet, {
                    header: options.header || 1,
                    raw: options.raw || false
                });

                const headers = this.extractHeaders(worksheet);
                const processedData = this.processData(jsonData, headers, `${file.name} - ${sheetName}`);

                results[sheetName] = {
                    data: processedData,
                    headers: headers,
                    rowCount: processedData.length,
                    worksheet: worksheet
                };
            }

            return {
                success: true,
                sheets: results,
                sheetNames: workbook.SheetNames,
                fileInfo: {
                    name: file.name,
                    size: file.size,
                    type: file.type
                }
            };

        } catch (error) {
            console.error('多工作表解析错误:', error);
            return {
                success: false,
                error: error.message,
                sheets: {}
            };
        }
    }

    // 处理数据
    processData(jsonData, headers, sourceName) {
        return jsonData.map((row, index) => {
            const processedRow = {
                _id: `${sourceName}_${index}`,
                _source: sourceName,
                _rowNumber: index + 2, // 考虑表头行
                _raw: { ...row }
            };

            // 复制所有字段
            Object.keys(row).forEach(key => {
                const value = row[key];

                // 处理日期
                if (value instanceof Date) {
                    processedRow[key] = this.formatDate(value);
                } else if (typeof value === 'string' && this.looksLikeDate(value)) {
                    processedRow[key] = this.normalizeDate(value);
                } else {
                    processedRow[key] = value;
                }

                // 处理数字
                if (typeof value === 'number') {
                    processedRow[`${key}_num`] = value;
                }
            });

            // 添加标准字段映射（将在后续步骤中完成）
            processedRow._standardFields = this.mapToStandardFields(row, headers);

            return processedRow;
        });
    }

    // 提取表头
    extractHeaders(worksheet) {
        const headers = [];
        const range = this.XLSX.utils.decode_range(worksheet['!ref']);

        // 获取第一行的所有单元格
        for (let col = range.s.c; col <= range.e.c; col++) {
            const cellAddress = this.XLSX.utils.encode_cell({ r: range.s.r, c: col });
            const cell = worksheet[cellAddress];

            // 使用中文列名（列1、列2...），与CSV保持一致
            const defaultName = `列${col + 1}`;

            if (cell) {
                headers.push({
                    key: cellAddress,
                    name: cell.v || defaultName,
                    index: col,
                    type: this.guessDataType(cell)
                });
            } else {
                headers.push({
                    key: cellAddress,
                    name: defaultName,
                    index: col,
                    type: 'unknown'
                });
            }
        }

        return headers;
    }

    // 猜测数据类型
    guessDataType(cell) {
        if (!cell) return 'unknown';

        if (cell.t === 'n') {
            // 数字
            return 'number';
        } else if (cell.t === 'd') {
            // 日期
            return 'date';
        } else if (cell.t === 'b') {
            // 布尔值
            return 'boolean';
        } else if (cell.t === 'e') {
            // 错误
            return 'error';
        } else if (cell.t === 's') {
            // 字符串
            // 检查是否是日期字符串
            if (this.looksLikeDate(cell.v)) {
                return 'date';
            }
            // 检查是否是数字字符串
            if (!isNaN(cell.v) && cell.v.trim() !== '') {
                return 'number';
            }
            return 'string';
        }

        return 'unknown';
    }

    // 映射到标准字段
    mapToStandardFields(row, headers) {
        const standardFields = {};

        // 常见的标准字段名称（扩展版）
        const fieldPatterns = {
            date: [
                '日期', '交易日期', '时间', '交易时间', 'date', 'time', 'Date', 'Time', 'DATE', 'TIME',
                '交易日期时间', '记账日期', '发生日期', '业务日期', '记账时间', '操作时间', '入账日期'
            ],
            amount: [
                '金额', '交易金额', '收入', '支出', '借方', '贷方', 'amount', '交易金额', '收入金额', '支出金额',
                'Amount', 'AMOUNT', '交易额', '发生额', '收入/支出', '借贷金额', '交易金额(元)', '金额(元)',
                '收入金额(元)', '支出金额(元)', '借方金额', '贷方金额'
            ],
            balance: [
                '余额', '账户余额', 'balance', '余额', 'Balance', 'BALANCE', '账户余额(元)', '余额(元)',
                '当前余额', '交易后余额', '账户余额', '结余'
            ],
            counterparty: [
                '对方', '对方户名', '对方账号', '对手方', 'counterparty', '对方名称', '对方户名', '对方账户',
                '对方户名/账号', '对手方名称', '收款人', '付款人', '交易对手', '对方信息'
            ],
            description: [
                '摘要', '备注', '描述', '用途', 'description', '摘要', 'Description', 'DESCRIPTION',
                '交易摘要', '交易描述', '业务描述', '用途说明', '备注信息', '附言'
            ],
            type: [
                '类型', '交易类型', 'type', 'Type', 'TYPE', '业务类型', '交易性质'
            ],
            incomeExpenseType: [
                '收支类型', '收付类型', '收付标志', '收入支出类型', '借贷方向'
            ]
        };

        headers.forEach(header => {
            const headerName = header.name.toLowerCase().replace(/\s/g, '');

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
                        standardFields[standardField] = header.name;
                        break;
                    }
                }
                if (standardFields[standardField]) break;
            }
        });

        return standardFields;
    }

    // 读取文件为ArrayBuffer
    readFileAsArrayBuffer(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(new Error('文件读取失败'));
            reader.readAsArrayBuffer(file);
        });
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
            /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/ // ISO格式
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
        const chineseDate = dateStr.replace(/年|月|日/g, '-').replace(/-$/, '');
        const date2 = new Date(chineseDate);
        if (!isNaN(date2.getTime())) {
            return this.formatDate(date2);
        }

        // 无法解析，返回原字符串
        return dateStr;
    }

    // 获取工作表信息
    getSheetInfo(workbook) {
        return workbook.SheetNames.map(name => {
            const worksheet = workbook.Sheets[name];
            const range = this.XLSX.utils.decode_range(worksheet['!ref']);
            return {
                name: name,
                rows: range.e.r - range.s.r + 1,
                columns: range.e.c - range.s.c + 1,
                cellCount: (range.e.r - range.s.r + 1) * (range.e.c - range.s.c + 1)
            };
        });
    }

    // 导出数据为Excel
    exportToExcel(data, sheetName = 'Sheet1', options = {}) {
        const defaultOptions = {
            header: options.headers || Object.keys(data[0] || {}),
        };

        const worksheet = this.XLSX.utils.json_to_sheet(data, defaultOptions);
        const workbook = this.XLSX.utils.book_new();
        this.XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

        return workbook;
    }

    // 生成下载链接
    createDownloadLink(workbook, fileName = 'data.xlsx') {
        const wbout = this.XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
        const blob = new Blob([wbout], { type: 'application/octet-stream' });
        const url = URL.createObjectURL(blob);

        return {
            url,
            fileName,
            download: () => {
                const link = document.createElement('a');
                link.href = url;
                link.download = fileName;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                setTimeout(() => URL.revokeObjectURL(url), 100);
            }
        };
    }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ExcelParser;
}

// 浏览器全局变量
if (typeof window !== 'undefined') {
    window.ExcelParser = ExcelParser;
}