import WebSocket from 'ws';

console.log('🔍 Testing WebSocket connection...');

const ws = new WebSocket('ws://localhost:8080');

// 设置超时
const timeout = setTimeout(() => {
    console.log('\n⏰ Timeout reached, closing connection');
    ws.close();
}, 10000);

ws.on('open', () => {
    console.log('✅ Connected successfully!');

    // 获取 chat ID
    console.log('\n📝 Requesting chat ID...');
    ws.send(JSON.stringify({ type: 'chatid' }));

    // 等待 2 秒再发送消息
    setTimeout(() => {
        console.log('\n📝 Sending test message...');
        ws.send(JSON.stringify({
            type: 'message',
            content: 'Hello test message',
            chatName: 'Test Chat',
            senderName: 'Test User'
        }));
    }, 2000);
});

ws.on('message', (data) => {
    const message = JSON.parse(data);
    console.log('\n📨 Received:', JSON.stringify(message, null, 2));

    if (message.message) {
        console.log('✅ Got response from agent!');
        clearTimeout(timeout);
        ws.close();
    }
});

ws.on('error', (err) => {
    console.error('❌ Error:', err.message);
    clearTimeout(timeout);
});

ws.on('close', () => {
    console.log('\n🔌 Connection closed');
    clearTimeout(timeout);
});