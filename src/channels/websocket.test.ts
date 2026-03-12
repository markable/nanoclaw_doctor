import { describe, it, expect, vi, beforeEach } from 'vitest';

// --- Mocks ---

// Mock registry (registerChannel runs at import time)
vi.mock('./registry.js', () => ({ registerChannel: vi.fn() }));

// Mock env reader (used by the factory, not needed in unit tests)
vi.mock('../env.js', () => ({ readEnvFile: vi.fn(() => ({})) }));

// Mock config
vi.mock('../config.js', () => ({
  ASSISTANT_NAME: 'Andy',
}));

// Mock logger
vi.mock('../logger.js', () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

// --- WebSocket mock ---

vi.mock('ws', () => ({
  WebSocketServer: class MockWSS {
    constructor() {}
    on() {}
    close() {}
    emit() {}
  },

  WebSocket: class MockWS {
    readyState = 1;
    on() {}
    send() {}
    close() {}
  },
}));

import { WebSocketChannel } from './websocket.js';

describe('WebSocketChannel', () => {
  let channel: WebSocketChannel;

  beforeEach(() => {
    channel = new WebSocketChannel(8080, {
      onMessage: vi.fn(),
      onChatMetadata: vi.fn(),
      registeredGroups: () => ({}),
    });
  });

  it('has correct name', () => {
    expect(channel.name).toBe('websocket');
  });

  it('owns WebSocket JIDs', () => {
    expect(channel.ownsJid('ws:1000')).toBe(true);
    expect(channel.ownsJid('tg:123456789')).toBe(false);
  });

  it('does not own other channel JIDs', () => {
    expect(channel.ownsJid('wa:1234567890@g.us')).toBe(false);
    expect(channel.ownsJid('unknown:123')).toBe(false);
  });

  it('reports connected status correctly', () => {
    expect(channel.isConnected()).toBe(false);
  });
});
