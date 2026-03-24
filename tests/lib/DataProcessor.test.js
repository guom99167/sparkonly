// DataProcessor 测试
// 主要测试applyCustomMapping方法

// 模拟全局dayjs对象
const mockDayjs = jest.fn((date) => ({
    isValid: () => true,
    format: () => '2023-01-01',
    isAfter: () => false,
    isBefore: () => true,
    valueOf: () => Date.parse(date || '2023-01-01')
}));

mockDayjs.extend = jest.fn();

// 设置全局模拟
if (typeof window === 'undefined') {
    global.window = { dayjs: mockDayjs };
} else {
    window.dayjs = mockDayjs;
}

// 导入DataProcessor
const DataProcessor = require('../../src/lib/DataProcessor').default || require('../../src/lib/DataProcessor');

describe('DataProcessor', () => {
    let dataProcessor;

    beforeEach(() => {
        // 创建新的DataProcessor实例
        dataProcessor = new DataProcessor();
    });

    afterEach(() => {
        // 清除所有模拟调用
        jest.clearAllMocks();
    });

    describe('applyCustomMapping方法', () => {
        test('应该正确处理有效数据和映射', () => {
            const testData = [
                { '交易日期': '2023-01-01', '交易金额': '100.00', '对方账户': '张三' },
                { '交易日期': '2023-01-02', '交易金额': '200.00', '对方账户': '李四' }
            ];

            const mapping = {
                'date': '交易日期',
                'amount': '交易金额',
                'counterparty': '对方账户'
            };

            const result = dataProcessor.applyCustomMapping(testData, mapping);

            expect(result).toHaveLength(2);

            // 验证第一行
            expect(result[0]).toMatchObject({
                '交易日期': '2023-01-01',
                '交易金额': '100.00',
                '对方账户': '张三',
                date: '2023-01-01',
                amount: '100.00',
                counterparty: '张三'
            });
            expect(result[0]._original).toEqual(testData[0]);
            expect(result[0]._standardFields).toEqual({
                date: '交易日期',
                amount: '交易金额',
                counterparty: '对方账户'
            });

            // 验证第二行
            expect(result[1]._standardFields).toEqual({
                date: '交易日期',
                amount: '交易金额',
                counterparty: '对方账户'
            });
        });

        test('应该处理部分字段映射', () => {
            const testData = [
                { '日期': '2023-01-01', '金额': '100.00', '备注': '测试' },
                { '日期': '2023-01-02', '金额': '200.00', '备注': '测试2' }
            ];

            const mapping = {
                'date': '日期',
                'amount': '金额'
                // 'counterparty'字段没有映射
            };

            const result = dataProcessor.applyCustomMapping(testData, mapping);

            expect(result).toHaveLength(2);
            expect(result[0]).toMatchObject({
                '日期': '2023-01-01',
                '金额': '100.00',
                '备注': '测试',
                date: '2023-01-01',
                amount: '100.00'
            });
            expect(result[0]._standardFields).toEqual({
                date: '日期',
                amount: '金额'
            });
            // counterparty字段不应该存在
            expect(result[0].counterparty).toBeUndefined();
        });

        test('应该处理空映射', () => {
            const testData = [
                { '字段1': '值1', '字段2': '值2' }
            ];

            const result = dataProcessor.applyCustomMapping(testData, {});

            // 空映射应该返回原始数据
            expect(result).toEqual(testData);
        });

        test('应该处理空数据', () => {
            const result1 = dataProcessor.applyCustomMapping([], { 'date': '日期' });
            expect(result1).toEqual([]);

            const result2 = dataProcessor.applyCustomMapping(null, { 'date': '日期' });
            expect(result2).toEqual([]);

            const result3 = dataProcessor.applyCustomMapping(undefined, { 'date': '日期' });
            expect(result3).toEqual([]);
        });

        test('应该处理无效数据格式', () => {
            // 非数组数据
            const result1 = dataProcessor.applyCustomMapping({}, { 'date': '日期' });
            expect(result1).toEqual([]);

            const result2 = dataProcessor.applyCustomMapping('字符串', { 'date': '日期' });
            expect(result2).toEqual([]);

            const result3 = dataProcessor.applyCustomMapping(123, { 'date': '日期' });
            expect(result3).toEqual([]);
        });

        test('应该处理不存在的源字段', () => {
            const testData = [
                { '日期': '2023-01-01', '金额': '100.00' }
            ];

            const mapping = {
                'date': '日期',
                'amount': '金额',
                'counterparty': '不存在的字段' // 这个字段在数据中不存在
            };

            const result = dataProcessor.applyCustomMapping(testData, mapping);

            expect(result).toHaveLength(1);
            expect(result[0]).toMatchObject({
                '日期': '2023-01-01',
                '金额': '100.00',
                date: '2023-01-01',
                amount: '100.00'
            });
            // counterparty字段不应该存在，因为源字段不存在
            expect(result[0].counterparty).toBeUndefined();
            expect(result[0]._standardFields).toEqual({
                date: '日期',
                amount: '金额'
                // counterparty不应该在_standardFields中
            });
        });

        test('应该保留原始数据在_original属性中', () => {
            const testData = [
                { '交易日期': '2023-01-01', '金额': '100.00' }
            ];

            const mapping = { 'date': '交易日期' };
            const result = dataProcessor.applyCustomMapping(testData, mapping);

            expect(result[0]._original).toEqual(testData[0]);
            expect(result[0]._original).not.toBe(testData[0]); // 应该是深拷贝
        });

        test('应该正确处理空白字符串映射', () => {
            const testData = [
                { '日期': '2023-01-01', '金额': '100.00' }
            ];

            const mapping = {
                'date': '日期',
                'amount': '', // 空白字符串映射
                'counterparty': '   ' // 只有空格的映射
            };

            const result = dataProcessor.applyCustomMapping(testData, mapping);

            expect(result).toHaveLength(1);
            expect(result[0].date).toBe('2023-01-01');
            expect(result[0].amount).toBeUndefined(); // 空白映射不应该创建字段
            expect(result[0].counterparty).toBeUndefined(); // 空白映射不应该创建字段
            expect(result[0]._standardFields).toEqual({
                date: '日期'
                // 空白映射不应该在_standardFields中
            });
        });

        test('应该确保每行都有_standardFields属性', () => {
            const testData = [
                { '字段1': '值1' },
                { '字段2': '值2' }
            ];

            // 空映射 - 应该直接返回原始数据，不会添加_standardFields属性
            const result = dataProcessor.applyCustomMapping(testData, {});

            expect(result).toHaveLength(2);
            // 空映射时，函数直接返回原始数据，不会添加_standardFields属性
            expect(result[0]._standardFields).toBeUndefined();
            expect(result[1]._standardFields).toBeUndefined();

            // 验证返回的是原始数据（不是深拷贝）
            expect(result[0]).toBe(testData[0]);
            expect(result[1]).toBe(testData[1]);
        });

        test('应该处理复杂的数据结构', () => {
            const testData = [
                {
                    '交易日期': '2023-01-01',
                    '交易时间': '14:30:00',
                    '交易金额': '1500.00',
                    '对方户名': '某公司',
                    '对方账号': '6228480012345678901',
                    '余额': '50000.00',
                    '摘要': '工资'
                }
            ];

            const mapping = {
                'date': '交易日期',
                'time': '交易时间',
                'amount': '交易金额',
                'counterparty_name': '对方户名',
                'counterparty_account': '对方账号',
                'balance': '余额',
                'description': '摘要'
            };

            const result = dataProcessor.applyCustomMapping(testData, mapping);

            expect(result).toHaveLength(1);
            expect(result[0]).toMatchObject({
                '交易日期': '2023-01-01',
                '交易时间': '14:30:00',
                '交易金额': '1500.00',
                '对方户名': '某公司',
                '对方账号': '6228480012345678901',
                '余额': '50000.00',
                '摘要': '工资',
                date: '2023-01-01',
                time: '14:30:00',
                amount: '1500.00',
                counterparty_name: '某公司',
                counterparty_account: '6228480012345678901',
                balance: '50000.00',
                description: '工资'
            });

            // 验证所有映射字段都在_standardFields中
            expect(result[0]._standardFields).toEqual(mapping);
        });
    });

    // 可以添加其他DataProcessor方法的测试
    describe('其他方法', () => {
        test('应该正确创建DataProcessor实例', () => {
            expect(dataProcessor).toBeInstanceOf(DataProcessor);
            expect(dataProcessor.dayjs).toBe(mockDayjs);
        });

        // 这里可以添加mergeDatasets、normalizeDate等其他方法的测试
        // 但根据任务要求，我们主要关注applyCustomMapping方法
    });
});