#!/usr/bin/env node

// Script to ensure the web group is always properly registered and configured

import fs from 'fs';
import path from 'path';
import { open } from 'sqlite3';

console.log('🔧 Ensuring web group is properly configured...');

async function ensureWebGroup() {
  // Open database
  const db = await open({
    filename: './store/messages.db',
    driver: sqlite3.Database
  });

  try {
    // 1. Register the web group if it doesn't exist
    const existingGroup = await db.get(
      'SELECT jid FROM registered_groups WHERE jid = ?',
      ['ws:web']
    );

    if (!existingGroup) {
      console.log('📝 Registering web group...');
      await db.run(
        `INSERT INTO registered_groups (jid, name, folder, is_main, requires_trigger)
         VALUES (?, 'Web Client', 'web', 0, 0)`,
        ['ws:web']
      );
      console.log('✅ Web group registered');
    } else {
      console.log('✅ Web group already exists');
    }

    // 2. Reset router state to ensure messages are processed
    const currentState = await db.get(
      'SELECT value FROM router_state WHERE key = ?',
      ['last_agent_timestamp']
    );

    if (currentState) {
      console.log('🔄 Resetting message processing cursor...');
      await db.run(
        'UPDATE router_state SET value = ? WHERE key = ?',
        ['{}', 'last_agent_timestamp']
      );
      console.log('✅ Message cursor reset');
    } else {
      console.log('🔄 Initializing message processing cursor...');
      await db.run(
        'INSERT INTO router_state (key, value) VALUES (?, ?)',
        ['last_agent_timestamp', '{}']
      );
      console.log('✅ Message cursor initialized');
    }

    // 3. Create web group directory if it doesn't exist
    const webDir = path.join('./groups', 'web');
    if (!fs.existsSync(webDir)) {
      console.log('📁 Creating web group directory...');
      fs.mkdirSync(webDir, { recursive: true });

      // Create CLAUDE.md for web group
      const claudeMd = path.join(webDir, 'CLAUDE.md');
      if (!fs.existsSync(claudeMd)) {
        fs.writeFileSync(claudeMd, `# Web Group Memory

This group handles WebSocket connections from web clients.

## Configuration
- JID: ws:web
- Channel: WebSocket
- Trigger: Not required (frontend-friendly)

## Notes
- Messages are processed immediately without requiring trigger prefix
- Suitable for web UI and automated clients
`);
        console.log('✅ Web group memory created');
      }
    }

    // 4. Clean up old messages that might cause issues
    const oldMessagesCount = await db.get(
      'SELECT COUNT(*) as count FROM messages WHERE chat_jid = ? AND timestamp < datetime("now", "-7 days")',
      ['ws:web']
    );

    if (oldMessagesCount.count > 0) {
      console.log(`🧹 Cleaning up ${oldMessagesCount.count} old messages...`);
      await db.run(
        'DELETE FROM messages WHERE chat_jid = ? AND timestamp < datetime("now", "-7 days")',
        ['ws:web']
      );
      console.log('✅ Old messages cleaned up');
    }

    console.log('\\n🎉 Web group configuration completed successfully!');
    console.log('You can now access the frontend at: http://localhost:3000/websocket-client.html');

  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  } finally {
    await db.close();
  }
}

ensureWebGroup();