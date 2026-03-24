// 统一错误处理模块
// 提供错误分类、恢复策略、用户友好提示

class ErrorHandler {
    constructor(options = {}) {
        this.options = {
            showStackTraces: false, // 是否显示堆栈跟踪
            logToConsole: true,     // 是否输出到控制台
            defaultRecovery: 'skip', // 默认恢复策略：skip, retry, abort, notify
            maxRetries: 3,          // 最大重试次数
            retryDelay: 1000,       // 重试延迟（毫秒）
            ...options
        };

        // 错误分类定义
        this.errorTypes = {
            // 解析错误：文件解析失败
            PARSE_ERROR: {
                code: 'PARSE_001',
                level: 'error',
                recovery: 'skip', // 跳过错误文件，继续处理其他文件
                userMessage: '文件解析失败',
                suggestion: '请检查文件格式是否正确，或尝试重新导出文件'
            },

            // 格式错误：文件格式不支持
            FORMAT_ERROR: {
                code: 'FORMAT_001',
                level: 'warning',
                recovery: 'skip',
                userMessage: '文件格式不支持',
                suggestion: '请确认文件格式是否为支持的格式（Excel, CSV, TXT, ZIP）'
            },

            // 编码错误：文件编码问题
            ENCODING_ERROR: {
                code: 'ENCODING_001',
                level: 'warning',
                recovery: 'skip',
                userMessage: '文件编码识别失败',
                suggestion: '请尝试将文件转换为UTF-8编码'
            },

            // 数据错误：数据格式问题
            DATA_ERROR: {
                code: 'DATA_001',
                level: 'warning',
                recovery: 'skip',
                userMessage: '数据格式错误',
                suggestion: '请检查数据格式是否符合银行流水标准'
            },

            // 银行识别错误：无法识别银行格式
            BANK_DETECTION_ERROR: {
                code: 'BANK_001',
                level: 'warning',
                recovery: 'notify', // 通知用户，让用户选择
                userMessage: '无法自动识别银行格式',
                suggestion: '请手动选择银行格式或调整字段映射'
            },

            // 系统错误：内存、性能等问题
            SYSTEM_ERROR: {
                code: 'SYSTEM_001',
                level: 'error',
                recovery: 'abort', // 中止操作
                userMessage: '系统错误',
                suggestion: '请尝试减少文件数量或文件大小，或刷新页面重试'
            },

            // 用户错误：用户操作问题
            USER_ERROR: {
                code: 'USER_001',
                level: 'info',
                recovery: 'notify',
                userMessage: '操作错误',
                suggestion: '请按照提示正确操作'
            },

            // 网络错误：文件读取问题（本地文件也适用）
            IO_ERROR: {
                code: 'IO_001',
                level: 'error',
                recovery: 'retry', // 尝试重试
                userMessage: '文件读取失败',
                suggestion: '请检查文件是否损坏或被其他程序占用'
            },

            // 安全错误：文件安全性问题
            SECURITY_ERROR: {
                code: 'SECURITY_001',
                level: 'error',
                recovery: 'abort',
                userMessage: '文件安全性检查失败',
                suggestion: '文件可能包含不安全内容，请使用可信文件'
            }
        };

        // 错误历史记录
        this.errorHistory = [];
        this.maxHistorySize = 100;

        // 当前错误上下文
        this.currentContext = null;
    }

    // 创建错误对象
    createError(type, message, details = {}) {
        const errorType = this.errorTypes[type] || this.errorTypes.SYSTEM_ERROR;

        const error = {
            id: this.generateErrorId(),
            timestamp: new Date().toISOString(),
            type: type,
            code: errorType.code,
            level: errorType.level,
            message: message,
            details: details,
            context: this.currentContext,
            stack: this.options.showStackTraces ? new Error().stack : null,
            recovery: details.recovery || errorType.recovery,
            userMessage: details.userMessage || errorType.userMessage,
            suggestion: details.suggestion || errorType.suggestion
        };

        // 记录错误
        this.recordError(error);

        return error;
    }

    // 处理错误
    async handleError(error, context = {}) {
        // 如果传入的是Error对象，转换为统一格式
        const normalizedError = this.normalizeError(error);

        // 添加上下文
        normalizedError.context = { ...this.currentContext, ...context };

        // 记录错误
        this.recordError(normalizedError);

        // 控制台输出
        if (this.options.logToConsole) {
            this.logToConsole(normalizedError);
        }

        // 根据恢复策略处理错误
        const result = await this.applyRecoveryStrategy(normalizedError);

        // 返回处理结果
        return {
            error: normalizedError,
            handled: result.handled,
            recovery: result.recovery,
            shouldContinue: result.shouldContinue,
            userAction: result.userAction
        };
    }

    // 应用恢复策略
    async applyRecoveryStrategy(error) {
        const strategy = error.recovery || this.options.defaultRecovery;

        switch (strategy) {
            case 'retry':
                return await this.handleRetry(error);

            case 'skip':
                return this.handleSkip(error);

            case 'abort':
                return this.handleAbort(error);

            case 'notify':
                return this.handleNotify(error);

            default:
                return this.handleSkip(error);
        }
    }

    // 重试策略
    async handleRetry(error) {
        let retryCount = error.details.retryCount || 0;

        if (retryCount < this.options.maxRetries) {
            retryCount++;
            error.details.retryCount = retryCount;

            // 记录重试
            this.recordError({
                ...error,
                type: 'RETRY_ATTEMPT',
                message: `重试尝试 ${retryCount}/${this.options.maxRetries}`,
                details: { ...error.details, retryCount }
            });

            // 等待延迟
            await this.delay(this.options.retryDelay);

            return {
                handled: false, // 需要调用者重试操作
                recovery: 'retry',
                shouldContinue: true,
                userAction: 'retry'
            };
        } else {
            // 重试次数用尽，转为跳过
            return this.handleSkip({
                ...error,
                message: `${error.message} (重试 ${this.options.maxRetries} 次后失败)`
            });
        }
    }

    // 跳过策略
    handleSkip(error) {
        return {
            handled: true,
            recovery: 'skip',
            shouldContinue: true, // 继续处理其他项目
            userAction: 'skip'
        };
    }

    // 中止策略
    handleAbort(error) {
        return {
            handled: true,
            recovery: 'abort',
            shouldContinue: false, // 停止所有处理
            userAction: 'abort'
        };
    }

    // 通知策略（需要用户交互）
    handleNotify(error) {
        // 在实际应用中，这里会显示用户对话框
        // 当前实现模拟用户选择"跳过"
        return {
            handled: true,
            recovery: 'skip',
            shouldContinue: true,
            userAction: 'notify',
            requiresUserInput: true
        };
    }

    // 标准化错误（将各种错误格式转换为统一格式）
    normalizeError(error) {
        if (this.isStandardError(error)) {
            return error;
        }

        // 如果是JavaScript Error对象
        if (error instanceof Error) {
            return this.createError(
                'SYSTEM_ERROR',
                error.message,
                {
                    originalError: error.toString(),
                    stack: error.stack
                }
            );
        }

        // 如果是字符串
        if (typeof error === 'string') {
            return this.createError('SYSTEM_ERROR', error);
        }

        // 如果是对象
        if (typeof error === 'object' && error !== null) {
            return this.createError(
                error.type || 'SYSTEM_ERROR',
                error.message || '未知错误',
                error.details || {}
            );
        }

        // 默认
        return this.createError('SYSTEM_ERROR', '未知错误', { originalError: error });
    }

    // 检查是否为标准错误格式
    isStandardError(error) {
        return (
            error &&
            typeof error === 'object' &&
            error.type &&
            error.code &&
            error.message
        );
    }

    // 设置当前上下文
    setContext(context) {
        this.currentContext = context;
    }

    // 清除上下文
    clearContext() {
        this.currentContext = null;
    }

    // 记录错误到历史
    recordError(error) {
        this.errorHistory.unshift(error);

        // 限制历史记录大小
        if (this.errorHistory.length > this.maxHistorySize) {
            this.errorHistory.pop();
        }
    }

    // 获取错误历史
    getErrorHistory(filter = {}) {
        let filtered = this.errorHistory;

        if (filter.type) {
            filtered = filtered.filter(e => e.type === filter.type);
        }
        if (filter.level) {
            filtered = filtered.filter(e => e.level === filter.level);
        }
        if (filter.startTime) {
            filtered = filtered.filter(e => new Date(e.timestamp) >= new Date(filter.startTime));
        }
        if (filter.endTime) {
            filtered = filtered.filter(e => new Date(e.timestamp) <= new Date(filter.endTime));
        }

        return filtered;
    }

    // 清除错误历史
    clearErrorHistory() {
        this.errorHistory = [];
    }

    // 获取错误统计
    getErrorStats() {
        const stats = {
            total: this.errorHistory.length,
            byType: {},
            byLevel: {},
            byHour: {},
            recent: this.errorHistory.slice(0, 10)
        };

        this.errorHistory.forEach(error => {
            // 按类型统计
            stats.byType[error.type] = (stats.byType[error.type] || 0) + 1;

            // 按级别统计
            stats.byLevel[error.level] = (stats.byLevel[error.level] || 0) + 1;

            // 按小时统计
            const hour = new Date(error.timestamp).getHours();
            stats.byHour[hour] = (stats.byHour[hour] || 0) + 1;
        });

        return stats;
    }

    // 生成用户友好的错误消息
    getUserFriendlyMessage(error) {
        const normalized = this.normalizeError(error);

        let message = normalized.userMessage || '处理过程中发生错误';

        if (normalized.message && normalized.message !== normalized.userMessage) {
            message += `: ${normalized.message}`;
        }

        if (normalized.suggestion) {
            message += `\n建议：${normalized.suggestion}`;
        }

        // 添加重试信息
        if (normalized.details && normalized.details.retryCount) {
            message += `\n（已重试 ${normalized.details.retryCount} 次）`;
        }

        return message;
    }

    // 控制台输出
    logToConsole(error) {
        const timestamp = new Date(error.timestamp).toLocaleTimeString();
        const level = error.level.toUpperCase();
        const prefix = `[${timestamp}] [${level}] [${error.code}]`;

        const message = `${prefix} ${error.message}`;

        switch (error.level) {
            case 'error':
                console.error(message, error);
                break;
            case 'warning':
                console.warn(message, error.details);
                break;
            case 'info':
                console.info(message);
                break;
            default:
                console.log(message, error.details);
        }

        if (this.options.showStackTraces && error.stack) {
            console.debug('Stack trace:', error.stack);
        }
    }

    // 辅助方法
    generateErrorId() {
        return 'err_' + Date.now().toString(36) + Math.random().toString(36).slice(2);
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // 创建常见错误的快捷方法
    createParseError(message, details = {}) {
        return this.createError('PARSE_ERROR', message, details);
    }

    createFormatError(message, details = {}) {
        return this.createError('FORMAT_ERROR', message, details);
    }

    createBankDetectionError(message, details = {}) {
        return this.createError('BANK_DETECTION_ERROR', message, details);
    }

    createSystemError(message, details = {}) {
        return this.createError('SYSTEM_ERROR', message, details);
    }

    createUserError(message, details = {}) {
        return this.createError('USER_ERROR', message, details);
    }

    // 验证错误处理结果是否成功
    static isSuccess(result) {
        return result && result.handled && result.shouldContinue;
    }

    // 验证是否需要用户交互
    static requiresUserInput(result) {
        return result && result.requiresUserInput;
    }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ErrorHandler;
}

// 浏览器全局变量
if (typeof window !== 'undefined') {
    window.ErrorHandler = ErrorHandler;
}