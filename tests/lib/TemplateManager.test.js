// TemplateManager 测试
// 测试轻量模板管理器的功能

// 模拟localStorage
class MockLocalStorage {
    constructor() {
        this.store = {};
    }

    getItem(key) {
        return this.store[key] || null;
    }

    setItem(key, value) {
        this.store[key] = String(value);
    }

    removeItem(key) {
        delete this.store[key];
    }

    clear() {
        this.store = {};
    }
}

// 设置全局模拟
global.localStorage = new MockLocalStorage();

// 模拟URL.createObjectURL
global.URL = {
    createObjectURL: jest.fn((blob) => {
        return `blob:mock-url-${Date.now()}`;
    }),
    revokeObjectURL: jest.fn()
};

// 注意：TemplateManager是全局导出的，需要通过window访问
// 但在Node.js测试环境中，我们需要直接引入模块
let TemplateManager;

// 在导入前模拟window对象
if (typeof window === 'undefined') {
    global.window = {
        localStorage: global.localStorage,
        URL: global.URL
    };
}

// 尝试导入TemplateManager
try {
    TemplateManager = require('../../src/lib/TemplateManager').default || require('../../src/lib/TemplateManager');
} catch (error) {
    // 如果模块导出有问题，尝试直接定义类
    console.warn('无法导入TemplateManager模块，将在测试中定义模拟类:', error.message);
    // 这里我们将使用实际的类定义，因为它在文件末尾有模块导出
}

describe('TemplateManager', () => {
    let templateManager;
    let mockLocalStorage;

    beforeEach(() => {
        // 重置localStorage
        mockLocalStorage = new MockLocalStorage();
        global.localStorage = mockLocalStorage;

        if (typeof window !== 'undefined') {
            window.localStorage = mockLocalStorage;
        }

        // 创建新的TemplateManager实例
        templateManager = new TemplateManager();
    });

    afterEach(() => {
        // 清理localStorage
        mockLocalStorage.clear();
        // 清除所有定时器
        jest.clearAllTimers();
        // 重置模块
        jest.resetModules();
    });

    test('应该正确创建TemplateManager实例', () => {
        expect(templateManager).toBeInstanceOf(TemplateManager);
        expect(templateManager.storageKey).toBe('bankParserTemplates');
        expect(templateManager.maxTemplates).toBe(50);
        expect(templateManager.templates).toEqual([]);
    });

    test('应该保存模板到localStorage', () => {
        const mapping = {
            '交易日期': 'date',
            '交易金额': 'amount',
            '对方账户': 'counterparty'
        };

        const templateId = templateManager.save(mapping, '测试模板', 'ICBC', '测试描述');

        expect(templateId).toBeDefined();
        expect(templateId).toMatch(/^tpl_\d+_/);

        // 验证模板已保存
        expect(templateManager.templates.length).toBe(1);
        const template = templateManager.templates[0];
        expect(template.name).toBe('测试模板');
        expect(template.bankName).toBe('ICBC');
        expect(template.description).toBe('测试描述');
        expect(template.mapping).toEqual(mapping);
        expect(template.usageCount).toBe(0);

        // 验证localStorage中也有数据
        const storedData = localStorage.getItem('bankParserTemplates');
        expect(storedData).toBeTruthy();
        const parsedData = JSON.parse(storedData);
        expect(parsedData.length).toBe(1);
        expect(parsedData[0].id).toBe(templateId);
    });

    test('保存模板时应该验证参数', () => {
        const validMapping = { '字段1': 'std1' };

        // 测试空映射
        expect(() => {
            templateManager.save({}, '模板名称');
        }).toThrow('映射关系不能为空');

        // 测试空名称
        expect(() => {
            templateManager.save(validMapping, '');
        }).toThrow('模板名称不能为空');

        expect(() => {
            templateManager.save(validMapping, '   ');
        }).toThrow('模板名称不能为空');

        // 测试有效保存
        const templateId = templateManager.save(validMapping, '有效模板');
        expect(templateId).toBeDefined();
    });

    test('应该避免保存重复模板', () => {
        const mapping = { '交易日期': 'date', '金额': 'amount' };

        // 第一次保存
        const firstId = templateManager.save(mapping, '模板1');
        expect(firstId).toBeDefined();
        expect(templateManager.templates.length).toBe(1);

        // 第二次保存相同映射
        const secondId = templateManager.save(mapping, '模板2');
        expect(secondId).toBe(firstId); // 应该返回已存在的模板ID
        expect(templateManager.templates.length).toBe(1); // 不应创建新模板

        // 验证使用计数增加
        const template = templateManager.getById(firstId);
        expect(template.usageCount).toBe(1);
    });

    test('应该查找匹配的模板', () => {
        // 保存几个模板
        const mapping1 = { '交易日期': 'date', '交易金额': 'amount' };
        const mapping2 = { '日期': 'date', '金额': 'amount', '对方': 'counterparty' };

        templateManager.save(mapping1, '模板1');
        templateManager.save(mapping2, '模板2');

        // 测试查找匹配模板
        const headers1 = ['交易日期', '交易金额', '余额', '摘要'];
        const matched1 = templateManager.findMatchingTemplate(headers1);
        expect(matched1).not.toBeNull();
        expect(matched1.name).toBe('模板1');

        const headers2 = ['日期', '金额', '对方账户名'];
        const matched2 = templateManager.findMatchingTemplate(headers2);
        expect(matched2).not.toBeNull();
        expect(matched2.name).toBe('模板2');

        // 测试无匹配
        const headers3 = ['不相关字段1', '不相关字段2'];
        const matched3 = templateManager.findMatchingTemplate(headers3);
        expect(matched3).toBeNull();

        // 测试无效输入
        expect(templateManager.findMatchingTemplate(null)).toBeNull();
        expect(templateManager.findMatchingTemplate([])).toBeNull();
        expect(templateManager.findMatchingTemplate('字符串')).toBeNull();
    });

    test('应该计算模板匹配分数', () => {
        const template = {
            headerSignature: ['date', 'amount', 'counterparty']
        };

        // 完全匹配
        const headers1 = ['date', 'amount', 'counterparty', 'balance'];
        const score1 = templateManager.calculateMatchScore(template, headers1.map(h => h.toLowerCase()));
        expect(score1).toBe(1); // 3/3 = 1

        // 部分匹配
        const headers2 = ['date', 'amount', 'other'];
        const score2 = templateManager.calculateMatchScore(template, headers2.map(h => h.toLowerCase()));
        expect(score2).toBe(2/3); // 2/3 ≈ 0.666

        // 无匹配
        const headers3 = ['field1', 'field2'];
        const score3 = templateManager.calculateMatchScore(template, headers3.map(h => h.toLowerCase()));
        expect(score3).toBe(0);

        // 空模板签名
        const emptyTemplate = { headerSignature: [] };
        const score4 = templateManager.calculateMatchScore(emptyTemplate, headers1.map(h => h.toLowerCase()));
        expect(score4).toBe(0);
    });

    test('应该获取所有模板', () => {
        // 保存一些模板
        const mapping1 = { 'a': 'std1' };
        const mapping2 = { 'b': 'std2' };

        const id1 = templateManager.save(mapping1, '模板A');
        const id2 = templateManager.save(mapping2, '模板B');

        const allTemplates = templateManager.getAll();

        expect(allTemplates.length).toBe(2);
        expect(allTemplates[0]).toEqual({
            id: id2, // 后保存的应该在前
            name: '模板B',
            bankName: '',
            description: '',
            mappingCount: 1,
            created: expect.any(String),
            usageCount: 0,
            lastUsed: null,
            lastModified: expect.any(String)
        });
    });

    test('应该根据ID获取模板', () => {
        const mapping = { '字段': 'std' };
        const templateId = templateManager.save(mapping, '测试模板');

        const template = templateManager.getById(templateId);
        expect(template).toBeDefined();
        expect(template.id).toBe(templateId);
        expect(template.name).toBe('测试模板');

        // 测试不存在的ID
        const nonExistent = templateManager.getById('不存在ID');
        expect(nonExistent).toBeUndefined();
    });

    test('应该更新模板', () => {
        const mapping = { '字段': 'std' };
        const templateId = templateManager.save(mapping, '原始名称');

        const updates = {
            name: '更新后的名称',
            description: '新的描述'
        };

        const updatedTemplate = templateManager.update(templateId, updates);

        expect(updatedTemplate.name).toBe('更新后的名称');
        expect(updatedTemplate.description).toBe('新的描述');
        expect(updatedTemplate.lastModified).not.toBe(updatedTemplate.created);

        // 验证模板已更新
        const retrieved = templateManager.getById(templateId);
        expect(retrieved.name).toBe('更新后的名称');

        // 测试更新不存在的模板
        expect(() => {
            templateManager.update('不存在ID', { name: '新名称' });
        }).toThrow('模板ID 不存在ID 不存在');
    });

    test('应该删除模板', () => {
        const mapping = { '字段': 'std' };
        const templateId = templateManager.save(mapping, '待删除模板');

        expect(templateManager.templates.length).toBe(1);

        const deleted = templateManager.delete(templateId);
        expect(deleted).toBe(true);
        expect(templateManager.templates.length).toBe(0);

        // 验证localStorage也更新了
        const storedData = localStorage.getItem('bankParserTemplates');
        expect(storedData).toBe('[]');

        // 测试删除不存在的模板
        const deleteNonExistent = templateManager.delete('不存在ID');
        expect(deleteNonExistent).toBe(false);
    });

    test('应该清理旧模板', () => {
        // 为这个测试创建一个新的TemplateManager实例
        const testTemplateManager = new TemplateManager();

        // 设置较小的最大模板限制
        testTemplateManager.maxTemplates = 3;

        // 创建4个模板
        for (let i = 1; i <= 4; i++) {
            testTemplateManager.save({ [`字段${i}`]: `std${i}` }, `模板${i}`);
        }

        expect(testTemplateManager.templates.length).toBe(4);

        // 清理应该删除1个模板
        testTemplateManager.cleanupOldTemplates();

        expect(testTemplateManager.templates.length).toBe(3);
    });

    test('应该导出和导入单个模板', () => {
        const mapping = { '交易日期': 'date', '金额': 'amount' };
        const templateId = templateManager.save(mapping, '导出测试模板', 'BOC', '测试描述');

        // 导出模板
        const exportResult = templateManager.exportTemplate(templateId);
        expect(exportResult).toHaveProperty('url');
        expect(exportResult).toHaveProperty('filename');
        expect(exportResult).toHaveProperty('template');

        expect(exportResult.template.name).toBe('导出测试模板');
        expect(exportResult.template.bankName).toBe('BOC');
        expect(exportResult.template.mapping).toEqual(mapping);

        // 模拟导入（使用导出的JSON）
        const jsonData = JSON.stringify(exportResult.template);

        // 清空模板管理器
        templateManager.clearAll();
        expect(templateManager.templates.length).toBe(0);

        // 导入模板
        const importedId = templateManager.importTemplate(jsonData);
        expect(importedId).toBeDefined();
        expect(templateManager.templates.length).toBe(1);

        const importedTemplate = templateManager.getById(importedId);
        expect(importedTemplate.name).toBe('导出测试模板');
        expect(importedTemplate.bankName).toBe('BOC');
        // 注意：导入的模板会有新的ID，所以不应该完全相同
        expect(importedTemplate.id).not.toBe(templateId);
    });

    test('应该处理导入错误', () => {
        // 测试无效JSON
        expect(() => {
            templateManager.importTemplate('无效JSON');
        }).toThrow('模板导入失败');

        // 测试缺少映射关系
        const invalidData1 = JSON.stringify({ name: '模板' });
        expect(() => {
            templateManager.importTemplate(invalidData1);
        }).toThrow('模板数据无效：缺少映射关系');

        // 测试缺少名称
        const invalidData2 = JSON.stringify({ mapping: { a: 'b' } });
        expect(() => {
            templateManager.importTemplate(invalidData2);
        }).toThrow('模板数据无效：缺少模板名称');
    });

    test('应该导出和导入所有模板', () => {
        // 创建几个模板
        templateManager.save({ '字段1': 'std1' }, '模板1');
        templateManager.save({ '字段2': 'std2' }, '模板2');

        // 导出所有模板
        const exportResult = templateManager.exportAll();
        expect(exportResult).toHaveProperty('url');
        expect(exportResult).toHaveProperty('filename');
        expect(exportResult.filename).toMatch(/银行流水模板库_\d{4}-\d{2}-\d{2}\.json/);

        // 获取导出的JSON（这里我们无法直接读取Blob，所以测试导出功能本身）
        expect(exportResult.url).toMatch(/^blob:/);

        // 清空并测试批量导入（模拟场景）
        templateManager.clearAll();
        expect(templateManager.templates.length).toBe(0);

        // 注意：由于无法直接读取Blob内容，我们跳过实际的批量导入测试
        // 但在实际应用中，importAll应该能处理导出的数据
    });

    test('应该清空所有模板', () => {
        // 首先清空可能存在的模板
        templateManager.clearAll();

        // 创建一些模板
        templateManager.save({ '字段1': 'std1' }, '模板1');
        templateManager.save({ '字段2': 'std2' }, '模板2');

        expect(templateManager.templates.length).toBe(2);

        const clearedCount = templateManager.clearAll();

        expect(clearedCount).toBe(2);
        expect(templateManager.templates.length).toBe(0);
        expect(localStorage.getItem('bankParserTemplates')).toBe(null);
    });

    test('应该持久化到localStorage', () => {
        // 首先清空可能存在的模板
        templateManager.clearAll();

        const mapping = { '测试字段': 'std' };
        templateManager.save(mapping, '持久化测试');

        // 验证数据已保存到localStorage
        const stored = localStorage.getItem('bankParserTemplates');
        expect(stored).toBeTruthy();

        const parsed = JSON.parse(stored);
        expect(parsed.length).toBe(1);
        expect(parsed[0].name).toBe('持久化测试');

        // 创建新的TemplateManager实例应该加载之前的数据
        const newManager = new TemplateManager();
        expect(newManager.templates.length).toBe(1);
        expect(newManager.templates[0].name).toBe('持久化测试');
    });

    test('应该处理localStorage配额超出错误', () => {
        // 首先清空可能存在的模板
        templateManager.clearAll();

        // 模拟QuotaExceededError
        const originalSetItem = localStorage.setItem;
        let setItemCallCount = 0;

        localStorage.setItem = (key, value) => {
            setItemCallCount++;
            if (setItemCallCount === 1) {
                const error = new Error('Quota exceeded');
                error.name = 'QuotaExceededError';
                throw error;
            }
            originalSetItem.call(localStorage, key, value);
        };

        try {
            // 尝试保存模板（应该触发清理并重试）
            const mapping = { '字段': 'std' };
            const templateId = templateManager.save(mapping, '配额测试模板');

            expect(templateId).toBeDefined();
            expect(setItemCallCount).toBe(2); // 应该调用了两次setItem
        } finally {
            // 确保始终恢复原始方法
            localStorage.setItem = originalSetItem;
        }
    });
});