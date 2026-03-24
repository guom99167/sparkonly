// 银行流水解析工具 - 主应用脚本

// 全局状态
const AppState = {
    files: [], // 上传的文件列表
    parsedData: [], // 解析后的数据
    bankTemplates: [], // 银行模板
    isProcessing: false,
    progress: 0,

    // 强制手动映射状态
    currentMapping: {
        fileId: null,           // 当前文件ID
        headers: [],            // 原始表头
        mapping: {},            // 当前映射关系（标准字段→原始字段）
        templateId: null,       // 使用的模板ID（如有）
        isValid: false,         // 映射是否有效
        validationErrors: [],   // 验证错误信息
        validationWarnings: []  // 验证警告信息
    },

    // 用户模板状态
    userTemplates: []           // 用户模板列表（从TemplateManager同步）
};

// 工具实例
const formatDetector = new FormatDetector();
const excelParser = new ExcelParser();
const csvParser = new CSVParser();
const textParser = new TextParser();
const dataProcessor = new DataProcessor();
const archiveParser = new ArchiveParser();

// 强制手动映射功能实例
const fieldMappingManager = new FieldMappingManager();
const templateManager = new TemplateManager();
let mappingUI = null; // 将在需要时初始化

// DOM 元素引用
const DOM = {
    // 上传相关
    dropArea: document.getElementById('drop-area'),
    fileInput: document.getElementById('file-input'),
    browseBtn: document.getElementById('browse-btn'),
    fileListContainer: document.getElementById('file-list-container'),
    fileList: document.getElementById('file-list'),
    clearFilesBtn: document.getElementById('clear-files-btn'),

    // 配置相关
    sortOrder: document.getElementById('sort-order'),
    duplicateHandling: document.getElementById('duplicate-handling'),

    // 字段选择复选框
    fieldCardNumber: document.getElementById('field-cardNumber'),
    fieldAccountNumber: document.getElementById('field-accountNumber'),
    fieldBalance: document.getElementById('field-balance'),
    fieldCounterpartyName: document.getElementById('field-counterpartyName'),
    fieldCounterpartyAccount: document.getElementById('field-counterpartyAccount'),
    fieldCounterpartyBank: document.getElementById('field-counterpartyBank'),
    fieldCounterpartyIdCard: document.getElementById('field-counterpartyIdCard'),
    fieldDescription: document.getElementById('field-description'),
    fieldType: document.getElementById('field-type'),
    fieldIncomeExpenseType: document.getElementById('field-incomeExpenseType'),
    fieldLocation: document.getElementById('field-location'),

    // 操作按钮
    startParseBtn: document.getElementById('start-parse-btn'),
    exportBtn: document.getElementById('export-btn'),

    // 预览相关
    previewPlaceholder: document.getElementById('preview-placeholder'),
    previewContainer: document.getElementById('preview-container'),
    previewTable: document.getElementById('preview-table').querySelector('tbody'),
    previewCount: document.getElementById('preview-count'),
    totalCount: document.getElementById('total-count'),

    // 进度相关
    progressContainer: document.getElementById('progress-container'),
    progressBar: document.getElementById('progress-bar'),
    progressText: document.getElementById('progress-text'),
    progressPercent: document.getElementById('progress-percent'),
    logContainer: document.getElementById('log-container')
};

// 初始化函数
function init() {
    console.log('银行流水解析工具初始化...');

    // 初始化银行模板
    initBankTemplates();

    // 设置事件监听器
    setupEventListeners();

    // 设置Day.js中文语言
    dayjs.locale('zh-cn');

    // 添加初始日志
    addLog('工具初始化完成，可以开始上传文件。', 'info');
}

// 初始化银行模板
function initBankTemplates() {
    try {
        // 使用FormatDetector加载银行模板
        AppState.bankTemplates = formatDetector.getAllBankTemplates();
        console.log('银行模板初始化完成，加载了', AppState.bankTemplates.length, '个模板');
        addLog(`已加载 ${AppState.bankTemplates.length} 个银行模板`, 'info');
    } catch (error) {
        console.error('银行模板初始化失败:', error);
        AppState.bankTemplates = [];
        addLog('银行模板加载失败，使用默认配置', 'warning');
    }
}

// 设置事件监听器
function setupEventListeners() {
    // 文件选择按钮
    DOM.browseBtn.addEventListener('click', () => DOM.fileInput.click());

    // 文件输入变化
    DOM.fileInput.addEventListener('change', handleFileSelect);

    // 拖拽事件
    DOM.dropArea.addEventListener('dragover', handleDragOver);
    DOM.dropArea.addEventListener('dragleave', handleDragLeave);
    DOM.dropArea.addEventListener('drop', handleDrop);

    // 清空文件列表
    DOM.clearFilesBtn.addEventListener('click', clearFileList);

    // 开始解析按钮
    DOM.startParseBtn.addEventListener('click', startParsing);

    // 导出按钮
    DOM.exportBtn.addEventListener('click', exportToExcel);

    // 配置变更
    DOM.sortOrder.addEventListener('change', updatePreview);
    DOM.duplicateHandling.addEventListener('change', updatePreview);

    // 字段选择复选框变更
    const fieldCheckboxes = [
        DOM.fieldCardNumber,
        DOM.fieldAccountNumber,
        DOM.fieldBalance,
        DOM.fieldCounterpartyName,
        DOM.fieldCounterpartyAccount,
        DOM.fieldCounterpartyBank,
        DOM.fieldCounterpartyIdCard,
        DOM.fieldDescription,
        DOM.fieldType,
        DOM.fieldIncomeExpenseType,
        DOM.fieldLocation
    ];

    fieldCheckboxes.forEach(checkbox => {
        if (checkbox) {
            checkbox.addEventListener('change', () => {
                updatePreview();
                addLog(`字段显示已更新`, 'info');
            });
        }
    });
}

// 文件选择处理
function handleFileSelect(event) {
    const files = Array.from(event.target.files);
    if (files.length > 0) {
        addFiles(files);
        DOM.fileInput.value = ''; // 重置输入，允许重复选择相同文件
    }
}

// 拖拽处理
function handleDragOver(event) {
    event.preventDefault();
    event.stopPropagation();
    DOM.dropArea.classList.add('drag-over');
}

function handleDragLeave(event) {
    event.preventDefault();
    event.stopPropagation();
    DOM.dropArea.classList.remove('drag-over');
}

function handleDrop(event) {
    event.preventDefault();
    event.stopPropagation();
    DOM.dropArea.classList.remove('drag-over');

    const files = Array.from(event.dataTransfer.files);
    if (files.length > 0) {
        addFiles(files);
    }
}

// 添加文件到列表
function addFiles(files) {
    console.group('📁 文件上传调试信息');
    console.log('收到文件数量:', files.length);

    files.forEach((file, index) => {
        console.log(`文件 ${index + 1}:`, {
            name: file.name,
            size: file.size,
            type: file.type,
            isFile: file instanceof File,
            webkitRelativePath: file.webkitRelativePath || 'null',
            lastModified: file.lastModified,
            lastModifiedDate: file.lastModifiedDate,
            isLikelyFolder: (
                file.name.indexOf('.') === -1 ||
                file.size === 0 ||
                (file.webkitRelativePath && file.webkitRelativePath.includes('/')) ||
                /^\d+$/.test(file.name)
            ),
            // 输出所有可枚举属性用于调试
            allProperties: Object.keys(file).slice(0, 20) // 限制输出数量
        });

        // 详细检查webkitRelativePath
        if (file.webkitRelativePath) {
            console.log(`  webkitRelativePath分析: "${file.webkitRelativePath}"`, {
                containsSlash: file.webkitRelativePath.includes('/'),
                endsWithSlash: file.webkitRelativePath.endsWith('/'),
                pathParts: file.webkitRelativePath.split('/'),
                isFolderSelection: file.webkitRelativePath.split('/').length > 1 && file.name.indexOf('.') === -1
            });
        }
    });

    const validFiles = files.filter(file => {
        // 首先检查是否是有效的File对象
        if (!(file instanceof File)) {
            console.warn(`无效的文件对象:`, file);
            return false;
        }

        // 严格文件夹检测 - 综合多种条件
        const hasExtension = file.name.includes('.');
        const isZeroSize = file.size === 0;
        const hasMimeType = file.type && file.type !== '';
        const isPureDigits = /^\d+$/.test(file.name);
        const hasWebkitPath = file.webkitRelativePath && file.webkitRelativePath !== '';

        let isPotentialFolder = false;
        let folderDetectionReason = '';

        // 检查各种文件夹特征
        if (!hasExtension) {
            // 没有扩展名是文件夹的强烈信号
            if (isZeroSize) {
                isPotentialFolder = true;
                folderDetectionReason = '没有扩展名且大小为0';
            } else if (isPureDigits) {
                isPotentialFolder = true;
                folderDetectionReason = '纯数字名称且没有扩展名';
            } else if (hasWebkitPath) {
                isPotentialFolder = true;
                folderDetectionReason = '没有扩展名且有webkitRelativePath';
            } else {
                // 没有扩展名但大小>0，可能是没有扩展名的文件
                // 继续检查其他条件
            }
        }

        if (hasWebkitPath) {
            const pathParts = file.webkitRelativePath.split('/');
            const endsWithSlash = file.webkitRelativePath.endsWith('/');

            if (endsWithSlash) {
                isPotentialFolder = true;
                folderDetectionReason = 'webkitRelativePath以斜杠结尾';
            } else if (pathParts.length > 1 && !hasExtension) {
                isPotentialFolder = true;
                folderDetectionReason = `webkitRelativePath包含路径分隔符(${pathParts.length}部分)且没有扩展名`;
            }
        }

        if (isZeroSize && !hasMimeType && !hasExtension) {
            isPotentialFolder = true;
            folderDetectionReason = '大小为0、没有MIME类型、没有扩展名';
        }

        // 如果是zip/rar文件，即使没有扩展名也可能是压缩包
        if (file.name.toLowerCase().endsWith('.zip') || file.name.toLowerCase().endsWith('.rar')) {
            isPotentialFolder = false;
            folderDetectionReason = '是压缩包文件，允许';
        }

        console.log(`文件夹检测: ${file.name}`, {
            hasExtension,
            isZeroSize,
            hasMimeType,
            isPureDigits,
            hasWebkitPath,
            isPotentialFolder,
            folderDetectionReason,
            webkitRelativePath: hasWebkitPath ? file.webkitRelativePath : 'null'
        });

        if (isPotentialFolder) {
            console.warn(`❌ 检测到疑似文件夹，已跳过: ${file.name}`, {
                name: file.name,
                size: file.size,
                type: file.type,
                webkitRelativePath: file.webkitRelativePath,
                hasExtension: file.name.includes('.')
            });
            return false;
        }

        // 检查文件大小（避免处理空文件）
        if (file.size === 0) {
            console.warn(`空文件: ${file.name}`, file);
            return false;
        }

        // 检查扩展名
        const ext = file.name.split('.').pop().toLowerCase();
        const validExts = ['xlsx', 'xls', 'csv', 'txt', 'zip', 'rar'];
        const hasValidExtension = validExts.includes(ext);

        // 检查MIME类型（额外验证）
        const hasValidMimeType = hasMimeType && (
            file.type.includes('sheet') || // Excel
            file.type.includes('csv') ||   // CSV
            file.type.includes('text') ||  // 文本
            file.type.includes('zip') ||   // ZIP
            file.type.includes('rar')      // RAR
        );

        // 最终验证：确保不是文件夹
        let finalIsValid = hasValidExtension && (hasValidMimeType || !file.type);

        // 额外安全检查：如果文件大小非常小且没有明确的MIME类型，可能是文件夹
        if (finalIsValid && file.size < 10 && !hasValidMimeType && !hasExtension) {
            console.warn(`⚠️  文件 ${file.name} 大小极小(${file.size}字节)且无MIME类型，视为无效`);
            finalIsValid = false;
        }

        // 如果是疑似文件夹，无论如何都拒绝
        if (isPotentialFolder) {
            console.warn(`🚫 文件 ${file.name} 被识别为疑似文件夹，已拒绝`);
            finalIsValid = false;
        }

        console.log(`文件 ${file.name} 验证结果:`, {
            ext,
            hasValidExtension,
            fileType: file.type,
            hasValidMimeType,
            size: file.size,
            hasExtension,
            isPotentialFolder,
            folderDetectionReason,
            isValidBeforeChecks: hasValidExtension && (hasValidMimeType || !file.type),
            finalIsValid
        });

        return finalIsValid;
    });

    console.log('有效文件数量:', validFiles.length);

    // 检查是否有疑似文件夹被拒绝
    const rejectedFolders = files.filter(file => {
        const noExtension = file.name.indexOf('.') === -1;
        const zeroSize = file.size === 0;
        const hasWebkitPath = file.webkitRelativePath && file.webkitRelativePath.includes('/');
        return (noExtension && zeroSize) || (hasWebkitPath && noExtension);
    });

    console.groupEnd();

    if (validFiles.length === 0) {
        if (rejectedFolders.length > 0) {
            // 检测到疑似文件夹
            const folderNames = rejectedFolders.map(f => `"${f.name}"`).join(', ');
            addLog(`检测到疑似文件夹 ${folderNames}，请选择具体的文件（如 .xlsx, .csv 文件）`, 'warning');

            // 额外提示
            addLog('小提示：请点击"选择文件"按钮，然后在文件选择对话框中选择具体的Excel或CSV文件，而不是文件夹', 'info');
        } else {
            addLog('没有有效的文件格式（支持: xlsx, xls, csv, txt, zip, rar）', 'warning');
        }
        return;
    }

    validFiles.forEach(file => {
        const fileId = Date.now() + Math.random().toString(36).slice(2, 11);
        AppState.files.push({
            id: fileId,
            file: file,
            name: file.name,
            size: formatFileSize(file.size),
            type: file.type,
            extension: file.name.split('.').pop().toLowerCase(),
            status: 'pending',
            detectedBank: null,
            parsedData: null
        });
    });

    const wasEmpty = AppState.files.length === validFiles.length;

    updateFileList();
    addLog(`添加了 ${validFiles.length} 个文件`, 'info');

    if (wasEmpty) {
        DOM.fileListContainer.classList.remove('d-none');
    }
}

// 更新文件列表显示
function updateFileList() {
    DOM.fileList.innerHTML = '';

    AppState.files.forEach((fileInfo, index) => {
        const fileItem = document.createElement('div');
        fileItem.className = 'list-group-item file-item d-flex align-items-center fade-in';

        const icon = getFileIcon(fileInfo.extension);
        const statusClass = getStatusClass(fileInfo.status);

        fileItem.innerHTML = `
            <div class="file-icon me-3">${icon}</div>
            <div class="flex-grow-1">
                <div class="d-flex justify-content-between">
                    <span class="file-name">${fileInfo.name}</span>
                    <span class="file-size">${fileInfo.size}</span>
                </div>
                <div class="d-flex justify-content-between align-items-center mt-1">
                    <small class="text-muted">${fileInfo.extension.toUpperCase()} 文件</small>
                    <span class="file-status ${statusClass}">${getStatusText(fileInfo.status)}</span>
                </div>
                ${fileInfo.detectedBank ? `<small class="text-primary">识别为: ${fileInfo.detectedBank}</small>` : ''}
            </div>
            <button class="btn btn-sm btn-outline-danger ms-3" data-index="${index}" title="移除">
                <i class="bi bi-x-lg"></i>
            </button>
        `;

        // 添加移除按钮事件
        const removeBtn = fileItem.querySelector('button');
        removeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            removeFile(index);
        });

        DOM.fileList.appendChild(fileItem);
    });
}

// 移除文件
function removeFile(index) {
    const removedFile = AppState.files[index];
    AppState.files.splice(index, 1);
    updateFileList();
    addLog(`移除了文件: ${removedFile.name}`, 'info');

    if (AppState.files.length === 0) {
        DOM.fileListContainer.classList.add('d-none');
        DOM.previewContainer.classList.add('d-none');
        DOM.previewPlaceholder.classList.remove('d-none');
    }
}

// 清空文件列表
function clearFileList() {
    if (AppState.files.length === 0) return;

    AppState.files = [];
    updateFileList();
    DOM.fileListContainer.classList.add('d-none');
    DOM.previewContainer.classList.add('d-none');
    DOM.previewPlaceholder.classList.remove('d-none');
    addLog('已清空所有文件', 'info');
}

// 解析单个文件
async function parseFile(fileInfo) {
    try {
        addLog(`开始解析文件: ${fileInfo.name}`, 'info');

        let file = fileInfo.file;
        const ext = fileInfo.extension;

        let parseResult;

        // 根据文件类型选择解析器
        if (ext === 'xlsx' || ext === 'xls') {
            parseResult = await excelParser.parseFile(file);
        } else if (ext === 'csv') {
            parseResult = await csvParser.parseFile(file);
        } else if (ext === 'txt') {
            parseResult = await textParser.parseFile(file);
        } else if (ext === 'zip') {
            // 压缩文件处理：先解压获取内部文件
            const archiveInfo = await extractArchiveFile(fileInfo);
            if (!archiveInfo.success) {
                throw new Error(archiveInfo.error || '压缩文件解压失败');
            }
            // 使用解压后的虚拟文件进行解析（后续流程与普通文件相同）
            file = archiveInfo.virtualFile;
            fileInfo.virtualFile = archiveInfo.virtualFile;
            fileInfo.archiveInfo = archiveInfo;
            // 根据内部文件类型选择解析器
            const innerExt = archiveInfo.virtualFile.name.split('.').pop().toLowerCase();
            if (innerExt === 'xlsx' || innerExt === 'xls') {
                parseResult = await excelParser.parseFile(file);
            } else if (innerExt === 'csv') {
                parseResult = await csvParser.parseFile(file);
            } else if (innerExt === 'txt') {
                parseResult = await textParser.parseFile(file);
            } else {
                throw new Error(`压缩包内不支持的文件格式: ${innerExt}`);
            }
        } else if (ext === 'rar') {
            // RAR文件暂不支持
            throw new Error('RAR格式暂不支持，请将文件转换为ZIP格式');
        } else {
            throw new Error(`不支持的文件格式: ${ext}`);
        }

        if (!parseResult.success) {
            throw new Error(parseResult.error || '解析失败');
        }

        // 检测银行格式（用于自动识别和智能建议）
        const content = await readFileAsText(file, 10000); // 读取前10000字符用于检测
        const bankDetection = await formatDetector.detectBankFormat(file, content);

        // 调试信息：输出字段映射情况
        console.group(`📄 文件解析调试: ${fileInfo.name}`);
        console.log('文件类型:', ext);
        console.log('解析结果数据条数:', parseResult.data?.length || 0);

        if (parseResult.data && parseResult.data.length > 0) {
            console.log('第一条数据原始字段:', Object.keys(parseResult.data[0]));
            console.log('第一条数据_standardFields:', parseResult.data[0]._standardFields);
        }

        if (bankDetection) {
            console.log('✅ 银行识别成功:');
            console.log('  银行名称:', bankDetection.template?.name || '未知');
            console.log('  匹配分数:', bankDetection.score?.toFixed(2) || 'N/A');
            console.log('  字段映射:', bankDetection.mapping || {});
            console.log('  检测到的表头:', bankDetection.headers || []);

            // 应用银行检测映射到数据
            if (bankDetection.mapping && parseResult.data && parseResult.data.length > 0) {
                console.log('🔄 应用银行检测映射到数据...');
                const mapping = bankDetection.mapping;

                parseResult.data.forEach(row => {
                    if (!row._standardFields) {
                        row._standardFields = {};
                    }

                    // 用银行检测映射更新_standardFields
                    Object.entries(mapping).forEach(([standardField, headerName]) => {
                        if (headerName && row[headerName] !== undefined) {
                            row._standardFields[standardField] = headerName;
                        }
                    });

                    // 添加银行日期格式信息
                    if (bankDetection.template && bankDetection.template.signature && bankDetection.template.signature.dateFormat) {
                        row._dateFormat = bankDetection.template.signature.dateFormat;
                    }

                    // 调试：显示更新后的_standardFields
                    if (parseResult.data.indexOf(row) === 0) {
                        console.log('  更新后第一条数据的_standardFields:', row._standardFields);
                        console.log('  银行日期格式:', row._dateFormat || '未设置');
                    }
                });
            }
        } else {
            console.log('❌ 银行识别失败，将使用通用解析');
        }

        if (parseResult.headers) {
            console.log('解析器提取的表头:', parseResult.headers.map(h => h.name || h).slice(0, 10));
        }
        console.groupEnd();

        // 强制手动字段映射（新增功能）- 始终显示映射界面让用户手动确认
        console.log('🔧 开始强制手动字段映射（强制模式：始终显示界面）...');
        let finalMapping = {};

        try {
            // 始终显示手动映射界面，让用户手动连线确认映射关系
            console.log('🔧 准备显示映射界面，parseResult:', {
                dataLength: parseResult.data?.length,
                headers: parseResult.headers,
                firstRow: parseResult.data?.[0] ? Object.keys(parseResult.data[0]).slice(0, 10) : null
            });
            const mappingResult = await forceManualMapping(fileInfo, parseResult);
            finalMapping = mappingResult.mapping;

            // 应用映射到数据
            if (parseResult.data && parseResult.data.length > 0 && Object.keys(finalMapping).length > 0) {
                console.log('🔄 应用强制映射到数据...');
                console.log('🔄 映射关系:', finalMapping);
                console.log('🔄 第一条数据原始字段:', Object.keys(parseResult.data[0]));
                parseResult.data = dataProcessor.applyCustomMapping(parseResult.data, finalMapping);
                console.log('🔄 映射后第一条数据:', parseResult.data[0]);
                addLog(`已应用自定义映射到 ${parseResult.data.length} 条数据`, 'success');
            }
        } catch (mappingError) {
            console.error('❌ 强制手动映射失败:', mappingError);

            // 如果是用户取消，则终止当前文件的解析
            if (mappingError.message?.includes('取消')) {
                addLog(`用户取消了 ${fileInfo.name} 的字段映射，跳过此文件`, 'warning');
                fileInfo.status = 'error';
                fileInfo.error = '用户取消了字段映射';
                throw new Error(`用户取消: ${fileInfo.name}`);
            }

            // 其他错误，使用自动检测结果作为后备
            addLog(`强制手动映射失败，使用自动检测结果: ${mappingError.message}`, 'warning');
            if (bankDetection?.mapping && parseResult.data && parseResult.data.length > 0) {
                console.log('🔄 使用银行检测映射作为后备...');
                parseResult.data = dataProcessor.applyCustomMapping(parseResult.data, bankDetection.mapping);
            }
        }

        // 对于ZIP文件，在映射完成后解析压缩包内的所有文件
        let finalData = parseResult.data;
        let finalMeta = parseResult.meta;
        if (ext === 'zip' && fileInfo.archiveInfo) {
            console.log('📦 ZIP文件：在映射完成后解析压缩包内所有文件...');
            const archiveParseResult = await parseArchiveContents(fileInfo.archiveInfo, finalMapping);
            if (archiveParseResult.success) {
                finalData = archiveParseResult.data;
                finalMeta = { ...parseResult.meta, ...archiveParseResult.meta };
                addLog(`压缩包内共解析 ${finalData.length} 条记录`, 'success');
            } else {
                throw new Error(archiveParseResult.error || '解析压缩包内容失败');
            }
        }

        return {
            data: finalData,
            headers: parseResult.headers,
            meta: finalMeta,
            bankDetection: bankDetection,
            fileInfo: fileInfo,
            customMapping: finalMapping // 添加自定义映射信息
        };

    } catch (error) {
        console.error('文件解析错误:', error);
        throw error;
    }
}

// 强制手动映射（核心函数）
async function forceManualMapping(fileInfo, parseResult) {
    console.log('🔧 强制手动映射开始:', fileInfo.name);
    console.log('🔧 forceManualMapping参数:', { fileInfo, parseResultKeys: Object.keys(parseResult) });

    try {
        // 1. 解析或生成表头
        console.log('🔧 步骤1: 开始解析表头...');
        let headers = [];
        try {
            // 对于ZIP文件，使用virtualFile（解压后的内部文件）提取表头
            const fileToParse = fileInfo.virtualFile || fileInfo.file;
            headers = await fieldMappingManager.extractHeaders(fileToParse);
            console.log('📋 提取的表头:', headers);
            console.log('✅ 步骤1完成: 表头解析成功');
        } catch (error) {
            console.warn('⚠️ 表头解析失败，将生成默认表头:', error.message);
            // 尝试从parseResult中获取数据列数来生成默认表头
            if (parseResult.data && parseResult.data.length > 0) {
                // 获取第一行数据的列数
                const firstRow = parseResult.data[0];
                const columnCount = Object.keys(firstRow).length;
                headers = Array.from({ length: columnCount }, (_, i) => `列${i + 1}`);
                console.log('📋 生成默认表头:', headers);
            } else if (parseResult.headers && parseResult.headers.length > 0) {
                // 使用解析器提供的表头
                headers = parseResult.headers.map(h => h.name || h);
                console.log('📋 使用解析器表头:', headers);
            } else {
                // 无法确定列数，使用固定数量
                headers = ['列1', '列2', '列3', '列4', '列5', '列6'];
                console.log('📋 使用固定表头:', headers);
            }
            console.log('✅ 步骤1完成: 使用生成/备用表头');
        }

        // 确保headers不为空数组
        if (!headers || headers.length === 0) {
            console.warn('⚠️ 表头为空，生成默认表头');
            headers = ['列1', '列2', '列3', '列4', '列5', '列6'];
        }

        // 2. 从TemplateManager获取用户模板
        console.log('🔧 步骤2: 获取用户模板...');
        const userTemplates = templateManager.getAll();
        AppState.userTemplates = userTemplates;
        console.log('✅ 步骤2完成: 获取到', userTemplates.length, '个用户模板');

        // 3. 尝试匹配用户模板（优先级最高）
        console.log('🔧 步骤3: 尝试匹配用户模板...');
        let matchedTemplate = null;
        if (userTemplates.length > 0) {
            matchedTemplate = formatDetector.matchUserTemplate(headers, userTemplates);
            console.log('✅ 步骤3完成: 用户模板匹配结果:', matchedTemplate ? '匹配成功' : '无匹配');
        } else {
            console.log('✅ 步骤3完成: 无用户模板可匹配');
        }

        // 4. 如果未匹配用户模板，尝试系统模板
        console.log('🔧 步骤4: 尝试系统模板匹配...');
        let systemTemplateMatch = null;
        if (!matchedTemplate) {
            // 使用现有的detectBankFormat检测系统模板
            const content = await readFileAsText(fileInfo.file, 10000);
            systemTemplateMatch = await formatDetector.detectBankFormat(fileInfo.file, content);
            console.log('✅ 步骤4完成: 系统模板匹配结果:', systemTemplateMatch ? '匹配成功' : '无匹配');
        } else {
            console.log('✅ 步骤4跳过: 已匹配用户模板');
        }

        // 5. 生成智能建议
        console.log('🔧 步骤5: 生成智能建议...');
        const suggestions = fieldMappingManager.generateSuggestions(headers);
        console.log('✅ 步骤5完成: 生成建议映射', Object.keys(suggestions.suggestions || {}).length, '个');

        // 6. 准备初始映射（优先用户模板，其次系统模板）
        console.log('🔧 步骤6: 准备初始映射...');
        let initialMapping = {};
        if (matchedTemplate) {
            initialMapping = matchedTemplate.mapping;
            AppState.currentMapping.templateId = matchedTemplate.template.id;
            addLog(`检测到用户模板: ${matchedTemplate.template.name}，已自动加载`, 'info');
            console.log('✅ 步骤6: 使用用户模板映射');
        } else if (systemTemplateMatch) {
            initialMapping = systemTemplateMatch.mapping || {};
            addLog(`检测到系统模板: ${systemTemplateMatch.template?.name || '未知'}，已自动加载`, 'info');
            console.log('✅ 步骤6: 使用系统模板映射');
        } else if (suggestions.suggestions) {
            initialMapping = suggestions.suggestions;
            addLog(`生成智能建议映射 (置信度: ${(suggestions.confidence * 100).toFixed(1)}%)`, 'info');
            console.log('✅ 步骤6: 使用智能建议映射');
        } else {
            console.log('✅ 步骤6: 无初始映射可用');
        }
        console.log('📋 初始映射:', initialMapping);

        // 7. 更新当前映射状态
        console.log('🔧 步骤7: 更新当前映射状态...');
        AppState.currentMapping = {
            fileId: fileInfo.id,
            headers: headers,
            mapping: initialMapping,
            templateId: matchedTemplate?.template?.id || null,
            isValid: false,
            validationErrors: [],
            validationWarnings: []
        };
        console.log('✅ 步骤7完成: 映射状态已更新');

        console.log('🎯 显示映射模态框，参数:', { headers, initialMapping, suggestions: suggestions.suggestions });
        // 8. 显示映射模态框（强制，无跳过选项）
        const finalMapping = await showMappingModal(headers, initialMapping, suggestions.suggestions, fileInfo.name);

        // 9. 验证映射
        const validation = fieldMappingManager.validateMapping(finalMapping, headers);
        AppState.currentMapping.isValid = validation.valid;
        AppState.currentMapping.validationErrors = validation.errors;
        AppState.currentMapping.validationWarnings = validation.warnings;

        if (!validation.valid) {
            addLog(`映射验证失败: ${validation.errors.join('; ')}`, 'warning');
        } else {
            addLog(`映射验证通过，已匹配 ${Object.keys(finalMapping).length} 个字段`, 'success');
        }

        // 10. 如果使用了模板，增加使用计数
        if (matchedTemplate) {
            templateManager.incrementUsage(matchedTemplate.template.id);
        }

        return {
            mapping: finalMapping,
            templateId: matchedTemplate?.template?.id,
            isNewTemplate: !matchedTemplate,
            validation: validation
        };

    } catch (error) {
        console.error('❌ 强制手动映射失败:');
        console.error('❌ 错误信息:', error.message);
        console.error('❌ 错误堆栈:', error.stack);
        console.error('❌ 文件信息:', fileInfo);
        addLog(`强制手动映射失败: ${error.message}`, 'danger');
        throw error;
    }
}

// 显示映射模态框
function showMappingModal(headers, initialMapping, suggestions = {}, fileName = '') {
    return new Promise((resolve, reject) => {
        console.log('🎨 显示映射模态框', { headers, initialMapping, suggestions });

        // 获取标准字段
        const standardFields = fieldMappingManager.getStandardFields();
        const outputFields = fieldMappingManager.getOutputFields();

        // 获取模态框元素
        const modalElement = document.getElementById('forceMappingModal');
        if (!modalElement) {
            reject(new Error('强制映射模态框元素未找到，请确保HTML中包含该元素'));
            return;
        }

        // 初始化MappingUI
        const mappingContainer = document.getElementById('mappingContainer');
        if (!mappingContainer) {
            reject(new Error('映射容器元素未找到'));
            return;
        }

        // 创建或复用MappingUI实例
        if (!mappingUI) {
            mappingUI = new MappingUI('mappingContainer', {
                showSuggestions: true,
                enableDoubleClickRemove: true,
                enableKeyboardNav: true
            });
        }

        // 初始化映射界面
        try {
            mappingUI.init(headers, standardFields, initialMapping, suggestions, outputFields, fileName);
        } catch (error) {
            reject(new Error(`映射界面初始化失败: ${error.message}`));
            return;
        }

        // 显示模板提示（如果有匹配的模板）
        const templateAlert = document.getElementById('templateAlert');
        if (AppState.currentMapping.templateId && templateAlert) {
            templateAlert.style.display = 'block';
        } else if (templateAlert) {
            templateAlert.style.display = 'none';
        }

        // 设置模态框按钮事件
        const btnSaveTemplate = document.getElementById('btnSaveTemplate');
        const btnPreviewData = document.getElementById('btnPreviewData');
        const btnConfirmMapping = document.getElementById('btnConfirmMapping');

        // 清除之前的事件监听器
        const clearEventListeners = () => {
            btnSaveTemplate?.replaceWith(btnSaveTemplate.cloneNode(true));
            btnPreviewData?.replaceWith(btnPreviewData.cloneNode(true));
            btnConfirmMapping?.replaceWith(btnConfirmMapping.cloneNode(true));
        };

        clearEventListeners();

        // 重新获取按钮引用
        const newBtnSaveTemplate = document.getElementById('btnSaveTemplate');
        const newBtnPreviewData = document.getElementById('btnPreviewData');
        const newBtnConfirmMapping = document.getElementById('btnConfirmMapping');

        // 保存模板按钮
        newBtnSaveTemplate?.addEventListener('click', () => {
            saveCurrentMappingAsTemplate();
        });

        // 预览数据按钮
        newBtnPreviewData?.addEventListener('click', async () => {
            try {
                const currentMapping = mappingUI.getCurrentMapping();
                // 这里需要获取原始数据来预览
                // 暂时只验证映射
                mappingUI.validateAndShowResult();
            } catch (error) {
                addLog(`预览失败: ${error.message}`, 'danger');
            }
        });

        // 标记是否已确认（避免reject冲突）
        let isConfirmed = false;

        // 确认映射按钮
        newBtnConfirmMapping?.addEventListener('click', () => {
            const currentMapping = mappingUI.getCurrentMapping();

            // 验证映射
            const validation = fieldMappingManager.validateMapping(currentMapping, headers);
            if (!validation.valid) {
                addLog(`映射验证失败，请修正以下问题: ${validation.errors.join('; ')}`, 'danger');
                mappingUI.validateAndShowResult();
                return;
            }

            // 标记已确认
            isConfirmed = true;

            // 关闭模态框
            const modal = bootstrap.Modal.getInstance(modalElement);
            if (modal) {
                modal.hide();
            }

            // 清理残留的backdrop和body样式（确保完全清理）
            document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
            document.body.classList.remove('modal-open');
            document.body.style.overflow = '';
            document.body.style.paddingRight = '';

            // 返回映射结果
            resolve(currentMapping);
        });

        // 模态框隐藏时的处理
        const handleModalHidden = () => {
            modalElement.removeEventListener('hidden.bs.modal', handleModalHidden);
            // 只有当未确认时才reject（避免与confirm冲突）
            if (!isConfirmed) {
                // 清理残留的backdrop和body样式
                document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
                document.body.classList.remove('modal-open');
                document.body.style.overflow = '';
                document.body.style.paddingRight = '';
                reject(new Error('用户取消了字段映射'));
            }
        };

        modalElement.addEventListener('hidden.bs.modal', handleModalHidden, { once: true });

        // 清理之前的模态框实例和backdrop
        const existingModal = bootstrap.Modal.getInstance(modalElement);
        if (existingModal) {
            existingModal.dispose();
        }

        // 清理可能残留的backdrop
        document.querySelectorAll('.modal-backdrop').forEach(el => el.remove());
        document.body.classList.remove('modal-open');
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';

        // 显示模态框
        const modal = new bootstrap.Modal(modalElement, {
            backdrop: 'static',
            keyboard: false
        });
        modal.show();

        // 映射变更事件监听
        mappingContainer.addEventListener('mappingchange', (event) => {
            const { mapping, stats } = event.detail;
            console.log('📊 映射变更:', stats);
            // 更新UI状态等
        });
    });
}

// 保存当前映射为模板
function saveCurrentMappingAsTemplate() {
    const currentMapping = AppState.currentMapping.mapping;
    const headers = AppState.currentMapping.headers;

    if (!currentMapping || Object.keys(currentMapping).length === 0) {
        addLog('没有可保存的映射关系', 'warning');
        return;
    }

    // 弹出对话框获取模板名称
    const templateName = prompt('请输入模板名称:', `模板_${new Date().toLocaleDateString()}`);
    if (!templateName || templateName.trim() === '') {
        addLog('模板名称不能为空', 'warning');
        return;
    }

    const bankName = prompt('请输入银行名称（可选）:', '');
    const description = prompt('请输入模板描述（可选）:', '');

    try {
        // 准备Excel数据：映射关系表
        const mappingData = [];

        // 添加表头
        mappingData.push(['标准字段', '原始表头', '字段说明']);

        // 添加映射数据
        for (const [standardField, originalHeader] of Object.entries(currentMapping)) {
            if (originalHeader && originalHeader.trim() !== '') {
                // 获取字段配置
                const fieldConfig = fieldMappingManager.standardFields.find(f => f.key === standardField);
                // 使用显示名称（name），如果没有则使用key
                const fieldName = fieldConfig ? fieldConfig.name : standardField;
                // 字段说明
                const fieldDesc = fieldConfig ? (fieldConfig.description || '') : '';
                mappingData.push([fieldName, originalHeader, fieldDesc]);
            }
        }

        // 添加空行后添加元数据
        mappingData.push([]);
        mappingData.push(['模板信息', '']);
        mappingData.push(['模板名称', templateName.trim()]);
        mappingData.push(['银行名称', bankName.trim()]);
        mappingData.push(['模板描述', description.trim()]);
        mappingData.push(['创建时间', new Date().toLocaleString('zh-CN')]);
        mappingData.push(['原始文件表头', headers.join(', ')]);

        // 创建Excel工作簿
        const XLSX = window.XLSX;
        if (!XLSX) {
            throw new Error('SheetJS (XLSX) 库未加载');
        }

        const workbook = XLSX.utils.book_new();

        // 创建映射关系工作表
        const mappingSheet = XLSX.utils.aoa_to_sheet(mappingData);

        // 设置列宽
        mappingSheet['!cols'] = [
            { wch: 20 }, // 标准字段
            { wch: 30 }, // 原始表头
            { wch: 40 }  // 字段说明
        ];

        // 添加样式：表头加粗、蓝色背景
        const range = XLSX.utils.decode_range(mappingSheet['!ref']);
        for (let col = range.s.c; col <= range.e.c; col++) {
            const cellAddress = XLSX.utils.encode_cell({ r: 0, c: col });
            if (mappingSheet[cellAddress]) {
                mappingSheet[cellAddress].s = {
                    font: { bold: true, color: { rgb: 'FFFFFF' } },
                    fill: { fgColor: { rgb: '4472C4' } },
                    alignment: { horizontal: 'center', vertical: 'center' }
                };
            }
        }

        // 添加工作表到工作簿
        XLSX.utils.book_append_sheet(workbook, mappingSheet, '字段映射关系');

        // 生成文件并下载
        const wbout = XLSX.write(workbook, {
            bookType: 'xlsx',
            type: 'array',
            bookSST: false
        });

        const blob = new Blob([wbout], { type: 'application/octet-stream' });
        const url = URL.createObjectURL(blob);
        const fileName = `模板_${templateName.trim().replace(/[<>:"/\\|?*]/g, '_')}.xlsx`;

        // 创建下载链接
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

        addLog(`模板已导出为Excel: ${fileName}`, 'success');

        // 同时保存到localStorage以便后续使用
        try {
            const templateId = templateManager.save(
                currentMapping,
                templateName.trim(),
                bankName.trim(),
                description.trim()
            );
            AppState.userTemplates = templateManager.getAll();
            AppState.currentMapping.templateId = templateId;
            addLog(`模板同时保存到本地: ${templateName}`, 'success');
        } catch (storageError) {
            console.warn('本地存储保存失败:', storageError);
        }

        return true;
    } catch (error) {
        addLog(`模板导出失败: ${error.message}`, 'danger');
        console.error('导出模板错误:', error);
        return null;
    }
}

// 解压压缩文件，返回内部的虚拟文件（不解析数据）
async function extractArchiveFile(fileInfo) {
    try {
        const file = fileInfo.file;
        addLog(`开始解压压缩文件: ${fileInfo.name}`, 'info');

        // 使用ArchiveParser解析压缩文件
        const archiveResult = await archiveParser.parseFile(file);

        if (!archiveResult.success) {
            throw new Error(archiveResult.error || '压缩文件解析失败');
        }

        // 收集压缩包内的文件（不解析，只提取）
        const extractedFiles = [];

        for (const item of archiveResult.data) {
            if (item._type === 'archive_file' && item._file) {
                // 这是一个压缩包内的文件
                const virtualFile = item._file;
                const ext = item._entry.extension.toLowerCase();

                // 只收集支持的文件格式
                const supportedExts = ['csv', 'xlsx', 'xls', 'txt'];
                if (supportedExts.includes(ext)) {
                    extractedFiles.push({
                        name: item._entry.name,
                        path: item._entry.path,
                        extension: ext,
                        virtualFile: virtualFile,
                        archiveName: fileInfo.name
                    });

                    addLog(`找到压缩包内文件: ${item._entry.name}`, 'info');
                }
            }
        }

        if (extractedFiles.length === 0) {
            throw new Error('压缩包内没有可解析的银行流水文件（支持CSV、Excel、TXT）');
        }

        // 返回第一个文件作为代表进行字段映射
        // 注意：这里只返回文件信息，不解析数据
        const primaryFile = extractedFiles[0];

        return {
            success: true,
            // 返回虚拟文件，供后续解析使用
            virtualFile: primaryFile.virtualFile,
            // 所有提取的文件（用于后续批量解析）
            allFiles: extractedFiles,
            headers: [], // 表头将在后续通过 extractHeaders 获取
            meta: {
                ...archiveResult.meta,
                extractedFiles: extractedFiles.map(f => ({
                    name: f.name,
                    path: f.path,
                    extension: f.extension
                })),
                archiveInfo: {
                    name: fileInfo.name,
                    size: fileInfo.size,
                    fileCount: extractedFiles.length
                }
            },
            fileInfo: fileInfo
        };

    } catch (error) {
        console.error('压缩文件解压错误:', error);
        return {
            success: false,
            error: error.message,
            virtualFile: null,
            allFiles: [],
            headers: [],
            meta: {
                archiveInfo: {
                    name: fileInfo.name,
                    error: error.message
                }
            },
            fileInfo: fileInfo
        };
    }
}

// 解析压缩包内的文件（在映射完成后调用）
async function parseArchiveContents(archiveInfo, mapping) {
    try {
        const allData = [];
        const extractedFiles = [];

        for (const item of archiveInfo.allFiles) {
            const virtualFile = item.virtualFile;
            const ext = item.extension.toLowerCase();
            let fileParseResult;

            try {
                // 根据文件类型调用相应的解析器
                if (ext === 'xlsx' || ext === 'xls') {
                    fileParseResult = await excelParser.parseFile(virtualFile);
                } else if (ext === 'csv') {
                    fileParseResult = await csvParser.parseFile(virtualFile);
                } else if (ext === 'txt') {
                    fileParseResult = await textParser.parseFile(virtualFile);
                } else {
                    continue;
                }

                if (fileParseResult.success) {
                    // 添加来源信息
                    const processedData = fileParseResult.data.map(row => ({
                        ...row,
                        _raw: { ...row }, // 保存原始数据
                        _archiveSource: `${archiveInfo.fileInfo.name}/${item.path}`,
                        _archiveName: archiveInfo.fileInfo.name,
                        _innerFilePath: item.path
                    }));

                    // 应用映射到数据
                    if (mapping && Object.keys(mapping).length > 0) {
                        const mappedData = dataProcessor.applyCustomMapping(processedData, mapping);
                        allData.push(...mappedData);
                    } else {
                        allData.push(...processedData);
                    }

                    extractedFiles.push({
                        name: item.name,
                        path: item.path,
                        extension: ext,
                        parsed: true,
                        recordCount: processedData.length
                    });

                    addLog(`成功解析压缩包内文件: ${item.name}`, 'success');
                }
            } catch (innerError) {
                console.error(`压缩包内文件解析失败: ${item.name}`, innerError);
                extractedFiles.push({
                    name: item.name,
                    path: item.path,
                    extension: ext,
                    parsed: false,
                    error: innerError.message
                });
            }
        }

        if (allData.length === 0) {
            throw new Error('压缩包内没有成功解析的数据');
        }

        return {
            success: true,
            data: allData,
            meta: {
                ...archiveInfo.meta,
                extractedFiles: extractedFiles
            }
        };

    } catch (error) {
        console.error('解析压缩包内容错误:', error);
        return {
            success: false,
            error: error.message,
            data: []
        };
    }
}

// 读取文件为文本（用于银行格式检测）
function readFileAsText(file, maxSize = 10000) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            let text = e.target.result;
            // 如果是 ArrayBuffer，转换为字符串
            if (text instanceof ArrayBuffer) {
                text = new TextDecoder('utf-8').decode(text);
            }
            // 限制大小
            resolve(text.substring(0, maxSize));
        };
        reader.onerror = reject;

        // 对于文本文件，直接读取
        if (file.type && (file.type.includes('text') ||
            file.name.endsWith('.txt') ||
            file.name.endsWith('.csv'))) {
            reader.readAsText(file, 'UTF-8');
        } else {
            // 对于其他文件，读取为二进制然后尝试解码
            reader.readAsArrayBuffer(file.slice(0, maxSize));
        }
    });
}

// 开始解析
async function startParsing() {
    if (AppState.files.length === 0) {
        addLog('请先上传文件', 'warning');
        return;
    }

    if (AppState.isProcessing) {
        addLog('正在处理中，请稍候...', 'warning');
        return;
    }

    AppState.isProcessing = true;
    AppState.progress = 0;
    AppState.parsedData = [];

    // 显示进度条
    DOM.progressContainer.classList.remove('d-none');
    updateProgress(0, '开始解析文件...');

    // 禁用按钮
    DOM.startParseBtn.disabled = true;
    DOM.startParseBtn.innerHTML = '<i class="bi bi-hourglass-split me-2"></i>处理中...';

    try {
        // 遍历所有文件进行解析
        for (let i = 0; i < AppState.files.length; i++) {
            const fileInfo = AppState.files[i];
            updateProgress((i / AppState.files.length) * 100, `正在处理: ${fileInfo.name}...`);

            // 更新文件状态（使用 requestAnimationFrame 避免阻塞）
            fileInfo.status = 'processing';
            requestAnimationFrame(() => updateFileList());

            try {
                // 调用解析模块
                const parsed = await parseFile(fileInfo);
                fileInfo.parsedData = parsed.data;
                fileInfo.headers = parsed.headers;
                fileInfo.meta = parsed.meta;
                fileInfo.bankDetection = parsed.bankDetection;
                fileInfo.status = 'completed';

                // 设置检测到的银行名称
                if (parsed.bankDetection && parsed.bankDetection.template) {
                    fileInfo.detectedBank = parsed.bankDetection.template.name;
                } else {
                    fileInfo.detectedBank = '未知格式';
                }

                addLog(`成功解析: ${fileInfo.name} (${fileInfo.detectedBank})`, 'success');

            } catch (error) {
                fileInfo.status = 'error';
                fileInfo.error = error.message;
                addLog(`解析失败: ${fileInfo.name} - ${error.message}`, 'danger');
            }

            // 使用 requestAnimationFrame 避免阻塞主线程
            await new Promise(resolve => requestAnimationFrame(() => {
                updateFileList();
                resolve();
            }));
        }

        // 合并数据
        updateProgress(90, '合并数据...');
        const mergedData = mergeData();
        AppState.parsedData = mergedData;

        updateProgress(100, '解析完成！');
        addLog(`所有文件解析完成，共处理 ${AppState.files.filter(f => f.status === 'completed').length} 个文件`, 'success');

        // 更新预览
        updatePreview();

    } catch (error) {
        addLog(`解析过程中出现错误: ${error.message}`, 'danger');
    } finally {
        AppState.isProcessing = false;
        DOM.startParseBtn.disabled = false;
        DOM.startParseBtn.innerHTML = '<i class="bi bi-play-circle me-2"></i>开始解析';

        // 隐藏进度条
        setTimeout(() => {
            DOM.progressContainer.classList.add('d-none');
        }, 2000);
    }
}

// 更新预览
function updatePreview() {
    if (AppState.parsedData.length === 0) {
        DOM.previewContainer.classList.add('d-none');
        DOM.previewPlaceholder.classList.remove('d-none');
        return;
    }

    // 显示预览
    DOM.previewPlaceholder.classList.add('d-none');
    DOM.previewContainer.classList.remove('d-none');

    // 清空表格
    // 更新表头显示/隐藏
    updateTableHeaders();

    DOM.previewTable.innerHTML = '';

    // 排序和去重处理（根据配置）
    let displayData = [...AppState.parsedData];

    // 排序
    const sortOrder = DOM.sortOrder.value;
    displayData.sort((a, b) => {
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        return sortOrder === 'asc' ? dateA - dateB : dateB - dateA;
    });

    // 去重
    if (DOM.duplicateHandling.value === 'remove') {
        displayData = removeDuplicates(displayData);
    }

    // 显示前100条
    const previewCount = Math.min(100, displayData.length);
    const totalCount = displayData.length;

    // 获取字段显示配置
    const fieldConfig = getFieldDisplayConfig();

    for (let i = 0; i < previewCount; i++) {
        const record = displayData[i];
        const row = document.createElement('tr');

        // 根据配置动态构建行内容
        let rowHtml = `<td>${i + 1}</td>`;
        rowHtml += `<td>${record.date || ''}</td>`;
        if (fieldConfig.cardNumber) rowHtml += `<td>${record.cardNumber || ''}</td>`;
        if (fieldConfig.accountNumber) rowHtml += `<td>${record.accountNumber || ''}</td>`;
        rowHtml += `<td class="${record.amount >= 0 ? 'text-success' : 'text-danger'}">${formatCurrency(record.amount)}</td>`;
        if (fieldConfig.balance) rowHtml += `<td>${formatCurrency(record.balance)}</td>`;
        if (fieldConfig.counterparty) rowHtml += `<td>${record.counterparty || ''}</td>`;
        if (fieldConfig.counterpartyAccount) rowHtml += `<td>${record.counterpartyAccount || ''}</td>`;
        if (fieldConfig.counterpartyBank) rowHtml += `<td>${record.counterpartyBank || ''}</td>`;
        if (fieldConfig.counterpartyIdCard) rowHtml += `<td>${record.counterpartyIdCard || ''}</td>`;
        if (fieldConfig.description) rowHtml += `<td>${record.description || ''}</td>`;
        if (fieldConfig.type) rowHtml += `<td>${record.type || ''}</td>`;
        if (fieldConfig.incomeExpenseType) rowHtml += `<td>${record.incomeExpenseType || ''}</td>`;
        if (fieldConfig.location) rowHtml += `<td>${record.location || ''}</td>`;
        rowHtml += `<td><span class="badge bg-secondary">${record._source || record.source || ''}</span></td>`;

        row.innerHTML = rowHtml;
        DOM.previewTable.appendChild(row);
    }

    DOM.previewCount.textContent = previewCount;
    DOM.totalCount.textContent = totalCount;
}

// 获取字段显示配置
function getFieldDisplayConfig() {
    return {
        cardNumber: DOM.fieldCardNumber?.checked ?? true,
        accountNumber: DOM.fieldAccountNumber?.checked ?? true,
        balance: DOM.fieldBalance?.checked ?? true,
        counterparty: DOM.fieldCounterpartyName?.checked ?? true,
        counterpartyAccount: DOM.fieldCounterpartyAccount?.checked ?? true,
        counterpartyBank: DOM.fieldCounterpartyBank?.checked ?? true,
        counterpartyIdCard: DOM.fieldCounterpartyIdCard?.checked ?? true,
        description: DOM.fieldDescription?.checked ?? true,
        type: DOM.fieldType?.checked ?? true,
        incomeExpenseType: DOM.fieldIncomeExpenseType?.checked ?? true,
        location: DOM.fieldLocation?.checked ?? true
    };
}

// 更新表头显示/隐藏
function updateTableHeaders() {
    const table = document.getElementById('preview-table');
    if (!table) return;

    const headerRow = table.querySelector('thead tr');
    if (!headerRow) return;

    const config = getFieldDisplayConfig();
    const thList = headerRow.querySelectorAll('th');

    // 列索引映射
    let colIndex = 0;
    thList[colIndex++].style.display = ''; // #
    thList[colIndex++].style.display = ''; // 交易时间
    thList[colIndex].style.display = config.cardNumber ? '' : 'none'; colIndex++;
    thList[colIndex].style.display = config.accountNumber ? '' : 'none'; colIndex++;
    thList[colIndex++].style.display = ''; // 交易金额
    thList[colIndex].style.display = config.balance ? '' : 'none'; colIndex++;
    thList[colIndex].style.display = config.counterparty ? '' : 'none'; colIndex++;
    thList[colIndex].style.display = config.counterpartyAccount ? '' : 'none'; colIndex++;
    thList[colIndex].style.display = config.counterpartyBank ? '' : 'none'; colIndex++;
    thList[colIndex].style.display = config.counterpartyIdCard ? '' : 'none'; colIndex++;
    thList[colIndex].style.display = config.description ? '' : 'none'; colIndex++;
    thList[colIndex].style.display = config.type ? '' : 'none'; colIndex++;
    thList[colIndex].style.display = config.incomeExpenseType ? '' : 'none'; colIndex++;
    thList[colIndex].style.display = config.location ? '' : 'none'; colIndex++;
    thList[colIndex].style.display = ''; // 来源文件
}

// 导出Excel
function exportToExcel() {
    if (AppState.parsedData.length === 0) {
        addLog('没有可导出的数据', 'warning');
        return;
    }

    try {
        // 这里调用Excel生成模块
        // const workbook = generateExcel(AppState.parsedData);
        // const blob = XLSX.write(workbook, { type: 'blob', bookType: 'xlsx' });

        // 模拟导出
        addLog('正在生成Excel文件...', 'info');

        // 根据字段选择配置过滤数据
        const config = getFieldDisplayConfig();
        const filteredData = AppState.parsedData.map(record => {
            const filtered = {};
            // 核心字段始终导出
            filtered['交易时间'] = record.date || '';
            filtered['交易金额'] = record.amount !== undefined ? record.amount : '';
            filtered['来源文件'] = record._source || record.source || '';

            // 根据复选框选择导出其他字段
            if (config.cardNumber) filtered['交易卡号'] = record.cardNumber || '';
            if (config.accountNumber) filtered['交易账号'] = record.accountNumber || '';
            if (config.balance) filtered['账户余额'] = record.balance !== undefined ? record.balance : '';
            if (config.counterparty) filtered['对手户名'] = record.counterparty || '';
            if (config.counterpartyAccount) filtered['对手账号'] = record.counterpartyAccount || '';
            if (config.counterpartyBank) filtered['对手开户银行'] = record.counterpartyBank || '';
            if (config.counterpartyIdCard) filtered['对手身份证号'] = record.counterpartyIdCard || '';
            if (config.description) filtered['交易描述'] = record.description || '';
            if (config.type) filtered['交易类型'] = record.type || '';
            if (config.incomeExpenseType) filtered['收支类型'] = record.incomeExpenseType || '';
            if (config.location) filtered['交易地点'] = record.location || '';

            return filtered;
        });

        // 创建工作表
        const worksheet = XLSX.utils.json_to_sheet(filteredData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, '银行流水');

        // 生成文件
        const fileName = `银行流水_${dayjs().format('YYYYMMDD_HHmmss')}.xlsx`;
        XLSX.writeFile(workbook, fileName);

        addLog(`已导出: ${fileName}`, 'success');

    } catch (error) {
        addLog(`导出失败: ${error.message}`, 'danger');
    }
}

// 更新进度
function updateProgress(percent, text) {
    AppState.progress = percent;
    DOM.progressBar.style.width = `${percent}%`;
    DOM.progressBar.textContent = `${Math.round(percent)}%`;
    DOM.progressBar.setAttribute('aria-valuenow', percent);
    DOM.progressText.textContent = text;
    DOM.progressPercent.textContent = `${Math.round(percent)}%`;
}

// 添加日志
function addLog(message, type = 'info') {
    const logEntry = document.createElement('div');
    logEntry.className = `log-entry alert alert-${type} fade-in`;

    const icon = {
        'info': 'bi-info-circle',
        'success': 'bi-check-circle',
        'warning': 'bi-exclamation-triangle',
        'danger': 'bi-x-circle'
    }[type];

    logEntry.innerHTML = `
        <i class="bi ${icon} me-2"></i>
        <small>${new Date().toLocaleTimeString()} - ${message}</small>
    `;

    DOM.logContainer.insertBefore(logEntry, DOM.logContainer.firstChild);

    // 限制日志数量
    const logs = DOM.logContainer.querySelectorAll('.log-entry');
    if (logs.length > 20) {
        logs[logs.length - 1].remove();
    }
}

// 辅助函数
function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function getFileIcon(ext) {
    const icons = {
        'xlsx': '<i class="bi bi-file-earmark-excel text-success"></i>',
        'xls': '<i class="bi bi-file-earmark-excel text-success"></i>',
        'csv': '<i class="bi bi-file-earmark-spreadsheet text-primary"></i>',
        'txt': '<i class="bi bi-file-earmark-text text-secondary"></i>',
        'zip': '<i class="bi bi-file-earmark-zip text-warning"></i>',
        'rar': '<i class="bi bi-file-earmark-zip text-warning"></i>'
    };
    return icons[ext] || '<i class="bi bi-file-earmark"></i>';
}

function getStatusClass(status) {
    const classes = {
        'pending': 'status-pending',
        'processing': 'status-processing',
        'completed': 'status-completed',
        'error': 'status-error'
    };
    return classes[status] || '';
}

function getStatusText(status) {
    const texts = {
        'pending': '等待处理',
        'processing': '处理中',
        'completed': '已完成',
        'error': '处理失败'
    };
    return texts[status] || status;
}

function formatCurrency(amount) {
    if (amount === undefined || amount === null) return '-';
    return new Intl.NumberFormat('zh-CN', {
        style: 'currency',
        currency: 'CNY',
        minimumFractionDigits: 2
    }).format(amount);
}

// 合并数据
function mergeData() {
    const datasets = [];

    // 收集所有已解析的数据
    AppState.files.forEach(fileInfo => {
        if (fileInfo.status === 'completed' && fileInfo.parsedData && fileInfo.parsedData.length > 0) {
            datasets.push({
                source: fileInfo.name,
                data: fileInfo.parsedData,
                bank: fileInfo.detectedBank
            });
        }
    });

    if (datasets.length === 0) {
        addLog('没有可合并的数据', 'warning');
        return [];
    }

    // 使用DataProcessor合并数据
    const merged = dataProcessor.mergeDatasets(datasets, {
        removeDuplicates: DOM.duplicateHandling.value === 'remove',
        sortBy: 'date',
        sortOrder: DOM.sortOrder.value,
        includeSourceInfo: true,
        normalizeFields: true
    });

    addLog(`合并了 ${datasets.length} 个文件的数据，共 ${merged.length} 条记录`, 'info');
    return merged;
}

function removeDuplicates(data) {
    const seen = new Set();
    return data.filter(item => {
        const key = `${item.date}_${item.amount}_${item.counterparty}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

// 生成示例数据（用于演示）
function generateSampleData() {
    const data = [];
    const banks = ['工商银行', '建设银行', '招商银行'];
    const counterparts = ['张三', '李四', '王五', 'XX公司', 'YY商店'];
    const descriptions = ['工资收入', '转账支出', '消费', '理财收入', '退款'];

    for (let i = 0; i < 50; i++) {
        const bank = banks[Math.floor(Math.random() * banks.length)];
        const date = dayjs().subtract(Math.random() * 30, 'day').format('YYYY-MM-DD HH:mm:ss');
        const amount = (Math.random() > 0.5 ? 1 : -1) * (Math.random() * 10000 + 100);
        const balance = 10000 + Math.random() * 50000;

        data.push({
            date: date,
            amount: amount,
            balance: balance,
            counterparty: counterparts[Math.floor(Math.random() * counterparts.length)],
            description: descriptions[Math.floor(Math.random() * descriptions.length)],
            source: bank,
            originalData: {}
        });
    }

    return data;
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', init);