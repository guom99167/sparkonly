// 压缩文件解析模块
// 使用JSZip库解析ZIP文件，支持递归解压和文件解析

class ArchiveParser {
    constructor() {
        this.JSZip = window.JSZip; // 依赖全局JSZip对象
        if (!this.JSZip) {
            throw new Error('JSZip 库未加载。请确保在ArchiveParser之前加载jszip.min.js');
        }

        // 支持的嵌套压缩格式
        this.supportedArchiveFormats = ['zip'];
        this.supportedFileFormats = ['xlsx', 'xls', 'csv', 'txt'];

        // 配置参数
        this.config = {
            maxTotalSize: 100 * 1024 * 1024, // 最大总大小：100MB
            maxFileCount: 1000, // 最大文件数量
            maxRecursionDepth: 3, // 最大递归深度
            extractPassword: null, // 解压密码（暂不支持）
            skipUnsupported: true // 跳过不支持的文件格式
        };
    }

    // 解析压缩文件
    async parseFile(file, options = {}) {
        const defaultOptions = {
            recursionDepth: 0,
            parentPath: '',
            includeFileInfo: true,
            ...options,
            ...this.config
        };

        // 验证文件类型
        const fileExt = this.getFileExtension(file.name).toLowerCase();
        if (!this.supportedArchiveFormats.includes(fileExt)) {
            throw new Error(`不支持的压缩格式: ${fileExt}，仅支持: ${this.supportedArchiveFormats.join(', ')}`);
        }

        try {
            // 验证文件大小
            if (file.size > defaultOptions.maxTotalSize) {
                throw new Error(`文件大小超过限制: ${this.formatFileSize(file.size)} > ${this.formatFileSize(defaultOptions.maxTotalSize)}`);
            }

            // 读取压缩文件
            const zipData = await this.readFileAsArrayBuffer(file);

            // 加载ZIP文件
            const zip = await this.JSZip.loadAsync(zipData);

            // 获取所有文件
            const fileEntries = this.getFileEntries(zip);

            // 验证文件数量
            if (fileEntries.length > defaultOptions.maxFileCount) {
                throw new Error(`压缩包内文件数量超过限制: ${fileEntries.length} > ${defaultOptions.maxFileCount}`);
            }

            // 处理所有文件
            const results = await this.processZipEntries(
                zip,
                fileEntries,
                {
                    ...defaultOptions,
                    archiveName: file.name
                }
            );

            return {
                success: true,
                data: results.data,
                files: results.files,
                stats: results.stats,
                meta: {
                    archiveName: file.name,
                    archiveSize: file.size,
                    fileCount: fileEntries.length,
                    processedCount: results.stats.processed,
                    skippedCount: results.stats.skipped,
                    errorCount: results.stats.errors,
                    recursionDepth: defaultOptions.recursionDepth
                }
            };

        } catch (error) {
            console.error('压缩文件解析错误:', error);
            return {
                success: false,
                error: error.message,
                data: [],
                files: [],
                stats: {
                    total: 0,
                    processed: 0,
                    skipped: 0,
                    errors: 1
                }
            };
        }
    }

    // 获取ZIP文件中的所有条目
    getFileEntries(zip) {
        const entries = [];

        zip.forEach((relativePath, zipEntry) => {
            // 跳过目录
            if (zipEntry.dir) return;

            entries.push({
                name: zipEntry.name,
                path: relativePath,
                size: zipEntry._data.uncompressedSize || 0,
                compressedSize: zipEntry._data.compressedSize || 0,
                compressionRatio: zipEntry._data.compressedSize ?
                    (zipEntry._data.compressedSize / zipEntry._data.uncompressedSize) : 1,
                isEncrypted: zipEntry._data.encrypted || false,
                zipEntry: zipEntry
            });
        });

        return entries;
    }

    // 处理ZIP条目
    async processZipEntries(zip, entries, options) {
        const results = {
            data: [], // 所有解析的数据
            files: [], // 文件信息
            stats: {
                total: entries.length,
                processed: 0,
                skipped: 0,
                errors: 0
            }
        };

        for (const entry of entries) {
            try {
                // 检查文件扩展名
                const fileExt = this.getFileExtension(entry.name).toLowerCase();

                // 检查是否支持的文件格式
                if (this.supportedFileFormats.includes(fileExt)) {
                    // 提取文件内容
                    const fileData = await entry.zipEntry.async('arraybuffer');

                    // 创建File对象（模拟）
                    const blob = new Blob([fileData]);
                    const virtualFile = new File([blob], entry.name, {
                        type: this.getMimeType(fileExt),
                        lastModified: Date.now()
                    });

                    // 添加到文件列表
                    results.files.push({
                        name: entry.name,
                        path: entry.path,
                        size: entry.size,
                        extension: fileExt,
                        compressedSize: entry.compressedSize,
                        compressionRatio: entry.compressionRatio.toFixed(2),
                        isEncrypted: entry.isEncrypted
                    });

                    // 返回文件信息，由主应用解析
                    results.data.push({
                        _type: 'archive_file',
                        _source: `${options.archiveName}/${entry.path}`,
                        _file: virtualFile,
                        _entry: {
                            name: entry.name,
                            path: entry.path,
                            size: entry.size,
                            extension: fileExt
                        }
                    });

                    results.stats.processed++;

                } else if (this.supportedArchiveFormats.includes(fileExt)) {
                    // 嵌套压缩文件处理
                    if (options.recursionDepth >= options.maxRecursionDepth) {
                        results.stats.skipped++;
                        console.warn(`跳过嵌套压缩文件（超过最大递归深度）: ${entry.name}`);
                        continue;
                    }

                    // 递归处理嵌套压缩文件
                    try {
                        const fileData = await entry.zipEntry.async('arraybuffer');
                        const blob = new Blob([fileData]);
                        const nestedFile = new File([blob], entry.name, {
                            type: this.getMimeType(fileExt),
                            lastModified: Date.now()
                        });

                        const nestedResult = await this.parseFile(nestedFile, {
                            recursionDepth: options.recursionDepth + 1,
                            parentPath: `${options.parentPath}/${entry.name}`,
                            archiveName: entry.name
                        });

                        if (nestedResult.success) {
                            // 合并结果
                            results.data.push(...nestedResult.data.map(item => ({
                                ...item,
                                _source: `${options.archiveName}/${entry.path}/${item._source}`
                            })));
                            results.files.push(...nestedResult.files.map(file => ({
                                ...file,
                                path: `${entry.path}/${file.path}`
                            })));
                            results.stats.processed += nestedResult.meta.processedCount || 0;
                            results.stats.skipped += nestedResult.meta.skippedCount || 0;
                            results.stats.errors += nestedResult.meta.errorCount || 0;
                        } else {
                            results.stats.errors++;
                        }

                    } catch (nestedError) {
                        results.stats.errors++;
                        console.error(`嵌套压缩文件处理失败: ${entry.name}`, nestedError);
                    }

                } else {
                    // 不支持的文件格式
                    if (options.skipUnsupported) {
                        results.stats.skipped++;
                    } else {
                        results.stats.errors++;
                        throw new Error(`不支持的文件格式: ${fileExt}`);
                    }
                }

            } catch (error) {
                results.stats.errors++;
                console.error(`处理文件失败: ${entry.name}`, error);

                // 记录错误但不停止处理其他文件
                results.data.push({
                    _type: 'error',
                    _source: `${options.archiveName}/${entry.path}`,
                    _error: error.message,
                    _entry: {
                        name: entry.name,
                        path: entry.path
                    }
                });
            }
        }

        return results;
    }

    // 读取文件为ArrayBuffer
    readFileAsArrayBuffer(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(new Error('文件读取失败'));
            reader.readAsArrayBuffer(file);
        });
    }

    // 获取文件扩展名
    getFileExtension(filename) {
        return filename.split('.').pop().toLowerCase();
    }

    // 根据扩展名获取MIME类型
    getMimeType(extension) {
        const mimeTypes = {
            'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'xls': 'application/vnd.ms-excel',
            'csv': 'text/csv',
            'txt': 'text/plain',
            'zip': 'application/zip',
            'rar': 'application/x-rar-compressed'
        };
        return mimeTypes[extension] || 'application/octet-stream';
    }

    // 格式化文件大小
    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    // 验证压缩文件安全性
    validateZipSafety(zip) {
        // 检查是否存在恶意文件（如.exe、.bat等）
        const dangerousExtensions = ['exe', 'bat', 'cmd', 'ps1', 'sh', 'jar', 'js', 'vbs'];

        let hasDangerousFile = false;
        const dangerousFiles = [];

        zip.forEach((relativePath, zipEntry) => {
            if (zipEntry.dir) return;

            const ext = this.getFileExtension(zipEntry.name).toLowerCase();
            if (dangerousExtensions.includes(ext)) {
                hasDangerousFile = true;
                dangerousFiles.push(zipEntry.name);
            }
        });

        if (hasDangerousFile) {
            throw new Error(`压缩包包含潜在危险文件: ${dangerousFiles.join(', ')}`);
        }

        return true;
    }

    // 更新配置
    updateConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
    }

    // 获取配置
    getConfig() {
        return { ...this.config };
    }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ArchiveParser;
}

// 浏览器全局变量
if (typeof window !== 'undefined') {
    window.ArchiveParser = ArchiveParser;
}