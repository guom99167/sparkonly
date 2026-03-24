// CSV解析模块 - 使用PapaParse库解析CSV文件

// 调试模式开关（生产环境应设为false）
const DEBUG = false;

// 模块级日期解析正则（避免重复编译）
const DATE_PATTERNS = {
  iso: /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/,
  ymdhms: /^(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{2}):(\d{2})$/,
  ymdhm: /^(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{2})$/,
  ymd: /^(\d{4})-(\d{1,2})-(\d{1,2})$/,
  ymdhmsSlash: /^(\d{4})\/(\d{1,2})\/(\d{1,2})[T ](\d{1,2}):(\d{2}):(\d{2})$/,
  ymdSlash: /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/,
  chinese: /^(\d{4})年(\d{1,2})月(\d{1,2})日$/,
  chineseWithTime: /^(\d{4})年(\d{1,2})月(\d{1,2})日[\s]*(\d{1,2})时(\d{2})分(\d{2})秒$/,
  compact: /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/,
  compactDate: /^(\d{4})(\d{2})(\d{2})$/
};

const STANDARD_FIELDS = {
  transTime: "交易时间",
  amount: "交易金额",
  type: "收支类型",
  opponent: "交易对手",
  note: "备注",
  balance: "账户余额"
};

// 银行字段映射配置（基于FormatDetector的银行模板）
// 标准字段映射：覆盖资金分析所需的全部核心字段
const BANK_FIELD_MAP = {
  // 工商银行 - 完整字段映射
  icbc: {
    // 核心字段（账户信息）
    cardNo: "交易卡号",
    accountNo: "交易账号",
    // 核心字段（交易信息）
    transTime: "交易时间",
    amount: "交易金额",
    direction: "收付标志",
    balance: "交易余额",
    transType: "交易类型",
    summary: "摘要说明",
    isSuccess: "交易是否成功",
    // 核心字段（对手信息）
    counterpartyAccount: "交易对手账卡号",
    counterpartyName: "对手户名",
    counterpartyBank: "对手开户银行",
    counterpartyIdCard: "对手身份证号",
    // 关键辅助字段
    location: "交易发生地",
    transPlace: "交易场所",
    transBranch: "交易网点名称",
    ipAddress: "IP地址",
    macAddress: "MAC地址",
    serialNo: "交易流水号",
    voucherNo: "传票号",
    cashFlag: "现金标志",
    merchantName: "商户名称",
    merchantNo: "商户号",
    // 补充字段
    voucherType: "凭证种类",
    voucherCode: "凭证号",
    tellerNo: "交易柜员号",
    terminalNo: "终端号",
    remark: "备注",
    queryResult: "查询反馈结果",
    queryResultReason: "查询反馈结果原因",
    currency: "交易币种"
  },
  // 建设银行
  ccb: {
    cardNo: "卡号",
    accountNo: "账号",
    transTime: "交易日期",
    amount: "交易金额",
    direction: "借方/贷方",
    balance: "余额",
    transType: "交易类型",
    summary: "摘要",
    counterpartyAccount: "对方账号",
    counterpartyName: "对方户名",
    counterpartyBank: "对方开户行",
    counterpartyIdCard: "对方身份证号",
    location: "交易地点",
    ipAddress: "IP地址",
    macAddress: "MAC地址",
    serialNo: "流水号",
    remark: "备注"
  },
  // 招商银行
  cmb: {
    cardNo: "卡号",
    accountNo: "账号",
    transTime: "交易日期",
    amount: "交易金额",
    direction: "收入/支出",
    balance: "余额",
    transType: "交易类型",
    summary: "摘要",
    counterpartyAccount: "对方账号",
    counterpartyName: "对方户名",
    counterpartyBank: "对方开户行",
    counterpartyIdCard: "对方身份证号",
    location: "交易地点",
    serialNo: "流水号",
    remark: "备注"
  },
  // 农业银行
  abc: {
    cardNo: "卡号",
    accountNo: "账号",
    transTime: "交易日期",
    amount: "交易金额",
    direction: "借/贷",
    balance: "余额",
    transType: "交易类型",
    summary: "摘要",
    counterpartyAccount: "对方账号",
    counterpartyName: "对方户名",
    counterpartyBank: "对方开户行",
    location: "交易地点",
    serialNo: "流水号",
    tellerNo: "柜员号",
    remark: "附言"
  },
  // 中国银行
  boc: {
    cardNo: "卡号",
    accountNo: "账号",
    transTime: "交易日期",
    amount: "交易金额",
    direction: "借/贷",
    balance: "余额",
    transType: "业务类型",
    summary: "摘要",
    counterpartyAccount: "对方账号",
    counterpartyName: "对方户名",
    counterpartyBank: "对方开户行",
    location: "交易地点",
    serialNo: "流水号",
    remark: "附言"
  },
  // 交通银行
  bocom: {
    cardNo: "卡号",
    accountNo: "账号",
    transTime: "交易日期",
    amount: "交易金额",
    direction: "方向",
    balance: "余额",
    transType: "交易类型",
    summary: "摘要",
    counterpartyAccount: "对方账号",
    counterpartyName: "对方户名",
    counterpartyBank: "对方银行",
    location: "交易地点",
    serialNo: "流水号"
  },
  // 邮储银行
  psbc: {
    cardNo: "卡号",
    accountNo: "账号",
    transTime: "交易日期",
    amount: "交易金额",
    direction: "收/付",
    balance: "余额",
    transType: "交易类型",
    summary: "摘要",
    counterpartyAccount: "对方账号",
    counterpartyName: "对方户名",
    serialpartyBank: "对方银行",
    location: "交易网点",
    serialNo: "流水号"
  },
  // 支付宝
  alipay: {
    transTime: "创建时间",
    transId: "交易号",
    merchantOrderNo: "商家订单号",
    amount: "金额",
    direction: "收/支",
    balance: "余额",
    transType: "交易类型",
    counterpartyName: "交易对方",
    counterpartyAccount: "对方账号",
    productName: "商品名称",
    summary: "类型",
    status: "交易状态",
    transMethod: "交易方式",
    serialNo: "流水号"
  },
  // 微信支付
  wechat: {
    transTime: "交易时间",
    transId: "交易单号",
    merchantOrderNo: "商户单号",
    counterpartyName: "交易对方",
    productName: "商品名称",
    direction: "收/支",
    amount: "金额",
    transType: "交易类型",
    balance: "余额",
    status: "交易状态",
    serialNo: "微信流水号"
  }
};

class CSVParser {
  constructor() {
    this.Papa = window.Papa; // 依赖全局Papa对象
    if (!this.Papa) {
      throw new Error('PapaParse 库未加载。请确保在CSVParser之前加载papaparse.min.js');
    }

    this.standard = STANDARD_FIELDS;
    this.bankMap = BANK_FIELD_MAP;
  }

  // 检测第一行是否像表头（包含表头关键词）
  detectHeaderRow(firstRow) {
    if (!firstRow || firstRow.length === 0) return false;

    // 表头关键词列表
    const headerKeywords = [
      '交易', '日期', '时间', '金额', '余额', '对手', '户名', '摘要', '备注',
      '类型', '收入', '支出', '卡号', '账号', '银行', '币种', '汇率',
      'date', 'time', 'amount', 'balance', 'counterparty', 'description',
      'type', 'income', 'expense', 'account', 'card', 'bank', 'currency'
    ];

    // 计算匹配的关键词数量
    let matchCount = 0;
    const rowString = firstRow.map(cell => String(cell || '').toLowerCase()).join(' ');

    for (const keyword of headerKeywords) {
      if (rowString.includes(keyword.toLowerCase())) {
        matchCount++;
      }
    }

    // 如果匹配到至少2个关键词，认为是表头
    console.log('🔍 表头检测:', { row: firstRow.slice(0, 5), matchCount, isHeader: matchCount >= 2 });
    return matchCount >= 2;
  }

  // 解析CSV文件
  async parseFile(file, options = {}) {
    // 先读取文件内容检测表头
    const text = await this.readFileAsText(file);
    const lines = text.split('\n').filter(line => line.trim());

    if (lines.length === 0) {
      return { success: false, error: '文件为空', data: [], headers: [] };
    }

    // 检测分隔符 - 统计各种分隔符的出现次数，选择最合适的
    const firstLine = lines[0];
    const secondLine = lines[1] || '';
    
    // 统计第一行和第二行中各种分隔符的数量
    const delimiters = {
      ',': { count: 0, name: 'comma' },
      '\t': { count: 0, name: 'tab' },
      ';': { count: 0, name: 'semicolon' },
      '|': { count: 0, name: 'pipe' }
    };
    
    // 统计第一行
    for (const char of firstLine) {
      if (delimiters[char]) {
        delimiters[char].count++;
      }
    }
    
    // 统计第二行（数据行）
    for (const char of secondLine) {
      if (delimiters[char]) {
        delimiters[char].count += 2; // 数据行的权重更高
      }
    }
    
    // 选择出现次数最多的分隔符
    let delimiter = ',';
    let maxCount = delimiters[','].count;
    for (const [char, info] of Object.entries(delimiters)) {
      if (info.count > maxCount) {
        maxCount = info.count;
        delimiter = char;
      }
    }
    
    console.log('📋 分隔符检测结果:', { delimiter: delimiter === '\t' ? 'TAB' : delimiter, counts: delimiters });

    // 解析第一行检测是否为表头
    const Papa = this.Papa;
    const firstRowResult = Papa.parse(firstLine, { delimiter });
    const firstRow = firstRowResult.data[0] || [];
    const hasHeader = this.detectHeaderRow(firstRow);

    console.log('📋 CSV表头检测结果:', { hasHeader, firstRow: firstRow.slice(0, 5) });

    const defaultOptions = {
      header: hasHeader, // 根据检测结果决定是否将第一行作为表头
      delimiter: delimiter,
      newline: '', // 自动检测换行符
      quoteChar: '"',
      escapeChar: '"',
      skipEmptyLines: true,
      dynamicTyping: true, // 自动类型转换
      preview: 0, // 预览行数，0表示全部
      comments: false, // 注释标识符
      ...options
    };

    return new Promise((resolve, reject) => {
      // 直接解析已解码的文本，避免重新创建File对象导致编码问题
      Papa.parse(text, {
        ...defaultOptions,
        complete: (results) => {
          if (results.errors && results.errors.length > 0) {
            console.warn('CSV解析警告:', results.errors.slice(0, 10)); // 只显示前10个错误
          }

          // 如果没有检测到表头，手动设置meta.fields
          if (!hasHeader && results.data.length > 0) {
            const maxCols = Math.max(...results.data.map(row => row.length));
            results.meta.fields = Array.from({ length: maxCols }, (_, i) => `列${i + 1}`);
          }

          // 使用新版处理逻辑
          const processedData = this.processDataNew(results.data, results.meta, file.name, hasHeader);

          resolve({
            success: true,
            data: processedData,
            meta: results.meta,
            errors: results.errors || [],
            fileInfo: {
              name: file.name,
              size: file.size,
              type: file.type,
              encoding: results.meta.encoding,
              delimiter: results.meta.delimiter,
              hasHeader: hasHeader
            }
          });
        },
        error: (error) => {
          reject({
            success: false,
            error: error.message,
            data: [],
            meta: {}
          });
        }
      });
    });
  }

  // 检测文本编码
  detectEncoding(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);

    // 检查 BOM (Byte Order Mark)
    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
      return { encoding: 'UTF-8', hasBOM: true, bomLength: 3 };
    }
    if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
      return { encoding: 'UTF-16LE', hasBOM: true, bomLength: 2 };
    }
    if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
      return { encoding: 'UTF-16BE', hasBOM: true, bomLength: 2 };
    }

    // 检查是否可能是 UTF-8
    let isPossibleUTF8 = true;
    let i = 0;
    while (i < bytes.length && i < 1000) {
      const byte = bytes[i];
      if (byte <= 0x7F) {
        i++;
      } else if ((byte & 0xE0) === 0xC0) {
        if (i + 1 >= bytes.length || (bytes[i + 1] & 0xC0) !== 0x80) {
          isPossibleUTF8 = false;
          break;
        }
        i += 2;
      } else if ((byte & 0xF0) === 0xE0) {
        if (i + 2 >= bytes.length || (bytes[i + 1] & 0xC0) !== 0x80 || (bytes[i + 2] & 0xC0) !== 0x80) {
          isPossibleUTF8 = false;
          break;
        }
        i += 3;
      } else if ((byte & 0xF8) === 0xF0) {
        if (i + 3 >= bytes.length || (bytes[i + 1] & 0xC0) !== 0x80 || (bytes[i + 2] & 0xC0) !== 0x80 || (bytes[i + 3] & 0xC0) !== 0x80) {
          isPossibleUTF8 = false;
          break;
        }
        i += 4;
      } else {
        isPossibleUTF8 = false;
        break;
      }
    }

    // 统计字节特征来判断 GBK/UTF-8
    let gbkIndicator = 0;
    for (let j = 0; j < Math.min(bytes.length, 2000); j++) {
      const b = bytes[j];
      if (b >= 0x81 && b <= 0xFE) {
        if (j + 1 < bytes.length) {
          const b2 = bytes[j + 1];
          if ((b2 >= 0x40 && b2 <= 0x7E) || (b2 >= 0x80 && b2 <= 0xFE)) {
            gbkIndicator++;
            j++;
          }
        }
      }
    }

    // 当检测到大量 GBK 字节特征时，优先返回 GBK 编码
    // 避免 GBK 字节序列"碰巧"符合 UTF-8 模式时被错误识别
    if (gbkIndicator > 10) {
      console.log('📝 检测到强 GBK 特征 (' + gbkIndicator + ' 个)，优先使用 GBK 编码');
      return { encoding: 'GBK', hasBOM: false, bomLength: 0 };
    }

    // 如果 UTF-8 检测失败，但有一定 GBK 特征，也尝试 GBK
    if (!isPossibleUTF8 && gbkIndicator > 5) {
      console.log('📝 UTF-8 检测失败，但有 GBK 特征 (' + gbkIndicator + ' 个)，使用 GBK 编码');
      return { encoding: 'GBK', hasBOM: false, bomLength: 0 };
    }

    console.log('📝 使用 UTF-8 编码 (GBK 特征: ' + gbkIndicator + ' 个)');
    return { encoding: 'UTF-8', hasBOM: false, bomLength: 0 };
  }

  // 使用指定编码解码文本
  decodeText(arrayBuffer, encoding) {
    try {
      // 标准化编码名称
      const normalizedEncoding = encoding.toLowerCase().replace(/-/g, '');
      let decoder;

      // 尝试创建 TextDecoder
      try {
        decoder = new TextDecoder(encoding, { fatal: true });
      } catch (e) {
        // 如果浏览器不支持该编码，尝试使用别名
        if (normalizedEncoding === 'gbk' || normalizedEncoding === 'gb2312') {
          try {
            decoder = new TextDecoder('gb18030', { fatal: true });
          } catch (e2) {
            console.warn('TextDecoder 不支持 GBK/GB18030，尝试使用 utf-8 后备');
            decoder = new TextDecoder('utf-8', { fatal: false });
          }
        } else {
          decoder = new TextDecoder('utf-8', { fatal: false });
        }
      }

      return decoder.decode(arrayBuffer);
    } catch (e) {
      console.error('解码失败:', e);
      // 最后尝试 utf-8
      try {
        return new TextDecoder('utf-8').decode(arrayBuffer);
      } catch (e2) {
        return '';
      }
    }
  }

  // 读取文件为文本（支持自动编码检测）
  async readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const arrayBuffer = e.target.result;
          const encodingInfo = this.detectEncoding(arrayBuffer);
          console.log('📋 CSVParser 检测到文件编码:', encodingInfo);

          let text;
          if (encodingInfo.encoding === 'UTF-8') {
            const buffer = encodingInfo.hasBOM
              ? arrayBuffer.slice(encodingInfo.bomLength)
              : arrayBuffer;
            text = this.decodeText(buffer, 'UTF-8');
          } else if (encodingInfo.encoding === 'GBK') {
            text = this.decodeText(arrayBuffer, 'GBK');
          } else {
            text = this.decodeText(arrayBuffer, encodingInfo.encoding);
          }

          console.log('📋 CSVParser 解码后文本前100字符:', text.substring(0, 100));
          resolve(text);
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = (e) => reject(e);
      reader.readAsArrayBuffer(file);
    });
  }

  // 新版数据处理
  processDataNew(data, meta, sourceName, hasHeader = true) {
    if (DEBUG) console.log('🔄 开始新版数据处理，数据行数:', data?.length);
    if (!data || data.length === 0) {
      console.warn('⚠️ 数据为空，返回空数组');
      return [];
    }

    // 获取表头
    let headers = meta.fields || [];
    if (DEBUG) console.log('📋 原始表头:', headers);

    // 检查数据格式：可能是对象数组（有表头）或二维数组（无表头）
    const isObjectArray = data.length > 0 && typeof data[0] === 'object' && !Array.isArray(data[0]);
    if (DEBUG) console.log('📋 数据格式:', isObjectArray ? '对象数组' : '二维数组');

    // 检查表头是否包含乱码（非中文字符的比例过高）
    const hasGarbledHeaders = headers.some(h => {
      if (!h) return false;
      const chineseChars = (h.match(/[\u4e00-\u9fff]/g) || []).length;
      const totalChars = h.length;
      return totalChars > 0 && chineseChars / totalChars < 0.5;
    });

    if (hasGarbledHeaders) {
      console.warn('⚠️ 检测到表头包含乱码，尝试使用数据行推断字段');

      if (data.length > 0) {
        const firstDataRow = isObjectArray ? Object.values(data[0]) : data[0];
        if (DEBUG) console.log('📋 第一行数据:', firstDataRow);

        const inferredHeaders = firstDataRow.map((value, index) => {
          const strValue = String(value || '').trim();

          if (/^\d{4}-\d{2}-\d{2}/.test(strValue) || /^\d{4}\/\d{2}\/\d{2}/.test(strValue)) {
            if (DEBUG) console.log(`📋 推断字段 ${index} 为日期字段`);
            return '交易时间';
          }

          if (/^-?\d+\.?\d*$/.test(strValue) && !/^\d{16,}$/.test(strValue)) {
            if (index < 5) return '交易金额';
            return '账户余额';
          }

          if (/^\d{16,}$/.test(strValue)) return '交易卡号';
          return headers[index] || `列${index + 1}`;
        });

        headers = inferredHeaders;
        if (DEBUG) console.log('📋 推断后的表头:', headers);
      }
    }

    // 如果没有表头，从数据生成默认列名
    if (headers.length === 0 && data.length > 0) {
      if (isObjectArray) {
        headers = Object.keys(data[0]);
      } else if (Array.isArray(data[0])) {
        const maxCols = Math.max(...data.map(row => row.length));
        headers = Array.from({length: maxCols}, (_, i) => `列${i + 1}`);
      }
      if (DEBUG) console.log('📋 生成的默认表头:', headers);
    }

    // 重要：如果是对象数组，确保 headers 与实际数据对象的键顺序一致
    // 这可以避免 meta.fields 顺序与 Object.keys(row) 顺序不一致导致的问题
    if (isObjectArray && data.length > 0) {
      const actualKeys = Object.keys(data[0]);
      // 检查 headers 是否与 actualKeys 完全一致（顺序和内容）
      const headersMatch = headers.length === actualKeys.length &&
                           headers.every((h, i) => h === actualKeys[i]);

      if (!headersMatch) {
        if (DEBUG) {
          console.warn('⚠️ meta.fields 与数据对象键顺序不一致');
          console.log('  meta.fields:', headers);
          console.log('  actualKeys:', actualKeys);
        }

        // 使用 actualKeys 作为 headers，因为这是数据的真实结构
        headers = actualKeys;
        if (DEBUG) console.log('📋 使用 actualKeys 作为表头:', headers);
      }
    }

    // 自动识别银行并建立字段映射
    const indexMap = this.autoDetectAndMap(headers);

    if (DEBUG) {
      console.log('📊 CSV字段映射结果:', {
        headers: headers,
        indexMap: indexMap,
        bankMapUsed: this.detectBankFromHeaders(headers)
      });
    }

    // 检查索引映射是否有效
    const hasValidMapping = Object.keys(indexMap).length > 0;
    if (!hasValidMapping) {
      console.error('❌ 字段映射失败，无法解析数据');
      // 返回原始数据但带错误标记
      return data.map((row, index) => ({
        _id: `${sourceName}_${index}`,
        _source: sourceName,
        _rowNumber: index + (meta.header ? 2 : 1),
        _raw: { ...row },
        _error: '字段映射失败',
        date: null,
        amount: null,
        balance: null,
        counterparty: null,
        description: null,
        _standardFields: {}
      }));
    }

    const processedData = data.map((row, index) => {
      if (DEBUG && index < 3) console.log(`\n--- 处理第 ${index} 行 ---`);

      let parsedRow;
      if (isObjectArray) {
        parsedRow = this.parseRowFromObject(row, indexMap, headers);
      } else {
        const rowArray = Array.isArray(row)
          ? row.map(cell => cell !== undefined && cell !== null ? String(cell).trim() : '')
          : Object.values(row).map(val => val !== undefined && val !== null ? String(val).trim() : '');
        parsedRow = this.parseRow(rowArray, indexMap);
      }

      const processedRow = {
        _id: `${sourceName}_${index}`,
        _source: sourceName,
        _rowNumber: index + (meta.header ? 2 : 1),
        _raw: isObjectArray ? { ...row } : rowArray,
        ...parsedRow,
        _standardFields: this.convertToStandardFields(parsedRow, headers)
      };

      // 标准化日期
      if (parsedRow.transTime) {
        processedRow.date = this.normalizeDateTime(parsedRow.transTime);
      } else {
        processedRow.date = null;
      }

      // 核心交易字段
      processedRow.amount = parsedRow.amount !== undefined ? parsedRow.amount : null;
      processedRow.balance = parsedRow.balance !== undefined ? parsedRow.balance : null;
      processedRow.direction = parsedRow.direction || null;
      processedRow.transType = parsedRow.transType || null;
      processedRow.summary = parsedRow.summary || null;
      processedRow.isSuccess = parsedRow.isSuccess || null;

      // 账户信息
      processedRow.cardNo = parsedRow.cardNo || null;
      processedRow.accountNo = parsedRow.accountNo || null;

      // 对手信息
      processedRow.counterparty = parsedRow.counterpartyName || null;
      processedRow.counterpartyAccount = parsedRow.counterpartyAccount || null;
      processedRow.counterpartyBank = parsedRow.counterpartyBank || null;
      processedRow.counterpartyIdCard = parsedRow.counterpartyIdCard || null;

      // 辅助字段
      processedRow.location = parsedRow.location || parsedRow.transBranch || parsedRow.transPlace || null;
      processedRow.ipAddress = parsedRow.ipAddress || null;
      processedRow.macAddress = parsedRow.macAddress || null;
      processedRow.serialNo = parsedRow.serialNo || parsedRow.voucherNo || null;
      processedRow.cashFlag = parsedRow.cashFlag || null;
      processedRow.merchantName = parsedRow.merchantName || null;
      processedRow.merchantNo = parsedRow.merchantNo || null;

      // 补充字段
      processedRow.voucherType = parsedRow.voucherType || null;
      processedRow.voucherCode = parsedRow.voucherCode || null;
      processedRow.tellerNo = parsedRow.tellerNo || null;
      processedRow.terminalNo = parsedRow.terminalNo || null;
      processedRow.remark = parsedRow.remark || null;
      processedRow.queryResult = parsedRow.queryResult || null;
      processedRow.queryResultReason = parsedRow.queryResultReason || null;
      processedRow.currency = parsedRow.currency || null;

      // 兼容旧代码
      processedRow.description = parsedRow.summary || parsedRow.remark || null;

      if (DEBUG && index < 3) console.log(`📄 处理后的行 ${index}:`, processedRow);
      return processedRow;
    });

    if (DEBUG) console.log('✅ 数据处理完成，返回', processedData.length, '行数据');
    return processedData;
  }

  // 自动识别银行 + 自动映射字段
  autoDetectAndMap(headers) {
    if (DEBUG) console.log('🏦 开始银行自动识别，表头:', headers);
    const lowerHeaders = headers.map(h => h?.trim().toLowerCase() || "");
    let bankKey = null;
    let matchedMap = null;

    // 按银行特征匹配
    for (const [bank, map] of Object.entries(this.bankMap)) {
      const requiredFields = Object.values(map);
      const matchCount = requiredFields.filter(f =>
        lowerHeaders.some(h => h.includes(f.toLowerCase()))
      ).length;

      if (DEBUG) console.log(`🏦 银行 ${bank} 匹配度: ${matchCount}/${requiredFields.length}`);

      if (matchCount >= 3) {
        bankKey = bank;
        matchedMap = map;
        if (DEBUG) console.log(`✅ 识别到银行: ${bank}`);
        break;
      }
    }

    // 兜底：通用关键词匹配（任何银行都能识别）
    if (!matchedMap) {
      if (DEBUG) console.log('⚠️ 未识别到特定银行，使用通用匹配');
      matchedMap = this.generalMatch(headers);
    } else {
      if (DEBUG) console.log(`🏦 使用银行映射: ${bankKey}`);
    }

    // 生成最终映射关系
    const indexMap = this.buildIndexMap(headers, matchedMap);
    if (DEBUG) console.log('📊 最终索引映射:', indexMap);
    return indexMap;
  }

  // 检测银行类型（用于日志）
  detectBankFromHeaders(headers) {
    const lowerHeaders = headers.map(h => h?.trim().toLowerCase() || "");

    for (const [bank, map] of Object.entries(this.bankMap)) {
      const requiredFields = Object.values(map);
      const matchCount = requiredFields.filter(f =>
        lowerHeaders.some(h => h.includes(f.toLowerCase()))
      ).length;

      if (matchCount >= 3) {
        return bank;
      }
    }
    return 'general';
  }

  // 通用匹配（无配置银行也能用）- 使用 SmartFieldMatcher
  // 第一步：表头匹配（建立字段→列索引映射）
  // 第二步：数据同步（按映射提取数据）
  generalMatch(headers) {
    if (DEBUG) console.log('🔍 开始严格两步字段匹配，表头:', headers);

    // 使用 SmartFieldMatcher 进行匹配
    if (typeof SmartFieldMatcher !== 'undefined') {
      const matcher = new SmartFieldMatcher({
        enableFuzzy: true,
        enableSynonyms: true,
        minConfidence: 0.3,
        fuzzyThreshold: 0.7
      });

      const result = matcher.matchHeaders(headers);

      // 转换映射格式为列索引（CSVParser需要列索引而非列名）
      const mapping = {};
      for (const [fieldKey, colIndex] of Object.entries(result.mapping)) {
        mapping[fieldKey] = colIndex;
      }

      // 兼容旧代码使用的字段名（保持向后兼容）
      if (mapping.counterpartyName !== undefined && mapping.opponent === undefined) {
        mapping.opponent = mapping.counterpartyName;
      }
      if (mapping.summary !== undefined && mapping.note === undefined) {
        mapping.note = mapping.summary;
      }
      if (mapping.direction !== undefined && mapping.type === undefined) {
        mapping.type = mapping.direction;
      }

      if (DEBUG) {
        console.log('🔍 SmartFieldMatcher 匹配结果:', mapping);
        console.log('📊 匹配统计:', result.stats);
      }

      return mapping;
    }

    // 后备：使用旧的匹配逻辑
    console.warn('⚠️ SmartFieldMatcher 未加载，使用后备方法');
    return this.generalMatchLegacy(headers);
  }

  // 后备方法：旧的匹配逻辑
  generalMatchLegacy(headers) {
    if (DEBUG) console.log('🔍 使用后备匹配方法，表头:', headers);

    const fieldConfigs = {
      cardNo: {
        priorities: ['交易卡号', '本方卡号', '卡号', 'card no', 'card number'],
        exclude: ['对手', '对方', 'counterparty', 'opponent']
      },
      accountNo: {
        priorities: ['交易账号', '本方账号', '账号', 'account no', 'account number'],
        exclude: ['对手', '对方', 'counterparty', 'opponent']
      },
      transTime: {
        priorities: ['交易时间', '交易日期', '记账时间', '记账日期', '发生时间', '发生日期',
                     '清算时间', '清算日期', '业务时间', '业务日期', '入账时间', '入账日期',
                     '创建时间', '时间', '日期'],
        exclude: []
      },
      amount: {
        priorities: ['交易金额', '发生额', '金额', '交易发生额', 'amount'],
        exclude: []
      },
      direction: {
        priorities: ['收付标志', '收入/支出', '借/贷', '方向', '借方/贷方', 'direction'],
        exclude: []
      },
      balance: {
        priorities: ['交易余额', '账户余额', '余额', '当前余额', 'balance'],
        exclude: []
      },
      transType: {
        priorities: ['交易类型', '类型', '业务类型', 'transaction type', 'type'],
        exclude: []
      },
      summary: {
        priorities: ['摘要说明', '摘要', '备注', '描述', '用途', '附言', 'summary', 'description', 'note'],
        exclude: []
      },
      counterpartyAccount: {
        priorities: ['交易对手账卡号', '对手账卡号', '对方账号', '对方卡号', '对手账号', '对手卡号'],
        exclude: ['本方', '交易卡号', '交易账号']
      },
      counterpartyName: {
        priorities: ['对手户名', '对方户名', '交易对方', '对手名称', '对方名称', '对方姓名'],
        exclude: ['本方', '本账户']
      },
      counterpartyBank: {
        priorities: ['对手开户银行', '对方开户行', '对手银行', '对方银行'],
        exclude: ['本方']
      }
    };

    const mapping = {};
    const lowerHeaders = headers.map(h => h?.toLowerCase().trim() || '');

    for (const [fieldName, config] of Object.entries(fieldConfigs)) {
      const matchedIndex = this.findMatchingColumn(headers, lowerHeaders, config.priorities, config.exclude);
      if (matchedIndex !== null && matchedIndex !== undefined) {
        mapping[fieldName] = matchedIndex;
      }
    }

    // 兼容旧代码使用的字段名
    if (mapping.counterpartyName !== undefined && mapping.opponent === undefined) {
      mapping.opponent = mapping.counterpartyName;
    }
    if (mapping.summary !== undefined && mapping.note === undefined) {
      mapping.note = mapping.summary;
    }
    if (mapping.direction !== undefined && mapping.type === undefined) {
      mapping.type = mapping.direction;
    }

    return mapping;
  }

  // 辅助方法：根据优先级和排除规则查找匹配的列索引
  findMatchingColumn(headers, lowerHeaders, priorities, excludePatterns) {
    // 遍历优先级列表（从高到低）
    for (const keyword of priorities) {
      const keywordLower = keyword.toLowerCase();

      // 在表头中搜索匹配
      for (let i = 0; i < lowerHeaders.length; i++) {
        const headerText = lowerHeaders[i];

        // 检查是否包含关键词
        if (headerText.includes(keywordLower)) {
          // 检查排除规则
          const isExcluded = excludePatterns.some(pattern =>
            headerText.includes(pattern.toLowerCase())
          );

          if (!isExcluded) {
            // 找到匹配且未被排除的列
            return i;
          }
        }
      }
    }

    // 未找到匹配
    return null;
  }

  // 建立列索引映射 - 适配新的两步架构
  // fieldMap 已经是字段名→列索引的映射（由 generalMatch 直接返回）
  buildIndexMap(headers, fieldMap) {
    console.log('🔧 建立索引映射，fieldMap:', fieldMap);

    // 新的 fieldMap 已经是 { fieldName: columnIndex } 的格式
    // 直接返回，同时进行验证
    const indexMap = {};

    for (const [stdKey, columnIndex] of Object.entries(fieldMap)) {
      // 检查是否是有效的列索引
      if (typeof columnIndex === 'number' && columnIndex >= 0 && columnIndex < headers.length) {
        indexMap[stdKey] = columnIndex;
        console.log(`✅ 字段映射: ${stdKey} -> "${headers[columnIndex]}" (索引: ${columnIndex})`);
      } else if (typeof columnIndex === 'string') {
        // 兼容旧格式：fieldMap 中存储的是表头字符串而非列索引
        // 需要反向查找列索引
        const keywordLower = columnIndex.toString().toLowerCase().trim();
        const matchedIndex = headers.findIndex(h => {
          if (!h) return false;
          return h.trim().toLowerCase() === keywordLower ||
                 h.trim().toLowerCase().includes(keywordLower);
        });

        if (matchedIndex >= 0) {
          indexMap[stdKey] = matchedIndex;
          console.log(`✅ 字段映射(兼容模式): ${stdKey} -> "${headers[matchedIndex]}" (索引: ${matchedIndex})`);
        } else {
          console.log(`❌ 字段未找到(兼容模式): ${stdKey} -> "${columnIndex}"`);
        }
      } else {
        console.log(`⚠️ 字段 ${stdKey} 的映射无效:`, columnIndex);
      }
    }

    console.log('🔧 生成的索引映射:', indexMap);
    return indexMap;
  }

  // 解析一行数据 → 标准格式
  parseRow(row, indexMap) {
    console.log('📝 解析单行数据，indexMap:', indexMap, 'row:', row);
    const get = (key) => {
      if (indexMap[key] === undefined) {
        console.log(`❌ 索引映射中未找到字段: ${key}`);
        return "";
      }
      const index = indexMap[key];
      if (index < 0 || index >= row.length) {
        console.log(`❌ 索引越界: ${key} -> ${index}, row长度: ${row.length}`);
        return "";
      }
      const value = row[index];
      const result = value !== undefined && value !== null ? String(value).trim() : "";
      console.log(`📝 ${key} -> "${result}" (索引: ${index})`);
      return result;
    };

    // 原始值
    const transTime = get("transTime");
    const amountStr = get("amount") || "0";
    const balanceStr = get("balance") || "0";
    const opponent = get("opponent");
    const note = get("note");

    // 清洗金额
    const amount = this.cleanNumber(amountStr);
    const balance = this.cleanNumber(balanceStr);

    // 判断收支类型
    let type = "";
    const amountLower = amountStr.toLowerCase();
    if (amountLower.includes("收入") || amountLower.includes("贷方") || amount >= 0) {
      type = "收入";
    } else if (amountLower.includes("支出") || amountLower.includes("借方") || amount < 0) {
      type = "支出";
    } else {
      type = amount >= 0 ? "收入" : "支出";
    }

    const result = {
      transTime,
      amount: Math.abs(amount),
      type,
      opponent,
      note,
      balance: Math.abs(balance),
      raw: row
    };

    console.log('📝 解析结果:', result);
    return result;
  }

  // 从对象中直接解析数据（支持全部标准字段）
  parseRowFromObject(row, indexMap, headers) {
    if (DEBUG) console.log('📝 从对象解析数据，indexMap:', indexMap);

    // 获取值的函数
    const get = (key) => {
      if (indexMap[key] === undefined) return "";
      const index = indexMap[key];
      if (index < 0 || index >= headers.length) return "";
      const headerKey = headers[index];
      const value = row[headerKey];
      return value !== undefined && value !== null ? String(value).trim() : "";
    };

    // ========== 核心字段：账户信息 ==========
    const cardNo = get("cardNo");
    const accountNo = get("accountNo");

    // ========== 核心字段：交易信息 ==========
    const transTime = get("transTime");
    const amountStr = get("amount") || "0";
    const balanceStr = get("balance") || "0";
    const direction = get("direction");
    const incomeExpenseType = get("incomeExpenseType");
    const transType = get("transType");
    const summary = get("summary");
    const isSuccess = get("isSuccess");

    // 清洗金额
    const amount = this.cleanNumber(amountStr);
    const balance = this.cleanNumber(balanceStr);

    // 判断收支类型（优先使用收付标志字段，否则根据金额判断）
    let calculatedIncomeExpenseType = "";
    const directionLower = direction.toLowerCase();
    if (directionLower.includes("收入") || directionLower.includes("贷") ||
        directionLower.includes("收") || directionLower.includes("进") ||
        directionLower.includes("credit")) {
      calculatedIncomeExpenseType = "收入";
    } else if (directionLower.includes("支出") || directionLower.includes("借") ||
               directionLower.includes("支") || directionLower.includes("出") ||
               directionLower.includes("debit")) {
      calculatedIncomeExpenseType = "支出";
    } else {
      calculatedIncomeExpenseType = amount >= 0 ? "收入" : "支出";
    }

    // ========== 核心字段：对手信息 ==========
    const counterpartyAccount = get("counterpartyAccount");
    const counterpartyName = get("counterpartyName");
    const counterpartyBank = get("counterpartyBank");
    const counterpartyIdCard = get("counterpartyIdCard");

    // ========== 关键辅助字段 ==========
    const location = get("location");
    const transPlace = get("transPlace");
    const transBranch = get("transBranch");
    const ipAddress = get("ipAddress");
    const macAddress = get("macAddress");
    const serialNo = get("serialNo");
    const voucherNo = get("voucherNo");
    const cashFlag = get("cashFlag");
    const merchantName = get("merchantName");
    const merchantNo = get("merchantNo");

    // ========== 补充字段 ==========
    const voucherType = get("voucherType");
    const voucherCode = get("voucherCode");
    const tellerNo = get("tellerNo");
    const terminalNo = get("terminalNo");
    const remark = get("remark");
    const queryResult = get("queryResult");
    const queryResultReason = get("queryResultReason");
    const currency = get("currency");

    // 兼容旧代码的字段名
    const opponent = counterpartyName;
    const note = summary || remark;

    const result = {
      // 核心字段
      cardNo,
      accountNo,
      transTime,
      amount: Math.abs(amount),
      type: transType,  // 原始交易类型（如消费、转账等）
      incomeExpenseType: incomeExpenseType || calculatedIncomeExpenseType,  // 优先使用CSV中的值，否则根据direction计算
      direction,
      balance: Math.abs(balance),
      transType,
      summary,
      isSuccess,
      // 对手信息
      counterpartyAccount,
      counterpartyName,
      counterpartyBank,
      counterpartyIdCard,
      // 辅助字段
      location,
      transPlace,
      transBranch,
      ipAddress,
      macAddress,
      serialNo,
      voucherNo,
      cashFlag,
      merchantName,
      merchantNo,
      // 补充字段
      voucherType,
      voucherCode,
      tellerNo,
      terminalNo,
      remark,
      queryResult,
      queryResultReason,
      currency,
      // 兼容旧代码
      opponent,
      note,
      // 原始数据
      raw: row
    };

    if (DEBUG) console.log('📝 解析结果:', { transTime, amount, type, counterpartyName });
    return result;
  }

  // 标准化日期时间格式
  normalizeDateTime(dateStr) {
    if (!dateStr) return null;

    const str = String(dateStr).trim();
    console.log('📅 标准化日期:', str);

    // 尝试解析日期
    try {
      // 使用 dayjs 解析（如果可用）
      if (window.dayjs) {
        const parsed = window.dayjs(str);
        if (parsed.isValid()) {
          const formatted = parsed.format('YYYY/MM/DD HH:mm:ss');
          console.log('📅 dayjs标准化结果:', formatted);
          return formatted;
        }
      }

      // 使用智能解析（支持多种格式）
      const smartParsed = this.smartParseDate(str);
      if (smartParsed) {
        const formatted = this.formatDate(smartParsed);
        console.log('📅 智能解析结果:', formatted);
        return formatted;
      }

      // 使用 Date 解析作为后备
      const date = new Date(str);
      if (!isNaN(date.getTime())) {
        const formatted = this.formatDate(date);
        console.log('📅 Date解析结果:', formatted);
        return formatted;
      }
    } catch (e) {
      console.error('📅 日期解析错误:', e);
    }

    // 无法解析，返回原值
    console.log('📅 无法解析，返回原值:', str);
    return str;
  }

  // 智能解析多种日期格式
  smartParseDate(dateString) {
    if (!dateString || typeof dateString !== 'string') return null;

    const str = dateString.trim();

    const parsers = [
      // yyyy-MM-dd HH:mm:ss (最常见银行格式)
      { pattern: /^(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], m[6]) },
      // yyyy-MM-dd HH:mm
      { pattern: /^(\d{4})-(\d{1,2})-(\d{1,2})[T ](\d{1,2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], 0) },
      // yyyy-MM-dd
      { pattern: /^(\d{4})-(\d{1,2})-(\d{1,2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], 0, 0, 0) },
      // yyyy/MM/dd HH:mm:ss
      { pattern: /^(\d{4})\/(\d{1,2})\/(\d{1,2})[T ](\d{1,2}):(\d{2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], m[6]) },
      // yyyy/MM/dd HH:mm
      { pattern: /^(\d{4})\/(\d{1,2})\/(\d{1,2})[T ](\d{1,2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], 0) },
      // yyyy/MM/dd
      { pattern: /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], 0, 0, 0) },
      // yyyy.MM.dd
      { pattern: /^(\d{4})\.(\d{1,2})\.(\d{1,2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], 0, 0, 0) },
      // yyyy年MM月dd日
      { pattern: /^(\d{4})年(\d{1,2})月(\d{1,2})日$/, fn: (m) => this.createDate(m[1], m[2], m[3], 0, 0, 0) },
      // yyyy年MM月dd日 HH时mm分ss秒
      { pattern: /^(\d{4})年(\d{1,2})月(\d{1,2})日[\s]*(\d{1,2})时(\d{2})分(\d{2})秒$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], m[6]) },
      // yyyy年MM月dd日 HH时mm分
      { pattern: /^(\d{4})年(\d{1,2})月(\d{1,2})日[\s]*(\d{1,2})时(\d{2})分$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], 0) },
      // yyyy年MM月dd日 HH:mm:ss
      { pattern: /^(\d{4})年(\d{1,2})月(\d{1,2})日[\s]*(\d{1,2}):(\d{2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], m[6]) },
      // yyyy年MM月dd日 HH:mm
      { pattern: /^(\d{4})年(\d{1,2})月(\d{1,2})日[\s]*(\d{1,2}):(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], 0) },
      // yyyyMMddHHmmss (紧凑格式)
      { pattern: /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], m[4], m[5], m[6]) },
      // yyyyMMdd
      { pattern: /^(\d{4})(\d{2})(\d{2})$/, fn: (m) => this.createDate(m[1], m[2], m[3], 0, 0, 0) },
    ];

    for (const parser of parsers) {
      const match = str.match(parser.pattern);
      if (match) {
        try {
          const date = parser.fn(match);
          if (date && !isNaN(date.getTime())) {
            console.log(`📅 智能解析成功 [${parser.pattern}]: ${str}`);
            return date;
          }
        } catch (e) {
          // 继续尝试下一个
        }
      }
    }

    return null;
  }

  // 创建日期对象并验证
  createDate(year, month, day, hours = 0, minutes = 0, seconds = 0) {
    const y = parseInt(year, 10);
    const m = parseInt(month, 10);
    const d = parseInt(day, 10);
    const h = parseInt(hours, 10);
    const min = parseInt(minutes, 10);
    const s = parseInt(seconds, 10);

    // 基本范围验证
    if (y < 1900 || y > 2100) return null;
    if (m < 1 || m > 12) return null;
    if (d < 1 || d > 31) return null;
    if (h < 0 || h > 23) return null;
    if (min < 0 || min > 59) return null;
    if (s < 0 || s > 59) return null;

    // 验证月份天数
    const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const isLeapYear = (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
    if (m === 2 && isLeapYear) {
      if (d > 29) return null;
    } else {
      if (d > daysInMonth[m - 1]) return null;
    }

    return new Date(y, m - 1, d, h, min, s);
  }

  // 格式化日期
  formatDate(date) {
    if (!(date instanceof Date)) return null;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${year}/${month}/${day} ${hours}:${minutes}:${seconds}`;
  }

  // 清洗数字（去掉 ¥ , 空格 等）
  cleanNumber(str) {
    if (!str) return 0;
    // 移除所有非数字、小数点、负号的字符
    const numStr = str.replace(/[^\d\-.]/g, "");
    const num = parseFloat(numStr);
    return isNaN(num) ? 0 : num;
  }

  // 转换为标准字段格式 - 严格按照映射关系转换
  // 第二步：同步列数据 - 完全依赖第一步建立的映射
  convertToStandardFields(parsedRow, headers) {
    if (DEBUG) console.log('🔄 转换标准字段');
    const standardFields = {};

    // ========== 核心字段 ==========
    // 严格使用 parsedRow 中的值（由 parseRowFromObject 严格按照索引映射提取）
    if (parsedRow.transTime) standardFields.date = parsedRow.transTime;
    if (parsedRow.amount !== undefined && parsedRow.amount !== null) standardFields.amount = parsedRow.amount;
    if (parsedRow.balance !== undefined && parsedRow.balance !== null) standardFields.balance = parsedRow.balance;
    if (parsedRow.direction) standardFields.direction = parsedRow.direction;
    if (parsedRow.transType) standardFields.transType = parsedRow.transType;
    if (parsedRow.summary) standardFields.description = parsedRow.summary;
    if (parsedRow.type) standardFields.type = parsedRow.type;
    if (parsedRow.incomeExpenseType) standardFields.incomeExpenseType = parsedRow.incomeExpenseType;
    if (parsedRow.isSuccess) standardFields.isSuccess = parsedRow.isSuccess;

    // ========== 账户信息 ==========
    // 本方卡号/账号（已在 parseRowFromObject 中严格区分本方/对方）
    if (parsedRow.cardNo) standardFields.cardNumber = parsedRow.cardNo;
    if (parsedRow.accountNo) standardFields.accountNumber = parsedRow.accountNo;

    // ========== 对手信息 ==========
    // 对手信息（已在 parseRowFromObject 中严格区分）
    if (parsedRow.counterpartyName) standardFields.counterparty = parsedRow.counterpartyName;
    if (parsedRow.counterpartyAccount) standardFields.counterpartyAccount = parsedRow.counterpartyAccount;
    if (parsedRow.counterpartyBank) standardFields.counterpartyBank = parsedRow.counterpartyBank;
    if (parsedRow.counterpartyIdCard) standardFields.counterpartyIdCard = parsedRow.counterpartyIdCard;

    // ========== 辅助字段 ==========
    if (parsedRow.location) standardFields.location = parsedRow.location;
    if (parsedRow.transBranch) standardFields.transBranch = parsedRow.transBranch;
    if (parsedRow.transPlace) standardFields.transPlace = parsedRow.transPlace;
    if (parsedRow.ipAddress) standardFields.ipAddress = parsedRow.ipAddress;
    if (parsedRow.macAddress) standardFields.macAddress = parsedRow.macAddress;
    if (parsedRow.serialNo) standardFields.serialNo = parsedRow.serialNo;
    if (parsedRow.voucherNo) standardFields.voucherNo = parsedRow.voucherNo;
    if (parsedRow.cashFlag) standardFields.cashFlag = parsedRow.cashFlag;
    if (parsedRow.merchantName) standardFields.merchantName = parsedRow.merchantName;
    if (parsedRow.merchantNo) standardFields.merchantNo = parsedRow.merchantNo;

    // ========== 补充字段 ==========
    if (parsedRow.voucherType) standardFields.voucherType = parsedRow.voucherType;
    if (parsedRow.voucherCode) standardFields.voucherCode = parsedRow.voucherCode;
    if (parsedRow.tellerNo) standardFields.tellerNo = parsedRow.tellerNo;
    if (parsedRow.terminalNo) standardFields.terminalNo = parsedRow.terminalNo;
    if (parsedRow.remark) standardFields.remark = parsedRow.remark;
    if (parsedRow.queryResult) standardFields.queryResult = parsedRow.queryResult;
    if (parsedRow.queryResultReason) standardFields.queryResultReason = parsedRow.queryResultReason;
    if (parsedRow.currency) standardFields.currency = parsedRow.currency;

    // ========== 兼容旧代码字段（仅当新字段不存在时）==========
    if (!standardFields.cardNumber && parsedRow.cardNo) standardFields.cardNumber = parsedRow.cardNo;
    if (!standardFields.accountNumber && parsedRow.accountNo) standardFields.accountNumber = parsedRow.accountNo;
    if (!standardFields.counterparty && parsedRow.counterpartyName) standardFields.counterparty = parsedRow.counterpartyName;
    if (!standardFields.description && parsedRow.summary) standardFields.description = parsedRow.summary;

    if (DEBUG) console.log('🔄 标准字段结果:', Object.keys(standardFields));
    return standardFields;
  }

  // 保留原有方法用于兼容性
  detectDelimiter(text, sampleSize = 1024) {
    const sample = text.slice(0, Math.min(text.length, sampleSize));

    // 常见分隔符
    const delimiters = [
      { char: ',', name: 'comma', count: 0 },
      { char: ';', name: 'semicolon', count: 0 },
      { char: '\t', name: 'tab', count: 0 },
      { char: '|', name: 'pipe', count: 0 }
    ];

    // 统计分隔符出现次数
    delimiters.forEach(delimiter => {
      delimiter.count = (sample.match(new RegExp(`\\${delimiter.char}`, 'g')) || []).length;
    });

    // 选择出现次数最多的分隔符
    const bestDelimiter = delimiters.reduce((best, current) =>
      current.count > best.count ? current : best
    );

    return bestDelimiter.count > 0 ? bestDelimiter.char : ',';
  }

  // 读取文件头部
  readFileHeader(file, bytes) {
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

  // 检查UTF-8有效性
  isValidUTF8(buffer) {
    try {
      const decoder = new TextDecoder('utf-8');
      decoder.decode(buffer.slice(0, Math.min(buffer.length, 1024)));
      return true;
    } catch {
      return false;
    }
  }

  // 检查是否包含中文
  containsChinese(text) {
    const chineseRegex = /[\u4e00-\u9fff]/;
    return chineseRegex.test(text);
  }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CSVParser;
}

// 浏览器全局变量
if (typeof window !== 'undefined') {
  window.CSVParser = CSVParser;
}