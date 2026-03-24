// Excel生成模块
// 使用SheetJS库生成Excel文件

class ExcelGenerator {
    constructor() {
        this.XLSX = window.XLSX; // 依赖全局XLSX对象
        if (!this.XLSX) {
            throw new Error('SheetJS (XLSX) 库未加载。请确保在ExcelGenerator之前加载xlsx.full.min.js');
        }

        this.dayjs = window.dayjs; // 依赖全局dayjs对象
    }

    // 生成Excel文件
    generateExcel(data, options = {}) {
        const defaultOptions = {
            fileName: '银行流水导出.xlsx',
            sheetName: '银行流水',
            includeSummary: true,
            includeRawData: false,
            format: 'standard',
            dateFormat: 'yyyy-mm-dd hh:mm:ss',
            numberFormat: '#,##0.00',
            headerStyle: {
                font: { bold: true, color: { rgb: 'FFFFFF' } },
                fill: { fgColor: { rgb: '4472C4' } },
                alignment: { horizontal: 'center', vertical: 'center' }
            },
            dataStyles: {
                date: { numFmt: 'yyyy-mm-dd hh:mm:ss' },
                amount: { numFmt: '#,##0.00' },
                balance: { numFmt: '#,##0.00' }
            },
            ...options
        };

        try {
            // 创建工作簿
            const workbook = this.XLSX.utils.book_new();

            // 生成主数据工作表
            const mainSheet = this.generateMainSheet(data, defaultOptions);
            this.XLSX.utils.book_append_sheet(workbook, mainSheet.worksheet, defaultOptions.sheetName);

            // 生成汇总工作表
            if (defaultOptions.includeSummary) {
                const summarySheet = this.generateSummarySheet(data, defaultOptions);
                this.XLSX.utils.book_append_sheet(workbook, summarySheet.worksheet, '汇总统计');
            }

            // 生成原始数据工作表（如果需要）
            if (defaultOptions.includeRawData) {
                const rawSheet = this.generateRawDataSheet(data, defaultOptions);
                this.XLSX.utils.book_append_sheet(workbook, rawSheet.worksheet, '原始数据');
            }

            // 应用样式
            this.applyWorkbookStyles(workbook, defaultOptions);

            // 生成下载链接
            const downloadInfo = this.createDownloadLink(workbook, defaultOptions.fileName);

            return {
                success: true,
                workbook: workbook,
                downloadInfo: downloadInfo,
                sheets: workbook.SheetNames,
                stats: {
                    totalRows: data.length,
                    sheetCount: workbook.SheetNames.length
                }
            };

        } catch (error) {
            console.error('Excel生成错误:', error);
            return {
                success: false,
                error: error.message,
                workbook: null
            };
        }
    }

    // 生成主数据工作表
    generateMainSheet(data, options) {
        // 定义列配置
        const columns = this.getColumnConfig(options.format);

        // 准备数据
        const sheetData = this.prepareSheetData(data, columns, options);

        // 创建表头
        const headers = columns.map(col => col.title);

        // 创建工作表数据
        const worksheetData = [headers];
        worksheetData.push(...sheetData);

        // 创建工作表
        const worksheet = this.XLSX.utils.aoa_to_sheet(worksheetData);

        // 设置列宽
        const colWidths = columns.map(col => ({
            wch: col.width || 15
        }));
        worksheet['!cols'] = colWidths;

        // 设置范围
        const range = this.XLSX.utils.decode_range(worksheet['!ref']);
        const totalRows = worksheetData.length;
        const totalCols = headers.length;

        // 应用样式
        this.applySheetStyles(worksheet, range, columns, options);

        return {
            worksheet,
            range,
            totalRows,
            totalCols,
            columns
        };
    }

    // 生成汇总工作表
    generateSummarySheet(data, options) {
        // 计算统计信息
        const stats = this.calculateStatistics(data);

        // 汇总数据
        const summaryData = [
            ['汇总统计', ''],
            ['生成时间', new Date().toLocaleString('zh-CN')],
            ['数据来源', '银行流水解析工具'],
            ['', ''],
            ['基本统计', ''],
            ['总记录数', stats.totalRecords],
            ['时间范围', `${stats.dateRange.start} 至 ${stats.dateRange.end}`],
            ['时间跨度', `${stats.dateRange.days} 天`],
            ['', ''],
            ['金额统计', ''],
            ['总金额', stats.amountStats.total],
            ['平均金额', stats.amountStats.avg],
            ['最小金额', stats.amountStats.min],
            ['最大金额', stats.amountStats.max],
            ['', ''],
            ['收支统计', ''],
            ['总收入', stats.incomeExpense.income],
            ['总支出', stats.incomeExpense.expense],
            ['净收入', stats.incomeExpense.net],
            ['收入笔数', stats.incomeExpense.incomeCount],
            ['支出笔数', stats.incomeExpense.expenseCount],
            ['', ''],
            ['其他统计', ''],
            ['对方账户数', stats.counterpartyCount],
            ['数据来源数', stats.sourceCount],
            ['数据来源', stats.sources.join(', ')]
        ];

        // 创建工作表
        const worksheet = this.XLSX.utils.aoa_to_sheet(summaryData);

        // 设置列宽
        worksheet['!cols'] = [
            { wch: 15 },
            { wch: 25 }
        ];

        // 应用样式
        const range = this.XLSX.utils.decode_range(worksheet['!ref']);
        this.applySummaryStyles(worksheet, range, options);

        return {
            worksheet,
            range,
            stats: stats
        };
    }

    // 生成原始数据工作表
    generateRawDataSheet(data, options) {
        // 获取所有可能的字段
        const allFields = new Set();
        data.forEach(row => {
            Object.keys(row).forEach(key => {
                if (!key.startsWith('_')) {
                    allFields.add(key);
                }
            });
        });

        const fields = Array.from(allFields);
        const headers = fields;

        // 准备数据
        const worksheetData = [headers];
        data.forEach(row => {
            const rowData = fields.map(field => row[field] || '');
            worksheetData.push(rowData);
        });

        // 创建工作表
        const worksheet = this.XLSX.utils.aoa_to_sheet(worksheetData);

        // 设置列宽
        const colWidths = fields.map(() => ({ wch: 15 }));
        worksheet['!cols'] = colWidths;

        return {
            worksheet,
            fields,
            totalRows: data.length + 1,
            totalCols: fields.length
        };
    }

    // 获取列配置
    getColumnConfig(format = 'standard') {
        // 统一的输出字段配置（与 FieldMappingManager.outputFields 一致）
        const baseOutputFields = [
            { key: 'date', title: '交易时间', width: 20, type: 'date' },
            { key: 'cardNumber', title: '交易卡号', width: 20, type: 'string' },
            { key: 'accountNumber', title: '交易账号', width: 20, type: 'string' },
            { key: 'amount', title: '交易金额', width: 15, type: 'amount' },
            { key: 'balance', title: '账户余额', width: 15, type: 'balance' },
            { key: 'counterparty', title: '对手户名', width: 20, type: 'string' },
            { key: 'counterpartyAccount', title: '对手账号', width: 20, type: 'string' },
            { key: 'counterpartyBank', title: '对手开户银行', width: 20, type: 'string' },
            { key: 'counterpartyIdCard', title: '对手身份证号', width: 20, type: 'string' },
            { key: 'counterpartyCardNumber', title: '对手银行卡号', width: 20, type: 'string' },
            { key: 'description', title: '交易描述', width: 30, type: 'string' },
            { key: 'type', title: '交易类型', width: 15, type: 'string' },
            { key: 'incomeExpenseType', title: '收支类型', width: 15, type: 'string' },
            { key: 'location', title: '交易地点', width: 20, type: 'string' }
        ];

        const configs = {
            standard: [
                ...baseOutputFields.slice(0, 6), // date, cardNumber, amount, balance, counterparty, description
                { key: '_source', title: '来源文件', width: 20, type: 'string' }
            ],
            detailed: [
                ...baseOutputFields,
                { key: '_source', title: '来源文件', width: 20, type: 'string' }
            ],
            minimal: [
                { key: 'date', title: '日期', width: 15, type: 'date' },
                { key: 'amount', title: '金额', width: 12, type: 'amount' },
                { key: 'description', title: '说明', width: 25, type: 'string' }
            ]
        };

        return configs[format] || configs.standard;
    }

    // 准备工作表数据
    prepareSheetData(data, columns, options) {
        return data.map(row => {
            return columns.map(col => {
                let value = row[col.key];

                // 处理标准字段
                if (!value && row._standard && row._standard[col.key] !== undefined) {
                    value = row._standard[col.key];
                }

                // 根据类型格式化
                switch (col.type) {
                    case 'date':
                        if (value && this.dayjs) {
                            const date = this.dayjs(value);
                            if (date.isValid()) {
                                return date.toDate();
                            }
                        }
                        return value || '';

                    case 'amount':
                    case 'balance':
                        if (value === null || value === undefined) return '';
                        const num = parseFloat(value);
                        return isNaN(num) ? value : num;

                    default:
                        return value || '';
                }
            });
        });
    }

    // 计算统计信息
    calculateStatistics(data) {
        if (!data || data.length === 0) {
            return {
                totalRecords: 0,
                dateRange: { start: '', end: '', days: 0 },
                amountStats: { total: 0, avg: 0, min: 0, max: 0 },
                incomeExpense: { income: 0, expense: 0, net: 0, incomeCount: 0, expenseCount: 0 },
                counterpartyCount: 0,
                sourceCount: 0,
                sources: []
            };
        }

        // 日期范围
        const dates = data
            .map(row => {
                const dateStr = row.date || (row._standard && row._standard.date);
                if (dateStr && this.dayjs) {
                    const date = this.dayjs(dateStr);
                    return date.isValid() ? date : null;
                }
                return null;
            })
            .filter(date => date !== null)
            .sort((a, b) => a.valueOf() - b.valueOf());

        const dateRange = dates.length > 0
            ? {
                start: dates[0].format('YYYY-MM-DD HH:mm:ss'),
                end: dates[dates.length - 1].format('YYYY-MM-DD HH:mm:ss'),
                days: dates[dates.length - 1].diff(dates[0], 'day')
            }
            : { start: '', end: '', days: 0 };

        // 金额统计
        const amounts = data.map(row => {
            const amount = row.amount || (row._standard && row._standard.amount);
            return amount ? parseFloat(amount) : 0;
        }).filter(amount => !isNaN(amount));

        const totalAmount = amounts.reduce((sum, amount) => sum + amount, 0);
        const avgAmount = amounts.length > 0 ? totalAmount / amounts.length : 0;
        const minAmount = amounts.length > 0 ? Math.min(...amounts) : 0;
        const maxAmount = amounts.length > 0 ? Math.max(...amounts) : 0;

        // 收支统计
        const incomes = amounts.filter(amount => amount >= 0);
        const expenses = amounts.filter(amount => amount < 0);
        const totalIncome = incomes.reduce((sum, amount) => sum + amount, 0);
        const totalExpense = Math.abs(expenses.reduce((sum, amount) => sum + amount, 0));
        const netAmount = totalIncome - totalExpense;

        // 对方账户统计
        const counterparties = new Set();
        data.forEach(row => {
            const counterparty = row.counterparty || (row._standard && row._standard.counterparty);
            if (counterparty) {
                counterparties.add(counterparty);
            }
        });

        // 数据来源统计
        const sources = new Set(data.map(row => row._source).filter(source => source));

        return {
            totalRecords: data.length,
            dateRange,
            amountStats: {
                total: parseFloat(totalAmount.toFixed(2)),
                avg: parseFloat(avgAmount.toFixed(2)),
                min: parseFloat(minAmount.toFixed(2)),
                max: parseFloat(maxAmount.toFixed(2))
            },
            incomeExpense: {
                income: parseFloat(totalIncome.toFixed(2)),
                expense: parseFloat(totalExpense.toFixed(2)),
                net: parseFloat(netAmount.toFixed(2)),
                incomeCount: incomes.length,
                expenseCount: expenses.length
            },
            counterpartyCount: counterparties.size,
            sourceCount: sources.size,
            sources: Array.from(sources)
        };
    }

    // 应用工作表样式
    applySheetStyles(worksheet, range, columns, options) {
        if (!worksheet['!merges']) {
            worksheet['!merges'] = [];
        }

        // 应用表头样式
        for (let col = range.s.c; col <= range.e.c; col++) {
            const cellAddress = this.XLSX.utils.encode_cell({ r: range.s.r, c: col });
            if (!worksheet[cellAddress]) continue;

            // 设置表头样式
            worksheet[cellAddress].s = {
                ...options.headerStyle,
                border: {
                    top: { style: 'thin', color: { rgb: '000000' } },
                    bottom: { style: 'thin', color: { rgb: '000000' } },
                    left: { style: 'thin', color: { rgb: '000000' } },
                    right: { style: 'thin', color: { rgb: '000000' } }
                }
            };
        }

        // 应用数据行样式
        for (let row = range.s.r + 1; row <= range.e.r; row++) {
            for (let col = range.s.c; col <= range.e.c; col++) {
                const cellAddress = this.XLSX.utils.encode_cell({ r: row, c: col });
                if (!worksheet[cellAddress]) continue;

                const columnConfig = columns[col];
                if (!columnConfig) continue;

                // 基本样式
                const baseStyle = {
                    border: {
                        left: { style: 'thin', color: { rgb: 'DDDDDD' } },
                        right: { style: 'thin', color: { rgb: 'DDDDDD' } },
                        top: { style: 'thin', color: { rgb: 'DDDDDD' } },
                        bottom: { style: 'thin', color: { rgb: 'DDDDDD' } }
                    },
                    alignment: { vertical: 'center' }
                };

                // 根据列类型添加特殊样式
                switch (columnConfig.type) {
                    case 'date':
                        baseStyle.numFmt = options.dateFormat;
                        break;
                    case 'amount':
                    case 'balance':
                        baseStyle.numFmt = options.numberFormat;
                        // 金额为负时显示为红色
                        if (worksheet[cellAddress].v < 0) {
                            baseStyle.font = { color: { rgb: 'FF0000' } };
                        }
                        break;
                }

                // 交替行背景色
                if (row % 2 === 0) {
                    baseStyle.fill = { fgColor: { rgb: 'F2F2F2' } };
                }

                worksheet[cellAddress].s = baseStyle;
            }
        }

        // 冻结首行
        worksheet['!freeze'] = {
            xSplit: 0,
            ySplit: 1,
            topLeftCell: 'A2',
            activePane: 'bottomRight'
        };
    }

    // 应用汇总工作表样式
    applySummaryStyles(worksheet, range, options) {
        if (!worksheet['!merges']) {
            worksheet['!merges'] = [];
        }

        // 合并标题单元格
        worksheet['!merges'].push({ s: { r: 0, c: 0 }, e: { r: 0, c: 1 } });

        // 应用样式
        for (let row = range.s.r; row <= range.e.r; row++) {
            for (let col = range.s.c; col <= range.e.c; col++) {
                const cellAddress = this.XLSX.utils.encode_cell({ r: row, c: col });
                if (!worksheet[cellAddress]) continue;

                let cellStyle = {};

                // 标题行
                if (row === 0) {
                    cellStyle = {
                        font: { bold: true, size: 14, color: { rgb: 'FFFFFF' } },
                        fill: { fgColor: { rgb: '4472C4' } },
                        alignment: { horizontal: 'center', vertical: 'center' },
                        border: {
                            top: { style: 'thin', color: { rgb: '000000' } },
                            bottom: { style: 'thin', color: { rgb: '000000' } },
                            left: { style: 'thin', color: { rgb: '000000' } },
                            right: { style: 'thin', color: { rgb: '000000' } }
                        }
                    };
                }
                // 分组标题行
                else if ([4, 9, 16, 22].includes(row)) {
                    cellStyle = {
                        font: { bold: true, size: 12 },
                        fill: { fgColor: { rgb: 'D9E1F2' } },
                        border: {
                            top: { style: 'thin', color: { rgb: '000000' } },
                            bottom: { style: 'thin', color: { rgb: '000000' } },
                            left: { style: 'thin', color: { rgb: '000000' } },
                            right: { style: 'thin', color: { rgb: '000000' } }
                        }
                    };
                }
                // 数据行
                else {
                    cellStyle = {
                        border: {
                            left: { style: 'thin', color: { rgb: 'DDDDDD' } },
                            right: { style: 'thin', color: { rgb: 'DDDDDD' } },
                            top: { style: 'thin', color: { rgb: 'DDDDDD' } },
                            bottom: { style: 'thin', color: { rgb: 'DDDDDD' } }
                        }
                    };

                    // 金额列的特殊格式
                    if (col === 1 && typeof worksheet[cellAddress].v === 'number') {
                        cellStyle.numFmt = options.numberFormat;
                    }

                    // 交替行背景色
                    if (row % 2 === 0) {
                        cellStyle.fill = { fgColor: { rgb: 'F2F2F2' } };
                    }
                }

                worksheet[cellAddress].s = cellStyle;
            }
        }
    }

    // 应用工作簿样式
    applyWorkbookStyles(workbook, options) {
        // 这里可以添加工作簿级别的样式设置
        // 例如：默认字体、主题等
    }

    // 创建下载链接
    createDownloadLink(workbook, fileName) {
        const wbout = this.XLSX.write(workbook, {
            bookType: 'xlsx',
            type: 'array',
            bookSST: false
        });

        const blob = new Blob([wbout], { type: 'application/octet-stream' });
        const url = URL.createObjectURL(blob);

        return {
            url,
            fileName,
            blob,
            download: () => {
                const link = document.createElement('a');
                link.href = url;
                link.download = fileName;
                link.style.display = 'none';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);

                // 清理URL对象
                setTimeout(() => {
                    URL.revokeObjectURL(url);
                }, 100);
            }
        };
    }

    // 导出为Base64字符串
    exportToBase64(workbook) {
        const wbout = this.XLSX.write(workbook, {
            bookType: 'xlsx',
            type: 'base64'
        });

        return wbout;
    }

    // 导出为二进制数据
    exportToBinary(workbook) {
        const wbout = this.XLSX.write(workbook, {
            bookType: 'xlsx',
            type: 'binary'
        });

        return wbout;
    }

    // 导出为Data URL
    exportToDataURL(workbook) {
        const base64 = this.exportToBase64(workbook);
        return `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${base64}`;
    }

    // 生成简单的工作表（快速导出）
    quickExport(data, fileName = '导出数据.xlsx') {
        if (!data || data.length === 0) {
            throw new Error('没有数据可导出');
        }

        // 使用默认选项生成Excel
        const result = this.generateExcel(data, {
            fileName,
            includeSummary: false,
            includeRawData: false
        });

        if (result.success) {
            result.downloadInfo.download();
        }

        return result;
    }

    // 批量导出多个数据集
    batchExport(datasets, options = {}) {
        const defaultOptions = {
            fileName: '批量导出.zip',
            includeSummary: true,
            ...options
        };

        // 创建ZIP文件（需要JSZip库）
        if (typeof JSZip === 'undefined') {
            throw new Error('JSZip 库未加载。批量导出需要JSZip库。');
        }

        const zip = new JSZip();

        // 为每个数据集创建Excel文件
        datasets.forEach((dataset, index) => {
            const result = this.generateExcel(dataset.data, {
                fileName: `数据集_${index + 1}.xlsx`,
                sheetName: dataset.name || `数据集${index + 1}`,
                includeSummary: defaultOptions.includeSummary
            });

            if (result.success) {
                const excelData = this.exportToBinary(result.workbook);
                zip.file(`数据集_${index + 1}.xlsx`, excelData, { binary: true });
            }
        });

        // 添加汇总文件
        const summaryData = this.createBatchSummary(datasets);
        const summaryResult = this.generateExcel(summaryData, {
            fileName: '汇总.xlsx',
            sheetName: '批量汇总',
            includeSummary: false
        });

        if (summaryResult.success) {
            const summaryExcelData = this.exportToBinary(summaryResult.workbook);
            zip.file('汇总.xlsx', summaryExcelData, { binary: true });
        }

        // 生成ZIP文件
        return zip.generateAsync({ type: 'blob' }).then(blob => {
            const url = URL.createObjectURL(blob);
            return {
                success: true,
                url,
                fileName: defaultOptions.fileName,
                fileCount: datasets.length + 1,
                download: () => {
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = defaultOptions.fileName;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    setTimeout(() => URL.revokeObjectURL(url), 100);
                }
            };
        });
    }

    // 创建批量汇总数据
    createBatchSummary(datasets) {
        const summaryData = [];

        datasets.forEach((dataset, index) => {
            const stats = this.calculateStatistics(dataset.data);

            summaryData.push({
                '数据集名称': dataset.name || `数据集${index + 1}`,
                '记录数': stats.totalRecords,
                '时间范围': `${stats.dateRange.start} 至 ${stats.dateRange.end}`,
                '总金额': stats.amountStats.total,
                '总收入': stats.incomeExpense.income,
                '总支出': stats.incomeExpense.expense,
                '净收入': stats.incomeExpense.net,
                '对方账户数': stats.counterpartyCount,
                '数据来源': dataset.source || '未知'
            });
        });

        return summaryData;
    }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ExcelGenerator;
}

// 浏览器全局变量
if (typeof window !== 'undefined') {
    window.ExcelGenerator = ExcelGenerator;
}