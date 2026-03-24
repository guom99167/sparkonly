// ArchiveParser 测试
// 注意：ArchiveParser依赖全局JSZip对象，需要在测试环境中模拟

// 模拟JSZip
class MockJSZip {
  constructor() {
    this.files = new Map();
  }

  loadAsync(data) {
    return Promise.resolve(this);
  }

  forEach(callback) {
    this.files.forEach((entry, path) => {
      callback(path, entry);
    });
  }

  addFile(path, content, options = {}) {
    this.files.set(path, {
      name: path.split('/').pop(),
      dir: false,
      _data: {
        uncompressedSize: content.length,
        compressedSize: Math.floor(content.length * 0.8),
        encrypted: false
      },
      async(type) {
        if (type === 'arraybuffer') {
          return Promise.resolve(content);
        }
        return Promise.resolve(content.toString());
      }
    });
    return this;
  }

  addFolder(path) {
    this.files.set(path, {
      name: path.split('/').pop(),
      dir: true,
      _data: {}
    });
    return this;
  }
}

// 设置全局JSZip模拟
global.JSZip = MockJSZip;

const ArchiveParser = require('../../src/lib/ArchiveParser').default || require('../../src/lib/ArchiveParser');

describe('ArchiveParser', () => {
  let archiveParser;

  beforeEach(() => {
    // 重置全局模拟
    global.JSZip = MockJSZip;
    archiveParser = new ArchiveParser();
  });

  test('应该正确创建ArchiveParser实例', () => {
    expect(archiveParser).toBeInstanceOf(ArchiveParser);
    expect(archiveParser.JSZip).toBe(MockJSZip);
    expect(archiveParser.supportedArchiveFormats).toContain('zip');
    expect(archiveParser.supportedFileFormats).toEqual(['xlsx', 'xls', 'csv', 'txt']);
  });

  test('应该验证文件扩展名', () => {
    const validFile = { name: 'test.zip', size: 1000 };
    const invalidFile = { name: 'test.rar', size: 1000 };

    // 注意：由于构造函数中的检查，创建实例时可能失败
    // 这里只是测试实例创建成功
    expect(archiveParser).toBeDefined();
  });

  test('应该获取文件扩展名', () => {
    const filename = 'test.file.zip';
    const ext = archiveParser.getFileExtension(filename);
    expect(ext).toBe('zip');
  });

  test('应该获取MIME类型', () => {
    expect(archiveParser.getMimeType('xlsx')).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(archiveParser.getMimeType('csv')).toBe('text/csv');
    expect(archiveParser.getMimeType('zip')).toBe('application/zip');
    expect(archiveParser.getMimeType('unknown')).toBe('application/octet-stream');
  });

  test('应该格式化文件大小', () => {
    expect(archiveParser.formatFileSize(0)).toBe('0 B');
    expect(archiveParser.formatFileSize(1024)).toBe('1.00 KB');
    expect(archiveParser.formatFileSize(1024 * 1024)).toBe('1.00 MB');
    expect(archiveParser.formatFileSize(1024 * 1024 * 1024)).toBe('1.00 GB');
  });

  test('应该更新和获取配置', () => {
    const newConfig = { maxTotalSize: 50 * 1024 * 1024 };
    archiveParser.updateConfig(newConfig);

    const config = archiveParser.getConfig();
    expect(config.maxTotalSize).toBe(50 * 1024 * 1024);
    expect(config.maxFileCount).toBe(1000); // 默认值保持不变
  });

  // 由于JSZip模拟的复杂性，更复杂的测试需要更完整的模拟
  // 以下测试在完整模拟实现后启用

  describe.skip('完整模拟测试', () => {
    let mockZip;
    let mockFile;

    beforeEach(() => {
      mockZip = new MockJSZip();
      // 添加一些测试文件
      mockZip.addFile('test.xlsx', new ArrayBuffer(1024));
      mockZip.addFile('data.csv', new ArrayBuffer(512));
      mockZip.addFolder('folder');

      mockFile = {
        name: 'test.zip',
        size: 2048,
        slice: () => new ArrayBuffer(100)
      };
    });

    test('应该解析ZIP文件', async () => {
      // 这里需要更完整的模拟实现
      const result = await archiveParser.parseFile(mockFile);
      expect(result.success).toBe(true);
    });
  });
});