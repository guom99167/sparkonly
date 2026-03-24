/**
 * 预设模板配置
 * 提供腾讯(财付通)和支付宝的标准字段映射模板
 */

const PRESET_TEMPLATES = {
  tencent: {
    id: "preset_tencent",
    name: "腾讯",
    type: "preset",
    category: "payment",
    description: "适用于财付通、微信支付交易记录",
    mapping: {
      date: "交易时间",
      amount: "交易金额(分)",
      type: "交易业务类型",
      counterpartyName: "对手方账户名称",
      balance: "账户余额(分)",
      note: "备注1",
      transactionId: "交易单号",
      cardNumber: "用户银行卡号",
      counterpartyCard: "对手方银行卡号",
      counterpartyBank: "对手侧银行名称"
    },
    rules: {
      amount: { transform: "divide", divisor: 100 },
      balance: { transform: "divide", divisor: 100 }
    }
  },

  alipay: {
    id: "preset_alipay",
    name: "支付宝",
    type: "preset",
    category: "payment",
    description: "适用于支付宝交易记录",
    mapping: {
      date: "创建时间",
      amount: "交易金额",
      type: "交易类型",
      counterpartyName: "交易对方信息",
      balance: "账户余额",
      note: "商品名称",
      transactionId: "交易号",
      cardNumber: "付款方银行卡号",
      counterpartyCard: "收款方银行卡号",
      counterpartyBank: "收款方银行名称",
      payMethod: "付款方式",
      status: "交易状态"
    },
    rules: {}
  }
};

/**
 * 预设模板管理器
 */
class PresetTemplateManager {
  constructor() {
    this.templates = PRESET_TEMPLATES;
  }

  /**
   * 获取所有预设模板
   * @returns {Array} 模板列表
   */
  getAllTemplates() {
    return Object.values(this.templates).map(t => ({
      id: t.id,
      name: t.name,
      type: t.type,
      category: t.category,
      description: t.description
    }));
  }

  /**
   * 根据ID或键名获取预设模板
   * @param {string} templateId 模板ID或键名（如 'tencent' 或 'preset_tencent'）
   * @returns {Object|null} 模板配置
   */
  getTemplate(templateId) {
    // 首先尝试直接通过键名获取
    if (this.templates[templateId]) {
      return this.templates[templateId];
    }
    // 如果失败，尝试通过 id 属性匹配
    const key = Object.keys(this.templates).find(
      k => this.templates[k].id === templateId
    );
    return key ? this.templates[key] : null;
  }

  /**
   * 应用预设模板到映射
   * @param {string} templateId 模板ID
   * @param {Array} fileHeaders 文件表头数组
   * @returns {Object} 应用结果 { mapping: {}, unmatched: [], matched: [] }
   */
  applyTemplate(templateId, fileHeaders) {
    const template = this.getTemplate(templateId);
    if (!template) {
      throw new Error(`模板 ${templateId} 不存在`);
    }

    const mapping = {};
    const matched = [];
    const unmatched = [];

    // 遍历模板的映射规则，匹配文件表头
    for (const [standardField, templateHeader] of Object.entries(template.mapping)) {
      // 在文件表头中查找匹配的列
      const matchedIndex = fileHeaders.findIndex(
        h => h.toLowerCase().trim() === templateHeader.toLowerCase().trim()
      );

      if (matchedIndex !== -1) {
        mapping[standardField] = matchedIndex;
        matched.push({
          field: standardField,
          header: fileHeaders[matchedIndex],
          templateHeader: templateHeader
        });
      } else {
        unmatched.push({
          field: standardField,
          templateHeader: templateHeader
        });
      }
    }

    return {
      mapping,
      matched,
      unmatched,
      rules: template.rules
    };
  }

  /**
   * 获取模板的处理规则
   * @param {string} templateId 模板ID
   * @returns {Object} 处理规则
   */
  getRules(templateId) {
    const template = this.getTemplate(templateId);
    return template ? template.rules : {};
  }
}

// 导出模块
if (typeof window !== 'undefined') {
  window.PRESET_TEMPLATES = PRESET_TEMPLATES;
  window.PresetTemplateManager = PresetTemplateManager;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PRESET_TEMPLATES, PresetTemplateManager };
}
