import WebSocket from 'ws';

console.log('🔍 Debug WebSocket connection to ws://localhost:8080...');

const ws = new WebSocket('ws://localhost:8080');

ws.on('open', () => {
    console.log('✅ Connected successfully!');

    // Step 1: Get chat ID
    console.log('\n📝 Step 1: Getting chat ID...');
    ws.send(JSON.stringify({ type: 'chatid' }));
});

ws.on('message', (data) => {
    const message = JSON.parse(data);
    console.log('\n📨 Received message:', JSON.stringify(message, null, 2));

    if (message.type === 'chatid') {
        console.log('✅ Chat ID received:', message.chatId);

        // Step 2: Send a test message
        console.log('\n📝 Step 2: Sending test message...');
        ws.send(JSON.stringify({
            type: 'message',
            content: 'Hello from debug script',
            chatName: 'Debug Chat',
            senderName: 'Debug User'
        }));
    }

    if (message.message) {
        console.log('✅ Received response:', message.message);
        ws.close();
    }

    if (message.type === 'error') {
        console.log('❌ Error:', message.message);
        ws.close();
    }
});

ws.on('error', (err) => {
    console.error('❌ WebSocket error:', err.message);
});

ws.on('close', (code, reason) => {
    console.log('\n🔌 Connection closed:', code, reason.toString());
    console.log('\n📊 Debug info:');
    console.log('- WebSocket status: Should show successful connection and message exchange');
    console.log('- Check database: Messages should be stored in messages table');
    console.log('- Check container: Agent should process and respond');
});