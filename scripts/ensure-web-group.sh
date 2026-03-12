#!/bin/bash

# Script to ensure the web group is always properly registered and configured
# This script uses sqlite3 command line tool

echo "🔧 Ensuring web group is properly configured..."

# Check if sqlite3 is available
if ! command -v sqlite3 &> /dev/null; then
    echo "❌ sqlite3 is not installed. Installing..."
    # Try to install based on distribution
    if command -v apt-get &> /dev/null; then
        sudo apt-get update && sudo apt-get install -y sqlite3
    elif command -v yum &> /dev/null; then
        sudo yum install -y sqlite
    elif command -v dnf &> /dev/null; then
        sudo dnf install -y sqlite
    else
        echo "❌ Please install sqlite3 manually"
        exit 1
    fi
fi

# Check if database exists
if [ ! -f "store/messages.db" ]; then
    echo "❌ Database not found at store/messages.db"
    exit 1
fi

# 1. Register the web group if it doesn't exist
echo "📝 Checking web group registration..."
if ! sqlite3 store/messages.db "SELECT jid FROM registered_groups WHERE jid = 'ws:web';" | grep -q "ws:web"; then
    echo "Registering web group..."
    sqlite3 store/messages.db "INSERT INTO registered_groups (jid, name, folder, is_main, requires_trigger) VALUES ('ws:web', 'Web Client', 'web', 0, 0);"
    echo "✅ Web group registered"
else
    echo "✅ Web group already exists"
fi

# 2. Reset router state to ensure messages are processed
echo "🔄 Resetting message processing cursor..."
sqlite3 store/messages.db "INSERT OR REPLACE INTO router_state (key, value) VALUES ('last_agent_timestamp', '{}');"
echo "✅ Message cursor reset"

# 3. Create web group directory if it doesn't exist
WEB_DIR="groups/web"
if [ ! -d "$WEB_DIR" ]; then
    echo "📁 Creating web group directory..."
    mkdir -p "$WEB_DIR"

    # Create CLAUDE.md for web group
    cat > "$WEB_DIR/CLAUDE.md" << 'EOF'
# Web Group Memory

This group handles WebSocket connections from web clients.

## Configuration
- JID: ws:web
- Channel: WebSocket
- Trigger: Not required (frontend-friendly)

## Notes
- Messages are processed immediately without requiring trigger prefix
- Suitable for web UI and automated clients
EOF
    echo "✅ Web group memory created"
fi

# 4. Clean up old messages that might cause issues
echo "🧹 Cleaning up old messages..."
OLD_COUNT=$(sqlite3 store/messages.db "SELECT COUNT(*) FROM messages WHERE chat_jid = 'ws:web' AND timestamp < datetime('now', '-7 days');")
if [ "$OLD_COUNT" -gt 0 ]; then
    sqlite3 store/messages.db "DELETE FROM messages WHERE chat_jid = 'ws:web' AND timestamp < datetime('now', '-7 days');"
    echo "✅ Cleaned up $OLD_COUNT old messages"
fi

echo ""
echo "🎉 Web group configuration completed successfully!"
echo "You can now access the frontend at: http://localhost:3000/websocket-client.html"

# Show current status
echo ""
echo "Current configuration:"
sqlite3 store/messages.db "SELECT 'Web Group: ' || jid || ' (' || name || ')' FROM registered_groups WHERE jid = 'ws:web';"
sqlite3 store/messages.db "SELECT 'Message Cursor: ' || value FROM router_state WHERE key = 'last_agent_timestamp';"

echo ""
echo "To automatically run this script on startup, you can:"
echo "1. Add it to your crontab: @reboot $(pwd)/scripts/ensure-web-group.sh"
echo "2. Or add it to your systemd service"