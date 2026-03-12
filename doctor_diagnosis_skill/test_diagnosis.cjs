#!/usr/bin/env node

/**
 * Test script for Doctor Diagnosis Skill
 */

const { spawn } = require('child_process');
const path = require('path');

// Test patient data
const testData = {
    患者病历: "患者男，84岁，主因'反复咳、痰十余年，加重伴发热、气促1周'于2021年9月16日入住深圳市人民医院。10余年前起反复慢性咳嗽、咳白色稀痰，受凉或感染后加重；6年前因COPD急性加重住院，肺功能示FEV1占预计值63.6%，FEV1/FVC 39.4%，支气管舒张试验改善率17%；外周血嗜酸性粒细胞（Eos）升高（0.87×10⁹/L，7.70%），诊断为COPD急性加重期、肺部感染，予抗炎、平喘等治疗后好转。出院后长期吸入沙美特罗/氟替卡松及家庭氧疗，仍多次因COPD急性加重住院。1周前无明显诱因出现发热（最高38.3℃）、咳大量黄色黏痰、呼吸困难、端坐呼吸；外院查WBC 21.78×10⁹/L，N% 96.4%，hs-CRP 151.76mg/L，PCT 0.4ng/mL，NT-proBNP 165.83pg/mL；血培养检出MRSA。",
    症状体征: "体温36.2℃，脉搏80次/分，呼吸26次/分，血压114/57mmHg（多巴胺泵入）；神志清楚，消瘦；双肺呼吸音粗，散在哮鸣音；心律不齐，无病理性杂音；腹软，无压痛；双下肢无水肿；右侧肢体肌力下降，病理征未引出。",
    常规检查: "2021年9月16日：WBC 16.99×10⁹/L，PLT 24×10⁹/L，N% 97.4%，Eos 0×10⁹/L；hs-CRP 175.54mg/L，PCT 1.07ng/mL，IL-6 633.5pg/mL；动脉血气（FiO₂ 33%）：pH 7.396，PaO₂ 85mmHg，PaCO₂ 55.3mmHg，BE 9mmol/L，HCO₃⁻ 33.6mol/L，SO₂ 95%；NT-proBNP 217.36pg/mL，D-二聚体 1626.81ng/mL。",
    病原学检查: "2021年9月20日血培养（双侧）：金黄色葡萄球菌（MRSA+）；9月25日支气管镜痰培养：鲍曼不动杆菌（3+，85%）。",
    影像学检查: "2021年9月16日床边胸片：双肺纹理增多、模糊，中下肺野网格状改变，提示间质性炎症；9月28日胸部CT：慢支、肺气肿，左下肺多发肺大泡，双肺散在炎症较前明显吸收。"
};

console.log("=== 测试 Doctor Diagnosis Skill ===\n");

// Test 1: Check system status
console.log("1. 检查诊断系统状态...\n");
const checkScript = spawn('python3', [path.join(__dirname, 'medical_diagnosis.py'), '--check']);

checkScript.stdout.on('data', (data) => {
    console.log(data.toString());
});

checkScript.stderr.on('data', (data) => {
    console.error("错误:", data.toString());
});

checkScript.on('close', (code) => {
    if (code === 0) {
        console.log("\n✅ 系统状态检查完成\n");
        // Test 2: Run diagnosis
        console.log("2. 运行诊断测试...\n");
        runDiagnosisTest();
    } else {
        console.error("❌ 系统状态检查失败");
    }
});

function runDiagnosisTest() {
    // Set environment variables for the diagnosis
    const env = { ...process.env };
    env.PATIENT_DATA = JSON.stringify(testData);
    env.USE_MEMORY = 'true';
    env.TOP_K = '10';
    env.SAVE_DIR = 'test_results';

    const diagnoseScript = spawn('python3', [path.join(__dirname, 'medical_diagnosis.py'), '--diagnose'], { env });

    let stdout = '';
    let stderr = '';

    diagnoseScript.stdout.on('data', (data) => {
        stdout += data.toString();
    });

    diagnoseScript.stderr.on('data', (data) => {
        stderr += data.toString();
    });

    diagnoseScript.on('close', (code) => {
        if (code === 0) {
            console.log(stdout);
            console.log("\n✅ 诊断测试完成\n");

            // Test 3: Test Node.js skill
            console.log("3. 测试 Node.js 技能...\n");
            testNodeSkill();
        } else {
            console.error("❌ 诊断测试失败");
            console.error(stderr);
        }
    });
}

function testNodeSkill() {
    try {
        // Import the skill
        console.log("创建 DoctorDiagnosisSkill 实例...\n");

        // Test message parsing
        const DoctorDiagnosisSkill = require('./index.cjs');
        const skill = new DoctorDiagnosisSkill();

        // Test message parsing
        const testMessage = "帮我诊断一个患者：主诉反复咳嗽咳痰10年，加重伴发热1周。体温38.3℃，WBC 21.78×10⁹/L，胸部CT提示慢支、肺气肿。";
        const patientData = skill.parsePatientMessage(testMessage);

        console.log("解析的患者数据:");
        console.log(JSON.stringify(patientData, null, 2));
        console.log("\n✅ Node.js 技能测试完成");

        console.log("\n=== 所有测试完成 ===");
        console.log("\n使用方法:");
        console.log("1. 确保 doctor_agent 已挂载到 /workspace/extra/doctor_agent/");
        console.log("2. 启动 LLM 服务器 (如果使用真实 LLM)");
        console.log("3. 在 NanoClaw 中使用: '帮我诊断患者信息'");

    } catch (error) {
        console.error("❌ Node.js 技能测试失败:", error.message);
    }
}