# API 文档

本文档描述了银行流水解析工具各个模块的API接口。

## 模块概览

工具采用模块化设计，主要模块包括：

1. **FileUploader** - 文件上传和验证
2. **FormatDetector** - 文件格式和银行格式检测
3. **ExcelParser** - Excel文件解析
4. **CSVParser** - CSV文件解析
5. **TextParser** - 文本文件解析
6. **DataProcessor** - 数据处理和合并
7. **ExcelGenerator** - Excel文件生成
8. **ArchiveParser** - 压缩文件解析
9. **ErrorHandler** - 统一错误处理

## FileUploader

文件上传模块，负责文件选择、拖拽、验证和预处理。

### 构造函数
```javascript
new FileUploader(options)
```

**参数：**
- `options.maxFileSize` - 最大文件大小，默认100MB
- `options.allowedExtensions` - 允许的文件扩展名，默认['xlsx', 'xls', 'csv', 'txt', 'zip', 'rar']

### 主要方法
- `addFile(file)` - 添加单个文件
- `addFiles(fileList)` - 添加多个文件
- `removeFile(fileId)` - 移除文件
- `validateFile(file)` - 验证文件
- `getAllFiles()` - 获取所有文件
- `getFilesByType()` - 按类型分组获取文件

### 事件
- `file-added` - 文件添加时触发
- `file-removed` - 文件移除时触发
- `file-error` - 文件错误时触发

## FormatDetector

格式检测模块，负责检测文件类型、银行格式、编码等。

### 构造函数
```javascript
new FormatDetector()
```

### 主要方法
- `detectFileType(file)` - 检测文件类型
- `detectBankFormat(file, content)` - 检测银行格式
- `detectEncoding(file)` - 检测文件编码
- `getAllBankTemplates()` - 获取所有银行模板
- `addBankTemplate(template)` - 添加自定义银行模板

### 银行模板格式
```javascript
{
    id: 'icbc',
    name: '工商银行',
    aliases: ['工商银行', 'ICBC', '工行'],
    fileTypes: ['xlsx', 'csv'],
    signature: {
        requiredHeaders: ['交易日期', '摘要', '交易场所', '收入金额', '支出金额', '余额', '对方户名'],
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
        counterparty: '对方户名'
    },
    confidence: 0.9
}
```

## ExcelParser

Excel解析模块，使用SheetJS库解析Excel文件。

### 构造函数
```javascript
new ExcelParser()
```

### 主要方法
- `parseFile(file, options)` - 解析Excel文件
- `parseMultipleSheets(file, options)` - 解析多个工作表
- `exportToExcel(data, sheetName, options)` - 导出数据为Excel
- `createDownloadLink(workbook, fileName)` - 创建下载链接

**解析选项：**
- `sheetName` - 工作表名称（默认第一个工作表）
- `header` - 是否将第一行作为表头（默认true）
- `range` - 数据范围
- `dateNF` - 日期格式

## CSVParser

CSV解析模块，使用PapaParse库解析CSV文件。

### 构造函数
```javascript
new CSVParser()
```

### 主要方法
- `parseFile(file, options)` - 解析CSV文件

**解析选项：**
- `header` - 是否将第一行作为表头（默认true）
- `delimiter` - 分隔符（自动检测）
- `encoding` - 编码（默认UTF-8）
- `skipEmptyLines` - 跳过空行（默认true）
- `dynamicTyping` - 自动类型转换（默认true）

## TextParser

文本文件解析模块，解析固定宽度或分隔符的文本文件。

### 构造函数
```javascript
new TextParser()
```

### 主要方法
- `parseFile(file, options)` - 解析文本文件

**解析选项：**
- `encoding` - 编码（自动检测）
- `delimiter` - 分隔符（自动检测）
- `hasHeader` - 是否有表头（默认true）
- `skipLines` - 跳过的行数
- `trimFields` - 修剪字段空白（默认true）

## DataProcessor

数据处理模块，负责数据清洗、转换、合并和排序。

### 构造函数
```javascript
new DataProcessor()
```

### 主要方法
- `mergeDatasets(datasets, options)` - 合并多个数据集
- `processRow(row, sourceName, options)` - 处理单行数据
- `removeDuplicates(data)` - 去除重复记录
- `sortData(data, sortBy, sortOrder)` - 排序数据

**合并选项：**
- `removeDuplicates` - 是否去除重复（默认true）
- `sortBy` - 排序字段（默认'date'）
- `sortOrder` - 排序顺序（默认'asc'）
- `includeSourceInfo` - 是否包含来源信息（默认true）
- `normalizeFields` - 是否标准化字段（默认true）

## ExcelGenerator

Excel生成模块，生成包含汇总统计的Excel文件。

### 构造函数
```javascript
new ExcelGenerator()
```

### 主要方法
- `generateWorkbook(data, options)` - 生成工作簿
- `addSummarySheet(workbook, data, options)` - 添加汇总工作表
- `addDataSheet(workbook, data, sheetName, options)` - 添加数据工作表
- `createDownload(workbook, fileName)` - 创建下载

## ArchiveParser

压缩文件解析模块，使用JSZip库解析ZIP文件。

### 构造函数
```javascript
new ArchiveParser()
```

### 主要方法
- `parseFile(file, options)` - 解析压缩文件
- `validateZipSafety(zip)` - 验证压缩文件安全性
- `updateConfig(newConfig)` - 更新配置
- `getConfig()` - 获取配置

**配置选项：**
- `maxTotalSize` - 最大总大小（默认100MB）
- `maxFileCount` - 最大文件数量（默认1000）
- `maxRecursionDepth` - 最大递归深度（默认3）
- `skipUnsupported` - 跳过不支持的文件格式（默认true）

## ErrorHandler

统一错误处理模块，提供错误分类、恢复策略、用户友好提示。

### 构造函数
```javascript
new ErrorHandler(options)
```

**选项：**
- `showStackTraces` - 是否显示堆栈跟踪（默认false）
- `logToConsole` - 是否输出到控制台（默认true）
- `defaultRecovery` - 默认恢复策略（默认'skip'）
- `maxRetries` - 最大重试次数（默认3）
- `retryDelay` - 重试延迟（默认1000ms）

### 主要方法
- `handleError(error, context)` - 处理错误
- `createError(type, message, details)` - 创建错误对象
- `getUserFriendlyMessage(error)` - 获取用户友好错误消息
- `getErrorStats()` - 获取错误统计
- `clearErrorHistory()` - 清除错误历史

### 错误类型
- `PARSE_ERROR` - 解析错误
- `FORMAT_ERROR` - 格式错误
- `ENCODING_ERROR` - 编码错误
- `DATA_ERROR` - 数据错误
- `BANK_DETECTION_ERROR` - 银行识别错误
- `SYSTEM_ERROR` - 系统错误
- `USER_ERROR` - 用户错误
- `IO_ERROR` - IO错误
- `SECURITY_ERROR` - 安全错误

### 恢复策略
- `skip` - 跳过错误，继续处理
- `retry` - 重试操作
- `abort` - 中止操作
- `notify` - 通知用户

## 全局实例

主应用在`app.js`中创建的全局实例：

```javascript
const formatDetector = new FormatDetector();
const excelParser = new ExcelParser();
const csvParser = new CSVParser();
const textParser = new TextParser();
const dataProcessor = new DataProcessor();
const archiveParser = new ArchiveParser();
const errorHandler = new ErrorHandler();
```

## 数据格式

### 解析后的数据格式
```javascript
{
    _id: 'unique_id',
    _source: 'source_file_name',
    _rowNumber: 1,
    _raw: { /* 原始数据 */ },
    _standardFields: {
        date: 'date_field_name',
        amount: 'amount_field_name',
        balance: 'balance_field_name',
        counterparty: 'counterparty_field_name',
        description: 'description_field_name'
    },
    date: '2023-01-01 10:30:00',
    amount: 1000.50,
    balance: 5000.00,
    counterparty: '对方名称',
    description: '交易描述',
    // 其他字段...
}
```

### 错误响应格式
```javascript
{
    success: false,
    error: '错误描述',
    data: [],
    meta: {
        fileInfo: {
            name: 'file_name',
            size: 1024,
            type: 'file_type'
        }
    }
}
```

## 使用示例

### 基本使用
```javascript
// 创建解析器实例
const excelParser = new ExcelParser();

// 解析文件
const result = await excelParser.parseFile(file);

if (result.success) {
    console.log('解析成功，数据条数:', result.data.length);
} else {
    console.error('解析失败:', result.error);
}
```

### 错误处理
```javascript
const errorHandler = new ErrorHandler();

try {
    // 执行可能失败的操作
    const result = await someOperation();
} catch (error) {
    const handled = await errorHandler.handleError(error, {
        operation: 'file_parsing',
        fileName: 'test.xlsx'
    });

    if (!handled.shouldContinue) {
        // 中止操作
        return;
    }
}
```

### 压缩文件解析
```javascript
const archiveParser = new ArchiveParser();

const result = await archiveParser.parseFile(zipFile);

if (result.success) {
    console.log('压缩包包含文件:', result.meta.fileCount);
    console.log('成功解析文件:', result.meta.processedCount);
}
```

## 注意事项

1. 所有模块均为纯前端实现，不依赖服务器
2. 大文件处理时注意内存使用
3. 压缩文件解析支持嵌套压缩，但限制递归深度
4. 错误处理提供多种恢复策略，可根据情况选择
5. 所有数据操作均在浏览器中完成，保护用户隐私