#!/usr/bin/env node

/**
 * Doctor Diagnosis Script for NanoClaw
 *
 * This script handles medical diagnosis requests.
 * Usage:
 * - From command line: node doctor_diagnosis.js "帮我诊断患者信息：患者病历：..."
 * - From NanoClaw: const result = await require('./scripts/doctor_diagnosis.js').handle(message);
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 检查是否是诊断请求
export function isDiagnosisRequest(message) {
  return message.includes('帮我诊断患者信息：');
}

// 解析患者信息
export function parsePatientInfo(message) {
  // 提取诊断信息部分
  const diagnosisPattern = /帮我诊断患者信息：(.+)/s;
  const match = message.match(diagnosisPattern);

  if (!match) {
    return null;
  }

  const patientInfoText = match[1].trim();

  // 尝试解析JSON
  try {
    return JSON.parse(patientInfoText);
  } catch (e) {
    // 如果不是JSON，手动提取字段
    return {
      "患者病历": extractField(patientInfoText, "患者病历：") || patientInfoText,
      "症状体征": extractField(patientInfoText, "症状体征：") || "",
      "常规检查": extractField(patientInfoText, "常规检查：") || "",
      "病原学检查": extractField(patientInfoText, "病原学检查：") || "",
      "影像学检查": extractField(patientInfoText, "影像学检查：") || ""
    };
  }
}

// 提取字段信息
function extractField(text, prefix) {
  const index = text.indexOf(prefix);
  if (index === -1) return null;

  const endIndex = text.indexOf("，", index + prefix.length);
  if (endIndex === -1) return text.substring(index + prefix.length);

  return text.substring(index + prefix.length, endIndex);
}

// 执行诊断 - 调用 llm_pipeline_single.py
export async function runDiagnosis(patientData) {
  return new Promise((resolve, reject) => {
    // 设置环境变量
    const env = { ...process.env };
    env.PATIENT_DATA = JSON.stringify(patientData);

    // 运行 llm_pipeline_single.py (适配的容器版本)
    const python = spawn('python3', [join(__dirname, 'llm_pipeline_single.py')], {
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
        // llm_pipeline_single.py 输出格式化的诊断结果
        // 直接返回输出，不需要 JSON 解析
        const diagnosisText = output.trim();
        resolve({
          status: 'success',
          text: diagnosisText
        });
      } else {
        reject(new Error(`诊断脚本执行失败: ${error}`));
      }
    });

    python.on('error', (err) => {
      reject(new Error(`无法启动 Python 脚本: ${err.message}`));
    });
  });
}

// 主要的消息处理函数
export async function handle(message) {
  // 检查是否是诊断请求
  if (isDiagnosisRequest(message)) {
    console.log('检测到诊断请求');

    try {
      // 解析患者信息
      const patientData = parsePatientInfo(message);
      if (!patientData) {
        return {
          text: '无法解析患者信息。请使用格式：帮我诊断患者信息：患者病历：[信息]，症状体征：[信息]，...'
        };
      }

      // 执行诊断
      const result = await runDiagnosis(patientData);

      if (result.status === 'success') {
        // 诊断成功，直接返回输出
        return {
          text: result.text
        };
      } else {
        // 诊断失败
        return {
          text: `❌ 诊断失败：${result.error}`
        };
      }

    } catch (error) {
      console.error('诊断请求处理错误:', error);
      return {
        text: `诊断请求处理失败: ${error.message}`
      };
    }
  }

  // 如果不是诊断请求，返回 null 表示不处理
  return null;
}

// 如果直接运行此脚本
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.length < 3) {
    console.log('Usage: node doctor_diagnosis.js "帮我诊断患者信息：患者病历：..."');
    process.exit(1);
  }

  const message = process.argv[2];
  handle(message).then(result => {
    console.log(JSON.stringify(result, null, 2));
  }).catch(error => {
    console.error('Error:', error.message);
    process.exit(1);
  });
}
