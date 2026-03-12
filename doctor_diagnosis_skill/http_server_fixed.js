#!/usr/bin/env node

/**
 * HTTP Server for Doctor Diagnosis Webhook
 */

import http from 'http';
import { URL } from 'url';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const port = 9000;

const server = http.createServer((req, res) => {
  // 设置 CORS 头
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.method === 'POST' && req.url === '/diagnose') {
    let body = '';

    req.on('data', chunk => {
      body += chunk.toString();
    });

    req.on('end', async () => {
      try {
        const data = JSON.parse(body);
        console.log('收到诊断请求:', data);

        // 调用 Python 诊断脚本
        const result = await callDiagnosisScript(data.content);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          status: 'success',
          result: result,
          timestamp: new Date().toISOString()
        }));
      } catch (error) {
        console.error('处理请求错误:', error);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          status: 'error',
          message: error.message,
          timestamp: new Date().toISOString()
        }));
      }
    });
  } else {
    // 处理根路径，返回服务信息
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`
      <!DOCTYPE html>
      <html>
        <head><title>医疗诊断 Webhook</title></head>
        <body>
          <h1>医疗诊断 Webhook 服务</h1>
          <p>端点: POST /diagnose</p>
          <p>使用方法:</p>
          <pre>{
  "content": "帮我诊断患者信息：患者病历：[患者信息]"
}</pre>
        </body>
      </html>
    `);
  }
});

server.listen(port, () => {
  console.log(`🏥 医疗诊断 webhook 服务运行在 http://localhost:${port}`);
});

/**
 * 调用 Python 诊断脚本
 */
function callDiagnosisScript(content) {
  return new Promise((resolve, reject) => {
    // 解析患者信息
    const patientData = parsePatientInfo(content);

    // 设置环境变量
    const env = { ...process.env };
    env.PATIENT_DATA = JSON.stringify(patientData);

    // 运行 Python 脚本
    const python = spawn('python3', ['medical_diagnosis.py', '--diagnose'], {
      env: env,
      cwd: __dirname
    });

    let output = '';
    let error = '';

    python.stdout.on('data', (data) => {
      output += data.toString();
    });

    python.stderr.on('data', (data) => {
      error += data.toString();
    });

    python.on('close', (code) => {
      if (code === 0) {
        // 尝试提取 JSON 部分
        const jsonMatch = output.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          try {
            const result = JSON.parse(jsonMatch[0]);
            resolve(result);
          } catch (e) {
            console.error('JSON 解析错误:', e);
            console.log('原始输出:', output);
            reject(new Error('解析诊断结果失败'));
          }
        } else {
          console.log('未找到 JSON 输出:', output);
          reject(new Error('诊断脚本返回非 JSON 格式'));
        }
      } else {
        reject(new Error(`诊断脚本执行失败: ${error}`));
      }
    });

    python.on('error', (err) => {
      reject(new Error(`无法启动 Python 脚本: ${err.message}`));
    });
  });
}

/**
 * 解析患者信息
 */
function parsePatientInfo(content) {
  const diagnosisPattern = /帮我诊断患者信息：(.+)/s;
  const match = content.match(diagnosisPattern);

  if (!match) {
    throw new Error('无效的诊断请求格式');
  }

  const patientInfoText = match[1].trim();

  try {
    return JSON.parse(patientInfoText);
  } catch (e) {
    // 如果不是JSON，尝试提取关键信息
    return {
      "患者病历": extractField(patientInfoText, "患者病历：") || patientInfoText,
      "症状体征": extractField(patientInfoText, "症状体征：") || "",
      "常规检查": extractField(patientInfoText, "常规检查：") || "",
      "病原学检查": extractField(patientInfoText, "病原学检查：") || "",
      "影像学检查": extractField(patientInfoText, "影像学检查：") || ""
    };
  }
}

/**
 * 提取字段信息
 */
function extractField(text, prefix) {
  const index = text.indexOf(prefix);
  if (index === -1) return null;

  const endIndex = text.indexOf("，", index + prefix.length);
  if (endIndex === -1) return text.substring(index + prefix.length);

  return text.substring(index + prefix.length, endIndex);
}