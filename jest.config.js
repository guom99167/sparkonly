// Jest配置文件
module.exports = {
  // 测试环境
  testEnvironment: 'jsdom',

  // 测试文件匹配模式
  testMatch: [
    '<rootDir>/tests/**/*.test.js',
    '<rootDir>/tests/**/*.spec.js'
  ],

  // 忽略的测试路径
  testPathIgnorePatterns: [
    '/node_modules/',
    '/dist/',
    '/build/'
  ],

  // 模块文件扩展名
  moduleFileExtensions: ['js', 'json'],

  // 模块名映射（用于模拟）
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@lib/(.*)$': '<rootDir>/src/lib/$1',
    '^@utils/(.*)$': '<rootDir>/src/lib/utils/$1'
  },

  // 收集测试覆盖率
  collectCoverage: true,
  collectCoverageFrom: [
    'src/lib/**/*.js',
    '!src/lib/**/*.test.js',
    '!src/lib/**/*.spec.js'
  ],
  coverageDirectory: '<rootDir>/coverage',
  coverageReporters: ['html', 'text', 'lcov'],

  // 覆盖率阈值
  coverageThreshold: {
    global: {
      branches: 50,
      functions: 50,
      lines: 50,
      statements: 50
    }
  },

  // 测试前执行的文件
  setupFiles: [],

  // 每个测试文件前执行的文件
  setupFilesAfterEnv: [],

  // 测试超时时间
  testTimeout: 10000,

  // 是否显示测试进度
  verbose: true,

  // 是否在测试运行期间报告每个单独的测试
  reporters: ['default'],

  // 监听模式忽略的文件
  watchPathIgnorePatterns: [
    '/node_modules/',
    '/coverage/'
  ]
};