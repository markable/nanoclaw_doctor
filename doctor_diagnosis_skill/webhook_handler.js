#!/usr/bin/env node

/**
 * Webhook Handler for Doctor Diagnosis
 * 处理来自 NanoClaw 的诊断请求
 */

import { run_diagnosis } from './medical_diagnosis.js';
import fs from 'fs';
import path from 'path';

// 诊断请求队列
const diagnosisQueue = [];
let isProcessing = false;

/**
 * 解析诊断请求
 */
function parseDiagnosisRequest(content) {
  // 检查是否是诊断请求
  const diagnosisPattern = /帮我诊断患者信息：(.+)/s;
  const match = content.match(diagnosisPattern);

  if (!match) {
    return null;
  }

  const patientInfoText = match[1].trim();

  // 尝试解析JSON格式
  try {
    const data = JSON.parse(patientInfoText);
    return data;
  } catch (e) {
    // 如果不是JSON，尝试提取关键信息
    const patientData = {
      "患者病历": extractField(patientInfoText, "患者病历：") || extractField(patientInfoText, "患者病历：") || patientInfoText,
      "症状体征": extractField(patientInfoText, "症状体征：") || "",
      "常规检查": extractField(patientInfoText, "常规检查：") || "",
      "病原学检查": extractField(patientInfoText, "病原学检查：") || "",
      "影像学检查": extractField(patientInfoText, "影像学检查：") || ""
    };
    return patientData;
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

/**
 * 处理诊断请求
 */
async function processDiagnosis(patientData, chatJid) {
  try {
    console.log(`🔍 开始诊断处理: ${chatJid}`);

    // 运行诊断
    const resultJson = await run_diagnosis(patientData);
    const result = JSON.parse(resultJson);

    // 返回诊断结果
    let response = "";
    if (result.status === "success") {
      response = `🏥 医疗诊断结果：\n\n`;
      response += `【初步诊断】\n${result.initial_diagnosis}\n\n`;
      if (result.refined_diagnosis && result.refined_diagnosis !== result.initial_diagnosis) {
        response += `【优化诊断】\n${result.refined_diagnosis}\n\n`;
      }
      response += `📊 QA对数量: ${result.qa_pairs_count}\n`;
      response += `🧠 记忆优化: ${result.memory_used ? "已使用" : "未使用"}\n`;
      response += `⏰ 诊断时间: ${new Date(result.timestamp).toLocaleString()}`;
    } else {
      response = `❌ 诊断失败：${result.error}`;
    }

    console.log(`✅ 诊断完成: ${chatJid}`);
    return response;

  } catch (error) {
    console.error(`❌ 诊断错误: ${error.message}`);
    return `❌ 诊断失败：${error.message}`;
  }
}

/**
 * 主处理函数
 */
export async function handleDiagnosisRequest(content, chatJid = 'unknown') {
  // 解析患者数据
  const patientData = parseDiagnosisRequest(content);

  if (!patientData) {
    return null; // 不是诊断请求
  }

  // 添加到队列
  diagnosisQueue.push({
    patientData,
    chatJid,
    timestamp: Date.now()
  });

  // 如果没有在处理，开始处理
  if (!isProcessing) {
    isProcessing = true;
    processQueue();
  }

  return "诊断请求已接收，正在处理中...";
}

/**
 * 处理队列
 */
async function processQueue() {
  while (diagnosisQueue.length > 0) {
    const request = diagnosisQueue.shift();
    try {
      const result = await processDiagnosis(request.patientData, request.chatJid);
      // 这里可以通过WebSocket或其他方式发送结果
      console.log(`诊断结果已准备发送到 ${request.chatJid}`);
    } catch (error) {
      console.error(`处理诊断请求失败: ${error.message}`);
    }
  }

  isProcessing = false;
}

// 如果直接运行此脚本，进行测试
if (import.meta.url === `file://${process.argv[1]}`) {
  const testContent = "帮我诊断患者信息：患者病历：患者男，84岁，主因反复咳、痰十余年，加重伴发热、气促1周。体温36.2℃，脉搏80次/分，呼吸26次/分。WBC 16.99×10⁹/L，N% 97.4%，hs-CRP 175.54mg/L。血培养检出MRSA。胸部CT：慢支、肺气肿。";

  handleDiagnosisRequest(testContent).then(result => {
    console.log("测试结果:", result);
  });
}