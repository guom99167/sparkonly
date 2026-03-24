# 银行流水解析工具 - 轻量级强制手动字段匹配功能PRD

## 项目背景与目标

### 当前现状
银行流水解析工具已具备自动银行格式识别功能，支持主流银行模板匹配。但在实际财务工作场景中，用户面临以下关键问题：

### 核心痛点
1. **准确性危机**：财务数据要求100%准确，自动映射存在误差风险
2. **信任缺失**：用户对自动化结果缺乏信任，需要手动验证确认
3. **格式多变**：银行流水格式多样化，预定义模板无法全覆盖
4. **效率瓶颈**：缺乏快速直观的手动匹配方式，重复劳动成本高

### 项目目标
开发一个**轻量级、强制手动、高效直观**的字段匹配功能模块，实现：
- ✅ **100%准确性**：通过强制手动验证确保零误差
- ⚡ **高效操作**：简化交互流程，提升匹配效率
- 🚀 **轻量部署**：最小化技术依赖，确保稳定运行
- 🔄 **智能复用**：支持模板保存，减少重复劳动

## 设计理念：简约而不简单

基于两版PRD分析，本方案采用**混合策略**：
1. **强制手动原则**：采用修改版的"强制验证"理念，确保准确性
2. **轻量化实现**：采用修改版的简化技术方案，降低复杂度
3. **结构化设计**：保留原版的清晰架构和模块化思路
4. **实用主义**：聚焦核心功能，移除非必要特效

## 用户需求分析

### 目标用户画像
- **财务专员**：处理大量银行流水，对准确性要求极高
- **中小企业主**：管理公司财务，需要简单可靠的工具
- **个人用户**：管理个人收支，追求操作便捷性

### 核心使用场景
1. **首次处理新格式**：上传未知格式文件→强制手动匹配→保存模板
2. **重复处理相同格式**：上传文件→自动加载模板→快速确认
3. **验证调整映射**：对自动识别结果不信任→手动验证调整

### 关键需求优先级
1. **准确性保障**：强制手动验证，确保零误差
2. **操作效率**：简化交互，减少点击次数
3. **学习成本**：界面直观，无需培训即可使用
4. **稳定性**：本地运行，无网络依赖

## 核心功能设计

### 功能架构：三层设计
```
┌─────────────────────────────────────────┐
│           用户界面层 (UI Layer)          │
│  • 字段显示面板                          │
│  • 连线交互区                            │
│  • 预览控制台                            │
│  • 模板管理面板                          │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│          业务逻辑层 (Logic Layer)        │
│  • 字段映射管理器                        │
│  • 模板存储器                            │
│  • 数据验证器                            │
│  • 预览生成器                            │
└─────────────────────────────────────────┘
┌─────────────────────────────────────────┐
│          数据持久层 (Storage Layer)      │
│  • localStorage (主存储)                 │
│  • JSON文件导出/导入 (备份)              │
└─────────────────────────────────────────┘
```

### 1. 表头解析与显示（高效解析）
**目标**：快速准确提取表头，清晰展示
**实现方案**：
- **轻量解析**：复用现有CSVParser/ExcelParser，仅解析表头不加载全数据
- **智能清洗**：自动去除多余空格、特殊字符，统一编码
- **分页显示**：支持大量表头字段的分页/滚动展示
- **搜索筛选**：支持关键词搜索原始字段，快速定位

### 2. 手动字段匹配界面（高效连线）
**目标**：提供最直观、最快速的连线匹配体验
**设计决策**：
- **交互方式**：采用**点击配对**而非拖拽（更稳定、更快速）
- **连线技术**：采用**DOM+绝对定位**而非SVG/Canvas（更轻量、更兼容）
- **视觉反馈**：
  - 未匹配字段：浅灰色背景
  - 已匹配字段：浅绿色背景+对勾图标
  - 建议连线：虚线浅蓝色（可一键采纳）
  - 手动连线：实线深蓝色
- **操作优化**：
  - 双击取消连线
  - 右键菜单提供快捷操作
  - 键盘快捷键支持（Tab导航、Enter确认）

### 3. 映射规则管理（智能复用）
**目标**：一次匹配，多次复用，提升长期效率
**存储策略**：
- **主存储**：localStorage（轻量、无需初始化）
- **备份机制**：JSON文件导出/导入
- **模板结构**：
  ```javascript
  {
    id: "template_icbc_001",
    name: "工商银行标准模板",
    bankName: "工商银行",
    created: "2026-03-21",
    mapping: { transTime: "交易日期", amount: "交易金额", ... },
    headerSignature: ["交易日期", "交易金额", "账户余额"], // 用于自动匹配
    usageCount: 15 // 使用次数统计
  }
  ```

### 4. 预览验证功能（按需触发）
**目标**：提供验证机制，但不影响操作流畅度
**设计平衡**：
- **触发时机**：用户点击"预览"按钮时触发，非实时计算
- **预览范围**：前10-20条记录，快速验证
- **验证反馈**：
  - ✅ 匹配成功：显示绿色对勾，统计匹配记录数
  - ⚠️ 部分匹配：黄色警告，提示缺失字段
  - ❌ 验证失败：红色错误，显示具体问题
- **性能保障**：使用Web Worker处理大数据量预览

### 5. 智能辅助功能（效率倍增）
**目标**：在强制手动基础上提供智能辅助，提升效率
**辅助功能**：
- **建议连线**：基于关键词匹配提供虚线建议，用户可一键采纳
- **模板自动匹配**：上传文件时自动匹配已保存模板，减少手动操作
- **历史记录**：记录用户常用匹配模式，智能推荐
- **批量操作**：支持相似字段批量匹配（如"收入"/"支出"都匹配到"金额"）

## 强制手动流程设计

### 核心流程：无跳过路径
```
1. 用户上传文件
2. 系统解析表头（自动）
3. 强制进入手动匹配界面（无跳过选项）
4. 系统提供建议连线（虚线）
5. 用户手动连线确认（点击配对）
6. 点击"预览"验证效果
7. 可选择"保存为模板"
8. 点击"确认"进入数据处理
```

### 流程特性
- **强制验证**：无"跳过"或"自动完成"选项
- **渐进引导**：新手引导+智能建议降低操作难度
- **快速通道**：模板匹配时可一键确认，减少重复操作
- **容错设计**：支持撤销/重做，避免误操作损失

## 功能特性总结

| 特性维度 | 实现方案 | 优势 |
|---------|---------|------|
| **准确性** | 强制手动验证 | 100%准确，零误差 |
| **效率** | 点击配对+智能建议 | 操作快速，减少点击 |
| **学习成本** | 直观界面+新手引导 | 5分钟内上手 |
| **稳定性** | 纯本地+简化实现 | 无网络依赖，低BUG率 |
| **复用性** | 模板系统+自动匹配 | 一次匹配，多次使用 |
| **兼容性** | DOM技术+基础CSS | 全浏览器兼容 |

## 轻量化技术架构设计

### 系统架构：强制手动流程
```
现有架构优化：
文件上传 → 格式检测 → [强制手动映射] → 数据处理 → 预览/导出
                      ↳ 自动建议（仅参考）
                      ↳ 模板匹配（自动加载）
```

### 核心设计原则
1. **最小依赖**：不新增第三方库，复用现有技术栈
2. **简化实现**：用最简单技术实现核心功能
3. **本地优先**：所有功能本地运行，无网络请求
4. **渐进增强**：基础功能稳定，高级功能可选

### 新增模块设计（轻量版）

#### 1. FieldMappingManager.js（轻量字段映射管理器）
**职责**：核心映射逻辑，无复杂状态管理
**设计思路**：单一职责，专注映射算法
```javascript
class FieldMappingManager {
  constructor() {
    // 固定标准字段（与系统一致）
    this.standardFields = [
      { key: 'transTime', name: '交易时间', required: true },
      { key: 'amount', name: '交易金额', required: true },
      { key: 'type', name: '收支类型', required: false },
      { key: 'opponent', name: '交易对手', required: true },
      { key: 'note', name: '备注', required: false },
      { key: 'balance', name: '账户余额', required: false }
    ];
  }

  // 轻量解析：仅获取表头
  async extractHeaders(file) {
    // 复用现有解析器，仅解析第一行
    const parser = this.getParser(file);
    const result = await parser.parseFile(file, { preview: 1 });
    return result.headers || result.meta?.fields || [];
  }

  // 智能建议：基于关键词匹配
  generateSuggestions(headers) {
    // 简单关键词匹配算法
    // 返回建议映射和置信度
    return {
      suggestions: { transTime: '交易日期', amount: '交易金额' },
      confidence: 0.85,
      matchedFields: ['交易日期', '交易金额']
    };
  }

  // 映射应用：高效数据转换
  applyMapping(data, mapping) {
    // 简单字段重命名，不处理复杂转换
    return data.map(row => {
      const newRow = { _original: { ...row } };
      Object.entries(mapping).forEach(([stdKey, rawKey]) => {
        if (row[rawKey] !== undefined) {
          newRow[stdKey] = row[rawKey];
        }
      });
      return newRow;
    });
  }

  // 映射验证：基础校验
  validateMapping(mapping, headers) {
    const errors = [];
    const usedRawFields = new Set();
    const usedStdFields = new Set();

    // 检查重复映射
    Object.entries(mapping).forEach(([stdKey, rawKey]) => {
      if (usedRawFields.has(rawKey)) {
        errors.push(`原始字段"${rawKey}"被重复映射`);
      }
      if (usedStdFields.has(stdKey)) {
        errors.push(`标准字段"${stdKey}"被重复映射`);
      }
      usedRawFields.add(rawKey);
      usedStdFields.add(stdKey);
    });

    // 检查必填字段
    this.standardFields
      .filter(f => f.required)
      .forEach(f => {
        if (!mapping[f.key]) {
          errors.push(`必填字段"${f.name}"未匹配`);
        }
      });

    return { valid: errors.length === 0, errors };
  }
}
```

#### 2. MappingUI.js（高效映射界面）
**职责**：提供快速直观的连线界面
**技术选择**：DOM + CSS + 少量JavaScript
```javascript
class MappingUI {
  constructor() {
    // 简单状态管理
    this.state = {
      headers: [],
      mapping: {},
      connections: {} // 存储连线DOM元素
    };
  }

  // 初始化界面
  init(containerId, headers, standardFields) {
    this.container = document.getElementById(containerId);
    this.renderLayout(headers, standardFields);
    this.setupClickHandlers();
  }

  // 简单渲染：表格布局
  renderLayout(headers, standardFields) {
    this.container.innerHTML = `
      <div class="mapping-container">
        <!-- 原始字段列 -->
        <div class="source-column">
          <h6>原始表头字段</h6>
          <div class="field-list" id="sourceFields">
            ${headers.map(h => `<div class="field-item" data-field="${h}">${h}</div>`).join('')}
          </div>
        </div>

        <!-- 连线区域（简单定位容器） -->
        <div class="connection-area" id="connectionArea"></div>

        <!-- 标准字段列 -->
        <div class="target-column">
          <h6>标准字段</h6>
          <div class="field-list" id="targetFields">
            ${standardFields.map(f => `<div class="field-item" data-std="${f.key}">${f.name}</div>`).join('')}
          </div>
        </div>

        <!-- 控制按钮 -->
        <div class="control-bar">
          <button class="btn btn-sm btn-outline-secondary" id="btnClear">清空连线</button>
          <button class="btn btn-sm btn-outline-primary" id="btnPreview">预览验证</button>
          <button class="btn btn-sm btn-success" id="btnConfirm">确认映射</button>
        </div>
      </div>
    `;
  }

  // 点击连线：简单高效
  setupClickHandlers() {
    let selectedSource = null;

    // 点击原始字段
    document.querySelectorAll('#sourceFields .field-item').forEach(item => {
      item.addEventListener('click', () => {
        if (selectedSource) {
          selectedSource.classList.remove('selected');
        }
        selectedSource = item;
        item.classList.add('selected');
      });
    });

    // 点击标准字段
    document.querySelectorAll('#targetFields .field-item').forEach(item => {
      item.addEventListener('click', () => {
        if (!selectedSource) return;

        const sourceField = selectedSource.dataset.field;
        const stdField = item.dataset.std;

        // 创建连线
        this.createConnection(selectedSource, item, sourceField, stdField);

        // 更新映射状态
        this.state.mapping[stdField] = sourceField;

        // 重置选择
        selectedSource.classList.remove('selected');
        selectedSource = null;
      });
    });
  }

  // 创建连线：DOM绝对定位
  createConnection(sourceElem, targetElem, sourceField, stdField) {
    const sourceRect = sourceElem.getBoundingClientRect();
    const targetRect = targetElem.getBoundingClientRect();
    const containerRect = this.container.getBoundingClientRect();

    // 计算相对位置
    const x1 = sourceRect.right - containerRect.left;
    const y1 = sourceRect.top + sourceRect.height/2 - containerRect.top;
    const x2 = targetRect.left - containerRect.left;
    const y2 = targetRect.top + targetRect.height/2 - containerRect.top;

    // 创建连线元素（简单div）
    const line = document.createElement('div');
    line.className = 'connection-line';
    line.style.cssText = `
      position: absolute;
      left: ${x1}px;
      top: ${y1}px;
      width: ${x2 - x1}px;
      height: 2px;
      background: #0d6efd;
      transform-origin: 0 0;
      transform: rotate(${Math.atan2(y2 - y1, x2 - x1)}rad);
      z-index: 5;
    `;
    line.dataset.source = sourceField;
    line.dataset.target = stdField;

    // 双击删除
    line.addEventListener('dblclick', () => {
      this.removeConnection(sourceField, stdField);
    });

    document.getElementById('connectionArea').appendChild(line);
    this.state.connections[`${sourceField}_${stdField}`] = line;
  }

  // 移除连线
  removeConnection(sourceField, stdField) {
    const key = `${sourceField}_${stdField}`;
    if (this.state.connections[key]) {
      this.state.connections[key].remove();
      delete this.state.connections[key];
      delete this.state.mapping[stdField];
    }
  }

  // 获取当前映射
  getCurrentMapping() {
    return { ...this.state.mapping };
  }
}
```

#### 3. TemplateManager.js（轻量模板管理器）
**职责**：简单模板存储和检索
**存储方案**：localStorage + JSON备份
```javascript
class TemplateManager {
  constructor() {
    this.storageKey = 'bankParserTemplates';
    this.templates = this.loadAll();
  }

  // 加载所有模板
  loadAll() {
    const data = localStorage.getItem(this.storageKey);
    return data ? JSON.parse(data) : [];
  }

  // 保存模板（极简）
  save(mapping, name, bankName = '') {
    const template = {
      id: `tpl_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name,
      bankName,
      mapping,
      created: new Date().toISOString(),
      headerSignature: Object.values(mapping), // 用于自动匹配
      usageCount: 0
    };

    this.templates.push(template);
    this.persist();
    return template.id;
  }

  // 查找匹配模板（简单全匹配）
  findMatchingTemplate(headers) {
    return this.templates.find(template => {
      const templateHeaders = Object.values(template.mapping);
      return templateHeaders.every(h => headers.includes(h));
    });
  }

  // 增加使用计数
  incrementUsage(templateId) {
    const template = this.templates.find(t => t.id === templateId);
    if (template) {
      template.usageCount = (template.usageCount || 0) + 1;
      template.lastUsed = new Date().toISOString();
      this.persist();
    }
  }

  // 持久化到localStorage
  persist() {
    localStorage.setItem(this.storageKey, JSON.stringify(this.templates));
  }

  // 导出模板
  exportTemplate(templateId) {
    const template = this.templates.find(t => t.id === templateId);
    if (!template) return null;

    const dataStr = JSON.stringify(template, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    return URL.createObjectURL(blob);
  }

  // 导入模板
  importTemplate(jsonData) {
    try {
      const template = JSON.parse(jsonData);
      template.id = `tpl_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      template.created = new Date().toISOString();
      template.usageCount = 0;

      this.templates.push(template);
      this.persist();
      return template.id;
    } catch (error) {
      console.error('模板导入失败:', error);
      return null;
    }
  }
}
```

### 集成方案：最小化改造

#### 1. 主应用集成（app.js）
```javascript
// 新增全局实例
const fieldMappingManager = new FieldMappingManager();
const templateManager = new TemplateManager();
let mappingUI = null;

// 修改parseFile函数
async function parseFile(fileInfo) {
  // 现有解析逻辑...
  const parseResult = await parser.parseFile(file);

  // 强制进入手动映射
  const mappingResult = await forceManualMapping(fileInfo, parseResult);

  // 应用映射
  parseResult.data = fieldMappingManager.applyMapping(
    parseResult.data,
    mappingResult.mapping
  );

  return parseResult;
}

// 强制手动映射函数
async function forceManualMapping(fileInfo, parseResult) {
  // 1. 解析表头
  const headers = await fieldMappingManager.extractHeaders(fileInfo.file);

  // 2. 尝试匹配模板
  const matchedTemplate = templateManager.findMatchingTemplate(headers);

  // 3. 显示映射界面（强制）
  return new Promise((resolve) => {
    showMappingModal(headers, matchedTemplate?.mapping, (mapping) => {
      // 4. 保存使用记录
      if (matchedTemplate) {
        templateManager.incrementUsage(matchedTemplate.id);
      }

      // 5. 返回映射结果
      resolve({
        mapping,
        templateId: matchedTemplate?.id,
        isNewTemplate: !matchedTemplate
      });
    });
  });
}
```

#### 2. 界面集成（index.html）
```html
<!-- 强制映射模态框 -->
<div class="modal fade" id="forceMappingModal" data-bs-backdrop="static" data-bs-keyboard="false">
  <div class="modal-dialog modal-lg">
    <div class="modal-content">
      <div class="modal-header bg-light">
        <h5 class="modal-title">📋 字段映射配置（强制验证）</h5>
        <div class="text-muted small">请手动匹配字段，确保准确性</div>
      </div>
      <div class="modal-body p-0">
        <!-- 映射容器 -->
        <div id="mappingContainer" style="min-height: 400px;"></div>

        <!-- 模板提示 -->
        <div class="alert alert-info m-3" id="templateAlert" style="display: none;">
          检测到匹配模板，已自动加载。请确认或修改。
        </div>

        <!-- 预览区域 -->
        <div class="border-top p-3" id="previewSection" style="display: none;">
          <h6>预览验证</h6>
          <div class="table-responsive">
            <table class="table table-sm" id="previewTable"></table>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-sm btn-outline-secondary" id="btnSaveTemplate">
          💾 保存为模板
        </button>
        <button class="btn btn-sm btn-primary" id="btnPreviewData">
          👁️ 预览验证
        </button>
        <button class="btn btn-sm btn-success" id="btnConfirmMapping">
          ✅ 确认并继续
        </button>
      </div>
    </div>
  </div>
</div>
```

### 轻量数据流设计

#### 状态管理：极简化
```javascript
// 最小化状态扩展
const AppState = {
  // 现有状态（不变）
  files: [],
  parsedData: [],

  // 新增：极简映射状态
  currentMapping: {
    fileId: null,           // 当前文件ID
    headers: [],            // 原始表头
    mapping: {},            // 当前映射关系（标准字段→原始字段）
    templateId: null,       // 使用的模板ID（如有）
    isValid: false          // 映射是否有效
  },

  // 模板状态（与TemplateManager同步）
  userTemplates: []         // 仅用于UI显示，实际数据在localStorage
};

// 映射数据结构（极简版）
const mappingSchema = {
  // 核心映射关系
  transTime: '交易日期',     // 标准字段key → 原始字段名称
  amount: '交易金额',
  opponent: '对方户名',
  note: '摘要',
  balance: '账户余额',

  // 元数据（可选）
  _meta: {
    created: '2026-03-21',
    file: 'bank_statement.csv'
  }
};

// 模板存储结构（localStorage）
const templateSchema = {
  id: 'tpl_icbc_001',              // 唯一ID
  name: '工商银行标准模板',         // 用户命名
  bankName: '工商银行',            // 银行名称（可选）
  mapping: { /* 映射关系 */ },     // 核心映射数据
  headerSignature: ['交易日期', '交易金额', '账户余额'], // 用于自动匹配
  created: '2026-03-21',           // 创建时间
  usageCount: 5,                   // 使用次数
  lastUsed: '2026-03-21'           // 最后使用时间
};
```

#### 数据流：强制手动验证
```
1. 文件上传成功
   ↓
2. 解析表头（轻量解析，仅第一行）
   ↓
3. 强制显示映射界面（无跳过选项）
   ↓
4. 自动检查模板匹配
   ├─ 匹配成功：自动加载模板映射
   └─ 无匹配：显示空白连线界面
   ↓
5. 用户手动连线（点击配对）
   ↓
6. 实时验证（基础校验）
   ↓
7. 用户点击"预览"验证数据
   ↓
8. 用户确认映射
   ↓
9. 应用映射到完整数据
   ↓
10. 可选保存为模板
```

#### 关键数据节点
```javascript
// 解析节点
const parseNode = {
  headers: ['交易日期', '交易金额', '对方户名', '摘要', '账户余额'],
  sampleData: [
    ['2024-01-01', '1000.00', '张三', '工资', '5000.00'],
    ['2024-01-02', '-200.00', '李四', '消费', '4800.00']
  ],
  fileInfo: {
    name: 'bank_statement.csv',
    size: '15KB',
    type: 'text/csv'
  }
};

// 映射节点
const mappingNode = {
  sourceHeaders: ['交易日期', '交易金额', '对方户名', '摘要', '账户余额'],
  standardFields: ['transTime', 'amount', 'opponent', 'note', 'balance'],
  mapping: {
    transTime: '交易日期',
    amount: '交易金额',
    opponent: '对方户名',
    note: '摘要',
    balance: '账户余额'
  },
  validation: {
    requiredMatched: true,     // 必填字段已匹配
    noDuplicates: true,        // 无重复映射
    dataTypeValid: true        // 数据类型验证通过
  }
};

// 预览节点
const previewNode = {
  originalRow: ['2024-01-01', '1000.00', '张三', '工资', '5000.00'],
  mappedRow: {
    transTime: '2024-01-01',
    amount: 1000.00,
    opponent: '张三',
    note: '工资',
    balance: 5000.00
  },
  validation: {
    dateValid: true,
    amountValid: true,
    formatValid: true
  }
};
```

## 高效实施计划（总工期：10天）

### 阶段一：核心基础功能（3天）
**目标**：实现强制手动映射的核心逻辑

#### 1.1 创建轻量字段映射管理器（Day 1）
**文件**：`C:\Users\guoming\Desktop\bank tool\src\lib\FieldMappingManager.js`
**核心任务**：
- 实现`extractHeaders()`：轻量表头解析
- 实现`generateSuggestions()`：关键词匹配建议
- 实现`applyMapping()`：简单字段重命名
- 实现`validateMapping()`：基础校验逻辑

**验收标准**：
- ✅ 能准确解析CSV/Excel表头
- ✅ 能生成合理的映射建议
- ✅ 能正确应用映射到测试数据
- ✅ 能检测重复映射和必填字段缺失

#### 1.2 扩展现有模块（Day 2）
**修改DataProcessor.js**：
```javascript
// 新增方法
applyCustomMapping(data, mapping) {
  // 应用自定义映射，优先级最高
  return data.map(row => {
    const newRow = { ...row };
    Object.entries(mapping).forEach(([stdKey, rawKey]) => {
      if (row[rawKey] !== undefined) {
        newRow[stdKey] = row[rawKey];
        newRow._standardFields = newRow._standardFields || {};
        newRow._standardFields[stdKey] = rawKey;
      }
    });
    return newRow;
  });
}
```

**修改FormatDetector.js**：
- 添加`matchUserTemplate()`：优先匹配用户模板
- 修改检测流程：用户模板 > 系统模板 > 自动检测

#### 1.3 主流程集成（Day 3）
**修改app.js**：
```javascript
// 新增强制映射流程
async function forceManualMapping(fileInfo, parseResult) {
  const headers = await fieldMappingManager.extractHeaders(fileInfo.file);
  const template = templateManager.findMatchingTemplate(headers);

  // 强制显示映射界面
  return await showMappingModal(headers, template?.mapping);
}
```

**集成点**：
1. 修改`parseFile()`函数，调用强制映射
2. 添加映射结果处理逻辑
3. 确保无跳过路径

### 阶段二：高效用户界面（3天）
**目标**：实现直观快速的连线界面

#### 2.1 创建映射界面组件（Day 4）
**文件**：`C:\Users\guoming\Desktop\bank tool\src\lib\MappingUI.js`
**核心任务**：
- 实现三列式布局渲染
- 实现点击连线交互逻辑
- 实现连线视觉反馈
- 实现基础控制功能

**技术要点**：
- 使用DOM绝对定位实现连线
- 采用事件委托处理点击交互
- 添加简单的动画效果

#### 2.2 界面集成和样式（Day 5）
**修改index.html**：
```html
<!-- 强制映射模态框 -->
<div class="modal fade" id="forceMappingModal" data-bs-backdrop="static">
  <!-- 三列式布局 -->
  <div class="mapping-container">
    <div class="source-column">原始字段</div>
    <div class="connection-area"></div>
    <div class="target-column">标准字段</div>
  </div>
</div>
```

**新增CSS样式**（style.css）：
```css
/* 连线界面基础样式 */
.mapping-container { display: flex; height: 500px; }
.source-column, .target-column { width: 45%; overflow-y: auto; }
.connection-area { width: 10%; position: relative; }

/* 字段项样式 */
.field-item {
  padding: 8px 12px; margin: 4px;
  border: 1px solid #dee2e6; border-radius: 4px;
  cursor: pointer; transition: all 0.2s;
}
.field-item:hover { background: #f8f9fa; }
.field-item.selected { border-color: #0d6efd; background: #e7f1ff; }
.field-item.mapped { background: #d1e7dd; border-color: #198754; }

/* 连线样式 */
.connection-line {
  position: absolute; height: 2px; background: #0d6efd;
  transform-origin: 0 0; pointer-events: auto;
}
.connection-line.suggested {
  background: #6ea8fe; border-style: dashed; opacity: 0.6;
}
```

#### 2.3 交互优化和预览（Day 6）
**功能完善**：
- 添加双击取消连线功能
- 实现"清空连线"一键重置
- 添加键盘快捷键支持（Tab导航）
- 实现预览验证功能

**预览功能**：
- 点击"预览"按钮触发计算
- 显示前10条数据验证结果
- 提供验证统计信息

### 阶段三：模板管理系统（2天）
**目标**：实现轻量模板存储和复用

#### 3.1 创建模板管理器（Day 7）
**文件**：`C:\Users\guoming\Desktop\bank tool\src\lib\TemplateManager.js`
**核心功能**：
- `save()`：保存模板到localStorage
- `findMatchingTemplate()`：自动匹配模板
- `exportTemplate()`：导出为JSON文件
- `importTemplate()`：从JSON导入

**存储设计**：
- 最大50个模板限制
- 自动清理最久未使用模板
- 模板相似度检测，避免重复

#### 3.2 模板界面集成（Day 8）
**UI组件**：
- 模板保存对话框
- 模板列表侧边栏
- 模板导入/导出按钮
- 模板使用统计显示

**交互流程**：
1. 匹配成功时提示"保存为模板"
2. 提供模板管理入口
3. 支持模板的编辑和删除

### 阶段四：测试和优化（2天）
**目标**：确保功能稳定和用户体验

#### 4.1 功能测试（Day 9上午）
**测试用例**：
1. **基础连线功能**
   - 点击配对正常生成连线
   - 双击取消连线正常
   - 清空连线按钮正常

2. **模板管理功能**
   - 模板保存和加载正常
   - 模板自动匹配正常
   - 导入导出功能正常

3. **数据验证功能**
   - 预览验证显示正确
   - 错误检测准确
   - 必填字段校验正常

4. **兼容性测试**
   - 不同浏览器（Chrome、Edge、Firefox）
   - 不同文件格式（CSV、Excel）
   - 不同数据规模（小、中、大）

#### 4.2 性能优化（Day 9下午）
**优化重点**：
1. **连线性能**：优化DOM操作，减少重绘
2. **预览性能**：添加缓存机制，避免重复计算
3. **内存使用**：及时清理无用引用
4. **响应速度**：确保操作响应时间<100ms

**技术措施**：
- 使用`requestAnimationFrame`优化动画
- 添加防抖处理频繁操作
- 实现虚拟滚动支持大量字段

#### 4.3 用户体验优化（Day 10）
**优化内容**：
1. **界面微调**
   - 优化字段显示顺序
   - 调整连线视觉效果
   - 改进错误提示信息

2. **交互优化**
   - 添加操作指引提示
   - 优化键盘导航体验
   - 添加操作成功反馈

3. **错误处理**
   - 友好的错误提示
   - 自动恢复机制
   - 操作撤销功能

**最终验收**：
- ✅ 强制手动映射流程完整
- ✅ 连线交互流畅无卡顿
- ✅ 模板系统工作正常
- ✅ 兼容主流浏览器
- ✅ 性能满足使用需求

## 总结

本PRD基于原版架构，结合修改版的简化理念，设计了一个**轻量化、强制手动、高效直观**的字段匹配功能。方案特点：

1. **准确性优先**：强制手动验证，确保100%准确
2. **轻量实现**：零新增依赖，纯标准技术实现
3. **高效操作**：点击连线+智能建议，提升匹配效率
4. **智能复用**：模板系统减少重复劳动
5. **部署简单**：无缝集成现有系统，无复杂配置

**核心价值**：在保持部署轻量化的同时，通过强制手动验证解决财务数据准确性问题，通过智能辅助提升操作效率，实现准确性、效率性和易用性的最佳平衡。