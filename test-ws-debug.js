import WebSocket from 'ws';

console.log('🔍 Detailed WebSocket test...');

const ws = new WebSocket('ws://localhost:8080');

ws.on('open', () => {
    console.log('✅ Connected');

    // Send chatid request
    console.log('\n1. Sending chatid request...');
    ws.send(JSON.stringify({ type: 'chatid' }));

    // After a delay, send a message
    setTimeout(() => {
        console.log('\n2. Sending test message...');
        const testMsg = {
            type: 'message',
            content: 'Test message from debug script',
            chatName: 'Debug Chat',
            senderName: 'Debug User'
        };
        console.log('Sending:', JSON.stringify(testMsg));
        ws.send(JSON.stringify(testMsg));
    }, 2000);

    // Keep connection open for 10 seconds
    setTimeout(() => {
        console.log('\n⏰ Closing connection after 10 seconds');
        ws.close();
    }, 10000);
});

ws.on('message', (data) => {
    const msg = JSON.parse(data.toString());
    console.log('\n📨 Received:', JSON.stringify(msg, null, 2));

    if (msg.type === 'chatid') {
        console.log('\n✅ Got chat ID:', msg.chatId);
    }

    if (msg.type === 'message') {
        console.log('\n✅ Got response from agent!');
    }
});

ws.on('error', (err) => {
    console.error('\n❌ Error:', err.message);
});

ws.on('close', () => {
    console.log('\n🔌 Connection closed');

    // Check database 3 seconds after closing
    setTimeout(() => {
        const { exec } = require('child_process');
        exec('sqlite3 store/messages.db "SELECT content, timestamp FROM messages WHERE chat_jid = \"ws:web\" ORDER BY timestamp DESC LIMIT 1;"', (err, stdout) => {
            if (err) {
                console.error('\n❌ Database error:', err.message);
                return;
            }
            console.log('\n📊 Latest message in database:');
            if (stdout.trim()) {
                console.log(stdout);
            } else {
                console.log('No messages found for ws:web');
            }
        });
    }, 3000);
});