# 银行流水解析工具

一个纯前端的银行流水解析工具，支持多种文件格式，自动识别银行模板，合并数据并按时间排序输出Excel文件。

## 功能特性

- **多格式支持**：Excel (.xlsx, .xls), CSV, 文本文件 (.txt), 压缩包 (.zip, .rar)
- **智能识别**：自动识别工商银行、建设银行、招商银行等常见银行格式
- **数据合并**：支持多个文件合并，按交易时间排序
- **隐私保护**：所有数据处理在浏览器中完成，数据不上传服务器
- **导出功能**：生成标准格式的Excel文件，包含汇总统计
- **压缩文件解析**：支持ZIP压缩包自动解压并解析内部文件
- **错误处理**：完善的错误处理机制，友好的错误提示和恢复建议
- **测试覆盖**：完整的单元测试和集成测试框架

## 快速开始

### 1. 安装依赖
```bash
cd bank-statement-parser
npm install
```

### 2. 启动开发服务器
```bash
npm start
```

### 3. 访问应用
打开浏览器访问：http://localhost:3000

### 4. 运行测试
```bash
# 运行所有测试
npm test

# 运行测试并监视文件变化
npm run test:watch

# 运行测试并生成覆盖率报告
npm run test:coverage
```

## 使用指南

### 文件上传
1. 点击"选择文件"按钮或拖拽文件到上传区域
2. 支持同时选择多个文件
3. 支持压缩包（自动解压）

### 解析配置
1. 工具自动识别文件格式和银行模板
2. 可手动调整字段映射
3. 配置输出字段和排序方式

### 数据处理
1. 点击"开始解析"按钮处理文件
2. 实时显示处理进度和日志
3. 预览前100条数据

### 导出结果
1. 点击"导出Excel"按钮下载合并后的文件
2. 文件包含原始数据和汇总统计
3. 自动生成文件名：银行流水_YYYYMMDD_HHmmss.xlsx

## 技术架构

### 前端技术栈
- **核心框架**：Vanilla JavaScript (ES6+)
- **UI框架**：Bootstrap 5
- **Excel处理**：SheetJS (xlsx)
- **CSV处理**：PapaParse
- **压缩文件**：JSZip
- **日期处理**：Day.js

### 模块设计
```
src/
├── index.html          # 主页面
├── style.css           # 样式文件
├── app.js              # 主应用逻辑
└── lib/
    ├── FileUploader.js    # 文件上传模块
    ├── FormatDetector.js  # 格式检测模块
    ├── ExcelParser.js     # Excel解析模块
    ├── CSVParser.js       # CSV解析模块
    ├── TextParser.js      # 文本解析模块
    ├── DataProcessor.js   # 数据处理模块
    └── ExcelGenerator.js  # Excel生成模块
```

## 支持的银行格式

- 工商银行 (ICBC)
- 建设银行 (CCB)
- 招商银行 (CMB)
- 农业银行 (ABC)
- 中国银行 (BOC)

## 开发指南

### 项目结构
```
bank-statement-parser/
├── src/                    # 源代码目录
│   ├── index.html         # 主页面
│   ├── style.css          # 样式文件
│   ├── app.js             # 主应用逻辑
│   └── lib/               # 核心模块
├── data/                  # 测试数据目录
├── docs/                  # 文档目录
├── package.json           # 项目配置
└── README.md              # 项目说明
```

### 添加新的银行模板
编辑 `src/lib/FormatDetector.js`，在 `loadBankTemplates()` 方法中添加新的银行模板：

```javascript
{
    id: 'bank-id',
    name: '银行名称',
    aliases: ['别名1', '别名2'],
    fileTypes: ['xlsx', 'csv'],
    signature: {
        requiredHeaders: ['必需字段1', '必需字段2'],
        optionalHeaders: ['可选字段1', '可选字段2'],
        dateFormat: 'YYYY-MM-DD',
        amountColumns: ['金额字段'],
        balanceColumn: '余额字段'
    },
    mapping: {
        date: '日期字段',
        amount: '金额字段',
        balance: '余额字段',
        counterparty: '对方账户字段',
        description: '描述字段'
    },
    confidence: 0.8
}
```

### 运行测试
```bash
# 启动开发服务器
npm start

# 访问测试页面
open http://localhost:3000
```

## 浏览器兼容性

- Chrome 80+
- Firefox 75+
- Edge 80+
- Safari 14+

## 性能优化

- 大文件分片处理
- Web Worker 后台解析
- 内存使用监控
- 流式数据处理

## 隐私与安全

- 所有数据处理在浏览器中完成
- 数据不上传任何服务器
- 页面关闭后数据自动清除
- 无用户跟踪和数据收集

## 常见问题

### Q: 文件大小限制是多少？
A: 最大支持100MB文件，建议分批处理大文件。

### Q: 支持哪些编码格式？
A: 支持UTF-8、GBK、GB2312等常见中文编码。

### Q: 数据安全如何保证？
A: 工具完全在浏览器中运行，数据不离开您的计算机。

### Q: 如何添加自定义银行模板？
A: 在工具界面可手动调整字段映射，或编辑源码添加新模板。

### Q: 导出文件包含哪些内容？
A: 包含合并后的交易数据、来源信息和汇总统计。

## 许可证

本项目基于 MIT 许可证开源。

## 贡献指南

1. Fork 项目仓库
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

## 更新日志

### v1.1.0 (2026-03-21)
- 新增ZIP压缩文件解析功能，支持自动解压和内部文件处理
- 新增统一错误处理机制，提供友好的错误提示和恢复建议
- 新增ArchiveParser压缩文件解析模块
- 新增ErrorHandler统一错误处理模块
- 完善测试框架，支持Jest单元测试
- 优化代码结构，提高可维护性

### v1.0.0 (2026-03-21)
- 初始版本发布
- 支持Excel/CSV/TXT文件解析
- 支持压缩文件识别（仅识别不解压）
- 智能银行格式识别
- 多文件合并排序
- Excel导出功能

## 联系方式

如有问题或建议，请提交GitHub Issue。

---

**重要提示**：本工具仅用于个人财务管理和数据分析，不应用于非法用途。处理敏感数据时请注意隐私保护。