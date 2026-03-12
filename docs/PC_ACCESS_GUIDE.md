# NanoClaw 访问指南（从 PC 访问服务器）

## 服务器信息

- **服务器 IP**: `10.20.19.51` (eno1 网卡)
- **备用 IP**: `192.168.60.187` (eno2 网卡)
- **WebSocket 服务**: `ws://10.20.19.51:8080`
- **Web 服务端口**: `3001`

## 前提条件

✅ **必须能 ping 通服务器至少一个 IP 地址**

如果两个都 ping 不通，说明网络完全不通，需要：
1. 检查网络配置
2. 确认服务器和 PC 在同一局域网
3. 检查是否有防火墙/路由器限制

---

## 访问方式

### 方式 1：同局域网（推荐）

如果你的 PC 和服务器在同一局域网，直接访问：

```
http://10.20.19.51:3001/websocket-client
```

或备用地址：

```
http://192.168.60.187:3001/websocket-client
```

**测试连接**：
```bash
# 在 PC 上 ping 服务器
ping 10.20.19.51
# 或
ping 192.168.60.187
```

---

### 方式 2：SSH 隧道（最简单）

无论是否在同一局域网，SSH 隧道都可用。

**步骤：**

1. 在 PC 上运行 SSH 隧道命令：

```bash
# Windows (CMD/PowerShell)
ssh -L 3001:localhost:3001 用户名@10.20.19.51

# Linux/Mac
ssh -L 3001:localhost:3001 用户名@10.20.19.51
```

2. 输入服务器密码后保持终端运行

3. 在浏览器打开：

```
http://localhost:3001/websocket-client
```

---

### 方式 3：公网访问

如果服务器有公网 IP：

1. **开放防火墙端口**（在服务器上运行）：

```bash
# 使用 UFW
sudo ufw allow 3001
sudo ufw reload

# 或使用 iptables
sudo iptables -I INPUT -p tcp --dport 3001 -j ACCEPT
sudo apt-get install iptables-persistent
sudo netfilter-persistent save
```

2. 在浏览器访问：

```
http://服务器公网IP:3001/websocket-client
```

---

### 方式 4：内网穿透

如果服务器在 NAT 后面或有防火墙限制，使用内网穿透工具：

#### 使用 frp（推荐）

**服务器端**：
```bash
# 下载
wget https://github.com/fatedier/frp/releases/download/v0.52.3/frp_0.52.3_linux_amd64.tar.gz
tar -xzf frp_0.52.3_linux_amd64.tar.gz
cd frp_0.52.3_linux_amd64

# 创建配置文件
cat > frps.toml << 'EOF'
[common]
bind_port = 7000

[web]
type = http
custom_domains = your-domain.com
subdomain = nanoclaw
EOF

# 启动服务端
./frps -c frps.toml
```

**客户端（PC 端）**：
```bash
# 在服务器上运行
./frpc -c frpc.toml
```

然后访问：`http://your-domain.com:3001/websocket-client`

---

## 连接失败排查

### 症状 1：Ping 不通

```
C:\> ping 10.20.19.51
请求超时。
```

**原因**：网络完全不通

**解决**：
1. 检查 PC 和服务器是否在同一网络
2. 检查路由器设置
3. 联系网络管理员

---

### 症状 2：Ping 通但网页打不开

```
C:\> ping 10.20.19.51
来自 10.20.19.51 的回复: 字节=32 时间<1ms TTL=64

但浏览器打不开 http://10.20.19.51:3001/websocket-client
```

**原因**：防火墙阻止了端口

**解决**：
```bash
# 在服务器上开放端口
sudo ufw allow 3001
# 或
sudo firewall-cmd --permanent --add-port=3001/tcp
sudo firewall-cmd --reload
```

---

## 使用 WebSocket 客户端

### 1. 获取 Chat ID

打开网页后，点击"获取 Chat ID"按钮，会得到类似 `ws:1000` 的 ID。

### 2. 注册聊天

在服务器上运行：

```bash
npx tsx -e "
import { registerGroup } from '/home/lianzhengnan/atlas_RAG/nanoclaw/dist/db.js';

// 将 ws:1000 替换为实际的 Chat ID
registerGroup('ws:1000', {
  name: 'Web Client',
  folder: 'websocket_main',
  trigger: '@Andy',
  added_at: new Date().toISOString(),
  requiresTrigger: false,
  isMain: true,
});

console.log('聊天已注册！');
"
```

### 3. 开始聊天

注册成功后，直接在网页输入消息即可与 NanoClaw 对话。

---

## WebSocket API 格式

### 客户端发送

```json
{
  "type": "message",
  "content": "你好，NanoClaw",
  "chatName": "我的网页"
}
```

### 服务器响应

```json
{
  "type": "message",
  "message": "你好！有什么可以帮你的吗？",
  "chatId": "ws:1000"
}
```

### 可用命令

| 命令 | 说明 |
|--------|--------|
| `{"type": "chatid"}` | 获取当前 Chat ID |
| `{"type": "ping"}` | 测试连接状态 |

---

## 服务管理

### 重启服务

```bash
# 服务器上运行
systemctl --user restart nanoclaw
```

### 查看日志

```bash
# 服务器上运行
tail -f /home/lianzhengnan/atlas_RAG/nanoclaw/logs/nanoclaw.log
```

### 停止服务

```bash
# 服务器上运行
systemctl --user stop nanoclaw
```

---

## 注意事项

1. **WebSocket 通道不需要身份认证**，任何能连接到服务器的客户端都可以使用
2. **端口 3001 用于 HTTP 服务**（网页访问）
3. **端口 8080 用于 WebSocket 服务**（实际聊天连接）
4. 建议使用 SSH 隧道方式，最简单且安全
5. 如需修改端口，编辑 `.env` 文件中的 `WEBSOCKET_PORT` 和重启服务
