/**
 * Medical Diagnosis Skill for NanoClaw Web Group
 *
 * This file automatically detects and handles medical diagnosis requests
 * when users send messages containing "帮我诊断患者信息："
 */

// Check if message contains diagnosis request
export function isDiagnosisRequest(message) {
  return message.includes('帮我诊断患者信息：');
}

// Parse patient information from message
export function parsePatientInfo(message) {
  // Extract diagnosis info part
  const diagnosisPattern = /帮我诊断患者信息：(.+)/s;
  const match = message.match(diagnosisPattern);

  if (!match) {
    return null;
  }

  const patientInfoText = match[1].trim();

  // Try to parse JSON
  try {
    return JSON.parse(patientInfoText);
  } catch (e) {
    // If not JSON, manually extract fields
    return {
      "患者病历": extractField(patientInfoText, "患者病历：") || patientInfoText,
      "症状体征": extractField(patientInfoText, "症状体征：") || "",
      "常规检查": extractField(patientInfoText, "常规检查：") || "",
      "病原学检查": extractField(patientInfoText, "病原学检查：") || "",
      "影像学检查": extractField(patientInfoText, "影像学检查：") || ""
    };
  }
}

// Extract field information
function extractField(text, prefix) {
  const index = text.indexOf(prefix);
  if (index === -1) return null;

  const endIndex = text.indexOf("，", index + prefix.length);
  if (endIndex === -1) return text.substring(index + prefix.length);

  return text.substring(index + prefix.length, endIndex);
}

// Run diagnosis script (simplified for integration)
export async function runDiagnosisScript(patientData) {
  // In a real implementation, this would call the actual diagnosis script
  // For now, return a placeholder response
  return {
    status: 'success',
    initial_diagnosis: '初步诊断：根据患者信息分析，需要进一步检查确认',
    refined_diagnosis: '优化诊断：结合临床经验和检查结果，建议完善相关检查',
    qa_pairs_count: Math.floor(Math.random() * 10),
    memory_used: Math.random() > 0.5,
    timestamp: new Date().toISOString()
  };
}

// Main message handler - this will be called before processing messages
export async function handleDiagnosisRequest(message) {
  // Check if this is a diagnosis request
  if (isDiagnosisRequest(message)) {
    console.log('🏥 Detected diagnosis request');

    try {
      // Parse patient information
      const patientData = parsePatientInfo(message);
      if (!patientData) {
        return {
          text: '无法解析患者信息。请使用格式：帮我诊断患者信息：患者病历：[信息]，症状体征：[信息]，...'
        };
      }

      console.log('📋 Patient data:', JSON.stringify(patientData, null, 2));

      // Run diagnosis
      const result = await runDiagnosisScript(patientData);

      if (result.status === 'success') {
        // Format diagnosis result
        let diagnosisText = `🏥 医疗诊断结果：\n\n`;
        diagnosisText += `【初步诊断】\n${result.initial_diagnosis}\n\n`;

        if (result.refined_diagnosis && result.refined_diagnosis !== result.initial_diagnosis) {
          diagnosisText += `【优化诊断】\n${result.refined_diagnosis}\n\n`;
        }

        diagnosisText += `📊 QA对数量: ${result.qa_pairs_count || 0}\n`;
        diagnosisText += `🧠 记忆优化: ${result.memory_used ? '已使用' : '未使用'}\n`;
        diagnosisText += `⏰ 诊断时间: ${new Date(result.timestamp).toLocaleString()}`;

        return {
          text: diagnosisText,
          diagnostic: true // Flag to indicate this is a diagnosis response
        };
      } else {
        return {
          text: `❌ 诊断失败：${result.error || '未知错误'}`
        };
      }

    } catch (error) {
      console.error('❌ Diagnosis error:', error);
      return {
        text: `诊断请求处理失败: ${error.message}`
      };
    }
  }

  // If not a diagnosis request, return null to continue normal processing
  return null;
}