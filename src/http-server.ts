import fs from 'fs';
import path from 'path';
import http from 'http';
import { logger } from './logger.js';

export interface HttpServerOpts {
  port: number;
  htmlPath?: string;
}

export class HttpServer {
  private server: http.Server | null = null;
  private port: number;
  private htmlPath: string;

  constructor(opts: HttpServerOpts) {
    this.port = opts.port;
    // Default to examples/websocket-client.html
    this.htmlPath =
      opts.htmlPath ||
      path.join(process.cwd(), 'examples', 'websocket-client.html');
  }

  async start(): Promise<void> {
    // Check if HTML file exists
    if (!fs.existsSync(this.htmlPath)) {
      logger.warn(
        { htmlPath: this.htmlPath },
        'HTML file not found, HTTP server will only serve basic status',
      );
    }

    this.server = http.createServer((req, res) => {
      this.handleRequest(req, res);
    });

    return new Promise<void>((resolve, reject) => {
      this.server!.listen(this.port, () => {
        logger.info({ port: this.port }, 'HTTP server started');
        console.log(
          `\n  HTTP server listening on http://localhost:${this.port}`,
        );
        console.log(
          `  Access WebSocket client at http://localhost:${this.port}\n`,
        );
        resolve();
      });

      this.server!.on('error', (err) => {
        logger.error({ err, port: this.port }, 'HTTP server error');
        reject(err);
      });
    });
  }

  private handleRequest(
    req: http.IncomingMessage,
    res: http.ServerResponse,
  ): void {
    const url = req.url || '/';
    const clientIp = req.socket.remoteAddress;
    logger.info({ url, clientIp, method: req.method }, 'HTTP request received');

    // Serve the WebSocket client HTML file
    if (url === '/' || url === '/index.html') {
      this.serveHtml(res);
      return;
    }

    // 404 for other paths
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  }

  private serveHtml(res: http.ServerResponse): void {
    if (!fs.existsSync(this.htmlPath)) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('HTML file not found on server');
      return;
    }

    const html = fs.readFileSync(this.htmlPath, 'utf-8');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
  }

  async stop(): Promise<void> {
    if (this.server) {
      return new Promise<void>((resolve) => {
        this.server!.close(() => {
          logger.info('HTTP server stopped');
          resolve();
        });
      });
    }
  }
}
