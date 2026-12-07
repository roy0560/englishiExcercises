module.exports = {
  apps: [
    {
      name: 'grammarflow',
      script: 'server/index.js',
      instances: 1, // SQLite 单实例写入最稳定，2C4G 轻松支撑数千并发读
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
      },
    },
  ],
};
