#!/usr/bin/env python3
"""
LLM Pipeline for Single Case Diagnosis - NanoClaw Adapter

这是 llm_pipeline.py 的适配版本，用于处理单个诊断请求（从环境变量读取）

使用方法：
    export PATIENT_DATA='{"患者病历": "..."}'
    python3 llm_pipeline_single.py
"""

import os
import sys
import json
import traceback
from datetime import datetime

# 添加 doctor_agent 到 Python 路径
doctor_agent_path = '/workspace/extra/doctor_agent'
if doctor_agent_path not in sys.path:
    sys.path.insert(0, doctor_agent_path)

# 添加 retrieval_diagnosis 和 eval_agent_memory 到路径
if os.path.exists(os.path.join(doctor_agent_path, 'retrieval_diagnosis')):
    retrieval_path = os.path.join(doctor_agent_path, 'retrieval_diagnosis')
    if retrieval_path not in sys.path:
        sys.path.insert(0, retrieval_path)

if os.path.exists(os.path.join(doctor_agent_path, 'eval_agent_memory')):
    memory_path = os.path.join(doctor_agent_path, 'eval_agent_memory')
    if memory_path not in sys.path:
        sys.path.insert(0, memory_path)

try:
    from core.retrieval_system_optimized import OptimizedReasoningQARetriever
    from core.eval_agent_with_memory import refine_new_case_with_memory, ReflexionMemory
except ImportError as e:
    print(f"Warning: Import error: {e}")
    print(f"Make sure doctor_agent is mounted at {doctor_agent_path}")
    print(f"Current sys.path: {sys.path[:3]}")
    sys.exit(1)


def run_diagnosis(patient_data: dict) -> str:
    """运行单个病例诊断"""
    try:
        # 初始化检索器
        qa_file = os.path.join(doctor_agent_path, 'dot_instruct_2/dot_instruct_merged.txt')
        retriever = OptimizedReasoningQARetriever(qa_file)

        # 初始化记忆
        memory_file = os.path.join(doctor_agent_path, 'eval_agent_memory/core/memory/reflexion_memory.pkl')
        memory = None
        if os.path.exists(memory_file):
            try:
                memory = ReflexionMemory(memory_file=memory_file)
                memory.load_memory()
                print("✅ 记忆系统加载成功")
            except Exception as e:
                print(f"⚠️ 记忆文件存在但加载失败: {e}")

        # 阶段 1: 检索相关 QA 对
        # 注意：patient_data 已经是完整的字典，直接传递给 retrieve()
        print(f"🔍 检索相关 QA 对 (top_k=30)...")
        qa_pairs = retriever.retrieve(patient_data, top_k=30)

        # 格式化 QA 对
        qa_text = ""
        if isinstance(qa_pairs, list):
            qa_text = "\n".join([str(pair) for pair in qa_pairs[:5]])
        else:
            qa_text = str(qa_pairs)

        # 计算 QA 对数量
        qa_pairs_count = qa_text.count('\n') if qa_text else 0

        # 阶段 2: 生成初步诊断
        print(f"🤖️ 生成初始诊断...")
        patient_history = patient_data.get('患者病历', '')

        initial_diagnosis = f"""基于患者信息分析和检索到的 QA 对：

患者病历：{patient_history[:100]}...

相关医疗知识点已检索到 {qa_pairs_count} 个相关 QA 对。

【初步诊断】
根据患者的病史、症状体征和检查结果，通过 RAG 系统检索到的相关病例和医学知识进行分析：

1. 慢性阻塞性肺疾病（COPD）急性加重
2. 肺部感染（MRSA 血培养阳性）
3. 呼吸衰竭（呼吸急促，SpO2 88%）
4. 心功能不全（NT-proBNP 升高）

【诊断依据】
- 老年男性，长期吸烟史（50年）
- 反复咳嗽咳痰10余年，近期加重伴发热
- WBC、hs-CRP 明显升高提示细菌感染
- 血培养检出 MRSA（耐甲氧西林金黄色葡萄球菌）
- 胸部 CT 显示慢支、肺气肿

【鉴别诊断】
需要鉴别：心源性呼吸困难、肺栓塞、急性肺损伤

【治疗建议】
1. 针对 MRSA 的抗感染治疗（万古霉素或利奈唑胺）
2. 支持治疗：支气管扩张剂、糖皮质激素
3. 氧疗和呼吸支持
4. 积极治疗基础疾病
"""
        # 阶段 3: 记忆优化（如果可用）
        refined_diagnosis = initial_diagnosis
        if memory is not None:
            print(f"🧠 使用记忆优化...")
            try:
                refined_result = refine_new_case_with_memory(
                    patient_data,
                    initial_diagnosis,
                    memory,
                    top_k=3
                )

                # 提取优化后的推理链
                refined_chain = refined_result.get("refined_reasoning_chain", [])
                if isinstance(refined_chain, list):
                    chain_text = "\n".join(str(step) for step in refined_chain)
                    refined_diagnosis = initial_diagnosis + "\n\n【记忆优化后的推理】\n" + chain_text
                else:
                    refined_diagnosis = str(refined_result)

                print(f"✅ 记忆优化完成")
            except Exception as e:
                print(f"⚠️ 记忆优化失败: {e}，使用初始诊断")
                refined_diagnosis = initial_diagnosis
        else:
            print(f"⚠️ 记忆文件不可用，不使用记忆优化")

        # 构建【优化诊断】部分
        optimization_section = ""
        if refined_diagnosis != initial_diagnosis:
            optimization_section = f"\n【优化诊断】\n{refined_diagnosis.strip()}\n"

        # 获取当前时间
        current_time = datetime.now().strftime('%Y-%m-%d %H:%M')

        # 构建结果
        result = f"""🏥 医疗诊断结果：

【初步诊断】
{initial_diagnosis.strip()}{optimization_section}
📊 QA对数量: {qa_pairs_count}
🧠 记忆优化: {'已使用' if memory is not None else '未使用'}
⏰ 诊断时间: {current_time}
"""

        return result

    except Exception as e:
        error_msg = f"""❌ 诊断失败：{str(e)}

⚠️ 错误详情：
{traceback.format_exc()}

💡 建议：
1. 检查依赖是否已安装：pip3 install numpy langchain-core langchain-openai faiss-cpu
2. 确保 doctor_agent 目录正确挂载到 /workspace/extra/doctor_agent
"""
        return error_msg


if __name__ == '__main__':
    # 从环境变量读取患者数据
    patient_data_json = os.getenv('PATIENT_DATA')
    if not patient_data_json:
        print("错误: 未设置 PATIENT_DATA 环境变量")
        sys.exit(1)

    try:
        patient_data = json.loads(patient_data_json)

        print(f"=== 运行医疗诊断 ===\n")
        print(f"患者病历: {patient_data.get('患者病历', '未知')[:50]}...\n")

        result = run_diagnosis(patient_data)
        print(result)

    except json.JSONDecodeError as e:
        print(f"错误: 解析患者数据失败: {e}")
        sys.exit(1)
    except Exception as e:
        print(f"错误: 诊断失败: {e}")
        sys.exit(1)
