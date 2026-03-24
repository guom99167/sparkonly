// 字段映射管理器
// 负责强制手动字段匹配的核心逻辑

class FieldMappingManager {
    constructor() {
        // 固定标准字段（与主页面输出字段选择一致）
        this.standardFields = [
            { key: 'date', name: '交易时间', required: true },
            { key: 'cardNumber', name: '交易卡号', required: false, description: '本方账户卡号（排除对手方字段）' },
            { key: 'accountNumber', name: '交易账号', required: false, description: '本方账户账号（排除对手方字段）' },
            { key: 'amount', name: '交易金额', required: true },
            { key: 'balance', name: '账户余额', required: false },
            { key: 'counterparty', name: '对手户名', required: false },
            { key: 'counterpartyAccount', name: '对手账号', required: true, description: '对方账户的卡号/账号' },
            { key: 'counterpartyBank', name: '对手开户银行', required: false },
            { key: 'counterpartyIdCard', name: '对手身份证号', required: false },
            { key: 'counterpartyCardNumber', name: '对手银行卡号', required: false },
            { key: 'description', name: '交易描述', required: false },
            { key: 'type', name: '交易类型', required: false },
            { key: 'incomeExpenseType', name: '收支类型', required: false },
            { key: 'location', name: '交易地点', required: false }
        ];

        // 输出字段配置（与主页面一致，用于预览和Excel导出）
        this.outputFields = [
            { key: 'date', name: '交易时间', width: 20, type: 'date' },
            { key: 'cardNumber', name: '交易卡号', width: 20, type: 'string' },
            { key: 'accountNumber', name: '交易账号', width: 20, type: 'string' },
            { key: 'amount', name: '交易金额', width: 15, type: 'amount' },
            { key: 'balance', name: '账户余额', width: 15, type: 'balance' },
            { key: 'counterparty', name: '对手户名', width: 20, type: 'string' },
            { key: 'counterpartyAccount', name: '对手账号', width: 20, type: 'string' },
            { key: 'counterpartyBank', name: '对手开户银行', width: 20, type: 'string' },
            { key: 'counterpartyIdCard', name: '对手身份证号', width: 20, type: 'string' },
            { key: 'counterpartyCardNumber', name: '对手银行卡号', width: 20, type: 'string' },
            { key: 'description', name: '交易描述', width: 30, type: 'string' },
            { key: 'type', name: '交易类型', width: 15, type: 'string' },
            { key: 'incomeExpenseType', name: '收支类型', width: 15, type: 'string' },
            { key: 'location', name: '交易地点', width: 20, type: 'string' }
        ];

        // 关键词匹配规则（用于智能建议）
        // 每个字段可以配置：
        // - keywords: 正向匹配关键词（数组或带优先级的对象）
        // - exclude: 排除关键词（如果表头包含这些词，直接跳过）
        this.keywordRules = {
            date: {
                keywords: ['日期', 'date', 'time', '时间', '交易日期', '交易时间', '记账日期', '发生日期']
            },
            amount: {
                keywords: ['金额', 'amount', '收入', '支出', '借方', '贷方', '交易金额', '收入金额', '支出金额']
            },
            balance: {
                keywords: ['余额', 'balance', '账户余额', '当前余额']
            },
            // 交易卡号（本方）：完全排除任何包含"对方/对手/counterparty"的字段
            cardNumber: {
                keywords: [
                    { word: '交易卡号', priority: 10 },    // 最高优先级
                    { word: '本方卡号', priority: 9 },
                    { word: '本卡号', priority: 9 },
                    { word: '银行卡号', priority: 8 },
                    { word: 'cardNumber', priority: 8 },
                    { word: 'cardNo', priority: 8 },
                    { word: '卡号', priority: 7 }         // 单独"卡号"优先级较低
                ],
                exclude: ['对方', '对手', 'counterparty', '交易对手', '本方账号', '本方账户']
            },
            // 交易账号（本方）：完全排除任何包含"对方/对手/counterparty"的字段
            accountNumber: {
                keywords: [
                    { word: '交易账号', priority: 10 },    // 最高优先级
                    { word: '本方账号', priority: 9 },
                    { word: '本账号', priority: 9 },
                    { word: '银行账号', priority: 8 },
                    { word: 'accountNumber', priority: 8 },
                    { word: 'accountNo', priority: 8 },
                    { word: '账号', priority: 5 }          // 最后的备选
                ],
                exclude: ['对方', '对手', 'counterparty', '交易对手', '本方卡号', '本方账户']
            },
            // 对手账号：完全排除任何包含"本方/本账户"的字段
            counterpartyAccount: {
                keywords: [
                    { word: '交易对手账卡号', priority: 10 },
                    { word: '对手账卡号', priority: 9 },
                    { word: '对方账卡号', priority: 9 },
                    { word: '对手账号', priority: 8 },
                    { word: '对方账号', priority: 8 },
                    { word: 'counterpartyAccount', priority: 8 },
                    { word: '对手卡号', priority: 7 },
                    { word: '对方卡号', priority: 7 },
                    { word: '对手', priority: 5 },
                    { word: '对方', priority: 5 }
                ],
                exclude: ['本方', '本账户', '本方卡号', '本方账号']
            },
            counterparty: {
                keywords: [
                    { word: '对手户名', priority: 10 },
                    { word: '对方户名', priority: 10 },
                    { word: 'counterpartyName', priority: 9 },
                    { word: '对手名称', priority: 8 },
                    { word: '对方名称', priority: 8 }
                ],
                exclude: ['本方户名', '本方名称']
            },
            counterpartyBank: {
                keywords: ['对手开户银行', '对手银行', 'counterpartyBank', '对方开户银行', '对方银行', '开户银行'],
                exclude: ['本方银行', '本行']
            },
            counterpartyIdCard: {
                keywords: ['对手身份证号', '对手证件号', 'counterpartyIdCard', '对方身份证号', '对方证件号'],
                exclude: ['本方身份证号', '本方证件号']
            },
            description: {
                keywords: ['摘要', 'description', '备注', '说明', '描述', '附言']
            },
            location: {
                keywords: ['场所', '地点', 'location', '交易场所', '交易地点', '商户']
            },
            type: {
                keywords: ['类型', 'type', '交易类型', '摘要类型']
            },
            incomeExpenseType: {
                keywords: ['收支类型', '收付标志', '收支标志', '收付类型', '收入支出类型']
            }
        };
    }

    // 轻量解析：仅获取表头
    async extractHeaders(file) {
        // 复用现有解析器，仅解析第一行获取表头
        // 注意：这里假设file对象具有type属性来判断文件类型
        // 实际实现需要根据现有解析器的接口调整

        console.log('📋 FieldMappingManager.extractHeaders: 解析文件表头', file.name);

        try {
            // 根据文件类型选择合适的解析器
            const fileType = this.getFileType(file);
            let headers = [];

            if (fileType === 'csv') {
                headers = await this.parseCSVHeaders(file);
            } else if (fileType === 'excel') {
                headers = await this.parseExcelHeaders(file);
            } else if (fileType === 'text') {
                headers = await this.parseTextHeaders(file);
            } else if (fileType === 'archive') {
                // 压缩文件：解压并提取第一个支持文件的表头
                headers = await this.parseArchiveHeaders(file);
            } else {
                throw new Error(`不支持的文件类型: ${fileType}`);
            }

            // 清洗表头
            headers = this.cleanHeaders(headers);

            console.log('📋 解析到的表头:', headers);
            return headers;
        } catch (error) {
            console.error('❌ 表头解析失败:', error);
            throw new Error(`表头解析失败: ${error.message}`);
        }
    }

    // 智能建议：基于SmartFieldMatcher
    generateSuggestions(headers) {
        console.log('💡 FieldMappingManager.generateSuggestions: 生成映射建议');

        // 使用 SmartFieldMatcher 进行匹配
        if (typeof SmartFieldMatcher !== 'undefined') {
            const matcher = new SmartFieldMatcher({
                enableFuzzy: true,
                enableSynonyms: true,
                minConfidence: 0.3
            });

            const result = matcher.matchHeaders(headers);

            // 转换为旧格式的建议
            const suggestions = {};
            const matchedFields = [];

            for (const [fieldKey, colIndex] of Object.entries(result.mapping)) {
                const headerName = headers[colIndex];
                suggestions[fieldKey] = headerName;
                matchedFields.push(headerName);
            }

            console.log('📋 SmartFieldMatcher 生成的映射建议:', suggestions);

            return {
                suggestions,
                confidence: result.stats.avgConfidence,
                matchedFields,
                totalHeaders: headers.length,
                matchedCount: Object.keys(suggestions).length,
                stats: result.stats
            };
        }

        // 后备：使用旧方法
        console.warn('⚠️ SmartFieldMatcher 未加载，使用后备方法');
        return this.generateSuggestionsLegacy(headers);
    }

    // 后备方法：旧的关键词匹配
    generateSuggestionsLegacy(headers) {
        console.log('💡 FieldMappingManager.generateSuggestionsLegacy: 使用后备方法');

        const suggestions = {};
        const confidence = {};
        const matchedFields = [];

        // 定义字段优先级
        const fieldPriority = {
            cardNumber: 10,
            accountNumber: 10,
            date: 9,
            amount: 9,
            balance: 8,
            counterpartyAccount: 5,
            counterparty: 4,
            counterpartyBank: 3,
            counterpartyIdCard: 3,
            description: 6,
            location: 4,
            type: 5,
            incomeExpenseType: 5
        };

        const candidates = [];

        this.standardFields.forEach(stdField => {
            const stdKey = stdField.key;
            const rule = this.keywordRules[stdKey] || [];

            let bestMatch = null;
            let bestScore = 0;

            headers.forEach(header => {
                const score = this.calculateMatchScore(header, rule, stdKey);
                if (score > bestScore) {
                    bestScore = score;
                    bestMatch = header;
                }
            });

            if (bestMatch && bestScore >= 0.3) {
                candidates.push({
                    stdKey,
                    rawKey: bestMatch,
                    score: bestScore,
                    priority: fieldPriority[stdKey] || 5
                });
            }
        });

        candidates.sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            return b.priority - a.priority;
        });

        const usedHeaders = new Set();

        candidates.forEach(candidate => {
            const { stdKey, rawKey, score } = candidate;
            if (usedHeaders.has(rawKey)) return;

            suggestions[stdKey] = rawKey;
            confidence[stdKey] = score;
            matchedFields.push(rawKey);
            usedHeaders.add(rawKey);
        });

        this.resolveDuplicateMappings(suggestions, headers);

        return {
            suggestions,
            confidence: this.calculateOverallConfidence(confidence),
            matchedFields,
            totalHeaders: headers.length,
            matchedCount: Object.keys(suggestions).length
        };
    }

    // 映射应用：高效数据转换
    applyMapping(data, mapping) {
        console.log('🔄 FieldMappingManager.applyMapping: 应用字段映射');

        if (!data || !Array.isArray(data)) {
            console.warn('⚠️ 应用映射时数据为空或不是数组');
            return [];
        }

        if (!mapping || Object.keys(mapping).length === 0) {
            console.warn('⚠️ 映射关系为空，返回原始数据');
            return data;
        }

        return data.map((row, index) => {
            const newRow = {
                ...row,
                _original: { ...row }, // 保留原始数据
                // 保留原有的 _standardFields（CSVParser 自动检测的），并在此基础上添加用户映射
                _standardFields: { ...(row._standardFields || {}) }
            };

            // 应用映射关系
            Object.entries(mapping).forEach(([stdKey, rawKey]) => {
                // 跳过空映射（保留自动检测的值）
                if (!rawKey || rawKey.trim() === '') {
                    return;
                }

                // 记录用户映射关系（覆盖自动检测的）
                newRow._standardFields[stdKey] = rawKey;

                // 应用值到标准字段
                if (row[rawKey] !== undefined) {
                    newRow[stdKey] = row[rawKey];
                } else {
                    // 字段不存在于原始数据中，设置为空值
                    newRow[stdKey] = null;
                    if (index < 3) { // 只显示前几行的警告，避免日志过多
                        console.warn(`⚠️ 第${index}行: 字段"${rawKey}"不存在于原始数据中，设置为空值`);
                    }
                }
            });

            return newRow;
        });
    }

    // 映射验证：基础校验
    validateMapping(mapping, headers) {
        console.log('🔍 FieldMappingManager.validateMapping: 验证映射关系');

        const errors = [];
        const warnings = [];
        const usedRawFields = new Set();
        const usedStdFields = new Set();

        // 检查重复映射
        Object.entries(mapping).forEach(([stdKey, rawKey]) => {
            if (!rawKey || rawKey.trim() === '') {
                errors.push(`标准字段"${stdKey}"映射到空字段`);
                return;
            }

            if (usedRawFields.has(rawKey)) {
                errors.push(`原始字段"${rawKey}"被重复映射到多个标准字段`);
            }

            if (usedStdFields.has(stdKey)) {
                errors.push(`标准字段"${stdKey}"被重复映射`);
            }

            usedRawFields.add(rawKey);
            usedStdFields.add(stdKey);

            // 检查原始字段是否存在于表头中
            if (!headers.includes(rawKey)) {
                warnings.push(`原始字段"${rawKey}"不存在于表头中，可能映射错误`);
            }
        });

        // 检查必填字段
        this.standardFields
            .filter(f => f.required)
            .forEach(f => {
                if (!mapping[f.key]) {
                    errors.push(`必填字段"${f.name}"未匹配`);
                }
            });

        // 特殊检查：如果同时映射了amountIn和amountOut，确保没有映射amount
        if (mapping.amountIn && mapping.amountOut && mapping.amount) {
            warnings.push('同时映射了amountIn、amountOut和amount字段，建议只映射amount或分别映射收入支出');
        }

        // 特殊检查：如果映射了time字段，确保也映射了date字段
        if (mapping.time && !mapping.date) {
            warnings.push('映射了时间字段但未映射日期字段，日期时间可能不完整');
        }

        const isValid = errors.length === 0;

        return {
            valid: isValid,
            errors,
            warnings,
            stats: {
                totalFields: this.standardFields.length,
                requiredFields: this.standardFields.filter(f => f.required).length,
                mappedFields: Object.keys(mapping).length,
                duplicateRawFields: this.countDuplicates(Array.from(usedRawFields)),
                missingRequired: this.standardFields
                    .filter(f => f.required && !mapping[f.key])
                    .map(f => f.name)
            }
        };
    }

    // 获取所有标准字段（用于UI显示）
    getStandardFields() {
        return this.standardFields.map(field => ({
            key: field.key,
            name: field.name,
            required: field.required,
            description: this.getFieldDescription(field.key)
        }));
    }

    // 获取输出字段配置（用于预览和Excel导出）
    getOutputFields() {
        return [...this.outputFields];
    }

    // 辅助方法：获取字段描述
    getFieldDescription(fieldKey) {
        const descriptions = {
            date: '交易发生的日期和时间',
            cardNumber: '交易使用的银行卡号',
            amount: '交易金额，正数表示收入，负数表示支出',
            balance: '交易后的账户余额',
            counterparty: '交易对手的户名',
            counterpartyAccount: '交易对手的账号/卡号',
            counterpartyBank: '交易对手的开户银行',
            counterpartyIdCard: '交易对手的身份证号',
            description: '交易摘要或说明',
            type: '交易类型，如转账、消费等',
            incomeExpenseType: '收支类型，如收入、支出',
            location: '交易发生的场所或地点'
        };
        return descriptions[fieldKey] || '未知字段';
    }

    // 辅助方法：计算匹配分数（支持排除机制和优先级）
    calculateMatchScore(header, rule, fieldKey = '') {
        if (!header) return 0;

        const headerLower = header.toLowerCase().trim();

        // 解析规则配置
        let keywords = [];
        let excludeKeywords = [];

        if (Array.isArray(rule)) {
            // 旧格式：直接是关键词数组
            keywords = rule;
        } else if (typeof rule === 'object' && rule !== null) {
            // 新格式：包含 keywords 和 exclude
            keywords = rule.keywords || [];
            excludeKeywords = rule.exclude || [];
        }

        if (keywords.length === 0) return 0;

        // 第一步：检查排除规则
        // 如果表头包含任何排除关键词，直接返回0分（完全不匹配）
        for (const excludeWord of excludeKeywords) {
            const excludeLower = excludeWord.toLowerCase();
            if (headerLower.includes(excludeLower)) {
                console.log(`🚫 排除匹配 [${fieldKey}]: "${header}" 包含排除词 "${excludeWord}"`);
                return 0;
            }
        }

        // 第二步：计算正向匹配分数
        let maxScore = 0;

        for (const keywordItem of keywords) {
            let keyword, priority = 1;

            // 解析关键词配置
            if (typeof keywordItem === 'string') {
                keyword = keywordItem;
            } else if (typeof keywordItem === 'object' && keywordItem !== null) {
                keyword = keywordItem.word;
                priority = keywordItem.priority || 1;
            }

            if (!keyword) continue;

            const keywordLower = keyword.toLowerCase();
            let score = 0;

            if (headerLower === keywordLower) {
                // 完全匹配，最高分
                score = 1.0;
            } else if (headerLower.includes(keywordLower)) {
                // 包含关键词
                score = 0.7 + (keyword.length / header.length) * 0.2;
            } else if (keywordLower.includes(headerLower) && headerLower.length > 1) {
                // 关键词包含表头
                score = 0.5;
            }

            // 应用优先级权重（优先级越高，基础分越高）
            if (score > 0) {
                // 优先级10 = +0.5分权重，优先级1 = +0.05分权重
                const priorityBonus = (priority / 10) * 0.5;
                score = Math.min(1.0, score + priorityBonus);
            }

            maxScore = Math.max(maxScore, score);
        }

        return maxScore;
    }

    // 辅助方法：解决重复映射（兼容新旧格式）
    resolveDuplicateMappings(suggestions, headers) {
        const reverseMap = {};
        const duplicates = [];

        // 找出重复的原始字段映射
        Object.entries(suggestions).forEach(([stdKey, rawKey]) => {
            if (!reverseMap[rawKey]) {
                reverseMap[rawKey] = [];
            }
            reverseMap[rawKey].push(stdKey);
        });

        // 处理重复映射
        Object.entries(reverseMap).forEach(([rawKey, stdKeys]) => {
            if (stdKeys.length > 1) {
                duplicates.push({ rawKey, stdKeys });

                // 保留匹配分数最高的映射，移除其他
                let bestStdKey = stdKeys[0];
                let bestScore = 0;

                stdKeys.forEach(stdKey => {
                    const rule = this.keywordRules[stdKey] || [];
                    const score = this.calculateMatchScore(rawKey, rule, stdKey);
                    if (score > bestScore) {
                        bestScore = score;
                        bestStdKey = stdKey;
                    }
                });

                // 移除其他映射
                stdKeys.forEach(stdKey => {
                    if (stdKey !== bestStdKey) {
                        delete suggestions[stdKey];
                        console.log(`🔄 解决重复映射: 原始字段"${rawKey}"只映射到"${bestStdKey}"，移除"${stdKey}"`);
                    }
                });
            }
        });

        return duplicates;
    }

    // 辅助方法：计算整体置信度
    calculateOverallConfidence(confidenceMap) {
        if (Object.keys(confidenceMap).length === 0) return 0;

        const values = Object.values(confidenceMap);
        const sum = values.reduce((a, b) => a + b, 0);
        return sum / values.length;
    }

    // 辅助方法：清理表头
    cleanHeaders(headers) {
        if (!headers || !Array.isArray(headers)) return [];

        return headers.map(header => {
            if (!header || typeof header !== 'string') return '';

            // 1. 去除BOM字符
            let clean = header.replace(/^\uFEFF/, '');

            // 2. 统一空格处理
            clean = clean.trim().replace(/\s+/g, ' ');

            // 3. 去除多余的空格和特殊字符
            clean = clean.replace(/[\r\n\t]/g, '');

            // 4. 如果表头为空，生成一个占位符
            if (clean === '') {
                clean = `未命名字段_${Math.random().toString(36).substr(2, 4)}`;
            }

            return clean;
        }).filter(header => header !== '');
    }

    // 解析压缩文件表头（ZIP）
    async parseArchiveHeaders(file) {
        console.log('📦 FieldMappingManager.parseArchiveHeaders: 解析压缩文件表头', file.name);

        if (!window.JSZip) {
            throw new Error('JSZip 库未加载，无法解析压缩文件');
        }

        try {
            // 读取ZIP文件
            const zipData = await this.readFileAsArrayBuffer(file);
            const zip = await window.JSZip.loadAsync(zipData);

            // 获取所有文件条目（不包括目录）
            const entries = [];
            zip.forEach((relativePath, zipEntry) => {
                if (!zipEntry.dir) {
                    const ext = zipEntry.name.split('.').pop().toLowerCase();
                    entries.push({
                        path: relativePath,
                        name: zipEntry.name,
                        extension: ext,
                        zipEntry: zipEntry
                    });
                }
            });

            // 支持的文件格式
            const supportedExts = ['csv', 'xlsx', 'xls', 'txt'];

            // 找到第一个支持的文件
            const targetEntry = entries.find(e => supportedExts.includes(e.extension));

            if (!targetEntry) {
                throw new Error('压缩包内没有支持的文件格式（仅支持CSV、Excel、TXT）');
            }

            console.log(`📦 从压缩包内找到文件: ${targetEntry.name}`);

            // 提取文件内容
            const fileData = await targetEntry.zipEntry.async('arraybuffer');

            // 创建虚拟File对象
            const virtualFile = new File([fileData], targetEntry.name, {
                type: this.getMimeType(targetEntry.extension)
            });

            // 根据文件类型解析表头
            let headers = [];
            if (targetEntry.extension === 'csv') {
                headers = await this.parseCSVHeaders(virtualFile);
            } else if (targetEntry.extension === 'xlsx' || targetEntry.extension === 'xls') {
                headers = await this.parseExcelHeaders(virtualFile);
            } else if (targetEntry.extension === 'txt') {
                headers = await this.parseTextHeaders(virtualFile);
            }

            console.log(`📦 从压缩包内文件提取到 ${headers.length} 个表头`);
            return headers;

        } catch (error) {
            console.error('❌ 压缩文件表头解析失败:', error);
            throw new Error(`压缩文件解析失败: ${error.message}`);
        }
    }

    // 辅助方法：获取MIME类型
    getMimeType(extension) {
        const mimeTypes = {
            'csv': 'text/csv',
            'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'xls': 'application/vnd.ms-excel',
            'txt': 'text/plain'
        };
        return mimeTypes[extension.toLowerCase()] || 'application/octet-stream';
    }

    // 辅助方法：读取文件为ArrayBuffer
    readFileAsArrayBuffer(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(new Error('文件读取失败'));
            reader.readAsArrayBuffer(file);
        });
    }

    // 辅助方法：获取文件类型
    getFileType(file) {
        if (!file || !file.name) return 'unknown';

        const name = file.name.toLowerCase();
        if (name.endsWith('.csv')) return 'csv';
        if (name.endsWith('.xlsx') || name.endsWith('.xls')) return 'excel';
        if (name.endsWith('.txt') || name.endsWith('.text')) return 'text';
        if (name.endsWith('.zip') || name.endsWith('.rar')) return 'archive';

        // 根据MIME类型判断
        if (file.type) {
            if (file.type.includes('csv') || file.type.includes('text/csv')) return 'csv';
            if (file.type.includes('excel') || file.type.includes('spreadsheet')) return 'excel';
            if (file.type.includes('text/plain')) return 'text';
        }

        return 'unknown';
    }

    // 检测第一行是否像表头（包含表头关键词）
    detectHeaderRow(firstRow) {
        if (!firstRow || firstRow.length === 0) return false;

        // 表头关键词列表
        const headerKeywords = [
            '交易', '日期', '时间', '金额', '余额', '对手', '户名', '摘要', '备注',
            '类型', '收入', '支出', '卡号', '账号', '银行', '币种', '汇率',
            'date', 'time', 'amount', 'balance', 'counterparty', 'description',
            'type', 'income', 'expense', 'account', 'card', 'bank', 'currency'
        ];

        // 计算匹配的关键词数量
        let matchCount = 0;
        const rowString = firstRow.map(cell => String(cell || '').toLowerCase()).join(' ');

        for (const keyword of headerKeywords) {
            if (rowString.includes(keyword.toLowerCase())) {
                matchCount++;
            }
        }

        // 如果匹配到至少2个关键词，认为是表头
        console.log('🔍 FieldMappingManager表头检测:', { row: firstRow.slice(0, 5), matchCount, isHeader: matchCount >= 2 });
        return matchCount >= 2;
    }

    // 辅助方法：检测文本编码
    detectEncoding(arrayBuffer) {
        const bytes = new Uint8Array(arrayBuffer);

        // 检查 BOM (Byte Order Mark)
        if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
            return { encoding: 'UTF-8', hasBOM: true, bomLength: 3 };
        }
        if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
            return { encoding: 'UTF-16LE', hasBOM: true, bomLength: 2 };
        }
        if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
            return { encoding: 'UTF-16BE', hasBOM: true, bomLength: 2 };
        }

        // 检查是否可能是 UTF-8
        let isPossibleUTF8 = true;
        let i = 0;
        while (i < bytes.length && i < 1000) {
            const byte = bytes[i];
            if (byte <= 0x7F) {
                i++;
            } else if ((byte & 0xE0) === 0xC0) {
                // 2-byte sequence
                if (i + 1 >= bytes.length || (bytes[i + 1] & 0xC0) !== 0x80) {
                    isPossibleUTF8 = false;
                    break;
                }
                i += 2;
            } else if ((byte & 0xF0) === 0xE0) {
                // 3-byte sequence (Chinese characters)
                if (i + 2 >= bytes.length || (bytes[i + 1] & 0xC0) !== 0x80 || (bytes[i + 2] & 0xC0) !== 0x80) {
                    isPossibleUTF8 = false;
                    break;
                }
                i += 3;
            } else if ((byte & 0xF8) === 0xF0) {
                // 4-byte sequence
                if (i + 3 >= bytes.length || (bytes[i + 1] & 0xC0) !== 0x80 || (bytes[i + 2] & 0xC0) !== 0x80 || (bytes[i + 3] & 0xC0) !== 0x80) {
                    isPossibleUTF8 = false;
                    break;
                }
                i += 4;
            } else {
                isPossibleUTF8 = false;
                break;
            }
        }

        // 统计字节特征来判断 GBK/UTF-8
        let gbkIndicator = 0;
        let utf8Indicator = 0;
        for (let j = 0; j < Math.min(bytes.length, 2000); j++) {
            const b = bytes[j];
            // GBK 双字节字符的第一个字节范围: 0x81-0xFE
            if (b >= 0x81 && b <= 0xFE) {
                if (j + 1 < bytes.length) {
                    const b2 = bytes[j + 1];
                    // GBK 第二个字节范围: 0x40-0xFE (不包括 0x7F)
                    if ((b2 >= 0x40 && b2 <= 0x7E) || (b2 >= 0x80 && b2 <= 0xFE)) {
                        gbkIndicator++;
                        j++;
                    }
                }
            }
        }

        // 当检测到大量 GBK 字节特征时，优先返回 GBK 编码
        // 避免 GBK 字节序列"碰巧"符合 UTF-8 模式时被错误识别
        if (gbkIndicator > 10) {
            console.log('📝 检测到强 GBK 特征 (' + gbkIndicator + ' 个)，优先使用 GBK 编码');
            return { encoding: 'GBK', hasBOM: false, bomLength: 0 };
        }

        // 如果 UTF-8 检测失败，但有一定 GBK 特征，也尝试 GBK
        if (!isPossibleUTF8 && gbkIndicator > 5) {
            console.log('📝 UTF-8 检测失败，但有 GBK 特征 (' + gbkIndicator + ' 个)，使用 GBK 编码');
            return { encoding: 'GBK', hasBOM: false, bomLength: 0 };
        }

        // 默认使用 UTF-8
        console.log('📝 使用 UTF-8 编码 (GBK 特征: ' + gbkIndicator + ' 个)');
        return { encoding: 'UTF-8', hasBOM: false, bomLength: 0 };
    }

    // 辅助方法：使用指定编码解码文本
    decodeText(arrayBuffer, encoding) {
        try {
            // 标准化编码名称
            const normalizedEncoding = encoding.toLowerCase().replace(/-/g, '');
            let decoder;

            // 尝试创建 TextDecoder
            try {
                decoder = new TextDecoder(encoding, { fatal: true });
            } catch (e) {
                // 如果浏览器不支持该编码，尝试使用别名
                if (normalizedEncoding === 'gbk' || normalizedEncoding === 'gb2312') {
                    try {
                        decoder = new TextDecoder('gb18030', { fatal: true });
                    } catch (e2) {
                        console.warn('TextDecoder 不支持 GBK/GB18030，尝试使用 utf-8 后备');
                        decoder = new TextDecoder('utf-8', { fatal: false });
                    }
                } else {
                    decoder = new TextDecoder('utf-8', { fatal: false });
                }
            }

            return decoder.decode(arrayBuffer);
        } catch (e) {
            console.error('解码失败:', e);
            // 最后尝试 utf-8
            try {
                return new TextDecoder('utf-8').decode(arrayBuffer);
            } catch (e2) {
                return '';
            }
        }
    }

    // 辅助方法：解析CSV表头
    async parseCSVHeaders(file) {
        return new Promise((resolve, reject) => {
            // 使用PapaParse解析CSV（假设全局可用）
            if (typeof Papa === 'undefined') {
                reject(new Error('PapaParse库未加载'));
                return;
            }

            // 先以 ArrayBuffer 读取文件以检测编码
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const arrayBuffer = e.target.result;

                    // 检测编码
                    const encodingInfo = this.detectEncoding(arrayBuffer);
                    console.log('📋 检测到文件编码:', encodingInfo);

                    // 根据检测结果解码文本
                    let text;
                    if (encodingInfo.encoding === 'UTF-8') {
                        // UTF-8: 跳过 BOM 如果存在
                        const buffer = encodingInfo.hasBOM
                            ? arrayBuffer.slice(encodingInfo.bomLength)
                            : arrayBuffer;
                        text = this.decodeText(buffer, 'UTF-8');
                    } else if (encodingInfo.encoding === 'GBK') {
                        // GBK: 使用 TextDecoder 尝试解码
                        text = this.decodeText(arrayBuffer, 'GBK');
                    } else {
                        // 其他编码，尝试直接解码
                        text = this.decodeText(arrayBuffer, encodingInfo.encoding);
                    }

                    console.log('📋 解码后文本前100字符:', text.substring(0, 100));

                    const lines = text.split('\n').filter(line => line.trim());

                    if (lines.length === 0) {
                        resolve([]);
                        return;
                    }

                    // 检测分隔符
                    const firstLine = lines[0];
                    let delimiter = ',';
                    if (firstLine.includes('\t')) delimiter = '\t';
                    else if (firstLine.includes(';')) delimiter = ';';
                    else if (firstLine.includes('|')) delimiter = '|';

                    // 解析第一行
                    const firstRowResult = Papa.parse(firstLine, { delimiter });
                    const firstRow = firstRowResult.data[0] || [];

                    // 检测是否为表头
                    const hasHeader = this.detectHeaderRow(firstRow);
                    console.log('📋 FieldMappingManager CSV表头检测结果:', { hasHeader, firstRow: firstRow.slice(0, 5), encoding: encodingInfo.encoding });

                    if (hasHeader) {
                        // 有表头，返回第一行作为表头
                        console.log('📋 使用第一行作为表头:', firstRow);
                        resolve(firstRow.map(h => String(h || '').trim()));
                    } else {
                        // 无表头，生成默认列名
                        const headers = firstRow.map((_, index) => `列${index + 1}`);
                        console.log('📋 CSV无表头，生成默认列名:', headers);
                        resolve(headers);
                    }
                } catch (error) {
                    console.error('❌ CSV表头解析错误:', error);
                    reject(error);
                }
            };
            reader.onerror = () => reject(new Error('文件读取失败'));
            reader.readAsArrayBuffer(file);
        });
    }

    // 辅助方法：解析Excel表头
    async parseExcelHeaders(file) {
        return new Promise((resolve, reject) => {
            // 使用SheetJS解析Excel（假设全局可用）
            if (typeof XLSX === 'undefined') {
                reject(new Error('SheetJS库未加载'));
                return;
            }

            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });

                    // 获取第一个工作表
                    const firstSheetName = workbook.SheetNames[0];
                    if (!firstSheetName) {
                        reject(new Error('Excel文件中没有工作表'));
                        return;
                    }

                    const worksheet = workbook.Sheets[firstSheetName];

                    // 获取第一行作为表头
                    const range = XLSX.utils.decode_range(worksheet['!ref']);
                    const headers = [];

                    for (let col = range.s.c; col <= range.e.c; col++) {
                        const cellAddress = XLSX.utils.encode_cell({ r: 0, c: col });
                        const cell = worksheet[cellAddress];
                        // 如果单元格为空，生成默认列名（列1、列2...）
                        const headerValue = cell ? String(cell.v || '').trim() : '';
                        headers.push(headerValue || `列${col + 1}`);
                    }

                    resolve(headers);
                } catch (error) {
                    reject(new Error(`Excel解析失败: ${error.message}`));
                }
            };

            reader.onerror = () => {
                reject(new Error('文件读取失败'));
            };

            reader.readAsArrayBuffer(file);
        });
    }

    // 辅助方法：解析文本表头
    async parseTextHeaders(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const content = e.target.result;
                    const lines = content.split('\n');

                    if (lines.length === 0) {
                        resolve([]);
                        return;
                    }

                    // 尝试检测分隔符
                    const firstLine = lines[0].trim();
                    let delimiter = ',';

                    if (firstLine.includes('\t')) delimiter = '\t';
                    else if (firstLine.includes(';')) delimiter = ';';
                    else if (firstLine.includes('|')) delimiter = '|';

                    const rawHeaders = firstLine.split(delimiter).map(h => h.trim());

                    // 生成默认列名（列1、列2...），与CSV保持一致
                    const headers = rawHeaders.map((h, index) => h || `列${index + 1}`);
                    resolve(headers);
                } catch (error) {
                    reject(new Error(`文本解析失败: ${error.message}`));
                }
            };

            reader.onerror = () => {
                reject(new Error('文件读取失败'));
            };

            reader.readAsText(file, 'UTF-8');
        });
    }

    // 辅助方法：统计重复项
    countDuplicates(array) {
        const counts = {};
        array.forEach(item => {
            counts[item] = (counts[item] || 0) + 1;
        });

        return Object.values(counts).filter(count => count > 1).length;
    }

    // 生成映射预览（用于验证）
    generatePreview(data, mapping, limit = 10) {
        if (!data || !Array.isArray(data) || data.length === 0) {
            return { previewData: [], stats: { total: 0, previewed: 0, validRows: 0 } };
        }

        const previewData = [];
        const previewLimit = Math.min(limit, data.length);

        for (let i = 0; i < previewLimit; i++) {
            const row = data[i];
            const previewRow = {
                original: { ...row },
                mapped: {},
                isValid: true,
                errors: []
            };

            // 应用映射
            Object.entries(mapping).forEach(([stdKey, rawKey]) => {
                if (row[rawKey] !== undefined) {
                    previewRow.mapped[stdKey] = row[rawKey];

                    // 简单验证
                    if (stdKey === 'amount' && isNaN(Number(row[rawKey]))) {
                        previewRow.errors.push(`金额格式错误: ${row[rawKey]}`);
                        previewRow.isValid = false;
                    }
                } else if (rawKey) {
                    previewRow.errors.push(`字段缺失: ${rawKey}`);
                    previewRow.isValid = false;
                }
            });

            previewData.push(previewRow);
        }

        const validRows = previewData.filter(row => row.isValid).length;

        return {
            previewData,
            stats: {
                total: data.length,
                previewed: previewLimit,
                validRows,
                errorRows: previewLimit - validRows
            }
        };
    }
}

// 导出为全局变量（与现有模块保持一致）
if (typeof window !== 'undefined') {
    window.FieldMappingManager = FieldMappingManager;
}

// 如果支持模块导出
if (typeof module !== 'undefined' && module.exports) {
    module.exports = FieldMappingManager;
}