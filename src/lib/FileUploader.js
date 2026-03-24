// 文件上传模块
// 负责文件选择、拖拽、验证和预处理

class FileUploader {
    constructor(options = {}) {
        this.options = {
            maxFileSize: 100 * 1024 * 1024, // 100MB
            allowedExtensions: ['xlsx', 'xls', 'csv', 'txt', 'zip', 'rar'],
            ...options
        };

        this.files = [];
        this.listeners = {
            'file-added': [],
            'file-removed': [],
            'file-error': []
        };
    }

    // 验证单个文件
    validateFile(file) {
        const errors = [];

        // 检查文件大小
        if (file.size > this.options.maxFileSize) {
            errors.push(`文件 ${file.name} 超过大小限制 (${this.formatFileSize(this.options.maxFileSize)})`);
        }

        // 检查文件扩展名
        const extension = this.getFileExtension(file.name).toLowerCase();
        if (!this.options.allowedExtensions.includes(extension)) {
            errors.push(`文件 ${file.name} 格式不支持 (支持: ${this.options.allowedExtensions.join(', ')})`);
        }

        return {
            isValid: errors.length === 0,
            errors,
            file,
            extension
        };
    }

    // 添加文件
    addFile(file) {
        const validation = this.validateFile(file);

        if (!validation.isValid) {
            this.emit('file-error', { file, errors: validation.errors });
            return null;
        }

        const fileInfo = {
            id: this.generateFileId(),
            file: file,
            name: file.name,
            size: file.size,
            type: file.type,
            extension: validation.extension,
            lastModified: file.lastModified,
            validation: validation,
            status: 'pending',
            progress: 0
        };

        this.files.push(fileInfo);
        this.emit('file-added', fileInfo);

        return fileInfo;
    }

    // 添加多个文件
    addFiles(fileList) {
        const addedFiles = [];
        Array.from(fileList).forEach(file => {
            const fileInfo = this.addFile(file);
            if (fileInfo) addedFiles.push(fileInfo);
        });
        return addedFiles;
    }

    // 移除文件
    removeFile(fileId) {
        const index = this.files.findIndex(f => f.id === fileId);
        if (index !== -1) {
            const removedFile = this.files[index];
            this.files.splice(index, 1);
            this.emit('file-removed', removedFile);
            return removedFile;
        }
        return null;
    }

    // 清空所有文件
    clearFiles() {
        const clearedFiles = [...this.files];
        this.files = [];
        clearedFiles.forEach(file => {
            this.emit('file-removed', file);
        });
        return clearedFiles;
    }

    // 获取文件信息
    getFile(fileId) {
        return this.files.find(f => f.id === fileId);
    }

    // 获取所有文件
    getAllFiles() {
        return [...this.files];
    }

    // 获取按类型分组的文件
    getFilesByType() {
        const groups = {};
        this.files.forEach(file => {
            if (!groups[file.extension]) {
                groups[file.extension] = [];
            }
            groups[file.extension].push(file);
        });
        return groups;
    }

    // 检查是否有文件
    hasFiles() {
        return this.files.length > 0;
    }

    // 获取文件数量
    getFileCount() {
        return this.files.length;
    }

    // 获取总大小
    getTotalSize() {
        return this.files.reduce((total, file) => total + file.size, 0);
    }

    // 更新文件状态
    updateFileStatus(fileId, status, progress = 0) {
        const file = this.getFile(fileId);
        if (file) {
            file.status = status;
            file.progress = progress;
            return true;
        }
        return false;
    }

    // 事件监听
    on(event, callback) {
        if (!this.listeners[event]) {
            this.listeners[event] = [];
        }
        this.listeners[event].push(callback);
    }

    off(event, callback) {
        if (this.listeners[event]) {
            const index = this.listeners[event].indexOf(callback);
            if (index !== -1) {
                this.listeners[event].splice(index, 1);
            }
        }
    }

    emit(event, data) {
        if (this.listeners[event]) {
            this.listeners[event].forEach(callback => {
                try {
                    callback(data);
                } catch (error) {
                    console.error(`Error in ${event} listener:`, error);
                }
            });
        }
    }

    // 辅助方法
    getFileExtension(filename) {
        return filename.split('.').pop();
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    generateFileId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    // 创建拖拽区域
    static createDropZone(element, options = {}) {
        const uploader = new FileUploader(options);

        const handleDragOver = (e) => {
            e.preventDefault();
            e.stopPropagation();
            element.classList.add('drag-over');
        };

        const handleDragLeave = (e) => {
            e.preventDefault();
            e.stopPropagation();
            element.classList.remove('drag-over');
        };

        const handleDrop = (e) => {
            e.preventDefault();
            e.stopPropagation();
            element.classList.remove('drag-over');

            const files = e.dataTransfer.files;
            if (files.length > 0) {
                uploader.addFiles(files);
            }
        };

        element.addEventListener('dragover', handleDragOver);
        element.addEventListener('dragleave', handleDragLeave);
        element.addEventListener('drop', handleDrop);

        return {
            uploader,
            destroy: () => {
                element.removeEventListener('dragover', handleDragOver);
                element.removeEventListener('dragleave', handleDragLeave);
                element.removeEventListener('drop', handleDrop);
            }
        };
    }

    // 创建文件选择器
    static createFileInput(inputElement, options = {}) {
        const uploader = new FileUploader(options);

        const handleChange = (e) => {
            const files = e.target.files;
            if (files.length > 0) {
                uploader.addFiles(files);
                // 重置input，允许重复选择相同文件
                e.target.value = '';
            }
        };

        inputElement.addEventListener('change', handleChange);

        return {
            uploader,
            destroy: () => {
                inputElement.removeEventListener('change', handleChange);
            }
        };
    }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
    module.exports = FileUploader;
}

// 浏览器全局变量
if (typeof window !== 'undefined') {
    window.FileUploader = FileUploader;
}