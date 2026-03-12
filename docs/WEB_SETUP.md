# NanoClaw Web Interface Setup Guide

## 问题解决

每次重新访问前端时遇到的问题的根本原因和解决方案。

## 问题分析

### 1. 消息处理游标问题
```sql
-- 问题：last_agent_timestamp 停留在旧时间戳
SELECT value FROM router_state WHERE key = 'last_agent_timestamp';
-- 可能结果：{"ws:web":"2026-03-10T12:59:12.804Z"}
```
- **原因**：Agent 处理消息后，游标停留在旧时间戳
- **影响**：新消息虽然存储，但不会被处理

### 2. WebSocket 连接 ID 变化
- **原因**：旧版本可能每次连接都分配新 ID
- **影响**：前端获取的 Chat ID 每次都不同

### 3. 服务状态不一致
- **原因**：重启后数据库状态没有正确重置
- **影响**：WebSocket 消息无法正常处理

## 解决方案

### 1. 自动化脚本
创建了 `scripts/ensure-web-group.sh` 脚本，自动：
- 注册 `ws:web` 组
- 重置消息处理游标
- 创建必要的目录和配置文件
- 清理旧消息

### 2. Systemd 服务配置
修改了 `nanoclaw.service`，添加了启动前的配置步骤：
```ini
ExecStartPre=/bin/bash -c "cd /home/lianzhengnan/atlas_RAG/nanoclaw && ./scripts/ensure-web-group.sh"
```

### 3. 全局检查脚本
创建了 `~/.local/bin/ensure-nanoclaw-web`，可以：
- 检查 NanoClaw 服务状态
- 运行配置脚本
- 测试 Web 和 WebSocket 连接

### 4. 开机自启动
通过 crontab 设置开机自动运行：
```crontab
@reboot ~/.local/bin/ensure-nanoclaw-web
```

## 使用方法

### 手动运行配置
```bash
# 确保前端可用
./scripts/ensure-web-group.sh

# 或使用全局脚本
~/.local/bin/ensure-nanoclaw-web
```

### 访问前端
```
http://localhost:3000/websocket-client
```

### 系统管理
```bash
# 启动服务
systemctl --user start nanoclaw

# 查看状态
systemctl --user status nanoclaw

# 查看日志
journalctl --user -u nanoclaw -f

# 重启服务
systemctl --user restart nanoclaw
```

## 故障排除

### 1. 端口检查
```bash
# 检查端口是否监听
ss -tlnp | grep -E ':(3000|8080)'

# 测试 HTTP 服务
curl -I http://localhost:3000/

# 测试 WebSocket 服务
echo "" | nc localhost 8080
```

### 2. 数据库检查
```bash
# 检查 web 组注册
sqlite3 store/messages.db "SELECT jid, name FROM registered_groups WHERE jid = 'ws:web';"

# 检查消息游标
sqlite3 store/messages.db "SELECT value FROM router_state WHERE key = 'last_agent_timestamp';"

# 查看最新消息
sqlite3 store/messages.db "SELECT content, timestamp FROM messages WHERE chat_jid = 'ws:web' ORDER BY timestamp DESC LIMIT 5;"
```

### 3. 容器检查
```bash
# 查看 NanoClaw 容器
docker ps | grep nanoclaw

# 查看容器日志
docker logs --tail 20 nanoclaw-web-<container-id>
```

## 预防措施

1. **定期清理**：脚本会自动清理 7 天前的旧消息
2. **自启动**：通过 systemd 和 crontab 确保服务自动启动
3. **前置配置**：服务启动前自动检查和配置
4. **状态监控**：全局脚本会定期检查服务状态

## 相关文件

- `scripts/ensure-web-group.sh` - Web 组配置脚本
- `~/.local/bin/ensure-nanoclaw-web` - 全局检查脚本
- `~/.config/systemd/user/nanoclaw.service` - Systemd 服务配置
- `crontab` - 开机自启动任务

通过以上配置，NanoClaw 的前端界面将始终保持可用状态，无需手动干预。