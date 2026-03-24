// 高效映射界面组件
// 提供快速直观的点击连线界面

class MappingUI {
    constructor(containerId, options = {}) {
        this.container = document.getElementById(containerId);
        if (!this.container) {
            throw new Error(`容器元素未找到: #${containerId}`);
        }

        // 默认配置
        this.config = {
            showSuggestions: true,
            enableDoubleClickRemove: true,
            enableKeyboardNav: true,
            lineColor: '#0d6efd',
            suggestionColor: '#6ea8fe',
            selectedColor: '#e7f1ff',
            mappedColor: '#d1e7dd',
            lineWidth: 2,
            animationDuration: 200,
            ...options
        };

        // 状态管理
        this.state = {
            headers: [],
            standardFields: [], // 用于映射的全部字段（包含辅助字段如time/amountIn等）
            outputFields: [], // 用于预览和导出的输出字段
            mapping: {},
            suggestions: {},
            connections: new Map(), // Map<connectionKey, lineElement>
            selectedSource: null,
            selectedTarget: null,
            isInitialized: false,
            fileName: ''
        };

        // 预设模板管理器
        this.presetManager = new PresetTemplateManager();

        // 模板管理器（用于自动检测和预设模板应用）
        this.templateManager = new TemplateManager();

        // 智能字段匹配器
        if (typeof SmartFieldMatcher !== 'undefined') {
            this.smartMatcher = new SmartFieldMatcher({
                enableFuzzy: true,
                enableSynonyms: true,
                minConfidence: 0.3
            });
        }

        // DOM元素引用
        this.elements = {
            sourceColumn: null,
            targetColumn: null,
            connectionArea: null,
            sourceFieldsList: null,
            targetFieldsList: null,
            controlBar: null,
            previewSection: null
        };

        // 事件处理函数绑定
        this.handleSourceClick = this.handleSourceClick.bind(this);
        this.handleTargetClick = this.handleTargetClick.bind(this);
        this.handleDoubleClick = this.handleDoubleClick.bind(this);
        this.handleKeyDown = this.handleKeyDown.bind(this);
    }

    // 初始化映射界面
    init(headers, standardFields, initialMapping = {}, suggestions = {}, outputFields = null, fileName = '') {
        console.log('🎨 MappingUI初始化:', { headers, standardFields, initialMapping, outputFields, fileName });

        if (!headers || !Array.isArray(headers) || headers.length === 0) {
            throw new Error('表头数据不能为空');
        }

        if (!standardFields || !Array.isArray(standardFields) || standardFields.length === 0) {
            throw new Error('标准字段数据不能为空');
        }

        this.state.headers = [...headers];
        this.state.standardFields = [...standardFields];
        this.state.fileName = fileName;
        this.state.mapping = { ...initialMapping };
        this.state.suggestions = { ...suggestions };

        // 设置输出字段（用于预览和导出），如果未提供则使用默认配置
        this.state.outputFields = outputFields || this.getDefaultOutputFields();

        // 清空容器
        this.container.innerHTML = '';

        // 渲染布局
        this.renderLayout();

        // 设置事件监听器
        this.setupEventListeners();

        // 应用初始映射
        this.applyInitialMapping();

        // 添加键盘导航支持
        if (this.config.enableKeyboardNav) {
            this.setupKeyboardNavigation();
        }

        this.state.isInitialized = true;
        console.log('✅ MappingUI初始化完成');
    }

    // 获取默认输出字段配置（与主页面和Excel导出一致）
    getDefaultOutputFields() {
        return [
            { key: 'date', name: '交易时间', width: 20, type: 'date' },
            { key: 'cardNumber', name: '交易卡号', width: 20, type: 'string' },
            { key: 'accountNumber', name: '交易账号', width: 20, type: 'string' },
            { key: 'amount', name: '交易金额', width: 15, type: 'amount' },
            { key: 'balance', name: '账户余额', width: 15, type: 'balance' },
            { key: 'counterparty', name: '对手户名', width: 20, type: 'string' },
            { key: 'counterpartyAccount', name: '对手账号', width: 20, type: 'string' },
            { key: 'counterpartyBank', name: '对手开户银行', width: 20, type: 'string' },
            { key: 'counterpartyIdCard', name: '对手身份证号', width: 20, type: 'string' },
            { key: 'counterpartyCardNumber', name: '对手银行卡号', width: 20, type: 'string' },
            { key: 'description', name: '交易描述', width: 30, type: 'string' },
            { key: 'type', name: '交易类型', width: 15, type: 'string' },
            { key: 'incomeExpenseType', name: '收支类型', width: 15, type: 'string' },
            { key: 'location', name: '交易地点', width: 20, type: 'string' }
        ];
    }

    // 渲染布局
    renderLayout() {
        const layoutHTML = `
            <div class="mapping-container">
                <!-- 原始字段列 -->
                <div class="source-column">
                    <div class="column-header">
                        <h6>📄 原始表头字段</h6>
                        <small class="text-muted">${this.state.fileName ? `<span class="badge bg-secondary">${this.state.fileName}</span> ` : ''}${this.state.headers.length}个字段</small>
                    </div>
                    <div class="field-list" id="sourceFieldsList">
                        ${this.state.headers.map((header, index) => `
                            <div class="field-item source-field"
                                 data-field="${header}"
                                 data-index="${index}"
                                 title="${header}"
                                 tabindex="${1000 + index}">
                                <span class="field-name">${this.truncateText(header, 20)}</span>
                                <span class="field-badge" id="sourceBadge_${index}"></span>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <!-- 连线区域 -->
                <div class="connection-area" id="connectionArea">
                    <div class="connection-hint">
                        <small class="text-muted">点击左侧字段，然后点击右侧字段进行连线</small>
                    </div>
                </div>

                <!-- 标准字段列 -->
                <div class="target-column">
                    <div class="column-header">
                        <h6>🎯 标准字段</h6>
                        <small class="text-muted">${this.state.standardFields.length}个字段</small>
                    </div>
                    <div class="field-list" id="targetFieldsList">
                        ${this.state.standardFields.map((field, index) => {
                            const isRequired = field.required || false;
                            const requiredBadge = isRequired ? '<span class="badge bg-danger ms-1">必填</span>' : '';
                            return `
                                <div class="field-item target-field"
                                     data-std="${field.key}"
                                     data-index="${index}"
                                     data-required="${isRequired}"
                                     title="${field.name}${field.description ? ': ' + field.description : ''}"
                                     tabindex="${2000 + index}">
                                    <span class="field-name">${field.name}</span>
                                    ${requiredBadge}
                                    <span class="field-badge" id="targetBadge_${index}"></span>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            </div>

            <!-- 自动检测提示 -->
            <div id="autoDetectAlert" class="alert alert-info alert-dismissible fade show mb-2" style="display: none;" role="alert">
                <span id="autoDetectMessage"></span>
                <button type="button" class="btn btn-sm btn-primary ms-2" id="btnApplyDetected">应用</button>
                <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
            </div>

            <!-- 预设模板栏 -->
            <div class="preset-templates-bar mb-2">
                <div class="d-flex align-items-center gap-2">
                    <small class="text-muted">快速应用模板:</small>
                    <button type="button" class="btn btn-sm btn-outline-success preset-btn" data-preset="preset_tencent" title="适用于财付通、微信支付交易记录">
                        <i class="bi bi-wechat"></i> 腾讯
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-primary preset-btn" data-preset="preset_alipay" title="适用于支付宝交易记录">
                        <i class="bi bi-wallet-fill"></i> 支付宝
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-secondary preset-btn" data-preset="preset_bank" title="适用于银行标准流水">
                        <i class="bi bi-bank"></i> 银行
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-info" id="btnAutoDetect" title="自动检测并应用最佳匹配模板">
                        <i class="bi bi-magic"></i> 自动检测
                    </button>
                </div>
            </div>

            <!-- 控制栏 -->
            <div class="mapping-controls">
                <div class="btn-group" role="group">
                    <button type="button" class="btn btn-sm btn-outline-secondary" id="btnClearAll">
                        <i class="bi bi-trash"></i> 清空连线
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-primary" id="btnApplySuggestions">
                        <i class="bi bi-magic"></i> 自动匹配
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-info" id="btnValidate">
                        <i class="bi bi-check-circle"></i> 验证映射
                    </button>
                </div>
                <div class="mapping-stats">
                    <small>
                        已匹配: <span id="mappedCount">0</span>/<span id="totalFields">${this.state.standardFields.length}</span>
                        | 必填: <span id="requiredMapped">0</span>/<span id="totalRequired">${this.state.standardFields.filter(f => f.required).length}</span>
                    </small>
                </div>
            </div>

            <!-- 验证结果区域 -->
            <div class="validation-result mt-3" id="validationResult" style="display: none;">
                <div class="alert" id="validationAlert">
                    <!-- 验证信息动态显示 -->
                </div>
            </div>

            <!-- 预览区域（可选） -->
            <div class="preview-section mt-3" id="previewSection" style="display: none;">
                <h6>👁️ 数据预览</h6>
                <div class="table-responsive">
                    <table class="table table-sm table-bordered" id="previewTable">
                        <thead>
                            <tr>
                                <th>#</th>
                                ${this.state.outputFields.map(f => `<th>${f.name}</th>`).join('')}
                            </tr>
                        </thead>
                        <tbody>
                            <!-- 预览数据动态生成 -->
                        </tbody>
                    </table>
                </div>
            </div>
        `;

        this.container.innerHTML = layoutHTML;

        // 缓存DOM元素引用
        this.elements.sourceColumn = this.container.querySelector('.source-column');
        this.elements.targetColumn = this.container.querySelector('.target-column');
        this.elements.connectionArea = this.container.querySelector('#connectionArea');
        this.elements.sourceFieldsList = this.container.querySelector('#sourceFieldsList');
        this.elements.targetFieldsList = this.container.querySelector('#targetFieldsList');
        // 获取滚动容器（父元素）
        this.elements.sourceColumn = this.container.querySelector('.source-column');
        this.elements.targetColumn = this.container.querySelector('.target-column');
        this.elements.controlBar = this.container.querySelector('.mapping-controls');
        this.elements.previewSection = this.container.querySelector('#previewSection');

        // 更新统计信息
        this.updateStats();
    }

    // 设置事件监听器
    setupEventListeners() {
        // 原始字段点击事件
        this.elements.sourceFieldsList.addEventListener('click', this.handleSourceClick);

        // 标准字段点击事件
        this.elements.targetFieldsList.addEventListener('click', this.handleTargetClick);

        // 双击事件（用于移除连线）
        if (this.config.enableDoubleClickRemove) {
            this.container.addEventListener('dblclick', this.handleDoubleClick);
        }

        // 控制按钮事件
        const clearBtn = this.container.querySelector('#btnClearAll');
        const suggestBtn = this.container.querySelector('#btnApplySuggestions');
        const validateBtn = this.container.querySelector('#btnValidate');

        if (clearBtn) {
            clearBtn.addEventListener('click', () => this.clearAllConnections());
        }

        if (suggestBtn) {
            suggestBtn.addEventListener('click', () => this.applyAllSuggestions());
        }

        if (validateBtn) {
            validateBtn.addEventListener('click', () => this.validateAndShowResult());
        }

        // 预设模板按钮事件
        const presetBtns = this.container.querySelectorAll('.preset-btn');
        presetBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const presetId = e.currentTarget.dataset.preset;
                this.applyPresetTemplate(presetId);
            });
        });

        // 自动检测按钮事件
        const autoDetectBtn = this.container.querySelector('#btnAutoDetect');
        const applyDetectedBtn = this.container.querySelector('#btnApplyDetected');

        if (autoDetectBtn) {
            autoDetectBtn.addEventListener('click', () => {
                const recommendation = this.detectAndRecommendTemplate(this.state.headers);

                if (recommendation.type !== 'none') {
                    const alertDiv = this.container.querySelector('#autoDetectAlert');
                    const messageSpan = this.container.querySelector('#autoDetectMessage');

                    if (alertDiv && messageSpan) {
                        messageSpan.textContent = recommendation.message;
                        alertDiv.style.display = 'block';
                        alertDiv.className = `alert alert-${recommendation.type === 'preset' ? 'success' : recommendation.type === 'user' ? 'info' : 'warning'} alert-dismissible fade show mb-2`;

                        // 存储推荐结果供应用按钮使用
                        this._lastRecommendation = recommendation;
                    }
                } else {
                    this.showNotification(recommendation.message, 'info');
                }
            });
        }

        if (applyDetectedBtn) {
            applyDetectedBtn.addEventListener('click', () => {
                if (this._lastRecommendation) {
                    this.applyRecommendation(this._lastRecommendation);
                    // 隐藏提示
                    const alertDiv = this.container.querySelector('#autoDetectAlert');
                    if (alertDiv) alertDiv.style.display = 'none';
                }
            });
        }

        // 点击连线区域空白处取消选中
        if (this.elements.connectionArea) {
            this.elements.connectionArea.addEventListener('click', (e) => {
                // 如果点击的是连线区域本身（而不是连线），取消选中
                if (e.target === this.elements.connectionArea) {
                    this.deselectConnection();
                }
            });
        }

        // 点击源字段或目标字段列表时取消选中连线
        this.elements.sourceFieldsList?.addEventListener('click', () => {
            this.deselectConnection();
        });
        this.elements.targetFieldsList?.addEventListener('click', () => {
            this.deselectConnection();
        });

        // 字段悬停效果
        this.setupHoverEffects();

        // 监听左右两侧列表的滚动事件，更新连线位置
        this.setupScrollListeners();
    }

    // 设置滚动监听（用于更新连线位置）
    setupScrollListeners() {
        console.log('🔧 MappingUI: 设置滚动监听器');
        console.log('  - sourceColumn:', this.elements.sourceColumn);
        console.log('  - targetColumn:', this.elements.targetColumn);

        const updateLines = (e) => {
            console.log('🔄 滚动事件触发:', e?.target?.className || 'window');
            requestAnimationFrame(() => {
                this.updateAllConnections();
            });
        };

        // 监听左侧原始字段列滚动（.source-column 是真正的滚动容器）
        if (this.elements.sourceColumn) {
            this.elements.sourceColumn.addEventListener('scroll', updateLines);
            console.log('✅ 已添加 sourceColumn 滚动监听');
        } else {
            console.warn('⚠️ sourceColumn 未找到，无法添加滚动监听');
        }

        // 监听右侧标准字段列滚动（.target-column 是真正的滚动容器）
        if (this.elements.targetColumn) {
            this.elements.targetColumn.addEventListener('scroll', updateLines);
            console.log('✅ 已添加 targetColumn 滚动监听');
        } else {
            console.warn('⚠️ targetColumn 未找到，无法添加滚动监听');
        }

        // 监听模态框滚动（如果整个模态框可滚动）
        const modalBody = this.container.closest('.modal-body');
        if (modalBody) {
            modalBody.addEventListener('scroll', updateLines);
            console.log('✅ 已添加 modalBody 滚动监听');
        }

        // 监听窗口resize
        window.addEventListener('resize', updateLines);
        console.log('✅ 已添加 window resize 监听');

        // 保存更新函数引用，以便调试
        this._updateLinesFunc = updateLines;
    }

    // 设置键盘导航
    setupKeyboardNavigation() {
        document.addEventListener('keydown', this.handleKeyDown);

        // 为字段添加键盘焦点支持
        const sourceFields = this.container.querySelectorAll('.source-field');
        const targetFields = this.container.querySelectorAll('.target-field');

        sourceFields.forEach(field => {
            field.addEventListener('focus', () => {
                field.classList.add('keyboard-focus');
            });
            field.addEventListener('blur', () => {
                field.classList.remove('keyboard-focus');
            });
        });

        targetFields.forEach(field => {
            field.addEventListener('focus', () => {
                field.classList.add('keyboard-focus');
            });
            field.addEventListener('blur', () => {
                field.classList.remove('keyboard-focus');
            });
        });
    }

    // 键盘事件处理
    handleKeyDown(event) {
        if (!this.config.enableKeyboardNav) return;

        switch (event.key) {
            case 'Tab':
                // Tab导航由浏览器默认处理
                break;
            case 'Enter':
                this.handleEnterKey(event);
                break;
            case 'Escape':
                this.clearSelection();
                break;
            case 'Delete':
            case 'Backspace':
                this.handleDeleteKey(event);
                break;
            case 'a':
            case 'A':
                if (event.ctrlKey) {
                    event.preventDefault();
                    this.applyAllSuggestions();
                }
                break;
            case 'c':
            case 'C':
                if (event.ctrlKey) {
                    event.preventDefault();
                    this.clearAllConnections();
                }
                break;
        }
    }

    // Enter键处理
    handleEnterKey(event) {
        const activeElement = document.activeElement;
        if (!activeElement || !activeElement.classList.contains('field-item')) return;

        if (activeElement.classList.contains('source-field')) {
            // 选择原始字段
            this.selectSourceField(activeElement.dataset.field);
        } else if (activeElement.classList.contains('target-field')) {
            // 选择标准字段
            if (this.state.selectedSource) {
                this.createConnection(this.state.selectedSource, activeElement.dataset.std);
            }
        }
    }

    // Delete键处理
    handleDeleteKey(event) {
        // 优先删除选中的连线
        if (this.state.selectedConnection) {
            const { source, target } = this.state.selectedConnection;
            this.removeConnection(source, target);
            this.state.selectedConnection = null;
            return;
        }

        const activeElement = document.activeElement;
        if (!activeElement) return;

        if (activeElement.classList.contains('field-item')) {
            // 移除与该字段相关的所有连线
            if (activeElement.classList.contains('source-field')) {
                const field = activeElement.dataset.field;
                this.removeConnectionsBySource(field);
            } else if (activeElement.classList.contains('target-field')) {
                const stdField = activeElement.dataset.std;
                this.removeConnectionsByTarget(stdField);
            }
        }
    }

    // 原始字段点击处理
    handleSourceClick(event) {
        const fieldItem = event.target.closest('.source-field');
        if (!fieldItem) return;

        const field = fieldItem.dataset.field;
        this.selectSourceField(field);
    }

    // 标准字段点击处理
    handleTargetClick(event) {
        const fieldItem = event.target.closest('.target-field');
        if (!fieldItem) return;

        const stdField = fieldItem.dataset.std;

        // 如果有选中的原始字段，创建连线
        if (this.state.selectedSource) {
            this.createConnection(this.state.selectedSource, stdField);
        }
    }

    // 双击事件处理（移除连线）
    handleDoubleClick(event) {
        const lineElement = event.target.closest('.connection-line');
        if (lineElement) {
            const sourceField = lineElement.dataset.source;
            const targetField = lineElement.dataset.target;
            this.removeConnection(sourceField, targetField);
        }
    }

    // 选择原始字段
    selectSourceField(field) {
        // 清除之前的选择
        this.clearSelection();

        // 设置新选择
        this.state.selectedSource = field;

        // 高亮显示选中的字段
        const sourceFieldElement = this.container.querySelector(`.source-field[data-field="${field}"]`);
        if (sourceFieldElement) {
            sourceFieldElement.classList.add('selected');
        }

        // 高亮可连接的标准字段
        this.highlightConnectableTargets();
    }

    // 清除选择
    clearSelection() {
        // 清除原始字段选择
        if (this.state.selectedSource) {
            const prevSelected = this.container.querySelector(`.source-field[data-field="${this.state.selectedSource}"]`);
            if (prevSelected) {
                prevSelected.classList.remove('selected');
            }
            this.state.selectedSource = null;
        }

        // 清除目标字段高亮
        this.clearTargetHighlights();
    }

    // 高亮可连接的标准字段
    highlightConnectableTargets() {
        if (!this.state.selectedSource) return;

        const targetFields = this.container.querySelectorAll('.target-field');
        targetFields.forEach(field => {
            const stdField = field.dataset.std;

            // 如果该标准字段已被映射，显示为已占用
            if (this.state.mapping[stdField]) {
                field.classList.add('occupied');
            } else {
                field.classList.add('connectable');
            }
        });
    }

    // 清除目标字段高亮
    clearTargetHighlights() {
        const targetFields = this.container.querySelectorAll('.target-field');
        targetFields.forEach(field => {
            field.classList.remove('connectable', 'occupied');
        });
    }

    // 创建连线
    createConnection(sourceField, stdField) {
        console.log(`🔗 创建连线: ${sourceField} → ${stdField}`);

        // 检查是否已存在映射
        if (this.state.mapping[stdField]) {
            console.log(`⚠️ 标准字段 ${stdField} 已映射到 ${this.state.mapping[stdField]}`);
            this.showNotification(`标准字段"${stdField}"已映射，请先移除原有连线`, 'warning');
            return;
        }

        // 检查原始字段是否已被映射到其他标准字段
        const existingStdField = Object.keys(this.state.mapping).find(key =>
            this.state.mapping[key] === sourceField
        );
        if (existingStdField) {
            console.log(`⚠️ 原始字段 ${sourceField} 已映射到 ${existingStdField}`);
            this.showNotification(`原始字段"${sourceField}"已使用，请先移除原有连线`, 'warning');
            return;
        }

        // 更新映射状态
        this.state.mapping[stdField] = sourceField;

        // 创建连线视觉元素
        this.drawConnectionLine(sourceField, stdField);

        // 更新字段状态显示
        this.updateFieldStatus(sourceField, stdField);

        // 清除选择状态
        this.clearSelection();

        // 更新统计信息
        this.updateStats();

        // 触发映射变更事件
        this.triggerMappingChange();

        console.log(`✅ 连线创建成功: ${sourceField} → ${stdField}`);
    }

    // 绘制连线
    drawConnectionLine(sourceField, stdField) {
        const sourceElement = this.container.querySelector(`.source-field[data-field="${sourceField}"]`);
        const targetElement = this.container.querySelector(`.target-field[data-std="${stdField}"]`);

        if (!sourceElement || !targetElement) {
            console.error('❌ 无法找到字段元素:', { sourceField, stdField });
            return;
        }

        // 计算连线位置
        const { x1, y1, length, angle } = this.calculateConnectionPosition(sourceElement, targetElement);

        // 检查是否是建议连线
        const isSuggestion = this.state.suggestions[stdField] === sourceField;

        // 创建连线元素
        const line = document.createElement('div');
        line.className = 'connection-line';
        line.dataset.source = sourceField;
        line.dataset.target = stdField;

        if (isSuggestion) {
            line.classList.add('suggested');
        }

        // 设置连线样式
        line.style.cssText = `
            position: absolute;
            left: ${x1}px;
            top: ${y1}px;
            width: ${length}px;
            height: ${this.config.lineWidth}px;
            background: ${isSuggestion ? this.config.suggestionColor : this.config.lineColor};
            transform-origin: 0 0;
            transform: rotate(${angle}deg);
            z-index: 5;
            transition: all ${this.config.animationDuration}ms;
            border-style: ${isSuggestion ? 'dashed' : 'solid'};
            opacity: ${isSuggestion ? 0.7 : 1};
        `;

        // 添加到连线区域
        this.elements.connectionArea.appendChild(line);

        // 保存连线引用
        const connectionKey = `${sourceField}_${stdField}`;
        this.state.connections.set(connectionKey, line);

        // 创建删除按钮（位于连线中点）- 选中时才显示
        const deleteBtn = document.createElement('div');
        deleteBtn.className = 'connection-delete-btn';
        deleteBtn.innerHTML = '×';
        deleteBtn.style.cssText = `
            position: absolute;
            left: ${x1 + (length / 2) * Math.cos(angle * Math.PI / 180) - 10}px;
            top: ${y1 + (length / 2) * Math.sin(angle * Math.PI / 180) - 10}px;
            width: 20px;
            height: 20px;
            background: #ff4444;
            color: white;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            font-size: 14px;
            font-weight: bold;
            z-index: 15;
            opacity: 0;
            transition: opacity 0.2s, transform 0.2s;
            pointer-events: auto;
            box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        `;

        // 删除按钮点击事件
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.removeConnection(sourceField, stdField);
            this.state.selectedConnection = null;
        });

        // 删除按钮悬停效果
        deleteBtn.addEventListener('mouseenter', () => {
            deleteBtn.style.transform = 'scale(1.2)';
            deleteBtn.style.background = '#cc0000';
        });

        deleteBtn.addEventListener('mouseleave', () => {
            deleteBtn.style.transform = 'scale(1)';
            deleteBtn.style.background = '#ff4444';
        });

        this.elements.connectionArea.appendChild(deleteBtn);
        line.deleteBtn = deleteBtn; // 关联删除按钮

        // 添加悬停效果
        line.addEventListener('mouseenter', () => {
            // 只有未选中时才显示悬停效果
            if (!line.classList.contains('selected')) {
                line.style.transform = `rotate(${angle}deg) scaleX(1.1)`;
                line.style.opacity = '1';
                line.style.zIndex = '10';
            }
        });

        line.addEventListener('mouseleave', () => {
            // 只有未选中时才恢复
            if (!line.classList.contains('selected')) {
                line.style.transform = `rotate(${angle}deg) scaleX(1)`;
                line.style.opacity = isSuggestion ? '0.7' : '1';
                line.style.zIndex = '5';
            }
        });

        // 点击选中连线
        line.addEventListener('click', (e) => {
            e.stopPropagation();
            this.selectConnection(sourceField, stdField);
        });
    }

    // 计算连线位置
    calculateConnectionPosition(sourceElement, targetElement) {
        const sourceRect = sourceElement.getBoundingClientRect();
        const targetRect = targetElement.getBoundingClientRect();
        const containerRect = this.elements.connectionArea.getBoundingClientRect();

        // 计算连线起点和终点
        const x1 = sourceRect.right - containerRect.left;
        const y1 = sourceRect.top + sourceRect.height / 2 - containerRect.top;
        const x2 = targetRect.left - containerRect.left;
        const y2 = targetRect.top + targetRect.height / 2 - containerRect.top;

        // 计算连线的长度和角度
        const dx = x2 - x1;
        const dy = y2 - y1;
        const length = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx) * (180 / Math.PI);

        return { x1, y1, x2, y2, length, angle };
    }

    // 更新所有连线位置（用于滚动时重绘）
    updateAllConnections() {
        this.state.connections.forEach((line, connectionKey) => {
            const sourceField = line.dataset.source;
            const stdField = line.dataset.target;

            const sourceElement = this.container.querySelector(`.source-field[data-field="${sourceField}"]`);
            const targetElement = this.container.querySelector(`.target-field[data-std="${stdField}"]`);

            if (sourceElement && targetElement) {
                const { x1, y1, length, angle } = this.calculateConnectionPosition(sourceElement, targetElement);

                line.style.left = `${x1}px`;
                line.style.top = `${y1}px`;
                line.style.width = `${length}px`;
                line.style.transform = `rotate(${angle}deg)`;

                // 更新删除按钮位置
                if (line.deleteBtn) {
                    const midX = x1 + (length / 2) * Math.cos(angle * Math.PI / 180) - 10;
                    const midY = y1 + (length / 2) * Math.sin(angle * Math.PI / 180) - 10;
                    line.deleteBtn.style.left = `${midX}px`;
                    line.deleteBtn.style.top = `${midY}px`;
                }

                // 如果是选中的连线，保持选中样式
                const isSelected = line.classList.contains('selected');
                const isSuggestion = line.classList.contains('suggested');

                if (isSelected) {
                    line.style.transform = `rotate(${angle}deg) scaleX(1.1)`;
                    line.style.opacity = '1';
                    line.style.zIndex = '10';
                    if (line.deleteBtn) line.deleteBtn.style.opacity = '1';
                }

                // 更新悬停事件的transform
                line.onmouseenter = () => {
                    if (!line.classList.contains('selected')) {
                        line.style.transform = `rotate(${angle}deg) scaleX(1.1)`;
                        line.style.opacity = '1';
                        line.style.zIndex = '10';
                    }
                };
                line.onmouseleave = () => {
                    if (!line.classList.contains('selected')) {
                        line.style.transform = `rotate(${angle}deg) scaleX(1)`;
                        line.style.opacity = isSuggestion ? '0.7' : '1';
                        line.style.zIndex = '5';
                    }
                };
            }
        });
    }

    // 移除连线
    removeConnection(sourceField, stdField) {
        const connectionKey = `${sourceField}_${stdField}`;
        const line = this.state.connections.get(connectionKey);

        if (line) {
            // 如果删除的是当前选中的连线，清除选中状态
            if (this.state.selectedConnection &&
                this.state.selectedConnection.source === sourceField &&
                this.state.selectedConnection.target === stdField) {
                this.state.selectedConnection = null;
            }

            // 同时移除关联的删除按钮
            if (line.deleteBtn) {
                line.deleteBtn.style.opacity = '0';
                setTimeout(() => {
                    if (line.deleteBtn) line.deleteBtn.remove();
                }, this.config.animationDuration);
            }

            // 添加移除动画
            line.style.opacity = '0';
            line.style.transform += ' scaleX(0.8)';

            setTimeout(() => {
                line.remove();
                this.state.connections.delete(connectionKey);

                // 更新映射状态
                delete this.state.mapping[stdField];

                // 更新字段状态显示
                this.updateFieldStatus(sourceField, stdField, true);

                // 更新统计信息
                this.updateStats();

                // 触发映射变更事件
                this.triggerMappingChange();

                console.log(`🗑️ 连线已移除: ${sourceField} → ${stdField}`);
            }, this.config.animationDuration);
        }
    }

    // 通过原始字段移除连线
    removeConnectionsBySource(sourceField) {
        const connectionsToRemove = [];

        this.state.connections.forEach((line, key) => {
            if (key.startsWith(`${sourceField}_`)) {
                connectionsToRemove.push(key);
            }
        });

        connectionsToRemove.forEach(key => {
            const [source, target] = key.split('_');
            this.removeConnection(source, target);
        });
    }

    // 通过标准字段移除连线
    removeConnectionsByTarget(stdField) {
        const connectionsToRemove = [];

        this.state.connections.forEach((line, key) => {
            if (key.endsWith(`_${stdField}`)) {
                connectionsToRemove.push(key);
            }
        });

        connectionsToRemove.forEach(key => {
            const [source, target] = key.split('_');
            this.removeConnection(source, target);
        });
    }

    // 清空所有连线
    clearAllConnections() {
        if (this.state.connections.size === 0) return;

        if (!confirm('确定要清空所有连线吗？')) return;

        // 复制连接键数组，避免迭代时修改
        const connectionKeys = Array.from(this.state.connections.keys());

        connectionKeys.forEach(key => {
            const [source, target] = key.split('_');
            const line = this.state.connections.get(key);
            if (line) {
                // 同时移除删除按钮
                if (line.deleteBtn) {
                    line.deleteBtn.remove();
                }
                line.remove();
            }
        });

        // 清空状态
        this.state.connections.clear();
        this.state.mapping = {};
        this.state.selectedSource = null;
        this.state.selectedConnection = null;

        // 更新字段状态显示
        this.updateAllFieldStatus();

        // 更新统计信息
        this.updateStats();

        // 触发映射变更事件
        this.triggerMappingChange();

        console.log('🧹 所有连线已清空');
        this.showNotification('所有连线已清空', 'info');
    }

    // 选中连线
    selectConnection(sourceField, stdField) {
        const connectionKey = `${sourceField}_${stdField}`;
        const line = this.state.connections.get(connectionKey);

        if (!line) return;

        // 如果点击的是已选中的连线，则取消选中
        if (this.state.selectedConnection &&
            this.state.selectedConnection.source === sourceField &&
            this.state.selectedConnection.target === stdField) {
            this.deselectConnection();
            return;
        }

        // 先取消之前选中的连线
        this.deselectConnection();

        // 选中当前连线
        this.state.selectedConnection = { source: sourceField, target: stdField };
        line.classList.add('selected');

        // 显示删除按钮
        if (line.deleteBtn) {
            line.deleteBtn.style.opacity = '1';
        }

        // 高亮效果
        const isSuggestion = line.classList.contains('suggested');
        const currentTransform = line.style.transform;
        const angle = parseFloat(currentTransform.match(/rotate\(([-\d.]+)deg\)/)?.[1] || 0);
        line.style.transform = `rotate(${angle}deg) scaleX(1.1)`;
        line.style.opacity = '1';
        line.style.zIndex = '10';
        line.style.boxShadow = '0 0 4px rgba(66, 133, 244, 0.8)';

        console.log('✅ 连线已选中:', sourceField, '→', stdField);
    }

    // 取消选中连线
    deselectConnection() {
        if (!this.state.selectedConnection) return;

        const { source, target } = this.state.selectedConnection;
        const connectionKey = `${source}_${target}`;
        const line = this.state.connections.get(connectionKey);

        if (line) {
            line.classList.remove('selected');

            // 隐藏删除按钮
            if (line.deleteBtn) {
                line.deleteBtn.style.opacity = '0';
            }

            // 恢复样式
            const isSuggestion = line.classList.contains('suggested');
            const currentTransform = line.style.transform;
            const angle = parseFloat(currentTransform.match(/rotate\(([-\d.]+)deg\)/)?.[1] || 0);
            line.style.transform = `rotate(${angle}deg) scaleX(1)`;
            line.style.opacity = isSuggestion ? '0.7' : '1';
            line.style.zIndex = '5';
            line.style.boxShadow = 'none';
        }

        this.state.selectedConnection = null;
    }

    // 高亮指定连线
    highlightConnection(sourceField, stdField) {
        const connectionKey = `${sourceField}_${stdField}`;
        const line = this.state.connections.get(connectionKey);

        if (line) {
            // 添加高亮动画
            line.classList.add('highlighted');

            setTimeout(() => {
                line.classList.remove('highlighted');
            }, 1000);
        }
    }

    // 更新字段状态显示
    updateFieldStatus(sourceField, stdField, isRemoved = false) {
        // 更新原始字段显示
        const sourceElement = this.container.querySelector(`.source-field[data-field="${sourceField}"]`);
        if (sourceElement) {
            if (isRemoved) {
                sourceElement.classList.remove('mapped');
            } else {
                sourceElement.classList.add('mapped');
            }
        }

        // 更新标准字段显示
        const targetElement = this.container.querySelector(`.target-field[data-std="${stdField}"]`);
        if (targetElement) {
            if (isRemoved) {
                targetElement.classList.remove('mapped');
            } else {
                targetElement.classList.add('mapped');
            }
        }
    }

    // 更新所有字段状态显示
    updateAllFieldStatus() {
        // 重置所有字段状态
        const sourceFields = this.container.querySelectorAll('.source-field');
        const targetFields = this.container.querySelectorAll('.target-field');

        sourceFields.forEach(field => {
            field.classList.remove('mapped', 'selected');
        });

        targetFields.forEach(field => {
            field.classList.remove('mapped', 'connectable', 'occupied');
        });
    }

    // 应用初始映射
    applyInitialMapping() {
        if (Object.keys(this.state.mapping).length === 0) return;

        console.log('🔄 应用初始映射:', this.state.mapping);

        Object.entries(this.state.mapping).forEach(([stdField, sourceField]) => {
            this.drawConnectionLine(sourceField, stdField);
            this.updateFieldStatus(sourceField, stdField);
        });

        this.updateStats();
    }

    // 应用所有建议
    applyAllSuggestions() {
        if (Object.keys(this.state.suggestions).length === 0) {
            this.showNotification('没有可应用的映射建议', 'info');
            return;
        }

        const appliedSuggestions = [];

        Object.entries(this.state.suggestions).forEach(([stdField, sourceField]) => {
            // 检查是否已存在映射
            if (!this.state.mapping[stdField] &&
                !Object.values(this.state.mapping).includes(sourceField)) {
                this.createConnection(sourceField, stdField);
                appliedSuggestions.push({ sourceField, stdField });
            }
        });

        if (appliedSuggestions.length > 0) {
            console.log(`✅ 应用了 ${appliedSuggestions.length} 个建议映射`);
            this.showNotification(`已应用 ${appliedSuggestions.length} 个建议映射`, 'success');
        } else {
            this.showNotification('所有建议映射已应用或存在冲突', 'info');
        }
    }

    // 设置悬停效果
    setupHoverEffects() {
        // 原始字段悬停
        this.elements.sourceFieldsList.addEventListener('mouseover', (event) => {
            const fieldItem = event.target.closest('.source-field');
            if (fieldItem) {
                fieldItem.classList.add('hover');
            }
        });

        this.elements.sourceFieldsList.addEventListener('mouseout', (event) => {
            const fieldItem = event.target.closest('.source-field');
            if (fieldItem) {
                fieldItem.classList.remove('hover');
            }
        });

        // 标准字段悬停
        this.elements.targetFieldsList.addEventListener('mouseover', (event) => {
            const fieldItem = event.target.closest('.target-field');
            if (fieldItem) {
                fieldItem.classList.add('hover');
            }
        });

        this.elements.targetFieldsList.addEventListener('mouseout', (event) => {
            const fieldItem = event.target.closest('.target-field');
            if (fieldItem) {
                fieldItem.classList.remove('hover');
            }
        });
    }

    // 更新统计信息
    updateStats() {
        const mappedCount = Object.keys(this.state.mapping).length;
        const totalFields = this.state.standardFields.length;

        const requiredFields = this.state.standardFields.filter(f => f.required);
        const totalRequired = requiredFields.length;
        const requiredMapped = requiredFields.filter(f => this.state.mapping[f.key]).length;

        // 更新统计显示
        const mappedCountElement = this.container.querySelector('#mappedCount');
        const totalFieldsElement = this.container.querySelector('#totalFields');
        const requiredMappedElement = this.container.querySelector('#requiredMapped');
        const totalRequiredElement = this.container.querySelector('#totalRequired');

        if (mappedCountElement) mappedCountElement.textContent = mappedCount;
        if (totalFieldsElement) totalFieldsElement.textContent = totalFields;
        if (requiredMappedElement) requiredMappedElement.textContent = requiredMapped;
        if (totalRequiredElement) totalRequiredElement.textContent = totalRequired;

        // 更新控制栏样式
        if (mappedCount === 0) {
            this.elements.controlBar.classList.remove('has-mappings');
        } else {
            this.elements.controlBar.classList.add('has-mappings');
        }
    }

    // 验证映射并显示结果
    validateAndShowResult() {
        // 这里调用FieldMappingManager的验证方法
        // 暂时使用简单验证
        const validation = this.validateMapping();

        const validationResult = this.container.querySelector('#validationResult');
        const validationAlert = this.container.querySelector('#validationAlert');

        if (validation.valid) {
            validationAlert.className = 'alert alert-success';
            validationAlert.innerHTML = `
                <i class="bi bi-check-circle me-2"></i>
                <strong>验证通过！</strong>
                <div class="mt-2">
                    已匹配 ${validation.stats.mappedFields}/${validation.stats.totalFields} 个字段<br>
                    必填字段全部匹配（${validation.stats.requiredMapped}/${validation.stats.totalRequired}）<br>
                    无重复映射
                </div>
            `;
        } else {
            validationAlert.className = 'alert alert-warning';
            validationAlert.innerHTML = `
                <i class="bi bi-exclamation-triangle me-2"></i>
                <strong>验证发现问题</strong>
                <div class="mt-2">
                    ${validation.errors.map(err => `<div>• ${err}</div>`).join('')}
                    ${validation.warnings.length > 0 ? '<hr>' + validation.warnings.map(warn => `<div>⚠️ ${warn}</div>`).join('') : ''}
                </div>
            `;
        }

        validationResult.style.display = 'block';
    }

    // 简单验证映射
    validateMapping() {
        const errors = [];
        const warnings = [];
        const usedRawFields = new Set();

        // 检查重复映射
        Object.entries(this.state.mapping).forEach(([stdField, rawField]) => {
            if (usedRawFields.has(rawField)) {
                errors.push(`原始字段"${rawField}"被重复映射`);
            }
            usedRawFields.add(rawField);
        });

        // 检查必填字段
        this.state.standardFields
            .filter(f => f.required)
            .forEach(f => {
                if (!this.state.mapping[f.key]) {
                    errors.push(`必填字段"${f.name}"未匹配`);
                }
            });

        // 检查原始字段是否存在
        Object.entries(this.state.mapping).forEach(([stdField, rawField]) => {
            if (!this.state.headers.includes(rawField)) {
                warnings.push(`原始字段"${rawField}"不存在于表头中`);
            }
        });

        const stats = {
            totalFields: this.state.standardFields.length,
            totalRequired: this.state.standardFields.filter(f => f.required).length,
            mappedFields: Object.keys(this.state.mapping).length,
            requiredMapped: this.state.standardFields
                .filter(f => f.required && this.state.mapping[f.key])
                .length
        };

        return {
            valid: errors.length === 0,
            errors,
            warnings,
            stats
        };
    }

    // 应用预设模板
    applyPresetTemplate(templateId) {
        try {
            console.log(`🎯 应用预设模板: ${templateId}`);

            // 清空现有映射
            this.clearAllConnections();

            // 使用 TemplateManager 应用预设模板
            const result = this.templateManager.applyPresetTemplate(templateId, this.state.headers);

            // 创建映射连线
            let appliedCount = 0;
            Object.entries(result.mapping).forEach(([stdField, sourceHeader]) => {
                if (sourceHeader) {
                    // 检查该标准字段是否存在于当前标准字段列表中
                    const targetField = this.state.standardFields.find(f => f.key === stdField);
                    if (targetField) {
                        this.createConnection(sourceHeader, stdField);
                        appliedCount++;
                    }
                }
            });

            // 显示应用结果
            if (appliedCount > 0) {
                const template = result.template;
                const fuzzyCount = result.matched.filter(m => m.fuzzy).length;
                let message = `已应用【${template?.name || templateId}】模板，成功匹配 ${appliedCount} 个字段`;
                if (fuzzyCount > 0) {
                    message += `（其中 ${fuzzyCount} 个为模糊匹配）`;
                }
                this.showNotification(message, 'success');

                // 如果有未匹配的字段，显示提示
                if (result.unmatched && result.unmatched.length > 0) {
                    console.log('⚠️ 以下字段未匹配:', result.unmatched.map(u => u.templateHeader).join(', '));
                }
            } else {
                this.showNotification('该模板未能匹配到任何字段，请检查文件格式', 'warning');
            }

            console.log(`✅ 预设模板应用完成: ${appliedCount} 个字段`);

        } catch (error) {
            console.error('❌ 应用预设模板失败:', error);
            this.showNotification('应用模板失败: ' + error.message, 'danger');
        }
    }

    /**
     * 自动检测并推荐模板
     * @param {string[]} headers - 文件表头
     * @returns {Object} 推荐结果
     */
    detectAndRecommendTemplate(headers) {
        console.log('🔍 MappingUI: 自动检测推荐模板');

        // 首先检测预设模板
        const presetMatch = this.templateManager.detectPresetTemplate(headers);

        if (presetMatch && presetMatch.matchScore >= 0.6) {
            console.log(`🎯 检测到匹配的预设模板: ${presetMatch.name} (${(presetMatch.matchScore * 100).toFixed(1)}%)`);
            return {
                type: 'preset',
                template: presetMatch,
                confidence: presetMatch.matchScore,
                message: `检测到 ${presetMatch.name} 格式文件，匹配度 ${(presetMatch.matchScore * 100).toFixed(0)}%`
            };
        }

        // 检测用户模板
        const userTemplate = this.templateManager.findMatchingTemplate(headers);

        if (userTemplate && !userTemplate.isPreset) {
            console.log(`🎯 检测到匹配的用户模板: ${userTemplate.name}`);
            return {
                type: 'user',
                template: userTemplate,
                confidence: 0.8,
                message: `检测到历史模板 "${userTemplate.name}"`
            };
        }

        // 使用 SmartFieldMatcher 生成智能建议
        if (this.smartMatcher) {
            const matchResult = this.smartMatcher.matchHeaders(headers);
            if (matchResult.stats.avgConfidence >= 0.5) {
                console.log('💡 使用智能匹配生成建议');
                return {
                    type: 'smart',
                    suggestions: matchResult.mapping,
                    confidence: matchResult.stats.avgConfidence,
                    message: `智能匹配完成，平均置信度 ${(matchResult.stats.avgConfidence * 100).toFixed(0)}%`
                };
            }
        }

        console.log('📝 未检测到匹配的模板');
        return {
            type: 'none',
            template: null,
            confidence: 0,
            message: '未检测到匹配的模板，请手动配置映射'
        };
    }

    /**
     * 应用检测到的推荐模板
     * @param {Object} recommendation - 推荐结果
     */
    applyRecommendation(recommendation) {
        if (!recommendation || recommendation.type === 'none') {
            return;
        }

        switch (recommendation.type) {
            case 'preset':
                this.applyPresetTemplate(recommendation.template.id);
                break;
            case 'user':
                // 应用用户模板
                if (recommendation.template && recommendation.template.mapping) {
                    this.clearAllConnections();
                    Object.entries(recommendation.template.mapping).forEach(([stdField, rawHeader]) => {
                        if (rawHeader && this.state.headers.includes(rawHeader)) {
                            this.createConnection(rawHeader, stdField);
                        }
                    });
                    this.showNotification(`已应用历史模板: ${recommendation.template.name}`, 'success');
                }
                break;
            case 'smart':
                // 应用智能建议
                if (recommendation.suggestions) {
                    this.clearAllConnections();
                    Object.entries(recommendation.suggestions).forEach(([stdField, colIndex]) => {
                        const header = this.state.headers[colIndex];
                        if (header) {
                            const targetField = this.state.standardFields.find(f => f.key === stdField);
                            if (targetField) {
                                this.createConnection(header, stdField);
                            }
                        }
                    });
                    this.showNotification('已应用智能匹配建议', 'success');
                }
                break;
        }
    }

    // 显示预览数据
    showPreview(previewData) {
        if (!previewData || !Array.isArray(previewData) || previewData.length === 0) {
            this.showNotification('没有可预览的数据', 'warning');
            return;
        }

        const tableBody = this.container.querySelector('#previewTable tbody');
        if (!tableBody) return;

        // 清空表格
        tableBody.innerHTML = '';

        // 添加预览数据
        previewData.forEach((row, index) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${index + 1}</td>
                ${this.state.outputFields.map(field => {
                    // 优先使用输出字段的key获取值，如果没有则尝试从_standard获取
                    let value = row[field.key] !== undefined ? row[field.key] : '';
                    if (!value && row._standard && row._standard[field.key] !== undefined) {
                        value = row._standard[field.key];
                    }
                    return `<td>${this.truncateText(String(value), 30)}</td>`;
                }).join('')}
            `;
            tableBody.appendChild(tr);
        });

        // 显示预览区域
        this.elements.previewSection.style.display = 'block';
    }

    // 隐藏预览
    hidePreview() {
        this.elements.previewSection.style.display = 'none';
    }

    // 显示通知
    showNotification(message, type = 'info') {
        // 创建通知元素
        const notification = document.createElement('div');
        notification.className = `mapping-notification alert alert-${type} alert-dismissible fade show`;
        notification.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
        `;

        // 添加到容器
        notification.style.position = 'fixed';
        notification.style.top = '20px';
        notification.style.right = '20px';
        notification.style.zIndex = '9999';
        notification.style.maxWidth = '300px';

        document.body.appendChild(notification);

        // 自动移除
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    // 触发映射变更事件
    triggerMappingChange() {
        const event = new CustomEvent('mappingchange', {
            detail: {
                mapping: this.getCurrentMapping(),
                stats: {
                    mappedCount: Object.keys(this.state.mapping).length,
                    totalFields: this.state.standardFields.length
                }
            }
        });
        this.container.dispatchEvent(event);
    }

    // 获取当前映射
    getCurrentMapping() {
        return { ...this.state.mapping };
    }

    // 获取当前状态
    getState() {
        return {
            mapping: { ...this.state.mapping },
            headers: [...this.state.headers],
            standardFields: [...this.state.standardFields],
            suggestions: { ...this.state.suggestions }
        };
    }

    // 设置建议映射
    setSuggestions(suggestions) {
        this.state.suggestions = { ...suggestions };

        // 更新建议连线显示
        this.updateSuggestionLines();
    }

    // 更新建议连线显示
    updateSuggestionLines() {
        // 移除现有的建议连线（虚线）
        const existingSuggestedLines = this.elements.connectionArea.querySelectorAll('.connection-line.suggested');
        existingSuggestedLines.forEach(line => line.remove());

        // 重新绘制建议连线
        Object.entries(this.state.suggestions).forEach(([stdField, sourceField]) => {
            // 只有当该映射尚未应用时才显示建议
            if (this.state.mapping[stdField] !== sourceField) {
                this.drawConnectionLine(sourceField, stdField);
            }
        });
    }

    // 辅助方法：截断文本
    truncateText(text, maxLength) {
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength) + '...';
    }

    // 销毁实例
    destroy() {
        // 移除事件监听器
        this.elements.sourceFieldsList?.removeEventListener('click', this.handleSourceClick);
        this.elements.targetFieldsList?.removeEventListener('click', this.handleTargetClick);
        this.container?.removeEventListener('dblclick', this.handleDoubleClick);
        document.removeEventListener('keydown', this.handleKeyDown);

        // 清空容器
        this.container.innerHTML = '';

        // 清空状态
        this.state = {
            headers: [],
            standardFields: [],
            mapping: {},
            suggestions: {},
            connections: new Map(),
            selectedSource: null,
            selectedTarget: null,
            isInitialized: false
        };

        console.log('🗑️ MappingUI已销毁');
    }
}

// 导出为全局变量
if (typeof window !== 'undefined') {
    window.MappingUI = MappingUI;
}

// 如果支持模块导出
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MappingUI;
}