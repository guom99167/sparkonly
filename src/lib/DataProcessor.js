// 数据处理模块
// 负责数据清洗、转换、合并和排序

class DataProcessor {
    constructor() {
        this.dayjs = window.dayjs; // 依赖全局dayjs对象
        if (!this.dayjs) {
            throw new Error('Day.js 库未加载。请确保在DataProcessor之前加载dayjs.min.js');
        }
    }

    // 合并多个数据集
    mergeDatasets(datasets, options = {}) {
        const defaultOptions = {
            removeDuplicates: true,
            sortBy: 'date',
            sortOrder: 'desc',
            includeSourceInfo: true,
            normalizeFields: true,
            ...options
        };

        if (!datasets || datasets.length === 0) {
            return [];
        }

        // 合并所有数据
        let mergedData = [];
        datasets.forEach((dataset, sourceIndex) => {
            const sourceName = dataset.source || `文件${sourceIndex + 1}`;

            dataset.data.forEach((row, rowIndex) => {
                const processedRow = this.processRow(row, sourceName, defaultOptions);

                // 添加来源信息
                if (defaultOptions.includeSourceInfo) {
                    processedRow._source = sourceName;
                    processedRow._sourceIndex = sourceIndex;
                    processedRow._originalRow = rowIndex;
                }

                mergedData.push(processedRow);
            });
        });

        // 去重
        if (defaultOptions.removeDuplicates) {
            mergedData = this.removeDuplicates(mergedData);
        }

        // 排序
        if (defaultOptions.sortBy) {
            mergedData = this.sortData(mergedData, defaultOptions.sortBy, defaultOptions.sortOrder);
        }

        return mergedData;
    }

    // 处理单行数据
    processRow(row, sourceName, options) {
        const processedRow = { ...row };

        // 标准化字段
        if (options.normalizeFields) {
            processedRow._standard = this.extractStandardFields(row);

            console.log('📊 processRow 提取标准字段结果:', {
                _standard: processedRow._standard,
                originalDate: processedRow.date,
                originalAmount: processedRow.amount,
                _standardFields: processedRow._standardFields
            });

            // 严格使用 _standard 中的值
            // 注意：_standard 中始终包含所有字段（初始化为null），所以总能获取到值
            const getStandardValue = (field) => {
                // _standard 在 extractStandardFields 中已包含所有字段的默认值
                return processedRow._standard[field];
            };

            // 严格使用 _standard 中的值，不回退到原始行数据
            // 用户手动映射列后，严格输出对应列的数据，即使为空也不从其他列获取
            processedRow.date = getStandardValue('date');
            processedRow.time = getStandardValue('time');
            processedRow.amount = getStandardValue('amount');
            processedRow.balance = getStandardValue('balance');
            processedRow.counterparty = getStandardValue('counterparty');
            processedRow.counterpartyAccount = getStandardValue('counterpartyAccount');
            processedRow.counterpartyBank = getStandardValue('counterpartyBank');
            processedRow.counterpartyIdCard = getStandardValue('counterpartyIdCard');
            processedRow.description = getStandardValue('description');
            processedRow.cardNumber = getStandardValue('cardNumber');
            processedRow.accountNumber = getStandardValue('accountNumber');
            processedRow.type = getStandardValue('type');
            processedRow.location = getStandardValue('location');
            processedRow.ipAddress = getStandardValue('ipAddress');
            processedRow.macAddress = getStandardValue('macAddress');
            processedRow.serialNo = getStandardValue('serialNo');
            processedRow.transType = getStandardValue('transType');
            processedRow.isSuccess = getStandardValue('isSuccess');

            console.log('✅ processRow 最终字段值:', {
                date: processedRow.date,
                amount: processedRow.amount,
                counterparty: processedRow.counterparty
            });
        }

        // 确保日期是标准格式
        if (processedRow.date) {
            processedRow.date = this.normalizeDate(processedRow.date, processedRow._dateFormat);
            processedRow._timestamp = this.dateToTimestamp(processedRow.date);
        }

        // 确保金额是数字
        if (processedRow.amount !== undefined) {
            processedRow.amount = this.normalizeAmount(processedRow.amount);
            processedRow._amountNum = processedRow.amount;
            processedRow._isIncome = processedRow.amount >= 0;
        }

        // 确保余额是数字
        if (processedRow.balance !== undefined) {
            processedRow.balance = this.normalizeAmount(processedRow.balance);
            processedRow._balanceNum = processedRow.balance;
        }

        // ========== 计算字段 ==========
        this.addComputedFields(processedRow);

        // 添加处理标记
        processedRow._processed = true;
        processedRow._processedAt = new Date().toISOString();

        return processedRow;
    }

    // 添加计算字段（资金分析专用）
    addComputedFields(row) {
        if (!row.date) return;

        try {
            const dateObj = this.dayjs ? this.dayjs(row.date) : new Date(row.date);
            if (!dateObj.isValid || isNaN(dateObj.getTime?.() || dateObj.valueOf?.())) return;

            const date = dateObj.toDate ? dateObj.toDate() : dateObj;

            // ========== 时间维度 ==========
            // 交易日期（纯日期部分）
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            row._transDate = `${year}-${month}-${day}`;

            // 交易小时
            row._transHour = date.getHours();

            // 交易时段
            const hour = date.getHours();
            if (hour >= 0 && hour < 6) {
                row._timePeriod = '凌晨(0-6)';
            } else if (hour >= 6 && hour < 12) {
                row._timePeriod = '上午(6-12)';
            } else if (hour >= 12 && hour < 18) {
                row._timePeriod = '下午(12-18)';
            } else {
                row._timePeriod = '晚上(18-24)';
            }

            // 星期几
            const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
            row._weekDay = weekDays[date.getDay()];
            row._isWeekend = date.getDay() === 0 || date.getDay() === 6;

            // ========== 金额维度 ==========
            if (row.amount !== undefined && row.amount !== null) {
                const amount = parseFloat(row.amount);

                // 资金流向（可视化）
                row._flowDirection = amount >= 0 ? '↑收入' : '↓支出';

                // 资金净额（带符号）
                row._netAmount = amount >= 0 ? amount : -amount;

                // 金额级别
                const absAmount = Math.abs(amount);
                if (absAmount >= 1000000) {
                    row._amountLevel = '特大额(≥100万)';
                } else if (absAmount >= 500000) {
                    row._amountLevel = '大额(50-100万)';
                } else if (absAmount >= 100000) {
                    row._amountLevel = '中大额(10-50万)';
                } else if (absAmount >= 10000) {
                    row._amountLevel = '中等(1-10万)';
                } else {
                    row._amountLevel = '小额(<1万)';
                }

                // 是否大额交易（阈值50万）
                row._isLargeAmount = absAmount >= 500000;
            }

            // ========== 风险标记 ==========
            // 是否夜间交易（23:00-05:00）
            row._isNightTrans = hour >= 23 || hour < 5;

            // 是否现金交易
            const cashIndicators = ['现金', '取现', '存款', 'ATM', '柜面', '柜台'];
            const transType = String(row.transType || '').toLowerCase();
            const summary = String(row.summary || row.description || '').toLowerCase();
            const cashFlag = String(row.cashFlag || '').toLowerCase();
            row._isCash = cashIndicators.some(k =>
                transType.includes(k) || summary.includes(k) || cashFlag.includes(k)
            );

            // 是否跨行交易
            const location = String(row.location || row.transBranch || '');
            row._isCrossBank = location.includes('跨行') ||
                               (row.counterpartyBank && !location.includes(row.counterpartyBank));

            // 对手账户类型判断
            const counterpartyAcc = String(row.counterpartyAccount || '');
            if (counterpartyAcc.length === 16 || counterpartyAcc.length === 19) {
                // 银行卡号特征
                if (counterpartyAcc.startsWith('62')) {
                    row._counterpartyType = '借记卡';
                } else if (counterpartyAcc.startsWith('37') || counterpartyAcc.startsWith('4')) {
                    row._counterpartyType = '信用卡';
                } else {
                    row._counterpartyType = '银行卡';
                }
            } else if (counterpartyAcc.length === 11 || counterpartyAcc.includes('@')) {
                row._counterpartyType = '第三方支付';
            } else if (counterpartyAcc.length > 19) {
                row._counterpartyType = '对公账户';
            } else {
                row._counterpartyType = '其他';
            }

            // 交易是否成功标准化
            const successStatus = String(row.isSuccess || '').toLowerCase();
            row._isSuccessStd = successStatus.includes('成功') ||
                               successStatus.includes('01') ||
                               successStatus.includes('success') ||
                               successStatus.includes('true');

        } catch (e) {
            // 计算字段出错不影响主流程
            console.warn('计算字段生成失败:', e);
        }
    }

    // 提取标准字段
    extractStandardFields(row) {
        const standardFields = {
            date: null,
            time: null,
            amount: null,
            balance: null,
            counterparty: null,
            counterpartyAccount: null,
            counterpartyBank: null,
            counterpartyIdCard: null,
            description: null,
            cardNumber: null,
            accountNumber: null,
            type: null,
            incomeExpenseType: null,
            location: null,
            ipAddress: null,
            macAddress: null,
            serialNo: null,
            transType: null,
            isSuccess: null
        };

        // 调试：记录输入数据
        console.log('🔍 DataProcessor.extractStandardFields 输入:', {
            rowKeys: Object.keys(row),
            hasStandardFields: !!row._standardFields,
            standardFields: row._standardFields || {}
        });

        // 优先使用_standardFields映射
        if (row._standardFields) {
            // 处理标准字段映射
            // 新版格式：_standardFields[field] 直接存储值
            // 旧版格式：_standardFields[field] 存储字段名，需要通过 row[fieldName] 获取值
            Object.keys(standardFields).forEach(field => {
                // 只跳过 undefined，保留 null 和空字符串（表示用户明确映射了空列）
                if (row._standardFields[field] === undefined) {
                    return;
                }

                // 判断是新版格式（直接存储值）还是旧版格式（存储字段名）
                const mappedValue = row._standardFields[field];
                let value;

                // 判断是存储字段名（用户映射）还是直接存储值（自动检测）
                // 策略：如果 mappedValue 是 row 的一个键，则认为是字段名，从 row 取值
                // 否则，直接使用 mappedValue 作为值
                if (typeof mappedValue === 'string' && mappedValue in row) {
                    // 用户映射格式：mappedValue 是字段名，从 row 中取值
                    value = row[mappedValue];
                } else {
                    // 自动检测格式：mappedValue 直接是值（日期、数字等非字符串类型，或字符串值但不在 row 键中）
                    value = mappedValue;
                }

                // 简化验证逻辑：直接接受映射的值，不进行复杂验证
                // 用户手动映射后，直接输出对应列的数据，不根据内容再行匹配
                let shouldUseValue = true;

                // 只进行基本的数据类型验证，不验证内容是否符合预期
                switch (field) {
                    case 'date':
                        // 日期字段：只要不是null/undefined就接受
                        shouldUseValue = value !== null && value !== undefined;
                        break;
                    case 'amount':
                    case 'balance':
                        // 金额字段：接受任何值（包括null），由后续处理决定
                        shouldUseValue = true;
                        break;
                    default:
                        // 其他字段：直接接受映射的值
                        shouldUseValue = true;
                }

                if (shouldUseValue) {
                    standardFields[field] = value;
                }
            });

            // 特殊处理：如果有独立的收入/支出字段，合并为amount
            let amountIn = null;
            let amountOut = null;

            // 检查是否有amountIn映射（支持新旧两种格式）
            if (row._standardFields.amountIn !== undefined && row._standardFields.amountIn !== null) {
                const mappedValue = row._standardFields.amountIn;
                if (typeof mappedValue === 'string' && row[mappedValue] !== undefined) {
                    amountIn = this.normalizeAmount(row[mappedValue]);
                } else {
                    amountIn = this.normalizeAmount(mappedValue);
                }
            }
            // 检查是否有amountOut映射（支持新旧两种格式）
            if (row._standardFields.amountOut !== undefined && row._standardFields.amountOut !== null) {
                const mappedValue = row._standardFields.amountOut;
                if (typeof mappedValue === 'string' && row[mappedValue] !== undefined) {
                    amountOut = this.normalizeAmount(row[mappedValue]);
                } else {
                    amountOut = this.normalizeAmount(mappedValue);
                }
            }

            // 如果找到amountIn或amountOut，计算合并金额
            if (amountIn !== null || amountOut !== null) {
                const income = amountIn !== null ? amountIn : 0;
                const expense = amountOut !== null ? amountOut : 0;
                // 收入为正，支出为负
                standardFields.amount = income - expense;
            }

            // 特殊处理：如果有独立的时间字段，合并到日期
            if (row._standardFields.time !== undefined && row._standardFields.time !== null) {
                const dateValue = standardFields.date || '';
                let timeValue;

                const mappedValue = row._standardFields.time;
                if (typeof mappedValue === 'string' && row[mappedValue] !== undefined) {
                    timeValue = row[mappedValue];
                } else {
                    timeValue = mappedValue;
                }

                if (dateValue && timeValue) {
                    // 检查日期是否已经包含时间
                    const hasTimeInDate = /(\d{1,2}:\d{1,2}(?::\d{1,2})?)/.test(dateValue);
                    if (!hasTimeInDate) {
                        // 合并日期和时间
                        standardFields.date = `${dateValue.trim()} ${timeValue.toString().trim()}`;
                    }
                }
            }
        }

        // 自动检测逻辑：只对用户未明确映射的字段进行自动检测
        // 用户明确映射的字段（无论值是否为空）都不再自动检测
        if (row._standardFields) {
            console.log('📋 检测到手动映射，仅对未映射字段进行自动检测');

            // 检查每个字段是否被用户明确映射
            const isFieldMapped = (field) => row._standardFields[field] !== undefined;

            if (!isFieldMapped('date') && !standardFields.date) {
                standardFields.date = this.findDateField(row);
            }
            if (!isFieldMapped('amount') && standardFields.amount === null) {
                standardFields.amount = this.findAmountField(row);
            }
            if (!isFieldMapped('balance') && !standardFields.balance) {
                standardFields.balance = this.findBalanceField(row);
            }
            if (!isFieldMapped('counterparty') && !standardFields.counterparty) {
                standardFields.counterparty = this.findCounterpartyField(row);
            }
            if (!isFieldMapped('description') && !standardFields.description) {
                standardFields.description = this.findDescriptionField(row);
            }
            if (!isFieldMapped('cardNumber') && !standardFields.cardNumber) {
                standardFields.cardNumber = this.findCardNumberField(row);
            }
            if (!isFieldMapped('type') && !standardFields.type) {
                standardFields.type = this.findTypeField(row);
            }
            if (!isFieldMapped('location') && !standardFields.location) {
                standardFields.location = this.findLocationField(row);
            }
        } else {
            // 完全没有手动映射，对所有字段进行自动检测
            console.log('📋 无手动映射，对所有字段进行自动检测');
            if (!standardFields.date) {
                standardFields.date = this.findDateField(row);
            }
            if (standardFields.amount === null) {
                standardFields.amount = this.findAmountField(row);
            }
            if (!standardFields.balance) {
                standardFields.balance = this.findBalanceField(row);
            }
            if (!standardFields.counterparty) {
                standardFields.counterparty = this.findCounterpartyField(row);
            }
            if (!standardFields.description) {
                standardFields.description = this.findDescriptionField(row);
            }
            if (!standardFields.cardNumber) {
                standardFields.cardNumber = this.findCardNumberField(row);
            }
            if (!standardFields.type) {
                standardFields.type = this.findTypeField(row);
            }
            if (!standardFields.location) {
                standardFields.location = this.findLocationField(row);
            }
        }

        // 调试：记录提取结果
        console.log('🔍 DataProcessor.extractStandardFields 结果:', standardFields);

        return standardFields;
    }

    // 查找交易卡号字段（本方卡号）- 使用严格匹配规则
    // 优先级匹配 + 排除规则，与 CSVParser.js 保持一致
    findCardNumberField(row) {
        // 优先级关键词（从高到低）
        const priorityPatterns = [
            '交易卡号', '本方卡号', '卡号', 'card no', 'card number', 'cardno'
        ];

        // 排除包含对手方关键词的字段
        const excludePatterns = ['对方', '对手', 'counterparty', 'opponent', '交易对手'];

        // 按优先级顺序查找
        for (const pattern of priorityPatterns) {
            for (const key in row) {
                if (key.startsWith('_')) continue; // 跳过内部字段

                const keyLower = key.toLowerCase();

                // 检查是否包含排除关键词
                const isExcluded = excludePatterns.some(excludePattern =>
                    keyLower.includes(excludePattern.toLowerCase())
                );
                if (isExcluded) {
                    continue;
                }

                // 检查是否匹配当前优先级关键词
                if (keyLower.includes(pattern.toLowerCase())) {
                    const value = row[key];
                    if (value !== null && value !== undefined && String(value).trim() !== '') {
                        console.log(`✅ findCardNumberField 匹配: "${key}" = ${value}`);
                        return value;
                    }
                }
            }
        }
        return null;
    }

    // 查找交易类型字段
    findTypeField(row) {
        const typePatterns = [
            '类型', 'type', '交易类型', '业务类型', '收支类型', '分类'
        ];

        for (const key in row) {
            const keyLower = key.toLowerCase();
            for (const pattern of typePatterns) {
                if (keyLower.includes(pattern.toLowerCase())) {
                    const value = row[key];
                    if (value !== null && value !== undefined && String(value).trim() !== '') {
                        return value;
                    }
                }
            }
        }
        return null;
    }

    // 查找交易地点字段
    findLocationField(row) {
        const locationPatterns = [
            '地点', 'location', '交易地点', '场所', '交易场所', '商户', '网点', '位置'
        ];

        for (const key in row) {
            const keyLower = key.toLowerCase();
            for (const pattern of locationPatterns) {
                if (keyLower.includes(pattern.toLowerCase())) {
                    const value = row[key];
                    if (value !== null && value !== undefined && String(value).trim() !== '') {
                        return value;
                    }
                }
            }
        }
        return null;
    }

    // 查找日期字段
    findDateField(row) {
        // 优先检查明确包含日期关键词的字段
        const exactDatePatterns = [
            'date', 'time', '日期', '时间', '交易日期', '交易时间',
            '记账日期', '发生日期', '业务日期', '入账日期'
        ];

        // 先精确匹配字段名
        for (const key in row) {
            const keyLower = key.toLowerCase();
            let isDateField = false;

            // 检查字段名是否包含日期关键词
            for (const pattern of exactDatePatterns) {
                const patternLower = pattern.toLowerCase();
                // 字段名包含日期模式，且日期模式也包含字段名（部分匹配）
                if (keyLower.includes(patternLower) || patternLower.includes(keyLower)) {
                    // 但需要排除误匹配：如果字段名包含"交易"但不包含"日期"或"时间"，则跳过
                    if (keyLower.includes('交易') && !keyLower.includes('日期') && !keyLower.includes('时间')) {
                        continue; // 可能是"交易卡号"、"交易类型"等
                    }
                    isDateField = true;
                    break;
                }
            }

            if (isDateField && this.looksLikeDate(row[key])) {
                return row[key];
            }
        }

        // 其次，检查字段值看起来像日期的任何字段
        for (const key in row) {
            if (!key.startsWith('_') && this.looksLikeDate(row[key])) {
                return row[key];
            }
        }

        return null;
    }

    // 查找金额字段
    findAmountField(row) {
        const amountPatterns = ['amount', '金额', '交易金额', '收入', '支出', '借方', '贷方'];

        for (const pattern of amountPatterns) {
            for (const key in row) {
                if (key.toLowerCase().includes(pattern) && this.looksLikeNumber(row[key])) {
                    return this.normalizeAmount(row[key]);
                }
            }
        }

        // 检查所有字段，看是否有像数字的值
        for (const key in row) {
            if (!key.startsWith('_') && this.looksLikeNumber(row[key])) {
                const num = this.normalizeAmount(row[key]);
                // 尝试判断是收入还是支出
                if (key.toLowerCase().includes('支出') || key.toLowerCase().includes('借方')) {
                    return -Math.abs(num);
                }
                if (key.toLowerCase().includes('收入') || key.toLowerCase().includes('贷方')) {
                    return Math.abs(num);
                }
                return num;
            }
        }

        return null;
    }

    // 查找余额字段
    findBalanceField(row) {
        const balancePatterns = ['balance', '余额', '账户余额'];

        for (const pattern of balancePatterns) {
            for (const key in row) {
                if (key.toLowerCase().includes(pattern) && this.looksLikeNumber(row[key])) {
                    return this.normalizeAmount(row[key]);
                }
            }
        }

        return null;
    }

    // 查找对方账户字段（对手方信息）- 使用严格匹配规则
    // 优先级匹配 + 排除规则，与 CSVParser.js 保持一致
    findCounterpartyField(row) {
        // 优先级关键词（从高到低）
        const priorityPatterns = [
            '对手户名', '对方户名', '交易对方', '对手名称', '对方名称', '对方姓名',
            'counterparty name', 'opponent name', 'payee', 'payer'
        ];

        // 排除包含本方关键词的字段
        const excludePatterns = ['本方', '本账户', '交易卡号', '交易账号'];

        // 按优先级顺序查找
        for (const pattern of priorityPatterns) {
            for (const key in row) {
                if (key.startsWith('_')) continue;

                const keyLower = key.toLowerCase();

                // 检查是否包含排除关键词
                const isExcluded = excludePatterns.some(excludePattern =>
                    keyLower.includes(excludePattern.toLowerCase())
                );
                if (isExcluded) continue;

                // 检查是否匹配当前优先级关键词
                if (keyLower.includes(pattern.toLowerCase())) {
                    const value = row[key];
                    if (value !== null && value !== undefined && String(value).trim() !== '') {
                        console.log(`✅ findCounterpartyField 匹配: "${key}" = ${value}`);
                        return value;
                    }
                }
            }
        }

        return null;
    }

    // 查找描述字段
    findDescriptionField(row) {
        const descriptionPatterns = ['description', '摘要', '备注', '描述', '用途'];

        for (const pattern of descriptionPatterns) {
            for (const key in row) {
                if (key.toLowerCase().includes(pattern) && row[key]) {
                    return row[key];
                }
            }
        }

        return null;
    }

    // 去除重复记录
    removeDuplicates(data, fields = ['date', 'amount', 'counterparty']) {
        const seen = new Set();
        const uniqueData = [];

        data.forEach(row => {
            // 创建唯一键
            const key = fields.map(field => {
                const value = row[field];
                if (value instanceof Date) {
                    return value.getTime();
                }
                return value !== undefined ? String(value) : '';
            }).join('|');

            if (!seen.has(key)) {
                seen.add(key);
                uniqueData.push(row);
            }
        });

        return uniqueData;
    }

    // 数据排序
    sortData(data, field = 'date', order = 'asc') {
        if (!data || data.length === 0) return data;

        const sortedData = [...data];

        sortedData.sort((a, b) => {
            let aValue = a[field];
            let bValue = b[field];

            // 处理日期字段
            if (field === 'date' || field.includes('date') || field.includes('time')) {
                aValue = this.dateToTimestamp(aValue);
                bValue = this.dateToTimestamp(bValue);
            }

            // 处理数字字段
            if (typeof aValue === 'number' && typeof bValue === 'number') {
                return order === 'asc' ? aValue - bValue : bValue - aValue;
            }

            // 处理字符串字段
            if (typeof aValue === 'string' && typeof bValue === 'string') {
                return order === 'asc'
                    ? aValue.localeCompare(bValue)
                    : bValue.localeCompare(aValue);
            }

            // 处理undefined或null
            if (aValue === undefined || aValue === null) return order === 'asc' ? -1 : 1;
            if (bValue === undefined || bValue === null) return order === 'asc' ? 1 : -1;

            return 0;
        });

        return sortedData;
    }

    // 数据分组
    groupData(data, groupBy) {
        if (!data || data.length === 0) return {};

        const groups = {};

        data.forEach(row => {
            const groupKey = this.getGroupKey(row, groupBy);

            if (!groups[groupKey]) {
                groups[groupKey] = {
                    key: groupKey,
                    rows: [],
                    count: 0,
                    summary: {}
                };
            }

            groups[groupKey].rows.push(row);
            groups[groupKey].count++;
        });

        // 计算分组统计
        Object.values(groups).forEach(group => {
            group.summary = this.calculateGroupSummary(group.rows);
        });

        return groups;
    }

    // 获取分组键
    getGroupKey(row, groupBy) {
        if (typeof groupBy === 'function') {
            return groupBy(row);
        }

        if (typeof groupBy === 'string') {
            const value = row[groupBy];
            if (value === undefined || value === null) return '未知';
            return String(value);
        }

        if (Array.isArray(groupBy)) {
            return groupBy.map(field => row[field] || '').join('|');
        }

        return '默认分组';
    }

    // 计算分组统计
    calculateGroupSummary(rows) {
        if (!rows || rows.length === 0) {
            return {
                count: 0,
                totalAmount: 0,
                avgAmount: 0,
                minAmount: 0,
                maxAmount: 0,
                incomeCount: 0,
                expenseCount: 0,
                totalIncome: 0,
                totalExpense: 0
            };
        }

        let totalAmount = 0;
        let totalIncome = 0;
        let totalExpense = 0;
        let minAmount = Infinity;
        let maxAmount = -Infinity;
        let incomeCount = 0;
        let expenseCount = 0;

        rows.forEach(row => {
            const amount = row.amount || 0;
            totalAmount += amount;

            if (amount >= 0) {
                totalIncome += amount;
                incomeCount++;
            } else {
                totalExpense += Math.abs(amount);
                expenseCount++;
            }

            minAmount = Math.min(minAmount, amount);
            maxAmount = Math.max(maxAmount, amount);
        });

        return {
            count: rows.length,
            totalAmount: parseFloat(totalAmount.toFixed(2)),
            avgAmount: parseFloat((totalAmount / rows.length).toFixed(2)),
            minAmount: parseFloat(minAmount.toFixed(2)),
            maxAmount: parseFloat(maxAmount.toFixed(2)),
            incomeCount,
            expenseCount,
            totalIncome: parseFloat(totalIncome.toFixed(2)),
            totalExpense: parseFloat(totalExpense.toFixed(2)),
            netAmount: parseFloat((totalIncome - totalExpense).toFixed(2))
        };
    }

    // 数据过滤
    filterData(data, filters) {
        if (!data || data.length === 0) return data;
        if (!filters || Object.keys(filters).length === 0) return data;

        return data.filter(row => {
            return Object.entries(filters).every(([field, condition]) => {
                const value = row[field];

                if (condition === undefined || condition === null) {
                    return true;
                }

                if (typeof condition === 'function') {
                    return condition(value, row);
                }

                if (typeof condition === 'object') {
                    // 支持多种条件
                    if (condition.min !== undefined && value < condition.min) return false;
                    if (condition.max !== undefined && value > condition.max) return false;
                    if (condition.equals !== undefined && value !== condition.equals) return false;
                    if (condition.contains !== undefined && !String(value).includes(condition.contains)) return false;
                    if (condition.regex !== undefined && !condition.regex.test(String(value))) return false;
                    if (condition.in !== undefined && !condition.in.includes(value)) return false;
                    return true;
                }

                // 简单相等比较
                return value === condition;
            });
        });
    }

    // 数据转换
    transformData(data, transformations) {
        if (!data || data.length === 0) return data;
        if (!transformations || transformations.length === 0) return data;

        return data.map(row => {
            const transformedRow = { ...row };

            transformations.forEach(transform => {
                if (typeof transform === 'function') {
                    Object.assign(transformedRow, transform(row));
                } else if (typeof transform === 'object') {
                    Object.entries(transform).forEach(([field, transformer]) => {
                        if (typeof transformer === 'function') {
                            transformedRow[field] = transformer(row[field], row);
                        }
                    });
                }
            });

            return transformedRow;
        });
    }

    // 数据统计
    calculateStatistics(data) {
        if (!data || data.length === 0) {
            return {
                totalRecords: 0,
                dateRange: { start: null, end: null },
                amountStats: { total: 0, avg: 0, min: 0, max: 0 },
                balanceStats: { min: 0, max: 0, avg: 0 },
                incomeExpense: { income: 0, expense: 0, net: 0 },
                counterpartyCount: 0,
                sourceCount: 0
            };
        }

        // 日期范围
        const dates = data
            .map(row => this.dateToTimestamp(row.date))
            .filter(ts => ts !== null)
            .sort((a, b) => a - b);

        const dateRange = dates.length > 0
            ? {
                start: this.timestampToDate(dates[0]),
                end: this.timestampToDate(dates[dates.length - 1]),
                days: Math.ceil((dates[dates.length - 1] - dates[0]) / (1000 * 60 * 60 * 24))
            }
            : { start: null, end: null, days: 0 };

        // 金额统计
        const amounts = data.map(row => row.amount || 0).filter(amount => !isNaN(amount));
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

        // 余额统计
        const balances = data.map(row => row.balance || 0).filter(balance => !isNaN(balance));
        const minBalance = balances.length > 0 ? Math.min(...balances) : 0;
        const maxBalance = balances.length > 0 ? Math.max(...balances) : 0;
        const avgBalance = balances.length > 0
            ? balances.reduce((sum, balance) => sum + balance, 0) / balances.length
            : 0;

        // 对方账户统计
        const counterparties = new Set(data.map(row => row.counterparty).filter(c => c));
        const sources = new Set(data.map(row => row._source).filter(s => s));

        return {
            totalRecords: data.length,
            dateRange,
            amountStats: {
                total: parseFloat(totalAmount.toFixed(2)),
                avg: parseFloat(avgAmount.toFixed(2)),
                min: parseFloat(minAmount.toFixed(2)),
                max: parseFloat(maxAmount.toFixed(2))
            },
            balanceStats: {
                min: parseFloat(minBalance.toFixed(2)),
                max: parseFloat(maxBalance.toFixed(2)),
                avg: parseFloat(avgBalance.toFixed(2))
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

    // 辅助方法
    looksLikeDate(value) {
        if (!value) return false;
        if (value instanceof Date) return true;
        // 如果是超长数字（可能是银行卡号、账号），不是日期
        if (typeof value === 'number' && value.toString().length > 15) return false;
        if (typeof value !== 'string') return false;

        const str = String(value).trim();
        // 排除超长数字字符串（银行卡号、账号等）
        if (/^\d{16,}$/.test(str)) return false;

        // 支持多种日期格式（带或不带时间）
        const datePatterns = [
            // 标准格式：yyyy-MM-dd
            /^\d{4}-\d{2}-\d{2}/,                    // 2023-07-06
            /^\d{4}-\d{1,2}-\d{1,2}/,                // 2023-7-6

            // 斜杠格式：yyyy/MM/dd
            /^\d{4}\/\d{2}\/\d{2}/,                  // 2023/07/06
            /^\d{4}\/\d{1,2}\/\d{1,2}/,              // 2023/7/6

            // 点分隔格式：yyyy.MM.dd
            /^\d{4}\.\d{2}\.\d{2}/,                  // 2023.07.06
            /^\d{4}\.\d{1,2}\.\d{1,2}/,              // 2023.7.6

            // 欧洲/国际格式：dd-MM-yyyy 或 dd/MM/yyyy
            /^\d{2}-\d{2}-\d{4}/,                    // 06-07-2023
            /^\d{2}\/\d{2}\/\d{4}/,                  // 06/07/2023

            // 美国格式：MM-dd-yyyy 或 MM/dd/yyyy
            /^\d{1,2}-\d{1,2}-\d{4}/,                // 6-7-2023 或 06-07-2023
            /^\d{1,2}\/\d{1,2}\/\d{4}/,              // 6/7/2023 或 06/07/2023

            // 紧凑格式：yyyyMMdd
            /^\d{8}/,                                // 20230706

            // 完整时间格式（带空格）
            /^\d{4}-\d{2}-\d{2}[T ]\d{1,2}:\d{2}/,           // 2023-07-06 11:23 或 2023-07-06T11:23
            /^\d{4}-\d{1,2}-\d{1,2}[T ]\d{1,2}:\d{2}/,       // 2023-7-6 11:23
            /^\d{4}\/\d{2}\/\d{2}[T ]\d{1,2}:\d{2}/,         // 2023/07/06 11:23
            /^\d{4}\/\d{1,2}\/\d{1,2}[T ]\d{1,2}:\d{2}/,     // 2023/7/6 11:23
            /^\d{4}\.\d{2}\.\d{2}[T ]\d{1,2}:\d{2}/,        // 2023.07.06 11:23
            /^\d{4}\.\d{1,2}\.\d{1,2}[T ]\d{1,2}:\d{2}/,    // 2023.7.6 11:23

            // 包含秒的格式
            /^\d{4}-\d{2}-\d{2}[T ]\d{1,2}:\d{2}:\d{2}/,     // 2023-07-06 11:23:10
            /^\d{4}-\d{1,2}-\d{1,2}[T ]\d{1,2}:\d{2}:\d{2}/, // 2023-7-6 11:23:10

            // ISO 8601 格式
            /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,          // 2023-07-06T11:23:10
            /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/, // 2023-07-06T11:23:10.000Z

            // 中文日期格式
            /^\d{4}年\d{2}月\d{2}日/,                     // 2023年07月06日
            /^\d{4}年\d{1,2}月\d{1,2}日/,                 // 2023年7月6日
            /^\d{4}年\d{2}月\d{2}日[\s]*\d{1,2}时\d{2}分/,   // 2023年07月06日 11时23分
            /^\d{4}年\d{2}月\d{2}日[\s]*\d{1,2}:\d{2}/,    // 2023年07月06日 11:23

            // 紧凑日期时间格式
            /^\d{14}/,                               // 20230706112310 (yyyyMMddHHmmss)
            /^\d{12}/                               // 202307061123 (yyyyMMddHHmm)
        ];

        // 检查是否匹配任何日期模式
        for (const pattern of datePatterns) {
            if (pattern.test(str)) {
                // 使用智能解析验证日期有效性
                const parsedDate = this.smartParseDate(str);
                if (parsedDate) {
                    return true;
                }
                return false;
            }
        }
        return false;
    }

    looksLikeNumber(value) {
        if (typeof value === 'number') return true;
        if (typeof value !== 'string') return false;

        const trimmed = value.trim();
        if (trimmed === '') return false;

        // 检查是否是有效的数字格式
        const numberPattern = /^-?\d*\.?\d+$/;
        if (numberPattern.test(trimmed)) return true;

        // 检查带千位分隔符的数字
        const formattedPattern = /^-?\d{1,3}(,\d{3})*(\.\d+)?$/;
        if (formattedPattern.test(trimmed)) return true;

        // 检查带货币符号的数字
        const currencyPattern = /^[¥￥€£\$]?\s*-?\d{1,3}(,\d{3})*(\.\d+)?\s*[¥￥€£\$]?$/;
        if (currencyPattern.test(trimmed)) return true;

        return false;
    }

    // 根据指定格式解析日期
    parseDateByFormat(dateString, format) {
        if (!dateString || typeof dateString !== 'string') return null;

        try {
            // 常见日期格式的解析
            const str = dateString.trim();
            let year, month, day, hours = 0, minutes = 0, seconds = 0;

            // 根据格式解析日期部分
            if (format === 'YYYY-MM-DD') {
                const match = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
                if (match) {
                    [_, year, month, day] = match;
                }
            } else if (format === 'YYYY-MM-DD HH:mm:ss') {
                const match = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{2}):(\d{2})/);
                if (match) {
                    [_, year, month, day, hours, minutes, seconds] = match;
                }
            } else if (format === 'YYYY-MM-DD HH:mm') {
                const match = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{2})/);
                if (match) {
                    [_, year, month, day, hours, minutes] = match;
                }
            } else if (format === 'YYYY/MM/DD') {
                const match = str.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})/);
                if (match) {
                    [_, year, month, day] = match;
                }
            } else if (format === 'YYYY/MM/DD HH:mm:ss') {
                const match = str.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})[T ](\d{1,2}):(\d{2}):(\d{2})/);
                if (match) {
                    [_, year, month, day, hours, minutes, seconds] = match;
                }
            } else if (format === 'YYYY/MM/DD HH:mm') {
                const match = str.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})[T ](\d{1,2}):(\d{2})/);
                if (match) {
                    [_, year, month, day, hours, minutes] = match;
                }
            } else if (format === 'YYYYMMDD') {
                const match = str.match(/^(\d{4})(\d{2})(\d{2})/);
                if (match) {
                    [_, year, month, day] = match;
                }
            } else if (format === 'YYYYMMDD HHmmss') {
                const match = str.match(/^(\d{4})(\d{2})(\d{2})[T ]?(\d{2})(\d{2})(\d{2})/);
                if (match) {
                    [_, year, month, day, hours, minutes, seconds] = match;
                }
            } else if (format === 'DD/MM/YYYY') {
                const match = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
                if (match) {
                    [_, day, month, year] = match;
                }
            } else if (format === 'DD/MM/YYYY HH:mm:ss') {
                const match = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})[T ](\d{1,2}):(\d{2}):(\d{2})/);
                if (match) {
                    [_, day, month, year, hours, minutes, seconds] = match;
                }
            } else if (format === 'MM/DD/YYYY') {
                const match = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
                if (match) {
                    [_, month, day, year] = match;
                }
            } else if (format === 'MM/DD/YYYY HH:mm:ss') {
                const match = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})[T ](\d{1,2}):(\d{2}):(\d{2})/);
                if (match) {
                    [_, month, day, year, hours, minutes, seconds] = match;
                }
            } else if (format === 'DD-MM-YYYY') {
                const match = str.match(/^(\d{1,2})-(\d{1,2})-(\d{4})/);
                if (match) {
                    [_, day, month, year] = match;
                }
            } else if (format === 'YYYY.MM.DD') {
                const match = str.match(/^(\d{4})\.(\d{1,2})\.(\d{1,2})/);
                if (match) {
                    [_, year, month, day] = match;
                }
            } else if (format === 'YYYY年MM月DD日') {
                const match = str.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日/);
                if (match) {
                    [_, year, month, day] = match;
                }
            } else if (format === 'YYYY年MM月DD日 HH时mm分ss秒') {
                const match = str.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日[\s]*(\d{1,2})时(\d{2})分(\d{2})秒/);
                if (match) {
                    [_, year, month, day, hours, minutes, seconds] = match;
                }
            }

            // 如果没有解析出日期部分，返回null
            if (!year || !month || !day) {
                return null;
            }

            // 尝试解析时间部分（无论格式如何，都检查常见时间格式）
            const timeMatch = str.match(/(?:T|\s+)(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);
            if (timeMatch) {
                hours = parseInt(timeMatch[1]) || 0;
                minutes = parseInt(timeMatch[2]) || 0;
                seconds = parseInt(timeMatch[3]) || 0;
            }

            // 创建日期对象
            return new Date(
                parseInt(year),
                parseInt(month) - 1,
                parseInt(day),
                hours, minutes, seconds
            );

        } catch (error) {
            console.error('按格式解析日期错误:', error, dateString, format);
            return null;
        }
    }

    normalizeDate(dateValue, dateFormat) {
        if (!dateValue) return null;
        if (dateValue instanceof Date) return this.formatDate(dateValue);

        const str = String(dateValue).trim();

        try {
            // 如果提供了日期格式，优先按格式解析
            if (dateFormat) {
                const parsedDate = this.parseDateByFormat(str, dateFormat);
                if (parsedDate) {
                    return this.formatDate(parsedDate);
                }
            }

            // 智能识别并解析多种日期格式
            const parsedDate = this.smartParseDate(str);
            if (parsedDate) {
                return this.formatDate(parsedDate);
            }

            // 尝试使用dayjs解析（作为后备）
            if (this.dayjs) {
                const dayjsDate = this.dayjs(str);
                if (dayjsDate.isValid()) {
                    // 统一输出格式：年/月/日 时:分:秒
                    return dayjsDate.format('YYYY/MM/DD HH:mm:ss');
                }
            }

            // 尝试使用Date解析（作为后备）
            const date = new Date(str);
            if (!isNaN(date.getTime())) {
                return this.formatDate(date);
            }

        } catch (error) {
            console.error('日期标准化错误:', error, dateValue);
        }

        // 无法解析，返回原值
        console.warn('⚠️ 无法解析日期格式:', str);
        return str;
    }

    /**
     * 智能解析多种日期格式
     * 支持识别并解析各种常见的日期格式
     */
    smartParseDate(dateString) {
        if (!dateString || typeof dateString !== 'string') return null;

        const str = dateString.trim();

        // 尝试各种格式解析，按优先级排序
        const parsers = [
            // ISO 8601 格式
            { pattern: /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?Z?$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], m[6]) },

            // yyyy-MM-dd HH:mm:ss 完整格式
            { pattern: /^(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], m[6]) },

            // yyyy-MM-dd HH:mm 只有分钟
            { pattern: /^(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], 0) },

            // yyyy-MM-dd 只有日期
            { pattern: /^(\d{4})-(\d{1,2})-(\d{1,2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], 0, 0, 0) },

            // yyyy/MM/dd HH:mm:ss
            { pattern: /^(\d{4})\/(\d{1,2})\/(\d{1,2})[T ](\d{1,2}):(\d{2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], m[6]) },

            // yyyy/MM/dd HH:mm
            { pattern: /^(\d{4})\/(\d{1,2})\/(\d{1,2})[T ](\d{1,2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], 0) },

            // yyyy/MM/dd
            { pattern: /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], 0, 0, 0) },

            // yyyy.MM.dd HH:mm:ss
            { pattern: /^(\d{4})\.(\d{1,2})\.(\d{1,2})[T ](\d{1,2}):(\d{2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], m[6]) },

            // yyyy.MM.dd HH:mm
            { pattern: /^(\d{4})\.(\d{1,2})\.(\d{1,2})[T ](\d{1,2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], 0) },

            // yyyy.MM.dd
            { pattern: /^(\d{4})\.(\d{1,2})\.(\d{1,2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], 0, 0, 0) },

            // dd/MM/yyyy HH:mm:ss (欧洲格式)
            { pattern: /^(\d{1,2})\/(\d{1,2})\/(\d{4})[T ](\d{1,2}):(\d{2}):(\d{2})$/, fn: (m) => this.createDate(m[3], m[2], m[1], m[4], m[5], m[6]) },

            // dd/MM/yyyy HH:mm
            { pattern: /^(\d{1,2})\/(\d{1,2})\/(\d{4})[T ](\d{1,2}):(\d{2})$/, fn: (m) => this.createDate(m[3], m[2], m[1], m[4], m[5], 0) },

            // dd/MM/yyyy
            { pattern: /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/, fn: (m) => this.createDate(m[3], m[2], m[1], 0, 0, 0) },

            // dd-MM-yyyy HH:mm:ss
            { pattern: /^(\d{1,2})-(\d{1,2})-(\d{4})[T ](\d{1,2}):(\d{2}):(\d{2})$/, fn: (m) => this.createDate(m[3], m[2], m[1], m[4], m[5], m[6]) },

            // dd-MM-yyyy HH:mm
            { pattern: /^(\d{1,2})-(\d{1,2})-(\d{4})[T ](\d{1,2}):(\d{2})$/, fn: (m) => this.createDate(m[3], m[2], m[1], m[4], m[5], 0) },

            // dd-MM-yyyy
            { pattern: /^(\d{1,2})-(\d{1,2})-(\d{4})$/, fn: (m) => this.createDate(m[3], m[2], m[1], 0, 0, 0) },

            // MM/dd/yyyy HH:mm:ss (美国格式)
            { pattern: /^(\d{1,2})\/(\d{1,2})\/(\d{4})[T ](\d{1,2}):(\d{2}):(\d{2})$/, fn: (m) => this.createDate(m[3], m[1], m[2], m[4], m[5], m[6]) },

            // MM/dd/yyyy HH:mm
            { pattern: /^(\d{1,2})\/(\d{1,2})\/(\d{4})[T ](\d{1,2}):(\d{2})$/, fn: (m) => this.createDate(m[3], m[1], m[2], m[4], m[5], 0) },

            // MM/dd/yyyy
            { pattern: /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/, fn: (m) => this.createDate(m[3], m[1], m[2], 0, 0, 0) },

            // 中文格式：yyyy年MM月dd日 HH时mm分ss秒
            { pattern: /^(\d{4})年(\d{1,2})月(\d{1,2})日[\s]*(\d{1,2})时(\d{2})分(\d{2})秒$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], m[6]) },

            // 中文格式：yyyy年MM月dd日 HH时mm分
            { pattern: /^(\d{4})年(\d{1,2})月(\d{1,2})日[\s]*(\d{1,2})时(\d{2})分$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], 0) },

            // 中文格式：yyyy年MM月dd日 HH:mm:ss
            { pattern: /^(\d{4})年(\d{1,2})月(\d{1,2})日[\s]*(\d{1,2}):(\d{2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], m[6]) },

            // 中文格式：yyyy年MM月dd日 HH:mm
            { pattern: /^(\d{4})年(\d{1,2})月(\d{1,2})日[\s]*(\d{1,2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], 0) },

            // 中文格式：yyyy年MM月dd日
            { pattern: /^(\d{4})年(\d{1,2})月(\d{1,2})日$/, fn: (m) => this.createDate(m[1], m[2], m[3], 0, 0, 0) },

            // 紧凑格式：yyyyMMddHHmmss (14位)
            { pattern: /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], m[6]) },

            // 紧凑格式：yyyyMMddHHmm (12位)
            { pattern: /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], 0) },

            // 紧凑格式：yyyyMMdd (8位)
            { pattern: /^(\d{4})(\d{2})(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], 0, 0, 0) }
        ];

        for (const parser of parsers) {
            const match = str.match(parser.pattern);
            if (match) {
                try {
                    const date = parser.fn(match);
                    if (date && !isNaN(date.getTime())) {
                        console.log(`✅ 日期解析成功 [${parser.pattern}]: ${str} -> ${this.formatDate(date)}`);
                        return date;
                    }
                } catch (e) {
                    console.warn(`⚠️ 日期解析失败 [${parser.pattern}]: ${str}`, e);
                }
            }
        }

        return null;
    }

    /**
     * 创建日期对象并验证有效性
     */
    createDate(year, month, day, hours = 0, minutes = 0, seconds = 0) {
        const y = parseInt(year, 10);
        const m = parseInt(month, 10);
        const d = parseInt(day, 10);
        const h = parseInt(hours, 10);
        const min = parseInt(minutes, 10);
        const s = parseInt(seconds, 10);

        // 验证基本范围
        if (y < 1900 || y > 2100) return null;
        if (m < 1 || m > 12) return null;
        if (d < 1 || d > 31) return null;
        if (h < 0 || h > 23) return null;
        if (min < 0 || min > 59) return null;
        if (s < 0 || s > 59) return null;

        // 验证具体月份的天数
        const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        const isLeapYear = (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
        if (m === 2 && isLeapYear) {
            if (d > 29) return null;
        } else {
            if (d > daysInMonth[m - 1]) return null;
        }

        return new Date(y, m - 1, d, h, min, s);
    }

    normalizeAmount(amountValue) {
        if (typeof amountValue === 'number') {
            return parseFloat(amountValue.toFixed(2));
        }

        if (typeof amountValue === 'string') {
            // 移除货币符号和千位分隔符
            const cleaned = amountValue
                .replace(/[¥￥€£\$]/g, '')
                .replace(/,/g, '')
                .trim();

            const num = parseFloat(cleaned);
            return isNaN(num) ? 0 : parseFloat(num.toFixed(2));
        }

        return 0;
    }

    dateToTimestamp(dateValue) {
        if (!dateValue) return null;

        try {
            if (this.dayjs) {
                const dayjsDate = this.dayjs(dateValue);
                if (dayjsDate.isValid()) {
                    return dayjsDate.valueOf();
                }
            }

            const date = new Date(dateValue);
            if (!isNaN(date.getTime())) {
                return date.getTime();
            }
        } catch (error) {
            console.error('日期转换错误:', error);
        }

        return null;
    }

    timestampToDate(timestamp) {
        if (!timestamp) return null;
        return new Date(timestamp).toISOString();
    }

    formatDate(date) {
        if (!(date instanceof Date)) return null;

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        const seconds = String(date.getSeconds()).padStart(2, '0');

        // 统一输出格式：年/月/日 时:分:秒
        return `${year}/${month}/${day} ${hours}:${minutes}:${seconds}`;
    }

    // 导出标准格式数据
    exportStandardFormat(data, options = {}) {
        const defaultOptions = {
            includeOriginal: false,
            fields: ['date', 'amount', 'balance', 'counterparty', 'description', '_source'],
            format: 'array', // 'array' 或 'object'
            ...options
        };

        if (!data || data.length === 0) {
            return defaultOptions.format === 'array' ? [] : {};
        }

        const standardData = data.map(row => {
            const standardRow = {};

            defaultOptions.fields.forEach(field => {
                if (field.startsWith('_')) {
                    standardRow[field] = row[field];
                } else if (row._standard && row._standard[field] !== undefined) {
                    standardRow[field] = row._standard[field];
                } else {
                    standardRow[field] = row[field];
                }
            });

            if (defaultOptions.includeOriginal) {
                standardRow._original = { ...row };
            }

            return standardRow;
        });

        return defaultOptions.format === 'array' ? standardData : standardData.reduce((acc, row, index) => {
            acc[`row_${index}`] = row;
            return acc;
        }, {});
    }

    // 应用自定义映射（用于强制手动映射功能）
    applyCustomMapping(data, mapping) {
        console.log('🔧 DataProcessor.applyCustomMapping: 应用自定义字段映射', {
            dataLength: data?.length || 0,
            mappingKeys: Object.keys(mapping || {})
        });

        if (!data || !Array.isArray(data)) {
            console.warn('⚠️ 应用自定义映射时数据为空或不是数组');
            return [];
        }

        if (!mapping || Object.keys(mapping).length === 0) {
            console.warn('⚠️ 自定义映射为空，返回原始数据');
            return data;
        }

        return data.map((row, index) => {
            const newRow = {
                ...row,
                _original: { ...row } // 保留原始数据
            };

            // 获取原始数据源：优先使用 _raw（CSV/Excel解析器保存的原始数据）
            const rawData = row._raw || row;

            // 应用映射关系
            Object.entries(mapping).forEach(([stdKey, rawKey]) => {
                // 从原始数据中获取值
                let rawValue = rawData[rawKey];

                // 如果 _raw 中没有，尝试直接从 row 获取（兼容旧数据）
                if (rawValue === undefined && row[rawKey] !== undefined) {
                    rawValue = row[rawKey];
                }

                if (rawValue !== undefined && rawValue !== null && rawValue !== '') {
                    newRow[stdKey] = rawValue;

                    // 记录映射关系到_standardFields（与FieldMappingManager保持一致）
                    newRow._standardFields = newRow._standardFields || {};
                    newRow._standardFields[stdKey] = rawKey;

                    console.log(`📝 行 ${index}: 映射 ${rawKey} → ${stdKey} = ${rawValue}`);
                } else if (rawKey && rawKey.trim() !== '') {
                    console.warn(`⚠️ 行 ${index}: 字段"${rawKey}"不存在于原始数据中`);
                    // 设置为空值
                    newRow[stdKey] = null;
                }
            });

            // 确保_standardFields存在（供extractStandardFields使用）
            if (!newRow._standardFields || Object.keys(newRow._standardFields).length === 0) {
                newRow._standardFields = {};
                console.log(`📝 行 ${index}: 初始化_standardFields`);
            }

            return newRow;
        });
    }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DataProcessor;
}

// 浏览器全局变量
if (typeof window !== 'undefined') {
    window.DataProcessor = DataProcessor;
}