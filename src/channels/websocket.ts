import { WebSocketServer, WebSocket } from 'ws';

import { ASSISTANT_NAME } from '../config.js';
import { readEnvFile } from '../env.js';
import { logger } from '../logger.js';
import { registerChannel, ChannelOpts } from './registry.js';
import {
  Channel,
  OnChatMetadata,
  OnInboundMessage,
  RegisteredGroup,
} from '../types.js';

export interface WebSocketChannelOpts {
  onMessage: OnInboundMessage;
  onChatMetadata: OnChatMetadata;
  registeredGroups: () => Record<string, RegisteredGroup>;
}

interface WSMessage {
  type?: 'chatid' | 'ping' | 'message';
  content?: string;
  chatId?: string;
  chatName?: string;
  sender?: string;
  senderName?: string;
}

interface ClientConnection {
  ws: WebSocket;
  chatJid: string;
  chatName: string;
  sender: string;
  senderName: string;
  connectedAt: Date;
}

export class WebSocketChannel implements Channel {
  name = 'websocket';

  private wss: WebSocketServer | null = null;
  private opts: WebSocketChannelOpts;
  private port: number;
  private clients: Map<WebSocket, ClientConnection> = new Map();
  private jidCounter = 1000;

  constructor(port: number, opts: WebSocketChannelOpts) {
    this.port = port;
    this.opts = opts;
  }

  async connect(): Promise<void> {
    this.wss = new WebSocketServer({ port: this.port });

    this.wss.on('connection', (ws) => {
      // Use a fixed JID for all WebSocket connections so refresh works
      const jid = 'ws:web';
      const timestamp = new Date().toISOString();
      const connection: ClientConnection = {
        ws,
        chatJid: jid,
        chatName: `WebSocket Client`,
        sender: 'web',
        senderName: 'Web User',
        connectedAt: new Date(),
      };

      this.clients.set(ws, connection);

      // Store chat metadata for discovery
      this.opts.onChatMetadata(
        jid,
        timestamp,
        connection.chatName,
        'websocket',
        false,
      );

      logger.info(
        { jid, connectionCount: this.clients.size },
        'WebSocket client connected',
      );

      // Send welcome message
      this.sendToClient(ws, {
        type: 'info',
        message: `Connected to ${ASSISTANT_NAME}. Your chat ID: ${jid}`,
      });

      ws.on('message', (data: Buffer) => {
        try {
          const parsed: WSMessage = JSON.parse(data.toString());

          // Handle commands
          if (parsed.type === 'chatid') {
            this.sendToClient(ws, {
              type: 'chatid',
              chatId: jid,
              chatName: connection.chatName,
              sender: connection.sender,
              senderName: connection.senderName,
            });
            return;
          }

          if (parsed.type === 'ping') {
            this.sendToClient(ws, {
              type: 'pong',
              message: `${ASSISTANT_NAME} is online.`,
            });
            return;
          }

          // Handle regular messages
          if (parsed.type === 'message' || parsed.type === undefined) {
            const content = parsed.content || '';
            const timestamp = new Date().toISOString();

            // Update connection info if provided
            if (parsed.chatName) {
              connection.chatName = parsed.chatName;
            }
            if (parsed.senderName) {
              connection.senderName = parsed.senderName;
            }

            // Store updated metadata
            this.opts.onChatMetadata(
              jid,
              timestamp,
              connection.chatName,
              'websocket',
              false,
            );

            // Only deliver message for registered groups
            const group = this.opts.registeredGroups()[jid];
            if (!group) {
              this.sendToClient(ws, {
                type: 'error',
                message:
                  'This chat is not registered. Use /chatid to get your ID.',
              });
              logger.debug(
                { jid },
                'Message from unregistered WebSocket connection',
              );
              return;
            }

            const msgId = `${Date.now()}`;
            this.opts.onMessage(jid, {
              id: msgId,
              chat_jid: jid,
              sender: connection.sender,
              sender_name: connection.senderName,
              content,
              timestamp,
              is_from_me: false,
            });

            logger.info(
              { jid, chatName: connection.chatName },
              'WebSocket message stored',
            );
          }
        } catch (err) {
          logger.error({ err }, 'Failed to parse WebSocket message');
          this.sendToClient(ws, {
            type: 'error',
            message: 'Invalid message format',
          });
        }
      });

      ws.on('close', () => {
        this.clients.delete(ws);
        logger.info(
          { jid, connectionCount: this.clients.size },
          'WebSocket client disconnected',
        );
      });

      ws.on('error', (err) => {
        logger.error({ err, jid }, 'WebSocket client error');
      });
    });

    this.wss.on('listening', () => {
      logger.info({ port: this.port }, 'WebSocket server started');
      console.log(
        `\n  WebSocket server listening on ws://localhost:${this.port}`,
      );
      console.log(
        `  Connect with a WebSocket client and send /chatid to get your ID\n`,
      );
    });

    return new Promise<void>((resolve) => {
      this.wss!.on('listening', () => resolve());
    });
  }

  private sendToClient(ws: WebSocket, data: Record<string, unknown>) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(data));
    }
  }

  async sendMessage(jid: string, text: string): Promise<void> {
    // Find the client with this JID
    const client = Array.from(this.clients.values()).find(
      (c) => c.chatJid === jid,
    );
    if (!client) {
      logger.warn({ jid }, 'WebSocket client not found');
      return;
    }

    try {
      this.sendToClient(client.ws, {
        type: 'message',
        message: text,
        chatId: jid,
      });
      logger.info({ jid, length: text.length }, 'WebSocket message sent');
    } catch (err) {
      logger.error({ jid, err }, 'Failed to send WebSocket message');
    }
  }

  isConnected(): boolean {
    return this.wss !== null;
  }

  ownsJid(jid: string): boolean {
    return jid.startsWith('ws:');
  }

  async disconnect(): Promise<void> {
    if (this.wss) {
      this.wss.close();
      this.wss = null;
      this.clients.clear();
      logger.info('WebSocket server stopped');
    }
  }

  async setTyping(_jid: string, _isTyping: boolean): Promise<void> {
    // Typing indicator not supported for WebSocket (client can implement locally)
  }
}

registerChannel('websocket', (opts: ChannelOpts) => {
  const envVars = readEnvFile(['WEBSOCKET_PORT']);
  const port = parseInt(
    process.env.WEBSOCKET_PORT || envVars.WEBSOCKET_PORT || '8080',
    10,
  );
  return new WebSocketChannel(port, opts);
});
