# AVA Life 部署指南

## 🚀 部署选项

AVA Life 支持多种部署方式，您可以根据需求选择最适合的方案：

### 1. 本地部署 (推荐)

适用于本地开发和测试，无需 Docker 环境：

```bash
# 一键部署
npm run deploy

# 或者使用脚本
./deploy-local.sh
```

部署完成后：
- 前端: http://localhost:4173
- 后端 API: http://localhost:3001/api
- 数据库: localhost:5432
- Redis: localhost:6379

停止服务：
```bash
npm run stop:local
# 或者
./stop-local.sh
```

### 2. Docker 部署

适用于生产环境的完整容器化部署：

```bash
# 确保 Docker 正在运行
npm run deploy:docker
# 或者
./deploy.sh
```

部署完成后：
- 前端: http://localhost:3000
- 后端 API: http://localhost:3001/api
- PostgreSQL: localhost:5432
- Redis: localhost:6379

### 3. Vercel 云部署

适用于云端托管部署：

```bash
# 部署到 Vercel
npm run deploy:vercel
```

## 📋 环境要求

### 本地部署
- Node.js 18+
- pnpm 包管理器
- PostgreSQL 15+ (可选，Docker 会自动启动)
- Redis 7+ (可选，Docker 会自动启动)

### Docker 部署
- Docker 20+
- Docker Compose
- 至少 2GB 可用内存

### Vercel 部署
- Vercel CLI
- Vercel 账户

## 🔧 环境配置

### 数据库配置
默认配置已包含在 `.env.production` 文件中：
```
DATABASE_URL=postgresql://ava_user:ava_password@localhost:5432/ava_life_db
REDIS_URL=redis://localhost:6379
```

### API 配置
```
PORT=3001
NODE_ENV=production
```

### 前端配置
```
VITE_API_URL=http://localhost:3001/api
```

## 🎯 部署验证

部署完成后，可以通过以下方式验证：

1. **健康检查**
   ```bash
   curl http://localhost:3001/api/metrics/system
   ```

2. **前端访问**
   打开浏览器访问 http://localhost:4173 (本地) 或 http://localhost:3000 (Docker)

3. **管理面板**
   访问 `/admin` 路径查看管理界面

## 🛠️ 故障排除

### Docker 部署问题
- 确保 Docker 守护进程正在运行
- 检查端口是否被占用 (3000, 3001, 5432, 6379)
- 查看日志：`docker-compose logs -f`

### 本地部署问题
- 确保 Node.js 版本 18+
- 检查依赖安装：`pnpm install`
- 查看构建错误：`npm run build:all`

### 数据库连接问题
- 确认 PostgreSQL 正在运行
- 检查数据库凭据
- 验证网络连接

## 📊 监控与管理

### 服务状态
- Docker: `docker-compose ps`
- 本地: `ps aux | grep -E '(node|vite)'`

### 日志查看
- Docker: `docker-compose logs -f [service-name]`
- 本地: 查看控制台输出

### 性能监控
访问管理面板的 Metrics 部分查看系统性能指标。

## 🔄 更新部署

### 代码更新
```bash
# 拉取最新代码
git pull

# 重新部署
npm run deploy
```

### Docker 更新
```bash
docker-compose pull
docker-compose up -d
```

## 🎉 完成

恭喜！您的 AVA Life 系统已成功部署。现在您可以：
- 访问管理面板配置系统
- 监控 AI 生命周期循环
- 查看系统指标和日志
- 管理感知、人格和行为配置

如有问题，请查看日志或联系技术支持。