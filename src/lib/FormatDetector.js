// 格式检测模块
// 负责检测文件类型、银行格式、编码等

class FormatDetector {
    constructor() {
        // 预定义的银行模板
        this.bankTemplates = this.loadBankTemplates();

        // 文件类型签名
        this.fileSignatures = {
            xlsx: { signature: [0x50, 0x4B, 0x03, 0x04], extension: 'xlsx' },
            xls: { signature: [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1], extension: 'xls' },
            zip: { signature: [0x50, 0x4B, 0x03, 0x04], extension: 'zip' },
            rar: { signature: [0x52, 0x61, 0x72, 0x21, 0x1A, 0x07, 0x00], extension: 'rar' }
        };
    }

    // 加载银行模板
    loadBankTemplates() {
        return [
            {
                id: 'icbc',
                name: '工商银行',
                aliases: ['工商银行', 'ICBC', '工行'],
                fileTypes: ['xlsx', 'csv'],
                signature: {
                    requiredHeaders: ['交易日期', '摘要', '交易场所', '收入金额', '支出金额', '余额', '对方户名'],
                    optionalHeaders: ['交易国家或地区简称', '交易地点', '交易渠道'],
                    dateFormat: 'YYYY-MM-DD',
                    amountColumns: ['收入金额', '支出金额'],
                    balanceColumn: '余额'
                },
                mapping: {
                    date: '交易日期',
                    description: '摘要',
                    amountIn: '收入金额',
                    amountOut: '支出金额',
                    balance: '余额',
                    counterparty: '对方户名',
                    location: '交易场所'
                },
                confidence: 0.9
            },
            {
                id: 'ccb',
                name: '建设银行',
                aliases: ['建设银行', 'CCB', '建行'],
                fileTypes: ['xlsx', 'csv'],
                signature: {
                    requiredHeaders: ['交易日期', '交易时间', '收入金额', '支出金额', '余额', '对方账号', '对方户名'],
                    optionalHeaders: ['摘要', '交易场所', '凭证号'],
                    dateFormat: 'YYYY/MM/DD',
                    amountColumns: ['收入金额', '支出金额'],
                    balanceColumn: '余额'
                },
                mapping: {
                    date: '交易日期',
                    time: '交易时间',
                    description: '摘要',
                    amountIn: '收入金额',
                    amountOut: '支出金额',
                    balance: '余额',
                    counterpartyAccount: '对方账号',
                    counterparty: '对方户名'
                },
                confidence: 0.85
            },
            {
                id: 'cmb',
                name: '招商银行',
                aliases: ['招商银行', 'CMB', '招行'],
                fileTypes: ['xlsx', 'csv', 'txt'],
                signature: {
                    requiredHeaders: ['交易日期', '交易时间', '收入', '支出', '余额', '对方户名', '摘要'],
                    optionalHeaders: ['交易地点', '备注'],
                    dateFormat: 'YYYY-MM-DD',
                    amountColumns: ['收入', '支出'],
                    balanceColumn: '余额'
                },
                mapping: {
                    date: '交易日期',
                    time: '交易时间',
                    description: '摘要',
                    amountIn: '收入',
                    amountOut: '支出',
                    balance: '余额',
                    counterparty: '对方户名'
                },
                confidence: 0.88
            },
            {
                id: 'abc',
                name: '农业银行',
                aliases: ['农业银行', 'ABC', '农行'],
                fileTypes: ['xlsx', 'csv'],
                signature: {
                    requiredHeaders: ['交易日期', '交易时间', '借方金额', '贷方金额', '余额', '对方户名', '摘要'],
                    optionalHeaders: ['对方账号', '交易渠道'],
                    dateFormat: 'YYYYMMDD',
                    amountColumns: ['借方金额', '贷方金额'],
                    balanceColumn: '余额'
                },
                mapping: {
                    date: '交易日期',
                    time: '交易时间',
                    description: '摘要',
                    amountOut: '借方金额',
                    amountIn: '贷方金额',
                    balance: '余额',
                    counterparty: '对方户名'
                },
                confidence: 0.82
            },
            {
                id: 'boc',
                name: '中国银行',
                aliases: ['中国银行', 'BOC', '中行'],
                fileTypes: ['xlsx', 'csv'],
                signature: {
                    requiredHeaders: ['交易日期', '交易时间', '借方', '贷方', '余额', '对方户名', '摘要'],
                    optionalHeaders: ['对方账号', '交易地点'],
                    dateFormat: 'DD/MM/YYYY',
                    amountColumns: ['借方', '贷方'],
                    balanceColumn: '余额'
                },
                mapping: {
                    date: '交易日期',
                    time: '交易时间',
                    description: '摘要',
                    amountOut: '借方',
                    amountIn: '贷方',
                    balance: '余额',
                    counterparty: '对方户名'
                },
                confidence: 0.8
            }
        ];
    }

    // 检测文件类型
    async detectFileType(file) {
        const extension = this.getFileExtension(file.name).toLowerCase();

        // 调试信息 - 输出所有相关属性
        const hasExtension = file.name.includes('.');
        const isZeroSize = file.size === 0;
        const hasValidMimeType = file.type && file.type !== '';
        const isPureDigits = /^\d+$/.test(file.name.replace(/\..*$/, '')); // 移除扩展名后检查是否纯数字
        const hasWebkitPath = file.webkitRelativePath && file.webkitRelativePath !== '';
        const noExtension = !hasExtension;

        console.log(`🔍 文件类型检测详细: ${file.name}`, {
            extension,
            hasExtension,
            fileSize: file.size,
            fileType: file.type,
            isZeroSize,
            hasValidMimeType,
            isPureDigits,
            hasWebkitPath: hasWebkitPath ? `"${file.webkitRelativePath}"` : 'null',
            webkitRelativePath: file.webkitRelativePath, // 原始值
            lastModified: file.lastModified,
            nameIncludesDot: file.name.includes('.')
        });

        // 详细检查webkitRelativePath
        if (hasWebkitPath) {
            console.log(`  webkitRelativePath分析:`, {
                path: file.webkitRelativePath,
                endsWithSlash: file.webkitRelativePath.endsWith('/'),
                containsSlash: file.webkitRelativePath.includes('/'),
                pathParts: file.webkitRelativePath.split('/'),
                isLikelyFolder: file.webkitRelativePath.split('/').length > 1 && noExtension
            });
        }

        // 严格文件夹和空文件检测 - 扩展条件
        const isPotentialFolder = (
            // 条件1: 没有扩展名且大小为0
            (noExtension && isZeroSize) ||
            // 条件2: 没有扩展名且是纯数字名称（如"20260105"）
            (noExtension && isPureDigits) ||
            // 条件3: 有webkitRelativePath且表明是文件夹
            (hasWebkitPath && (
                file.webkitRelativePath.endsWith('/') ||
                (file.webkitRelativePath.split('/').length > 1 && noExtension)
            )) ||
            // 条件4: 大小为0且没有有效的MIME类型
            (isZeroSize && !hasValidMimeType) ||
            // 条件5: 任何大小为0的文件
            isZeroSize
        );

        if (isPotentialFolder) {
            console.log(`🚫 严格检测：文件 ${file.name} 被识别为疑似文件夹或空文件`, {
                name: file.name,
                size: file.size,
                type: file.type,
                hasExtension,
                isPureDigits,
                hasWebkitPath,
                webkitRelativePath: hasWebkitPath ? file.webkitRelativePath : 'null',
                detectionReasons: [
                    noExtension && isZeroSize ? '没有扩展名且大小为0' : null,
                    noExtension && isPureDigits ? '纯数字名称且无扩展名' : null,
                    hasWebkitPath && file.webkitRelativePath.endsWith('/') ? 'webkitRelativePath以斜杠结尾' : null,
                    hasWebkitPath && file.webkitRelativePath.split('/').length > 1 && noExtension ? 'webkitRelativePath包含路径分隔符' : null,
                    isZeroSize && !hasValidMimeType ? '大小为0且无MIME类型' : null,
                    isZeroSize ? '大小为0' : null
                ].filter(Boolean).join(', ')
            });
            return { type: 'folder_or_empty', confidence: 0.99 };
        }

        // 如果没有扩展名，尝试通过签名检测（但文件大小必须>0）
        if (extension === '') {
            if (file.size === 0) {
                console.log('⚠️  文件没有扩展名且大小为0，无法检测');
                return { type: 'unknown', confidence: 0.1 };
            }
            console.log('⚠️  文件没有扩展名，尝试通过签名检测');
            const detected = await this.detectBySignature(file);
            if (detected) {
                return detected;
            }
            // 无法检测，返回未知类型
            return { type: 'unknown', confidence: 0.1 };
        }

        // 首先检查扩展名
        const commonExtensions = ['xlsx', 'xls', 'csv', 'txt', 'zip', 'rar'];
        if (commonExtensions.includes(extension)) {
            // 对于特定格式，进一步验证文件签名
            if (['xlsx', 'xls', 'zip', 'rar'].includes(extension)) {
                const signatureMatch = await this.checkFileSignature(file, extension);
                if (signatureMatch) {
                    return { type: extension, confidence: 0.95 };
                } else {
                    // 签名不匹配，可能是错误扩展名
                    console.log(`❌ 扩展名 ${extension} 但签名不匹配，尝试重新检测`);
                    const actualType = await this.detectBySignature(file);
                    return actualType || { type: extension, confidence: 0.5 };
                }
            }
            return { type: extension, confidence: 0.9 };
        }

        // 未知扩展名，尝试通过签名检测
        console.log(`❓ 未知扩展名 ${extension}，尝试通过签名检测`);
        const detected = await this.detectBySignature(file);
        if (detected) {
            return detected;
        }

        // 无法检测，使用扩展名作为后备
        console.log(`⚠️  无法检测文件类型，使用扩展名 ${extension} 作为后备`);
        return { type: extension, confidence: 0.3 };
    }

    // 通过文件签名检测类型
    async detectBySignature(file) {
        // 检查文件大小是否足够读取签名
        if (file.size < 8) {
            console.log(`📏 文件大小 ${file.size} 字节不足以检测签名，跳过`);
            return null;
        }

        try {
            const buffer = await this.readFileHeader(file, 8); // 读取前8字节

            for (const [type, info] of Object.entries(this.fileSignatures)) {
                const signature = info.signature;
                if (this.compareSignature(buffer, signature)) {
                    console.log(`✅ 通过签名检测到文件类型: ${info.extension}`);
                    return { type: info.extension, confidence: 0.98 };
                }
            }

            console.log(`❓ 文件签名与已知类型不匹配`);
            return null;
        } catch (error) {
            console.error(`❌ 签名检测失败: ${error.message}`);
            return null;
        }
    }

    // 检查文件签名是否匹配
    async checkFileSignature(file, expectedType) {
        const expectedSig = this.fileSignatures[expectedType];
        if (!expectedSig) {
            console.log(`✅ 类型 ${expectedType} 没有签名要求，默认通过`);
            return true; // 没有签名要求，返回true
        }

        // 检查文件大小是否足够
        if (file.size < expectedSig.signature.length) {
            console.log(`📏 文件大小 ${file.size} 不足以检查签名（需要 ${expectedSig.signature.length} 字节）`);
            return false;
        }

        try {
            const buffer = await this.readFileHeader(file, expectedSig.signature.length);
            const matches = this.compareSignature(buffer, expectedSig.signature);
            console.log(`🔍 签名检查: ${expectedType}, 匹配结果: ${matches}`);
            return matches;
        } catch (error) {
            console.error(`❌ 签名检查失败: ${error.message}`);
            return false;
        }
    }

    // 检测银行格式
    async detectBankFormat(file, content) {
        let bestMatch = null;
        let bestScore = 0;

        // 获取文件类型
        const fileType = await this.detectFileType(file);

        // 筛选支持该文件类型的银行模板
        const candidates = this.bankTemplates.filter(template =>
            template.fileTypes.includes(fileType.type)
        );

        if (candidates.length === 0) {
            return null;
        }

        // 分析内容（头部几行）
        const sampleLines = this.getSampleLines(content, 10);
        const headers = this.extractHeaders(sampleLines);

        // 对每个候选模板评分
        for (const template of candidates) {
            const score = this.calculateTemplateScore(template, headers, sampleLines);
            if (score > bestScore) {
                bestScore = score;
                bestMatch = {
                    template: template,
                    score: score,
                    headers: headers,
                    mapping: this.getFieldMapping(template, headers)
                };
            }
        }

        // 设置置信度阈值
        const confidenceThreshold = 0.6;
        if (bestScore >= confidenceThreshold) {
            return bestMatch;
        }

        return null;
    }

    // 计算模板匹配分数
    calculateTemplateScore(template, headers, sampleLines) {
        let score = 0;
        const sig = template.signature;

        // 1. 检查必需的表头
        const requiredMatches = sig.requiredHeaders.filter(h =>
            headers.some(header => this.normalizeHeader(header) === this.normalizeHeader(h))
        ).length;

        const requiredScore = requiredMatches / sig.requiredHeaders.length;

        // 2. 检查可选的表头
        const optionalMatches = sig.optionalHeaders.filter(h =>
            headers.some(header => this.normalizeHeader(header) === this.normalizeHeader(h))
        ).length;

        const optionalScore = optionalMatches / Math.max(sig.optionalHeaders.length, 1);

        // 3. 检查日期格式（如果可能）
        let dateFormatScore = 0;
        if (sampleLines.length > 1) {
            dateFormatScore = this.checkDateFormat(sampleLines, template);
        }

        // 加权综合分数
        score = (requiredScore * 0.6) + (optionalScore * 0.2) + (dateFormatScore * 0.2);

        // 应用模板的基础置信度
        score *= template.confidence;

        return score;
    }

    // 检查日期格式
    checkDateFormat(sampleLines, template) {
        // 简化的日期格式检查
        // 实际实现可能需要更复杂的日期解析
        const dateRegexes = {
            'YYYY-MM-DD': /^\d{4}-\d{2}-\d{2}/,
            'YYYY/MM/DD': /^\d{4}\/\d{2}\/\d{2}/,
            'YYYYMMDD': /^\d{8}/,
            'DD/MM/YYYY': /^\d{2}\/\d{2}\/\d{4}/
        };

        const expectedFormat = template.signature.dateFormat;
        const regex = dateRegexes[expectedFormat];
        if (!regex) return 0.5;

        let matches = 0;
        let tested = 0;

        // 检查前几行数据（跳过表头）
        for (let i = 1; i < Math.min(sampleLines.length, 5); i++) {
            const line = sampleLines[i];
            const fields = line.split(/[,;\t]/);

            // 尝试找到日期字段
            for (const field of fields) {
                const trimmed = field.trim();
                if (regex.test(trimmed)) {
                    matches++;
                    break;
                }
            }
            tested++;
        }

        return tested > 0 ? matches / tested : 0;
    }

    // 获取字段映射
    getFieldMapping(template, headers) {
        const mapping = {};
        const templateMapping = template.mapping;

        for (const [standardField, templateField] of Object.entries(templateMapping)) {
            // 在headers中寻找匹配的字段
            const matchedHeader = headers.find(header =>
                this.normalizeHeader(header) === this.normalizeHeader(templateField)
            );

            if (matchedHeader) {
                mapping[standardField] = matchedHeader;
            } else {
                mapping[standardField] = null;
            }
        }

        return mapping;
    }

    // 检测文件编码
    async detectEncoding(file) {
        // 简化的编码检测
        // 实际实现可能需要更复杂的检测逻辑

        const encodings = ['UTF-8', 'GBK', 'GB2312', 'ISO-8859-1'];

        try {
            // 读取文件开头部分
            const buffer = await this.readFileHeader(file, 1024);

            // 简单的UTF-8检测
            if (this.isValidUTF8(buffer)) {
                return { encoding: 'UTF-8', confidence: 0.9 };
            }

            // 对于中文文件，优先尝试GBK
            if (this.containsChinese(buffer)) {
                return { encoding: 'GBK', confidence: 0.7 };
            }

        } catch (error) {
            console.error('编码检测失败:', error);
        }

        // 默认返回UTF-8
        return { encoding: 'UTF-8', confidence: 0.5 };
    }

    // 辅助方法
    getFileExtension(filename) {
        const parts = filename.split('.');
        if (parts.length === 1) {
            return ''; // 没有扩展名
        }
        return parts.pop();
    }

    async readFileHeader(file, bytes) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const buffer = new Uint8Array(e.target.result.slice(0, bytes));
                resolve(buffer);
            };
            reader.onerror = reject;
            reader.readAsArrayBuffer(file.slice(0, bytes));
        });
    }

    compareSignature(buffer, signature) {
        if (buffer.length < signature.length) return false;
        for (let i = 0; i < signature.length; i++) {
            if (buffer[i] !== signature[i]) return false;
        }
        return true;
    }

    getSampleLines(content, maxLines = 10) {
        if (typeof content === 'string') {
            return content.split('\n').slice(0, maxLines).filter(line => line.trim() !== '');
        }
        return [];
    }

    extractHeaders(lines) {
        if (lines.length === 0) return [];
        // 假设第一行是表头
        const headerLine = lines[0];
        // 尝试不同的分隔符
        const delimiters = [',', ';', '\t', '|'];

        for (const delimiter of delimiters) {
            const headers = headerLine.split(delimiter).map(h => h.trim());
            if (headers.length > 1) {
                return headers;
            }
        }

        // 如果没有明确的分隔符，尝试固定宽度
        return [headerLine];
    }

    normalizeHeader(header) {
        if (!header) return '';
        return header
            .toLowerCase()
            .replace(/\s+/g, '')
            .replace(/[【】\[\]()（）]/g, '');
    }

    isValidUTF8(buffer) {
        // 简化的UTF-8有效性检查
        try {
            const decoder = new TextDecoder('utf-8');
            decoder.decode(buffer.slice(0, Math.min(buffer.length, 1024)));
            return true;
        } catch {
            return false;
        }
    }

    containsChinese(buffer) {
        // 简单的中文字符检测
        try {
            const text = new TextDecoder('gbk').decode(buffer.slice(0, Math.min(buffer.length, 1024)));
            const chineseRegex = /[\u4e00-\u9fff]/;
            return chineseRegex.test(text);
        } catch {
            return false;
        }
    }

    // 添加自定义银行模板
    addBankTemplate(template) {
        this.bankTemplates.push(template);
    }

    // 获取所有银行模板
    getAllBankTemplates() {
        return [...this.bankTemplates];
    }

    // 根据ID获取银行模板
    getBankTemplate(id) {
        return this.bankTemplates.find(template => template.id === id);
    }

    // 匹配用户模板（用于强制手动映射功能）
    matchUserTemplate(headers, userTemplates = []) {
        console.log('🔍 FormatDetector.matchUserTemplate: 尝试匹配用户模板', {
            headerCount: headers?.length || 0,
            templateCount: userTemplates?.length || 0
        });

        if (!headers || !Array.isArray(headers) || headers.length === 0) {
            return null;
        }

        if (!userTemplates || !Array.isArray(userTemplates) || userTemplates.length === 0) {
            return null;
        }

        const normalizedHeaders = headers.map(h => this.normalizeHeader(h));

        let bestMatch = null;
        let bestScore = 0;

        // 对每个用户模板评分
        for (const template of userTemplates) {
            if (!template.mapping || typeof template.mapping !== 'object') {
                continue;
            }

            // 获取模板的表头签名（映射的原始字段）
            const templateHeaders = Object.values(template.mapping)
                .filter(val => val && val.trim() !== '')
                .map(h => this.normalizeHeader(h));

            if (templateHeaders.length === 0) {
                continue;
            }

            // 计算匹配分数：模板表头在传入表头中的匹配比例
            let matchedCount = 0;
            templateHeaders.forEach(templateHeader => {
                if (normalizedHeaders.includes(templateHeader)) {
                    matchedCount++;
                }
            });

            const score = matchedCount / templateHeaders.length;

            // 考虑使用次数和最近使用时间
            const usageBoost = template.usageCount ? Math.min(template.usageCount / 10, 0.2) : 0;
            const finalScore = score + usageBoost;

            if (finalScore > bestScore && finalScore >= 0.7) { // 70%匹配阈值
                bestScore = finalScore;
                bestMatch = {
                    template: {
                        id: template.id,
                        name: template.name || '用户模板',
                        bankName: template.bankName || '',
                        mapping: template.mapping
                    },
                    score: finalScore,
                    headers: headers,
                    mapping: template.mapping,
                    isUserTemplate: true,
                    usageCount: template.usageCount || 0
                };
            }
        }

        if (bestMatch) {
            console.log(`✅ 用户模板匹配成功: ${bestMatch.template.name} (匹配度: ${(bestScore * 100).toFixed(1)}%)`);
        } else {
            console.log('❌ 未找到匹配的用户模板');
        }

        return bestMatch;
    }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
    module.exports = FormatDetector;
}

// 浏览器全局变量
if (typeof window !== 'undefined') {
    window.FormatDetector = FormatDetector;
}