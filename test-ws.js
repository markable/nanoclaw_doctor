import WebSocket from 'ws';

console.log('Testing WebSocket connection to ws://localhost:8080...');

const ws = new WebSocket('ws://localhost:8080');

ws.on('open', () => {
    console.log('✅ Connected successfully!');

    // Get chat ID
    console.log('Requesting chat ID...');
    ws.send(JSON.stringify({ type: 'chatid' }));

    // Test sending a message
    setTimeout(() => {
        console.log('Sending test message...');
        ws.send(JSON.stringify({
            type: 'message',
            content: 'Hello from test script',
            chatName: 'Test Chat',
            senderName: 'Test User'
        }));
    }, 1000);
});

ws.on('message', (data) => {
    const message = JSON.parse(data);
    console.log('📨 Received:', message);

    if (message.type === 'chatid') {
        console.log('✅ Chat ID received:', message.chatId);
    }

    if (message.message) {
        console.log('✅ Response received:', message.message);
    }
});

ws.on('error', (err) => {
    console.error('❌ Error:', err.message);
});

ws.on('close', (code, reason) => {
    console.log('🔌 Connection closed:', code, reason.toString());
});