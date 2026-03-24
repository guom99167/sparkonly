// 轻量模板管理器
// 负责用户模板的存储、检索和管理

class TemplateManager {
    constructor() {
        this.storageKey = 'bankParserTemplates';
        this.maxTemplates = 50; // 最大模板数量限制
        this.templates = this.loadAll();

        // 自动清理最久未使用的模板（如果超过限制）
        this.cleanupOldTemplates();
    }

    /**
     * 获取预设模板映射（与PresetTemplates.js保持一致）
     */
    getPresetTemplates() {
        return {
            tencent: {
                id: 'preset_tencent',
                name: '腾讯（财付通/微信）',
                type: 'preset',
                category: 'payment',
                description: '适用于财付通、微信支付交易记录',
                keywords: ['财付通', '微信支付', '腾讯', 'tenpay'],
                mapping: {
                    date: '交易时间',
                    incomeExpenseType: '借贷类型',
                    amount: '交易金额(分)',
                    type: '交易业务类型',
                    description: '备注1',
                    balance: '账户余额(分)',
                    cardNumber: '用户银行卡号',
                    accountNumber: '用户ID',
                    counterparty: '对手侧账户名称',
                    counterpartyAccount: '对手方ID',
                    counterpartyBank: '对手侧银行名称',
                    counterpartyCardNumber: '对手方银行卡号'
                },
                rules: {
                    amount: { transform: 'divide', divisor: 100 },
                    balance: { transform: 'divide', divisor: 100 }
                },
                headerSignature: ['交易时间', '借贷类型', '交易金额(分)', '交易业务类型', '对手侧账户名称']
            },
            alipay: {
                id: 'preset_alipay',
                name: '支付宝',
                type: 'preset',
                category: 'payment',
                description: '适用于支付宝交易记录',
                keywords: ['支付宝', 'alipay'],
                mapping: {
                    date: '创建时间',
                    amount: '交易金额',
                    direction: '收/支',
                    counterparty: '交易对方信息',
                    balance: '账户余额',
                    description: '商品名称',
                    serialNo: '交易号',
                    cardNumber: '付款方银行卡号',
                    counterpartyAccount: '收款方银行卡号',
                    counterpartyBank: '收款方银行名称',
                    type: '交易类型',
                    status: '交易状态'
                },
                rules: {},
                headerSignature: ['创建时间', '交易金额', '收/支', '交易对方信息', '交易号', '商品名称']
            },
            bank: {
                id: 'preset_bank',
                name: '通用银行流水',
                type: 'preset',
                category: 'bank',
                description: '适用于各大银行标准交易流水',
                keywords: ['银行', '流水', '交易', 'bank'],
                mapping: {
                    date: '交易时间',
                    cardNumber: '交易卡号',
                    accountNumber: '交易账号',
                    amount: '交易金额',
                    direction: '收付标志',
                    balance: '交易余额',
                    counterpartyAccount: '交易对手账卡号',
                    counterparty: '对手户名',
                    counterpartyBank: '对手开户银行',
                    counterpartyIdCard: '对手身份证号',
                    description: '摘要说明',
                    type: '交易类型',
                    location: '交易发生地',
                    serialNo: '交易流水号',
                    status: '交易是否成功'
                },
                rules: {
                    direction: {
                        transform: 'map',
                        mapping: { '收': '收入', '付': '支出', '借': '支出', '贷': '收入' }
                    }
                },
                headerSignature: ['交易时间', '交易卡号', '交易金额', '收付标志', '交易余额']
            }
        };
    }

    /**
     * 检测表头匹配的预设模板
     * @param {string[]} headers - 文件表头
     * @returns {Object|null} 最佳匹配的预设模板
     */
    detectPresetTemplate(headers) {
        if (!headers || !Array.isArray(headers) || headers.length === 0) {
            return null;
        }

        const presets = this.getPresetTemplates();
        const normalizedHeaders = headers.map(h => h.toLowerCase().trim());

        let bestMatch = null;
        let bestScore = 0;

        for (const [key, preset] of Object.entries(presets)) {
            // 计算表头签名匹配度
            const signature = preset.headerSignature || [];
            let matchCount = 0;
            let totalWeight = 0;

            signature.forEach((field, index) => {
                const weight = signature.length - index; // 靠前的字段权重更高
                totalWeight += weight;
                if (normalizedHeaders.some(h => h.includes(field.toLowerCase()))) {
                    matchCount += weight;
                }
            });

            const score = totalWeight > 0 ? matchCount / totalWeight : 0;

            console.log(`🎯 预设模板 "${preset.name}" 匹配度: ${(score * 100).toFixed(1)}%`);

            if (score > bestScore && score >= 0.3) { // 至少30%匹配
                bestScore = score;
                bestMatch = { ...preset, matchScore: score };
            }
        }

        if (bestMatch) {
            console.log(`✅ 最佳匹配预设模板: ${bestMatch.name} (${(bestScore * 100).toFixed(1)}%)`);
        }

        return bestMatch;
    }

    /**
     * 应用预设模板到表头
     * @param {string} presetId - 预设模板ID
     * @param {string[]} headers - 文件表头
     * @returns {Object} 应用结果
     */
    applyPresetTemplate(presetId, headers) {
        const presets = this.getPresetTemplates();
        const preset = Object.values(presets).find(p => p.id === presetId);

        if (!preset) {
            throw new Error(`预设模板 ${presetId} 不存在`);
        }

        const mapping = {};
        const matched = [];
        const unmatched = [];

        // 遍历模板映射，匹配文件表头
        for (const [stdField, templateHeader] of Object.entries(preset.mapping)) {
            const matchedIndex = headers.findIndex(
                h => h.toLowerCase().trim() === templateHeader.toLowerCase().trim()
            );

            if (matchedIndex !== -1) {
                mapping[stdField] = headers[matchedIndex];
                matched.push({
                    field: stdField,
                    header: headers[matchedIndex],
                    templateHeader
                });
            } else {
                // 尝试模糊匹配
                const fuzzyMatch = headers.find(h =>
                    h.toLowerCase().includes(templateHeader.toLowerCase()) ||
                    templateHeader.toLowerCase().includes(h.toLowerCase())
                );

                if (fuzzyMatch) {
                    mapping[stdField] = fuzzyMatch;
                    matched.push({
                        field: stdField,
                        header: fuzzyMatch,
                        templateHeader,
                        fuzzy: true
                    });
                } else {
                    unmatched.push({ field: stdField, templateHeader });
                }
            }
        }

        return {
            mapping,
            matched,
            unmatched,
            rules: preset.rules,
            template: preset
        };
    }

    // 加载所有模板
    loadAll() {
        try {
            const data = localStorage.getItem(this.storageKey);
            return data ? JSON.parse(data) : [];
        } catch (error) {
            console.error('❌ 模板加载失败:', error);
            return [];
        }
    }

    // 保存模板
    save(mapping, name, bankName = '', description = '') {
        if (!mapping || Object.keys(mapping).length === 0) {
            throw new Error('映射关系不能为空');
        }

        if (!name || name.trim() === '') {
            throw new Error('模板名称不能为空');
        }

        // 检查是否已存在相似模板
        const similarTemplate = this.findSimilarTemplate(mapping);
        if (similarTemplate) {
            console.log(`📝 检测到相似模板: ${similarTemplate.name}，将更新使用次数`);
            this.incrementUsage(similarTemplate.id);
            return similarTemplate.id;
        }

        const template = {
            id: `tpl_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            name: name.trim(),
            bankName: bankName.trim(),
            description: description.trim(),
            mapping: { ...mapping },
            headerSignature: Object.values(mapping).filter(val => val && val.trim() !== ''),
            created: new Date().toISOString(),
            usageCount: 0,
            lastUsed: null,
            lastModified: new Date().toISOString()
        };

        this.templates.push(template);
        this.persist();

        console.log(`✅ 模板保存成功: ${template.name} (ID: ${template.id})`);
        return template.id;
    }

    // 查找匹配模板（基于表头签名）- 优先级：预设模板 > 用户模板
    findMatchingTemplate(headers) {
        if (!headers || !Array.isArray(headers) || headers.length === 0) {
            return null;
        }

        const normalizedHeaders = headers.map(h => h.trim().toLowerCase());

        // 第一步：检测预设模板
        const presetMatch = this.detectPresetTemplate(headers);
        if (presetMatch && presetMatch.matchScore >= 0.6) {
            console.log(`🎯 找到匹配预设模板: ${presetMatch.name}`);
            return {
                ...presetMatch,
                isPreset: true
            };
        }

        // 第二步：检测用户历史模板
        const sortedTemplates = [...this.templates].sort((a, b) => {
            if (b.usageCount !== a.usageCount) return b.usageCount - a.usageCount;
            if (b.lastUsed && a.lastUsed) return new Date(b.lastUsed) - new Date(a.lastUsed);
            return new Date(b.created) - new Date(a.created);
        });

        for (const template of sortedTemplates) {
            const matchScore = this.calculateMatchScore(template, normalizedHeaders);
            if (matchScore >= 0.8) { // 80%匹配阈值
                console.log(`🎯 找到匹配用户模板: ${template.name} (匹配度: ${(matchScore * 100).toFixed(1)}%)`);
                return template;
            }
        }

        return null;
    }

    // 计算模板匹配分数
    calculateMatchScore(template, normalizedHeaders) {
        if (!template.headerSignature || template.headerSignature.length === 0) {
            return 0;
        }

        const templateHeaders = template.headerSignature.map(h => h.trim().toLowerCase());

        // 计算模板表头在传入表头中的匹配比例
        let matchedCount = 0;
        templateHeaders.forEach(templateHeader => {
            if (normalizedHeaders.includes(templateHeader)) {
                matchedCount++;
            }
        });

        return matchedCount / templateHeaders.length;
    }

    // 查找相似模板（避免重复保存）
    findSimilarTemplate(mapping) {
        const mappingValues = Object.values(mapping).filter(val => val && val.trim() !== '');
        if (mappingValues.length === 0) return null;

        for (const template of this.templates) {
            const templateValues = template.headerSignature || [];

            // 检查映射关系是否相同或相似
            const isSameMapping = JSON.stringify(template.mapping) === JSON.stringify(mapping);
            const hasOverlap = templateValues.some(val => mappingValues.includes(val));

            if (isSameMapping || (hasOverlap && templateValues.length >= mappingValues.length * 0.7)) {
                return template;
            }
        }

        return null;
    }

    // 增加使用计数
    incrementUsage(templateId) {
        const template = this.templates.find(t => t.id === templateId);
        if (template) {
            template.usageCount = (template.usageCount || 0) + 1;
            template.lastUsed = new Date().toISOString();
            this.persist();
            console.log(`📊 模板使用计数更新: ${template.name} (${template.usageCount}次)`);
        }
    }

    // 更新模板
    update(templateId, updates) {
        const template = this.templates.find(t => t.id === templateId);
        if (!template) {
            throw new Error(`模板ID ${templateId} 不存在`);
        }

        Object.assign(template, updates, {
            lastModified: new Date().toISOString()
        });

        this.persist();
        console.log(`✏️ 模板更新成功: ${template.name}`);
        return template;
    }

    // 删除模板
    delete(templateId) {
        const initialLength = this.templates.length;
        this.templates = this.templates.filter(t => t.id !== templateId);

        if (this.templates.length < initialLength) {
            this.persist();
            console.log(`🗑️ 模板删除成功: ID ${templateId}`);
            return true;
        }

        return false;
    }

    // 获取所有模板（用于UI显示）
    getAll() {
        return this.templates.map(t => ({
            id: t.id,
            name: t.name,
            bankName: t.bankName,
            description: t.description,
            mappingCount: Object.keys(t.mapping).length,
            created: t.created,
            usageCount: t.usageCount || 0,
            lastUsed: t.lastUsed,
            lastModified: t.lastModified
        })).sort((a, b) => {
            // 按最后使用时间倒序，未使用过的按创建时间
            const aTime = a.lastUsed || a.created;
            const bTime = b.lastUsed || b.created;
            return new Date(bTime) - new Date(aTime);
        });
    }

    // 根据ID获取模板
    getById(templateId) {
        return this.templates.find(t => t.id === templateId);
    }

    // 清理旧模板（超过数量限制时）
    cleanupOldTemplates() {
        if (this.templates.length <= this.maxTemplates) {
            return;
        }

        // 按使用情况排序（使用次数少、最近未使用的优先）
        const sortedTemplates = [...this.templates].sort((a, b) => {
            // 优先删除使用次数少的
            if (a.usageCount !== b.usageCount) return a.usageCount - b.usageCount;
            // 其次删除最久未使用的
            const aTime = a.lastUsed || a.created;
            const bTime = b.lastUsed || b.created;
            return new Date(aTime) - new Date(bTime);
        });

        // 删除超过限制的部分
        const templatesToDelete = sortedTemplates.slice(0, this.templates.length - this.maxTemplates);
        const deleteIds = templatesToDelete.map(t => t.id);

        this.templates = this.templates.filter(t => !deleteIds.includes(t.id));
        this.persist();

        console.log(`🧹 清理了 ${templatesToDelete.length} 个旧模板`);
    }

    // 持久化到localStorage
    persist() {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(this.templates));
        } catch (error) {
            console.error('❌ 模板持久化失败:', error);
            // 尝试清理后再保存
            if (error.name === 'QuotaExceededError') {
                console.log('⚠️ 存储空间不足，尝试清理旧模板...');
                this.maxTemplates = Math.floor(this.maxTemplates * 0.7); // 减少限制
                this.cleanupOldTemplates();
                this.persist(); // 递归尝试
            }
        }
    }

    // 导出模板为JSON文件
    exportTemplate(templateId) {
        const template = this.getById(templateId);
        if (!template) {
            throw new Error(`模板ID ${templateId} 不存在`);
        }

        const exportData = {
            ...template,
            _exportInfo: {
                version: '1.0',
                exportDate: new Date().toISOString(),
                source: '银行流水解析工具'
            }
        };

        const dataStr = JSON.stringify(exportData, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        return {
            url: URL.createObjectURL(blob),
            filename: `模板_${template.name.replace(/[<>:"/\\|?*]/g, '_')}.json`,
            template: exportData
        };
    }

    // 导入模板
    importTemplate(jsonData) {
        try {
            const importData = JSON.parse(jsonData);

            // 验证模板数据
            if (!importData.mapping || typeof importData.mapping !== 'object') {
                throw new Error('模板数据无效：缺少映射关系');
            }

            if (!importData.name || importData.name.trim() === '') {
                throw new Error('模板数据无效：缺少模板名称');
            }

            // 创建新模板（使用导入数据但重新生成ID）
            const template = {
                id: `tpl_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                name: importData.name.trim(),
                bankName: importData.bankName || '',
                description: importData.description || '',
                mapping: { ...importData.mapping },
                headerSignature: Object.values(importData.mapping).filter(val => val && val.trim() !== ''),
                created: new Date().toISOString(),
                usageCount: 0,
                lastUsed: null,
                lastModified: new Date().toISOString()
            };

            // 检查是否已存在相似模板
            const similarTemplate = this.findSimilarTemplate(template.mapping);
            if (similarTemplate) {
                console.log(`📝 检测到相似模板 "${similarTemplate.name}"，将使用现有模板`);
                return similarTemplate.id;
            }

            this.templates.push(template);
            this.persist();

            console.log(`✅ 模板导入成功: ${template.name}`);
            return template.id;
        } catch (error) {
            console.error('❌ 模板导入失败:', error);
            throw new Error(`模板导入失败: ${error.message}`);
        }
    }

    // 导出所有模板
    exportAll() {
        const exportData = {
            templates: this.templates,
            _exportInfo: {
                version: '1.0',
                exportDate: new Date().toISOString(),
                templateCount: this.templates.length,
                source: '银行流水解析工具'
            }
        };

        const dataStr = JSON.stringify(exportData, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        return {
            url: URL.createObjectURL(blob),
            filename: `银行流水模板库_${new Date().toISOString().slice(0, 10)}.json`
        };
    }

    // 批量导入模板
    importAll(jsonData) {
        try {
            const importData = JSON.parse(jsonData);

            if (!importData.templates || !Array.isArray(importData.templates)) {
                throw new Error('导入数据无效：缺少模板数组');
            }

            const results = {
                total: importData.templates.length,
                success: 0,
                skipped: 0,
                failed: 0,
                errors: []
            };

            importData.templates.forEach((templateData, index) => {
                try {
                    // 验证模板数据
                    if (!templateData.mapping || typeof templateData.mapping !== 'object') {
                        throw new Error(`模板 ${index + 1}: 缺少映射关系`);
                    }

                    // 检查是否已存在相似模板
                    const existingTemplate = this.findSimilarTemplate(templateData.mapping);
                    if (existingTemplate) {
                        console.log(`📝 模板 ${index + 1}: 已存在相似模板 "${existingTemplate.name}"，跳过`);
                        results.skipped++;
                        return;
                    }

                    // 导入模板
                    const templateId = this.importTemplate(JSON.stringify(templateData));
                    if (templateId) {
                        results.success++;
                    } else {
                        results.failed++;
                        results.errors.push(`模板 ${index + 1}: 导入失败`);
                    }
                } catch (error) {
                    results.failed++;
                    results.errors.push(`模板 ${index + 1}: ${error.message}`);
                }
            });

            return results;
        } catch (error) {
            console.error('❌ 批量导入失败:', error);
            throw new Error(`批量导入失败: ${error.message}`);
        }
    }

    // 清空所有模板
    clearAll() {
        const count = this.templates.length;
        this.templates = [];
        localStorage.removeItem(this.storageKey);
        console.log(`🧹 已清空所有模板 (${count}个)`);
        return count;
    }
}

// 导出为全局变量
if (typeof window !== 'undefined') {
    window.TemplateManager = TemplateManager;
}

// 如果支持模块导出
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TemplateManager;
}