// ErrorHandler 测试
const ErrorHandler = require('../../src/lib/ErrorHandler').default || require('../../src/lib/ErrorHandler');

describe('ErrorHandler', () => {
  let errorHandler;

  beforeEach(() => {
    errorHandler = new ErrorHandler({
      showStackTraces: false,
      logToConsole: false
    });
  });

  afterEach(() => {
    errorHandler.clearErrorHistory();
  });

  test('应该正确创建ErrorHandler实例', () => {
    expect(errorHandler).toBeInstanceOf(ErrorHandler);
    expect(errorHandler.options).toBeDefined();
    expect(errorHandler.errorTypes).toBeDefined();
  });

  test('应该创建标准错误对象', () => {
    const error = errorHandler.createError('PARSE_ERROR', '解析失败', { file: 'test.xlsx' });

    expect(error).toHaveProperty('id');
    expect(error).toHaveProperty('type', 'PARSE_ERROR');
    expect(error).toHaveProperty('code', 'PARSE_001');
    expect(error).toHaveProperty('message', '解析失败');
    expect(error.details).toEqual({ file: 'test.xlsx' });
    expect(error.level).toBe('error');
    expect(error.recovery).toBe('skip');
  });

  test('应该处理JavaScript Error对象', async () => {
    const jsError = new Error('测试错误');
    const result = await errorHandler.handleError(jsError);

    expect(result.error).toBeDefined();
    expect(result.error.type).toBe('SYSTEM_ERROR');
    expect(result.error.message).toBe('测试错误');
    expect(result.handled).toBe(true);
  });

  test('应该处理字符串错误', async () => {
    const result = await errorHandler.handleError('字符串错误');

    expect(result.error.type).toBe('SYSTEM_ERROR');
    expect(result.error.message).toBe('字符串错误');
  });

  test('应该记录错误历史', () => {
    const error1 = errorHandler.createError('PARSE_ERROR', '错误1');
    const error2 = errorHandler.createError('FORMAT_ERROR', '错误2');

    const history = errorHandler.getErrorHistory();
    expect(history).toHaveLength(2);
    expect(history[0].message).toBe('错误2');
    expect(history[1].message).toBe('错误1');
  });

  test('应该应用跳过恢复策略', async () => {
    const error = errorHandler.createError('PARSE_ERROR', '测试错误');
    const result = await errorHandler.handleError(error);

    expect(result.recovery).toBe('skip');
    expect(result.shouldContinue).toBe(true);
    expect(result.handled).toBe(true);
  });

  test('应该应用重试恢复策略', async () => {
    const error = errorHandler.createError('IO_ERROR', 'IO错误', { recovery: 'retry' });
    const result = await errorHandler.handleError(error);

    expect(result.recovery).toBe('retry');
    expect(result.shouldContinue).toBe(true);
    expect(result.handled).toBe(false); // 需要调用者重试
  });

  test('应该生成用户友好的错误消息', () => {
    const error = errorHandler.createError('PARSE_ERROR', '解析失败', {
      userMessage: '文件解析失败',
      suggestion: '请检查文件格式'
    });

    const message = errorHandler.getUserFriendlyMessage(error);
    expect(message).toContain('文件解析失败');
    expect(message).toContain('请检查文件格式');
  });

  test('应该过滤错误历史', () => {
    errorHandler.createError('PARSE_ERROR', '错误1');
    errorHandler.createError('FORMAT_ERROR', '错误2');
    errorHandler.createError('PARSE_ERROR', '错误3');

    const filtered = errorHandler.getErrorHistory({ type: 'PARSE_ERROR' });
    expect(filtered).toHaveLength(2);
    filtered.forEach(error => {
      expect(error.type).toBe('PARSE_ERROR');
    });
  });

  test('应该获取错误统计', () => {
    errorHandler.createError('PARSE_ERROR', '错误1');
    errorHandler.createError('FORMAT_ERROR', '错误2');
    errorHandler.createError('PARSE_ERROR', '错误3');

    const stats = errorHandler.getErrorStats();
    expect(stats.total).toBe(3);
    expect(stats.byType.PARSE_ERROR).toBe(2);
    expect(stats.byType.FORMAT_ERROR).toBe(1);
    expect(stats.byLevel.error).toBe(3); // PARSE_ERROR和FORMAT_ERROR都是error级别
  });

  test('快捷方法应该创建特定类型错误', () => {
    const parseError = errorHandler.createParseError('解析失败');
    expect(parseError.type).toBe('PARSE_ERROR');
    expect(parseError.code).toBe('PARSE_001');

    const formatError = errorHandler.createFormatError('格式错误');
    expect(formatError.type).toBe('FORMAT_ERROR');
    expect(formatError.code).toBe('FORMAT_001');

    const systemError = errorHandler.createSystemError('系统错误');
    expect(systemError.type).toBe('SYSTEM_ERROR');
    expect(systemError.code).toBe('SYSTEM_001');
  });
});