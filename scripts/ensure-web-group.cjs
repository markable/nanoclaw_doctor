#!/usr/bin/env node

// Script to ensure the web group is always properly registered and configured

const fs = require('fs');
const path = require('path');
const { open } = require('sqlite3');

console.log('🔧 Ensuring web group is properly configured...');

function ensureWebGroup() {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database('./store/messages.db', (err) => {
      if (err) {
        console.error('❌ Error opening database:', err.message);
        reject(err);
        return;
      }

      console.log('✅ Database connected');

      // 1. Register the web group if it doesn't exist
      db.get('SELECT jid FROM registered_groups WHERE jid = ?', ['ws:web'], (err, row) => {
        if (err) {
          console.error('❌ Error checking existing group:', err.message);
          db.close();
          reject(err);
          return;
        }

        if (!row) {
          console.log('📝 Registering web group...');
          db.run(
            `INSERT INTO registered_groups (jid, name, folder, is_main, requires_trigger)
             VALUES (?, 'Web Client', 'web', 0, 0)`,
            ['ws:web'],
            function(err) {
              if (err) {
                console.error('❌ Error registering web group:', err.message);
                db.close();
                reject(err);
                return;
              }
              console.log('✅ Web group registered');
              continueAfterGroupRegistration();
            }
          );
        } else {
          console.log('✅ Web group already exists');
          continueAfterGroupRegistration();
        }
      });

      function continueAfterGroupRegistration() {
        // 2. Reset router state to ensure messages are processed
        db.get('SELECT value FROM router_state WHERE key = ?', ['last_agent_timestamp'], (err, row) => {
          if (err) {
            console.error('❌ Error checking router state:', err.message);
            db.close();
            reject(err);
            return;
          }

          if (row) {
            console.log('🔄 Resetting message processing cursor...');
            db.run(
              'UPDATE router_state SET value = ? WHERE key = ?',
              ['{}', 'last_agent_timestamp'],
              function(err) {
                if (err) {
                  console.error('❌ Error resetting cursor:', err.message);
                  db.close();
                  reject(err);
                  return;
                }
                console.log('✅ Message cursor reset');
                continueAfterReset();
              }
            );
          } else {
            console.log('🔄 Initializing message processing cursor...');
            db.run(
              'INSERT INTO router_state (key, value) VALUES (?, ?)',
              ['last_agent_timestamp', '{}'],
              function(err) {
                if (err) {
                  console.error('❌ Error initializing cursor:', err.message);
                  db.close();
                  reject(err);
                  return;
                }
                console.log('✅ Message cursor initialized');
                continueAfterReset();
              }
            );
          }
        });
      }

      function continueAfterReset() {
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
        db.get('SELECT COUNT(*) as count FROM messages WHERE chat_jid = ? AND timestamp < datetime("now", "-7 days")',
          ['ws:web'], (err, row) => {
          if (err) {
            console.error('❌ Error checking old messages:', err.message);
            db.close();
            reject(err);
            return;
          }

          if (row.count > 0) {
            console.log(`🧹 Cleaning up ${row.count} old messages...`);
            db.run(
              'DELETE FROM messages WHERE chat_jid = ? AND timestamp < datetime("now", "-7 days")',
              ['ws:web'],
              function(err) {
                if (err) {
                  console.error('❌ Error cleaning up old messages:', err.message);
                  db.close();
                  reject(err);
                  return;
                }
                console.log('✅ Old messages cleaned up');
                finish();
              }
            );
          } else {
            console.log('✅ No old messages to clean up');
            finish();
          }
        });
      }

      function finish() {
        db.close((err) => {
          if (err) {
            console.error('❌ Error closing database:', err.message);
            reject(err);
            return;
          }

          console.log('\n🎉 Web group configuration completed successfully!');
          console.log('You can now access the frontend at: http://localhost:3000/websocket-client.html');
          console.log('\nTo make this permanent, run:');
          console.log('  chmod +x scripts/ensure-web-group.cjs');
          console.log('  sudo cp scripts/ensure-web-group.cjs /usr/local/bin/ensure-nanoclaw-web');
          console.log('  ensure-nanoclaw-web');
          resolve();
        });
      }
    });
  });
}

ensureWebGroup().catch((err) => {
  console.error('❌ Script failed:', err.message);
  process.exit(1);
});