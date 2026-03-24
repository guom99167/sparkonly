/**
 * 智能字段匹配引擎 (Smart Field Matcher)
 * 统一匹配逻辑，支持优先级匹配、排除规则、模糊匹配、同义词扩展
 */

class SmartFieldMatcher {
    constructor(options = {}) {
        // 配置选项
        this.options = {
            fuzzyThreshold: options.fuzzyThreshold || 0.7,    // 模糊匹配阈值
            minConfidence: options.minConfidence || 0.3,      // 最小置信度
            enableFuzzy: options.enableFuzzy !== false,       // 启用模糊匹配
            enableSynonyms: options.enableSynonyms !== false, // 启用同义词
            ...options
        };

        // 同义词库：不同表达指向同一概念
        this.synonymGroups = [
            ['交易时间', '创建时间', '发生时间', '记账时间', '清算时间', '业务时间', '入账时间', '日期时间', '时间', '日期'],
            ['交易金额', '发生额', '金额', '交易发生额', 'amount', '交易数额', '数额'],
            ['账户余额', '余额', '当前余额', '账户当前余额'],
            ['交易卡号', '卡号', '银行卡号', '本方卡号', '本卡号', 'card no'],
            ['交易账号', '账号', '银行账号', '本方账号', '本账号', 'account no'],
            ['对手户名', '对方户名', '交易对方', '对手名称', '对方名称', '对方姓名', '对手'],
            ['对手账号', '对方账号', '对手卡号', '对方卡号', '对手账卡号', '对方账卡号'],
            ['摘要', '备注', '说明', '描述', '附言', '用途', '摘要说明'],
            ['交易类型', '业务类型', '类型', '业务种类'],
            ['收支类型', '收付标志', '收入支出类型', '借贷标志', '收付类型', '借贷类型'],
            ['交易地点', '场所', '交易场所', '交易网点', '网点名称', '发生地', '交易发生地']
        ];

        // 构建同义词映射表（词 -> 标准词）
        this.synonymMap = this.buildSynonymMap();

        // 标准字段配置（优先级从高到低）
        this.fieldConfigs = {
            // 本方账户信息 - 严格排除对手/对方关键词
            cardNumber: {
                name: '交易卡号',
                priorities: ['交易卡号', '本方卡号', '本卡号', '银行卡号', 'card number', 'card no', 'cardno'],
                exclude: ['对手', '对方', 'counterparty', 'opponent', '交易对手'],
                type: 'string'
            },
            accountNumber: {
                name: '交易账号',
                priorities: ['交易账号', '本方账号', '本账号', '银行账号', 'account number', 'account no', 'accountno'],
                exclude: ['对手', '对方', 'counterparty', 'opponent', '交易对手'],
                type: 'string'
            },

            // 交易信息
            date: {
                name: '交易时间',
                priorities: ['交易时间', '交易日期', '记账时间', '记账日期', '发生时间', '发生日期',
                            '清算时间', '清算日期', '业务时间', '业务日期', '入账时间', '入账日期',
                            '创建时间', '时间', '日期', 'transaction time', 'transaction date'],
                exclude: [],
                type: 'datetime'
            },
            amount: {
                name: '交易金额',
                priorities: ['交易金额', '发生额', '金额', '交易发生额', 'amount', 'transaction amount',
                            '收入金额', '支出金额', '借方金额', '贷方金额'],
                exclude: ['余额', 'balance'],
                type: 'amount'
            },
            balance: {
                name: '账户余额',
                priorities: ['交易余额', '账户余额', '余额', '当前余额', 'account balance', 'balance'],
                exclude: ['金额', 'amount'],
                type: 'amount'
            },
            direction: {
                name: '收付标志',
                priorities: ['收付标志', '收入/支出', '借/贷', '方向', '借方/贷方',
                            'direction', 'debit/credit', '收/支', '收/付', '借贷'],
                exclude: [],
                type: 'string'
            },
            incomeExpenseType: {
                name: '收支类型',
                priorities: ['收支类型', '借贷类型', '收付类型', '收入支出类型', '收支标志', '借贷标志'],
                exclude: [],
                type: 'string'
            },
            type: {
                name: '交易类型',
                priorities: ['交易类型', '业务类型', '类型', 'transaction type', 'type', '业务种类'],
                exclude: [],
                type: 'string'
            },
            description: {
                name: '交易描述',
                priorities: ['摘要说明', '摘要', '备注', '描述', '用途', '附言',
                            'summary', 'description', 'note', 'memo', 'purpose'],
                exclude: [],
                type: 'string'
            },

            // 对手信息 - 严格排除本方关键词
            counterpartyAccount: {
                name: '对手账号',
                priorities: ['交易对手账卡号', '对手账卡号', '对方账号', '对方卡号',
                            '对手账号', '对手卡号', '对方账户', 'counterparty account'],
                exclude: ['本方', '交易卡号', '交易账号', '本方卡号', '本方账号'],
                type: 'string'
            },
            counterparty: {
                name: '对手户名',
                priorities: ['对手户名', '对方户名', '交易对方', '对手名称', '对方名称',
                            '对方姓名', 'counterparty name', 'opponent name', 'payee', 'payer'],
                exclude: ['本方', '本账户', '本方户名', '本方名称'],
                type: 'string'
            },
            counterpartyBank: {
                name: '对手开户银行',
                priorities: ['对手开户银行', '对方开户行', '对手银行', '对方银行',
                            '对手开户行', 'counterparty bank', 'opponent bank'],
                exclude: ['本方', '本方银行'],
                type: 'string'
            },
            counterpartyIdCard: {
                name: '对手身份证号',
                priorities: ['对手身份证号', '对方身份证号', '对手证件号', '对方证件号',
                            'counterparty id', 'opponent id'],
                exclude: ['本方'],
                type: 'string'
            },
            counterpartyCardNumber: {
                name: '对手银行卡号',
                priorities: ['对手银行卡号', '对方银行卡号', '对手方银行卡号',
                            'counterparty card', 'opponent card'],
                exclude: ['本方'],
                type: 'string'
            },

            // 辅助信息
            location: {
                name: '交易地点',
                priorities: ['交易发生地', '发生地', '交易地点', '地点', 'location',
                            '交易场所', '交易网点', '网点名称'],
                exclude: [],
                type: 'string'
            },
            ipAddress: {
                name: 'IP地址',
                priorities: ['ip地址', 'ip', 'ip address'],
                exclude: [],
                type: 'string'
            },
            serialNo: {
                name: '流水号',
                priorities: ['交易流水号', '流水号', '传票号', '交易号', '单号',
                            'serial no', 'transaction no', 'reference no'],
                exclude: [],
                type: 'string'
            },
            status: {
                name: '交易状态',
                priorities: ['交易是否成功', '交易状态', '状态', '成功与否', 'transaction status'],
                exclude: [],
                type: 'string'
            },
            currency: {
                name: '币种',
                priorities: ['币种', 'currency'],
                exclude: [],
                type: 'string'
            }
        };
    }

    /**
     * 构建同义词映射表
     */
    buildSynonymMap() {
        const map = new Map();
        this.synonymGroups.forEach(group => {
            const standard = group[0]; // 第一个词作为标准词
            group.forEach(word => {
                map.set(word.toLowerCase(), standard);
            });
        });
        return map;
    }

    /**
     * 获取同义词的标准形式
     */
    getStandardSynonym(word) {
        if (!word) return word;
        return this.synonymMap.get(word.toLowerCase().trim()) || word;
    }

    /**
     * 计算编辑距离（Levenshtein Distance）
     */
    levenshteinDistance(str1, str2) {
        const m = str1.length;
        const n = str2.length;
        const dp = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));

        for (let i = 0; i <= m; i++) dp[i][0] = i;
        for (let j = 0; j <= n; j++) dp[0][j] = j;

        for (let i = 1; i <= m; i++) {
            for (let j = 1; j <= n; j++) {
                if (str1[i - 1] === str2[j - 1]) {
                    dp[i][j] = dp[i - 1][j - 1];
                } else {
                    dp[i][j] = Math.min(
                        dp[i - 1][j] + 1,      // 删除
                        dp[i][j - 1] + 1,      // 插入
                        dp[i - 1][j - 1] + 1   // 替换
                    );
                }
            }
        }
        return dp[m][n];
    }

    /**
     * 计算相似度（0-1）
     */
    calculateSimilarity(str1, str2) {
        if (!str1 || !str2) return 0;
        const s1 = str1.toLowerCase().trim();
        const s2 = str2.toLowerCase().trim();

        if (s1 === s2) return 1.0;

        const maxLen = Math.max(s1.length, s2.length);
        if (maxLen === 0) return 1.0;

        const distance = this.levenshteinDistance(s1, s2);
        return 1 - distance / maxLen;
    }

    /**
     * 计算匹配分数
     */
    calculateMatchScore(header, fieldConfig, fieldKey = '') {
        if (!header) return { score: 0, matchedKeyword: null };

        const headerLower = header.toLowerCase().trim();
        const { priorities = [], exclude = [] } = fieldConfig;

        // 第一步：检查排除规则
        for (const excludeWord of exclude) {
            if (headerLower.includes(excludeWord.toLowerCase())) {
                return { score: 0, matchedKeyword: null, excluded: true };
            }
        }

        // 第二步：优先级匹配
        let bestScore = 0;
        let matchedKeyword = null;

        for (let i = 0; i < priorities.length; i++) {
            const keyword = priorities[i];
            const keywordLower = keyword.toLowerCase();

            // 优先级权重（位置越靠前权重越高）
            const priorityWeight = 1 + (priorities.length - i) / priorities.length * 0.3;

            let score = 0;

            // 完全匹配
            if (headerLower === keywordLower) {
                score = 1.0 * priorityWeight;
            }
            // 包含匹配
            else if (headerLower.includes(keywordLower)) {
                score = 0.7 * priorityWeight + (keyword.length / header.length) * 0.2;
            }
            // 被包含匹配
            else if (keywordLower.includes(headerLower) && headerLower.length > 1) {
                score = 0.5 * priorityWeight;
            }

            // 模糊匹配（如果启用且分数不够高）
            if (this.options.enableFuzzy && score < 0.5) {
                const similarity = this.calculateSimilarity(header, keyword);
                if (similarity >= this.options.fuzzyThreshold) {
                    score = Math.max(score, similarity * 0.6);
                }
            }

            if (score > bestScore) {
                bestScore = score;
                matchedKeyword = keyword;
            }
        }

        // 第三步：同义词匹配（如果启用且未找到高置信度匹配）
        if (this.options.enableSynonyms && bestScore < 0.7) {
            const standardHeader = this.getStandardSynonym(header);
            if (standardHeader !== header) {
                for (let i = 0; i < priorities.length; i++) {
                    const keyword = priorities[i];
                    if (this.getStandardSynonym(keyword) === standardHeader) {
                        const priorityWeight = 1 + (priorities.length - i) / priorities.length * 0.3;
                        const synonymScore = 0.85 * priorityWeight;
                        if (synonymScore > bestScore) {
                            bestScore = synonymScore;
                            matchedKeyword = keyword;
                        }
                    }
                }
            }
        }

        return { score: bestScore, matchedKeyword };
    }

    /**
     * 匹配表头到标准字段
     * @param {string[]} headers - 表头数组
     * @returns {Object} 匹配结果 { mapping: {}, confidence: {}, stats: {} }
     */
    matchHeaders(headers) {
        if (!headers || !Array.isArray(headers) || headers.length === 0) {
            return { mapping: {}, confidence: {}, stats: { total: 0, matched: 0, avgConfidence: 0 } };
        }

        console.log('🔍 SmartFieldMatcher: 开始匹配表头', headers);

        const mapping = {};        // 字段 -> 列索引
        const confidence = {};     // 字段 -> 置信度
        const candidates = [];     // 所有候选匹配

        // 收集所有可能的匹配
        for (const [fieldKey, config] of Object.entries(this.fieldConfigs)) {
            for (let colIndex = 0; colIndex < headers.length; colIndex++) {
                const header = headers[colIndex];
                const result = this.calculateMatchScore(header, config, fieldKey);

                if (result.score >= this.options.minConfidence) {
                    candidates.push({
                        fieldKey,
                        colIndex,
                        header,
                        score: result.score,
                        matchedKeyword: result.matchedKeyword,
                        fieldName: config.name
                    });
                }
            }
        }

        // 按分数降序排序
        candidates.sort((a, b) => b.score - a.score);

        console.log('📋 候选匹配（排序前）:', candidates.map(c =>
            `${c.fieldKey}->"${c.header}"(${c.score.toFixed(2)})`
        ));

        // 分配映射（一个列只能映射到一个字段）
        const usedColumns = new Set();
        const usedFields = new Set();

        for (const candidate of candidates) {
            const { fieldKey, colIndex, score, header } = candidate;

            // 如果该列已被使用或该字段已被映射，跳过
            if (usedColumns.has(colIndex) || usedFields.has(fieldKey)) {
                continue;
            }

            mapping[fieldKey] = colIndex;
            confidence[fieldKey] = score;
            usedColumns.add(colIndex);
            usedFields.add(fieldKey);

            console.log(`✅ 最终映射: ${fieldKey}(${candidate.fieldName}) -> "${header}" (置信度: ${score.toFixed(2)})`);
        }

        // 统计信息
        const scores = Object.values(confidence);
        const stats = {
            total: headers.length,
            matched: Object.keys(mapping).length,
            avgConfidence: scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0,
            highConfidence: scores.filter(s => s >= 0.8).length,
            mediumConfidence: scores.filter(s => s >= 0.5 && s < 0.8).length,
            lowConfidence: scores.filter(s => s < 0.5).length
        };

        console.log('📊 匹配统计:', stats);

        return { mapping, confidence, stats };
    }

    /**
     * 根据映射提取数据
     * @param {Object|Array} row - 数据行
     * @param {Object} mapping - 字段到列索引的映射
     * @param {string[]} headers - 表头数组（用于对象模式）
     * @returns {Object} 提取的标准字段数据
     */
    extractData(row, mapping, headers = null) {
        const result = {};

        const isObjectRow = row && typeof row === 'object' && !Array.isArray(row);

        for (const [fieldKey, colIndex] of Object.entries(mapping)) {
            let value = null;

            if (isObjectRow && headers) {
                // 对象模式：通过表头名称获取值
                const headerName = headers[colIndex];
                value = row[headerName];
            } else if (Array.isArray(row)) {
                // 数组模式：通过索引获取值
                value = row[colIndex];
            }

            result[fieldKey] = value !== undefined && value !== null ? String(value).trim() : null;
        }

        return result;
    }

    /**
     * 生成表头签名（用于模板匹配）
     * @param {string[]} headers - 表头数组
     * @returns {string} 表头签名
     */
    generateHeaderSignature(headers) {
        if (!headers || !Array.isArray(headers)) return '';

        // 标准化表头并排序
        const normalized = headers
            .map(h => h.toLowerCase().trim())
            .filter(h => h.length > 0)
            .sort();

        return normalized.join('|');
    }

    /**
     * 计算两个表头的相似度
     * @param {string[]} headers1 - 表头1
     * @param {string[]} headers2 - 表头2
     * @returns {number} 相似度 (0-1)
     */
    calculateHeadersSimilarity(headers1, headers2) {
        if (!headers1 || !headers2) return 0;

        const set1 = new Set(headers1.map(h => h.toLowerCase().trim()));
        const set2 = new Set(headers2.map(h => h.toLowerCase().trim()));

        const intersection = new Set([...set1].filter(x => set2.has(x)));
        const union = new Set([...set1, ...set2]);

        return union.size > 0 ? intersection.size / union.size : 0;
    }

    /**
     * 验证数据格式
     * @param {string} fieldKey - 字段键
     * @param {string} value - 值
     * @returns {Object} 验证结果 { valid: boolean, message: string }
     */
    validateFieldFormat(fieldKey, value) {
        if (!value || value.trim() === '') {
            return { valid: true, message: '空值' };
        }

        const config = this.fieldConfigs[fieldKey];
        if (!config) {
            return { valid: true, message: '未知字段' };
        }

        const strValue = String(value).trim();

        switch (config.type) {
            case 'datetime':
                // 检查是否包含日期格式
                const datePatterns = [
                    /^\d{4}[\-\/\.年]\d{1,2}[\-\/\.月]\d{1,2}[日]?/,
                    /^\d{4}\d{2}\d{2}/
                ];
                const isValidDate = datePatterns.some(p => p.test(strValue));
                return {
                    valid: isValidDate,
                    message: isValidDate ? '日期格式正确' : '不符合日期格式'
                };

            case 'amount':
                // 检查是否为数字
                const numValue = parseFloat(strValue.replace(/[^\d\-\.]/g, ''));
                const isValidAmount = !isNaN(numValue);
                return {
                    valid: isValidAmount,
                    message: isValidAmount ? '金额格式正确' : '不符合金额格式'
                };

            case 'string':
            default:
                return { valid: true, message: '字符串类型无需验证' };
        }
    }

    /**
     * 批量验证数据
     * @param {Object} data - 提取的数据
     * @returns {Object} 验证结果
     */
    validateData(data) {
        const results = {};
        let validCount = 0;
        let invalidCount = 0;

        for (const [fieldKey, value] of Object.entries(data)) {
            const result = this.validateFieldFormat(fieldKey, value);
            results[fieldKey] = result;

            if (result.valid) validCount++;
            else invalidCount++;
        }

        return {
            fieldResults: results,
            summary: {
                total: Object.keys(data).length,
                valid: validCount,
                invalid: invalidCount
            }
        };
    }

    /**
     * 添加自定义同义词组
     * @param {string[]} group - 同义词组
     */
    addSynonymGroup(group) {
        if (!Array.isArray(group) || group.length < 2) return;

        this.synonymGroups.push(group);
        this.synonymMap = this.buildSynonymMap();
    }

    /**
     * 添加/修改字段配置
     * @param {string} fieldKey - 字段键
     * @param {Object} config - 字段配置
     */
    addFieldConfig(fieldKey, config) {
        this.fieldConfigs[fieldKey] = {
            ...this.fieldConfigs[fieldKey],
            ...config
        };
    }

    /**
     * 获取所有字段配置
     */
    getFieldConfigs() {
        return { ...this.fieldConfigs };
    }
}

// 导出模块
if (typeof window !== 'undefined') {
    window.SmartFieldMatcher = SmartFieldMatcher;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = SmartFieldMatcher;
}
