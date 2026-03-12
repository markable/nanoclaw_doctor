#!/usr/bin/env node
/**
 * Doctor Diagnosis Skill for NanoClaw
 *
 * This skill allows NanoClaw agents to run medical diagnosis
 * using the integrated doctor_agent LLM pipeline.
 */

const { spawn } = require('child_process');
const path = require('path');

class DoctorDiagnosisSkill {
    constructor() {
        this.name = 'doctor_diagnosis';
        this.version = '1.0.0';
        this.description = 'AI-powered medical diagnosis with RAG and memory refinement';
    }

    /**
     * Run medical diagnosis for patient data
     * @param {Object} patientData - Patient information
     * @param {Object} options - Diagnosis options
     * @returns {Promise<Object>} Diagnosis result
     */
    async runDiagnosis(patientData, options = {}) {
        const {
            useMemory = true,
            topK = 30,
            saveDir = 'diagnosis_results'
        } = options;

        return new Promise((resolve, reject) => {
            // Prepare Python script path
            const scriptPath = path.join(__dirname, 'medical_diagnosis.py');

            // Prepare command arguments
            const args = [
                scriptPath,
                '--diagnose'
            ];

            // Prepare patient data as JSON string
            const patientDataJson = JSON.stringify(patientData);
            const env = { ...process.env };
            env.PATIENT_DATA = patientDataJson;
            env.USE_MEMORY = useMemory.toString();
            env.TOP_K = topK.toString();
            env.SAVE_DIR = saveDir;

            // Spawn Python process
            const python = spawn('python3', args, { env });

            let stdout = '';
            let stderr = '';

            python.stdout.on('data', (data) => {
                stdout += data.toString();
            });

            python.stderr.on('data', (data) => {
                stderr += data.toString();
            });

            python.on('close', (code) => {
                if (code !== 0) {
                    reject(new Error(`Python script failed with code ${code}: ${stderr}`));
                    return;
                }

                try {
                    const result = JSON.parse(stdout);
                    resolve(result);
                } catch (error) {
                    reject(new Error(`Failed to parse Python output: ${error.message}`));
                }
            });
        });
    }

    /**
     * Check if the diagnosis system is available
     * @returns {Promise<Object>} System status
     */
    async checkSystem() {
        return new Promise((resolve, reject) => {
            const scriptPath = path.join(__dirname, 'medical_diagnosis.py');
            const args = [scriptPath, '--check'];

            const python = spawn('python3', args);

            let stdout = '';
            let stderr = '';

            python.stdout.on('data', (data) => {
                stdout += data.toString();
            });

            python.stderr.on('data', (data) => {
                stderr += data.toString();
            });

            python.on('close', (code) => {
                if (code !== 0) {
                    reject(new Error(`System check failed: ${stderr}`));
                    return;
                }

                try {
                    const result = JSON.parse(stdout);
                    resolve(result);
                } catch (error) {
                    reject(new Error(`Failed to parse system status: ${error.message}`));
                }
            });
        });
    }

    /**
     * Parse patient message to extract medical information
     * @param {string} message - User message
     * @returns {Object} Extracted patient data
     */
    parsePatientMessage(message) {
        // This is a simple parser - in production, you'd want more sophisticated NLP
        const patientData = {
            患者病历: '',
            症状体征: '',
            常规检查: '',
            病原学检查: '',
            影像学检查: ''
        };

        // Extract medical history
        const historyMatch = message.match(/(?:主诉|病史|患者).*?[:：](.*?)(?:\.|，|。|$)/);
        if (historyMatch) {
            patientData.患者病历 = historyMatch[1].trim();
        }

        // Extract symptoms
        const symptomsMatch = message.match(/(?:症状|体征).*?[:：](.*?)(?:\.|，|。|$)/);
        if (symptomsMatch) {
            patientData.症状体征 = symptomsMatch[1].trim();
        }

        // Extract lab results
        const labMatch = message.match(/(?:检查|化验).*?[:：](.*?)(?:\.|，|。|$)/);
        if (labMatch) {
            patientData.常规检查 = labMatch[1].trim();
        }

        // Extract pathogen results
        const pathogenMatch = message.match(/(?:病原|细菌|病毒).*?[:：](.*?)(?:\.|，|。|$)/);
        if (pathogenMatch) {
            patientData.病原学检查 = pathogenMatch[1].trim();
        }

        // Extract imaging results
        const imagingMatch = message.match(/(?:影像|CT|X光|胸片).*?[:：](.*?)(?:\.|，|。|$)/);
        if (imagingMatch) {
            patientData.影像学检查 = imagingMatch[1].trim();
        }

        // If no structured data found, use the whole message
        if (!Object.values(patientData).some(val => val)) {
            patientData.患者病历 = message.substring(0, 500); // Limit length
        }

        return patientData;
    }

    /**
     * Format diagnosis result for user display
     * @param {Object} result - Raw diagnosis result
     * @returns {string} Formatted diagnosis
     */
    formatDiagnosis(result) {
        if (result.status === 'error') {
            return `❌ 诊断失败: ${result.error}`;
        }

        let output = '🏥 **AI医疗诊断结果**\n\n';

        if (result.initial_diagnosis) {
            output += '📋 **初步诊断**\n';
            output += `${result.initial_diagnosis}\n\n`;
        }

        if (result.refined_diagnosis) {
            output += '✅ **优化诊断（基于记忆）**\n';
            output += `${result.refined_diagnosis}\n\n`;
        }

        output += `🔍 **检索到的QA对数量**: ${result.qa_pairs_count || 0}\n`;
        output += `🧠 **是否使用记忆优化**: ${result.memory_used ? '是' : '否'}\n`;
        output += `⏰ **诊断时间**: ${new Date(result.timestamp).toLocaleString()}\n`;

        return output;
    }

    /**
     * Handle skill invocation from NanoClaw
     * @param {Object} context - Skill context
     * @returns {Promise<string>} Response
     */
    async handle(context) {
        const { message, group } = context;

        try {
            // Check if user wants to run diagnosis
            if (message.includes('诊断') || message.includes('medical') || message.includes('diagnosis')) {
                // Extract patient data
                const patientData = this.parsePatientMessage(message);

                if (!patientData.患者病历) {
                    return '请提供患者的病历信息，包括主诉、症状、检查结果等。';
                }

                // Check system status first
                const systemStatus = await this.checkSystem();
                if (systemStatus.status !== 'ready') {
                    return `⚠️  诊断系统暂时不可用: ${systemStatus.error || '系统未就绪'}`;
                }

                // Run diagnosis
                const result = await this.runDiagnosis(patientData, {
                    useMemory: true,
                    topK: 20  // Reduced for faster response
                });

                // Format and return result
                return this.formatDiagnosis(result);
            }

            // Help command
            if (message.includes('帮助') || message.includes('help')) {
                return `🏥 **医疗诊断技能使用指南**

**触发方式**:
- 发送包含"诊断"的消息
- 提供患者的病历信息

**示例消息**:
- "帮我诊断一个患者：主诉反复咳嗽咳痰10年，加重伴发热1周。体温38.3℃，WBC 21.78×10⁹/L，胸部CT提示慢支、肺气肿。"
- "medical diagnosis: 84岁男性，COPD病史，发热3天，咳黄痰，呼吸困难。"

**功能特点**:
- 🧠 基于医学知识库的RAG检索
- 🔄 记忆驱动的诊断优化
- 📊 多源患者数据分析
- ⚡ 快速诊断结果返回

**注意事项**:
- AI诊断仅供参考，不能替代专业医生诊断
- 请确保提供完整的患者信息
- 诊断结果通常在5-10秒内返回`;
            }

            // Default response
            return '您好！我可以帮助进行AI医疗诊断。请发送包含患者病历信息的消息，或发送"帮助"查看使用指南。';

        } catch (error) {
            console.error('Doctor diagnosis skill error:', error);
            return `❌ 诊断过程中出现错误: ${error.message}`;
        }
    }
}

// Export skill
module.exports = DoctorDiagnosisSkill;