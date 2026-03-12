#!/usr/bin/env node

/**
 * Message Processing Script for NanoClaw Web Group
 *
 * This script runs before message processing to detect and handle diagnosis requests
 */

// Import the diagnosis skill
const { isDiagnosisRequest, parsePatientInfo, runDiagnosisScript } = await import('./skills/diagnosis-skill.js');

// Check if message is a diagnosis request
export function checkDiagnosis(message) {
  return isDiagnosisRequest(message);
}

// Process diagnosis request
export async function processDiagnosis(message) {
  if (!checkDiagnosis(message)) {
    return null; // Not a diagnosis request
  }

  console.log('🏥 Processing diagnosis request...');

  try {
    // Parse patient information
    const patientData = parsePatientInfo(message);
    if (!patientData) {
      return {
        text: '❌ 无法解析患者信息。请使用格式：帮我诊断患者信息：患者病历：[信息]，症状体征：[信息]，...',
        isDiagnostic: true
      };
    }

    // Call the actual diagnosis script
    const diagnosisScriptPath = '/workspace/extra/scripts/doctor_diagnosis.js';
    const { spawn } = await import('child_process');

    return new Promise((resolve, reject) => {
      // Set environment variable with patient data
      process.env.PATIENT_DATA = JSON.stringify(patientData);

      // Run the diagnosis script
      const python = spawn('node', [diagnosisScriptPath, message], {
        env: { ...process.env, PATIENT_DATA: JSON.stringify(patientData) }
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
          // Try to parse JSON output
          try {
            const result = JSON.parse(output);
            resolve({
              text: formatDiagnosisResult(result),
              isDiagnostic: true
            });
          } catch (e) {
            // If not JSON, return raw output
            resolve({
              text: output,
              isDiagnostic: true
            });
          }
        } else {
          reject(new Error(`诊断脚本执行失败 (code ${code}): ${error}`));
        }
      });

      python.on('error', (err) => {
        reject(new Error(`无法启动诊断脚本: ${err.message}`));
      });
    });

  } catch (error) {
    console.error('❌ Diagnosis processing error:', error);
    return {
      text: `❌ 诊断处理失败: ${error.message}`,
      isDiagnostic: true
    };
  }
}

// Format diagnosis result for display
function formatDiagnosisResult(result) {
  let text = '🏥 医疗诊断结果：\n\n';

  if (result.text) {
    text += result.text;
  } else {
    if (result.initial_diagnosis) {
      text += `【初步诊断】\n${result.initial_diagnosis}\n\n`;
    }

    if (result.refined_diagnosis && result.refined_diagnosis !== result.initial_diagnosis) {
      text += `【优化诊断】\n${result.refined_diagnosis}\n\n`;
    }

    if (result.qa_pairs_count) {
      text += `📊 QA对数量: ${result.qa_pairs_count}\n`;
    }

    if (result.memory_used !== undefined) {
      text += `🧠 记忆优化: ${result.memory_used ? '已使用' : '未使用'}\n`;
    }

    if (result.timestamp) {
      text += `⏰ 诊断时间: ${new Date(result.timestamp).toLocaleString()}`;
    }
  }

  return text;
}

// Main function to handle message processing
export async function handleMessage(message) {
  // First check if it's a diagnosis request
  const diagnosisResult = await processDiagnosis(message);

  if (diagnosisResult) {
    return diagnosisResult;
  }

  // If not a diagnosis request, continue normal processing
  return null;
}