#!/usr/bin/env python3
"""
Medical Diagnosis Runner for NanoClaw
"""

import os
import json
import re
import sys

# Add parent directory to path for imports
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'extra', 'doctor_agent'))

try:
    from retrieval_diagnosis.core.generate_ai_result_with_retrieval_optimized import *
    from eval_agent_memory.core.eval_agent_with_memory import refine_new_case_with_memory, ReflexionMemory
except ImportError as e:
    print(f"Warning: Import error: {e}")
    print("Make sure doctor_agent is mounted at /workspace/extra/doctor_agent/ in the container")
    raise

def run_diagnosis(patient_data, save_dir="diagnosis_results"):
    """
    Run medical diagnosis for patient data

    Args:
        patient_data (dict): Patient information with keys:
            - 患者病历
            - 症状体征
            - 常规检查
            - 病原学检查
            - 影像学检查
        save_dir (str): Directory to save results

    Returns:
        dict: Diagnosis result containing:
            - 诊断及诊断依据
            - 鉴别诊断
            - 治疗建议
            - 病种名称
            - 病种描述
    """
    # Ensure save directory exists
    os.makedirs(save_dir, exist_ok=True)

    try:
        # Initialize retriever and memory
        qa_file = "/workspace/extra/doctor_agent/dot_instruct_2/dot_instruct_merged.txt"
        if not os.path.exists(qa_file):
            qa_file = "/home/lianzhengnan/atlas_RAG/doctor_agent/dot_instruct_2/dot_instruct_merged.txt"

        retriever = OptimizedReasoningQARetriever(qa_file)

        memory_file = "/workspace/extra/doctor_agent/eval_agent_memory/core/memory/reflexion_memory.pkl"
        if not os.path.exists(memory_file):
            memory_file = "/home/lianzhengnan/atlas_RAG/doctor_agent/eval_agent_memory/core/memory/reflexion_memory.pkl"

        memory = ReflexionMemory(memory_file=memory_file)
        memory.load_memory()

        # Run diagnosis pipeline
        qa_pairs, ai_result = ai_result_with_retrieval(patient_data, top_k=30, retriever=retriever)

        # Use memory for refinement
        memory_refined_result = refine_new_case_with_memory(
            patient_data,
            ai_result,
            memory,
            top_k=3
        )

        # Extract refined reasoning chain
        refined_chain = ""
        if memory_refined_result:
            refined_chain = memory_refined_result.get("refined_reasoning_chain", [])
            if isinstance(refined_chain, list):
                refined_chain = "\n".join(str(step) for step in refined_chain)
            else:
                refined_chain = str(refined_chain)

        # Build system instruction
        system_instruction = """你是临床呼吸疾病诊断专家，你需要根据输入的患者信息和相关推理问答对，输出准确的诊断结果。

        你的诊断过程应该：
        1. 仔细分析患者的病历、症状、检查结果
        2. 参考提供的推理问答对，进行系统性的临床推理
        3. 综合所有信息，给出准确的诊断结论

        请确保诊断结果包含：诊断及诊断依据、鉴别诊断、治疗建议、病种名称、病种描述"""

        # Build query
        query = f"""患者信息：
        {str(patient_data)}

        这是患者的详细信息，包括：
        - 【患者病历】
        - 【症状体征】
        - 【常规检查】
        - 【病原学检查】
        - 【影像学检查】

        {qa_pairs}

        重构推理链：
        {refined_chain}

        请根据患者信息和上述相关推理问答对，生成诊断结果。必须严格按照以下 JSON 格式输出，不要包含任何其他文本：

        {{
            "诊断及诊断依据": "<详细内容>",
            "鉴别诊断": "<详细内容>",
            "治疗建议": "<详细内容>",
            "病种名称": "<病种名称>",
            "病种描述": "<病种描述>"
        }}

        重要：只返回 JSON，不要包含 markdown 代码块标记（如 ```json```），不要添加任何解释性文字。"""

        # For simplicity, return the refined result directly
        # In a real implementation, this would use the AI model
        diagnosis_result = {
            "诊断及诊断依据": memory_refined_result.get("initial_diagnosis", "") if memory_refined_result else ai_result,
            "鉴别诊断": "需要进一步鉴别诊断",
            "治疗建议": "根据诊断结果制定治疗方案",
            "病种名称": "待确定",
            "病种描述": "需要详细描述"
        }

        # Save diagnosis result
        result_file = os.path.join(save_dir, "diagnosis_result.json")
        with open(result_file, 'w', encoding='utf-8') as f:
            json.dump(diagnosis_result, f, ensure_ascii=False, indent=2)

        return diagnosis_result

    except Exception as e:
        print(f"Error running diagnosis: {e}")
        return {
            "error": f"诊断失败: {str(e)}",
            "诊断及诊断依据": "",
            "鉴别诊断": "",
            "治疗建议": "",
            "病种名称": "",
            "病种描述": ""
        }

if __name__ == "__main__":
    # Test with example data
    test_data = {
        "患者病历": "患者男，84岁，主因'反复咳、痰十余年，加重伴发热、气促1周'",
        "症状体征": "体温36.2℃，脉搏80次/分，呼吸26次/分",
        "常规检查": "WBC 16.99×10⁹/L，N% 97.4%，hs-CRP 175.54mg/L",
        "病原学检查": "血培养检出MRSA；支气管镜痰培养：鲍曼不动杆菌",
        "影像学检查": "胸部CT：慢支、肺气肿，左下肺多发肺大泡"
    }

    result = run_diagnosis(test_data)
    print(json.dumps(result, ensure_ascii=False, indent=2))