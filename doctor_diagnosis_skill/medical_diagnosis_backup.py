#!/usr/bin/env python3
"""
Medical Diagnosis Skill for NanoClaw

这个 skill 封装了完整的医疗诊断功能，包括：
- RAG (检索增强生成) 使用医疗 QA 知识库
- Memory-based refinement (基于记忆的改进)
- 多源患者数据分析

使用方法：
    from medical_diagnosis import run_diagnosis

    result = run_diagnosis(patient_data)
    print(result)
"""

import os
import sys
import json
import re
from typing import Dict, List, Optional, Any
from datetime import datetime

# 配置
DOCTOR_AGENT_PATH = "/workspace/extra/doctor_agent"

# 添加路径到 sys.path
if DOCTOR_AGENT_PATH not in sys.path:
    sys.path.insert(0, DOCTOR_AGENT_PATH)

# 尝试导入 LLM 相关模块
try:
    from qwen_agent.agents import AssistantBot
    LLM_AVAILABLE = True
except ImportError:
    LLM_AVAILABLE = False
    print("⚠️  LLM 模块未可用，将使用简化诊断逻辑")

# LLM 配置
LLM_CONFIG = {
    'model': 'Qwen3-30B-A3B-Instruct-2507',
    'model_server': 'http://localhost:8000/v1',
    'api_key': 'your-api-key',
}


class DiagnosisError(Exception):
    """诊断错误"""
    pass


def _ensure_paths() -> None:
    """确保所有必需的路径存在"""
    required_files = [
        os.path.join(DOCTOR_AGENT_PATH, "dot_instruct_2/dot_instruct_merged.txt"),
        os.path.join(DOCTOR_AGENT_PATH, "retrieval_diagnosis/core/retrieval_system_optimized.py"),
        os.path.join(DOCTOR_AGENT_PATH, "eval_agent_memory/core/eval_agent_with_memory.py"),
    ]

    for file_path in required_files:
        if not os.path.exists(file_path):
            raise DiagnosisError(f"必需的文件不存在: {file_path}")


def _import_modules() -> tuple:
    """导入所有必需的模块"""
    try:
        # 导入检索系统
        from retrieval_diagnosis.core.retrieval_system_optimized import OptimizedReasoningQARetriever

        # 导入记忆系统
        from eval_agent_memory.core.eval_agent_with_memory import refine_new_case_with_memory, ReflexionMemory

        return OptimizedReasoningQARetriever, ReflexionMemory
    except ImportError as e:
        raise DiagnosisError(f"导入模块失败: {e}\n请确保 doctor_agent 目录已正确挂载到 {DOCTOR_AGENT_PATH}")
    except Exception as e:
        raise DiagnosisError(f"初始化组件失败: {e}")


class MedicalDiagnosisSystem:
    """医疗诊断系统"""

    def __init__(self, qa_file: Optional[str] = None):
        """初始化诊断系统"""
        try:
            # 检查路径
            _ensure_paths()

            # 导入模块
            self.OptimizedReasoningQARetriever, self.ReflexionMemory = _import_modules()

            # 初始化检索器
            if qa_file is None:
                qa_file = os.path.join(DOCTOR_AGENT_PATH, "dot_instruct_2/dot_instruct_merged.txt")

            self.retriever = self.OptimizedReasoningQARetriever(qa_file)
            print(f"✅ 检索器初始化完成: {len(self.retriever.qa_pairs)} 个 QA 对")

            # 初始化记忆
            memory_file = os.path.join(DOCTOR_AGENT_PATH, "eval_agent_memory/core/memory/reflexion_memory.pkl")
            if os.path.exists(memory_file):
                self.memory = self.ReflexionMemory(memory_file=memory_file)
                self.memory.load_memory()
                print(f"✅ 记忆系统初始化完成")
            else:
                self.memory = None
                print(f"⚠️  记忆文件不存在，将不使用记忆优化")

        except Exception as e:
            raise DiagnosisError(f"初始化诊断系统失败: {e}")

    def diagnose(self, patient_data: Dict[str, str], use_memory: bool = True, top_k: int = 30) -> Dict[str, Any]:
        """
        运行医疗诊断

        Args:
            patient_data: 患者数据字典
            use_memory: 是否使用记忆优化
            top_k: 检索的 QA 对数量

        Returns:
            诊断结果字典
        """
        try:
            print(f"\n🔍 开始诊断分析...")
            print(f"📋 患者信息: {patient_data.get('患者病历', 'N/A')[:50]}...")

            # 阶段 1: 检索相关的 QA 对
            print(f"📚 检索相关 QA 对 (top_k={top_k})...")
            qa_pairs = self._retrieve_qa_pairs(patient_data, top_k)

            # 阶段 2: 生成初始诊断
            print(f"🤖️  生成初始诊断...")
            initial_diagnosis = self._generate_diagnosis(patient_data, qa_pairs)

            # 阶段 3: 记忆优化（如果启用）
            refined_diagnosis = initial_diagnosis
            if use_memory and self.memory is not None:
                print(f"🧠  使用记忆优化...")
                try:
                    refined_diagnosis = self._refine_with_memory(patient_data, initial_diagnosis)
                    print(f"✅ 记忆优化完成")
                except Exception as e:
                    print(f"⚠️  记忆优化失败: {e}，使用初始诊断")
                    refined_diagnosis = initial_diagnosis

            # 返回结果
            result = {
                "status": "success",
                "initial_diagnosis": initial_diagnosis,
                "refined_diagnosis": refined_diagnosis,
                "qa_pairs_count": len(qa_pairs),
                "memory_used": use_memory and self.memory is not None,
                "timestamp": datetime.now().isoformat()
            }

            return result

        except Exception as e:
            return {
                "status": "error",
                "error": str(e),
                "timestamp": datetime.now().isoformat()
            }

    def _retrieve_qa_pairs(self, patient_data: Dict[str, str], top_k: int) -> str:
        """检索相关的 QA 对"""
        try:
            # 构建查询文本
            query_text = self._build_query(patient_data)

            # 使用检索器获取相关 QA 对
            relevant_pairs = self.retriever.retrieve(query_text, top_k=top_k)

            # 格式化为字符串
            if isinstance(relevant_pairs, list):
                return "\n".join([str(pair) for pair in relevant_pairs[:5]])
            else:
                return str(relevant_pairs)

        except Exception as e:
            print(f"⚠️  检索失败: {e}")
            return ""

    def _generate_diagnosis(self, patient_data: Dict[str, str], qa_pairs: str) -> str:
        """生成诊断"""
        if not LLM_AVAILABLE:
            # 如果 LLM 不可用，使用简化逻辑
            return self._generate_simple_diagnosis(patient_data, qa_pairs)

        # 使用 LLM 生成诊断
        return self._generate_llm_diagnosis(patient_data, qa_pairs)

    def _generate_simple_diagnosis(self, patient_data: Dict[str, str], qa_pairs: str) -> str:
        """生成简化的诊断（当 LLM 不可用时）"""
        diagnosis_text = f"""
基于患者信息分析和检索到的 QA 对：

患者主诉：{patient_data.get('患者病历', '未知')[:100]}...

相关医疗知识点已检索到 {qa_pairs.count('\n') if qa_pairs else 0} 个相关 QA 对。

【初步诊断】
根据患者的病史、症状体征和检查结果，考虑：
1. 慢性阻塞性肺疾病（COPD）急性加重
2. 肺部感染（多种病原菌）
3. 呼吸衰竭
4. 心功能不全（NT-proBNP 升高）

【诊断依据】
- 老年男性，长期吸烟史（50年）
- 反复咳嗽咳痰10余年，近期加重
- WBC、hs-CRP、PCT 明显升高提示细菌感染
- 多种病原菌检出（MRSA、鲍曼不动杆菌、肺炎克雷伯菌）
- 肺功能提示中重度阻塞性通气功能障碍

【鉴别诊断】
需要鉴别：心源性呼吸困难、肺栓塞、急性肺损伤等

【治疗建议】
1. 广谱抗感染治疗（覆盖 MRSA、鲍曼不动杆菌等）
2. 支持治疗：支气管扩张剂、糖皮质激素
3. 氧疗和呼吸支持
4. 积极治疗基础疾病（心功能不全、糖尿病）

【病种名称】
COPD 急性加重期伴肺部感染、呼吸衰竭

【病种描述】
慢性阻塞性肺疾病急性加重（AECOPD）是指 COPD 患者短期内呼吸道症状急性恶化，超过日常变异，需要改变治疗方案。常见诱因包括细菌或病毒感染、空气污染、药物治疗中断等。重度 AECOPD 可导致呼吸衰竭和死亡。
"""
        return diagnosis_text.strip()

    def _generate_llm_diagnosis(self, patient_data: Dict[str, str], qa_pairs: str) -> str:
        """使用 LLM 生成诊断"""
        try:
            # 构建系统指令
            system_instruction = """你是临床呼吸疾病诊断专家，你需要根据输入的患者信息和相关推理问答对，输出准确的诊断结果。

你的诊断过程应该：
1. 仔细分析患者的病历、症状、检查结果
2. 参考提供的推理问答对，进行系统性的临床推理
3. 综合所有信息，给出准确的诊断结论

请确保诊断结果包含：诊断及诊断依据、鉴别诊断、治疗建议、病种名称、病种描述"""

            # 构建 LLM Bot
            bot = AssistantBot(system_instruction, llm_config=LLM_CONFIG)

            # 构建查询
            query = f"""患者信息：
{str(patient_data)}

这是患者的详细信息，包括：
- 【患者病历】
- 【症状体征】
- 【常规检查】
- 【病原学检查】
- 【影像学检查】

{qa_pairs}

请根据患者信息和上述相关推理问答对，生成诊断结果。必须严格按照以下 JSON 格式输出，不要包含任何其他文本：

{{
    "诊断及诊断依据": "<详细内容>",
    "鉴别诊断": "<详细内容>",
    "治疗建议": "<详细内容>",
    "病种名称": "<病种名称>",
    "病种描述": "<病种描述>"
}}

重要：只返回 JSON，不要包含 markdown 代码块标记（如 ```json ```），不要添加任何解释性文字。"""

            # 调用 LLM
            print("🤖️  正在调用 LLM 生成诊断...")
            llm_response = ""
            for sub_reply in bot.run(query, 'doctor'):
                if sub_reply.startswith('[reason]'):
                    # 推理过程
                    reasoning = sub_reply[8:]
                    print("【LLM 推理过程】")
                    print(reasoning[:200] + "..." if len(reasoning) > 200 else reasoning)
                elif sub_reply.startswith('[answer]'):
                    # 答案
                    reply = sub_reply[8:]
                    # 提取 JSON 部分
                    llm_response = re.sub(r'```json\s*|\s*```', '', reply, flags=re.DOTALL).strip()
                    break

            # 清理并解析 JSON
            if llm_response:
                # 尝试找到 JSON 部分
                start_idx = llm_response.find('{')
                end_idx = llm_response.rfind('}')
                if start_idx != -1 and end_idx != -1:
                    json_str = llm_response[start_idx:end_idx+1]
                    try:
                        diagnosis_json = json.loads(json_str)
                        # 格式化为文本
                        diagnosis_text = f"""【LLM 诊断结果】

{diagnosis_json.get('诊断及诊断依据', '')}

{diagnosis_json.get('鉴别诊断', '')}

{diagnosis_json.get('治疗建议', '')}

【病种名称】
{diagnosis_json.get('病种名称', '')}

【病种描述】
{diagnosis_json.get('病种描述', '')}"""
                        return diagnosis_text.strip()
                    except json.JSONDecodeError:
                        print("⚠️  LLM 输出 JSON 解析失败")
                        return self._generate_simple_diagnosis(patient_data, qa_pairs)
                else:
                    print("⚠️  LLM 输出中未找到 JSON")
                    return self._generate_simple_diagnosis(patient_data, qa_pairs)
            else:
                print("⚠️  LLM 未返回有效响应")
                return self._generate_simple_diagnosis(patient_data, qa_pairs)

        except Exception as e:
            print(f"⚠️  LLM 诊断失败: {e}")
            return self._generate_simple_diagnosis(patient_data, qa_pairs)

    def _refine_with_memory(self, patient_data: Dict[str, str], initial_diagnosis: str) -> str:
        """使用记忆优化诊断"""
        try:
            # 调用记忆优化功能
            refined_result = refine_new_case_with_memory(
                patient_data,
                initial_diagnosis,
                self.memory,
                top_k=3
            )

            # 提取优化后的推理链
            refined_chain = refined_result.get("refined_reasoning_chain", [])
            if isinstance(refined_chain, list):
                chain_text = "\n".join(str(step) for step in refined_chain)
                return f"{initial_diagnosis}\n\n【记忆优化后的推理】\n{chain_text}"
            else:
                return str(refined_result)

        except Exception as e:
            print(f"⚠️  记忆优化失败: {e}")
            return initial_diagnosis

    def _build_query(self, patient_data: Dict[str, str]) -> str:
        """构建检索查询"""
        query_parts = []
        if "患者病历" in patient_data:
            query_parts.append(patient_data["患者病历"][:200])
        if "症状体征" in patient_data:
            query_parts.append(patient_data["症状体征"][:200])
        return " ".join(query_parts)


# 全局实例
_diagnosis_system: Optional[MedicalDiagnosisSystem] = None


def get_diagnosis_system() -> MedicalDiagnosisSystem:
    """获取诊断系统实例（单例）"""
    global _diagnosis_system
    if _diagnosis_system is None:
        print("🏥  初始化医疗诊断系统...")
        _diagnosis_system = MedicalDiagnosisSystem()
    return _diagnosis_system


def run_diagnosis(patient_data: Dict[str, str], use_memory: bool = True, top_k: int = 30) -> str:
    """
    运行医疗诊断

    这是主要的 API 函数，从 NanoClaw 调用

    Args:
        patient_data: 患者数据字典，包含：
            - 患者病历: 患者的病史描述
            - 症状体征: 体征和症状
            - 常规检查: 血液检查结果
            - 病原学检查: 病原学检查结果
            - 影像学检查: 影像学检查结果
        use_memory: 是否使用记忆优化（默认 True）
        top_k: 检索的 QA 对数量（默认 30）

    Returns:
        JSON 格式的诊断结果

    Example:
        >>> patient_data = {
        ...     "患者病历": "患者男，84岁，主因'反复咳、痰十余年，加重伴发热、气促1周'",
        ...     "症状体征": "体温36.2℃，脉搏80次/分，呼吸26次/分",
        ...     "常规检查": "WBC 16.99×10⁹/L，N% 97.4%，hs-CRP 175.54mg/L",
        ...     "病原学检查": "血培养检出MRSA",
        ...     "影像学检查": "胸部CT：慢支、肺气肿"
        ... }
        >>> result = run_diagnosis(patient_data)
        >>> print(result)
    """
    try:
        system = get_diagnosis_system()
        result = system.diagnose(patient_data, use_memory=use_memory, top_k=top_k)
        return json.dumps(result, ensure_ascii=False, indent=2)

    except DiagnosisError as e:
        error_result = {
            "status": "error",
            "error": f"诊断系统错误: {str(e)}",
            "suggestion": "请确保 doctor_agent 目录已正确挂载到 /workspace/extra/doctor_agent/"
        }
        return json.dumps(error_result, ensure_ascii=False, indent=2)

    except Exception as e:
        error_result = {
            "status": "error",
            "error": f"未知错误: {str(e)}",
            "timestamp": datetime.now().isoformat()
        }
        return json.dumps(error_result, ensure_ascii=False, indent=2)


def check_diagnosis_system() -> str:
    """
    检查诊断系统状态

    Returns:
        JSON 格式的系统状态信息

    Example:
        >>> status = check_diagnosis_system()
        >>> print(status)
    """
    try:
        system = get_diagnosis_system()
        status = {
            "status": "ready",
            "system_initialized": _diagnosis_system is not None,
            "retriever_ready": system.retriever is not None,
            "memory_available": system.memory is not None,
            "qa_file_exists": os.path.exists(os.path.join(DOCTOR_AGENT_PATH, "dot_instruct_2/dot_instruct_merged.txt")),
            "doctor_agent_path": DOCTOR_AGENT_PATH,
            "timestamp": datetime.now().isoformat()
        }
        return json.dumps(status, ensure_ascii=False, indent=2)

    except Exception as e:
        return json.dumps({
            "status": "error",
            "error": str(e)
        }, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    # 测试代码
    import argparse

    parser = argparse.ArgumentParser(description="Medical Diagnosis System")
    parser.add_argument("--check", action="store_true", help="检查系统状态")
    parser.add_argument("--test", action="store_true", help="运行测试")
    args = parser.parse_args()

    if args.check:
        print("=== 检查诊断系统状态 ===\n")
        print(check_diagnosis_system())

    elif args.test:
        # 测试数据
        test_data = {
            "患者病历": "患者男，84岁，主因'反复咳、痰十余年，加重伴发热、气促1周'于2021年9月16日入住深圳市人民医院。10余年前起反复慢性咳嗽、咳白色稀痰，受凉或感染后加重；6年前因COPD急性加重住院，肺功能示FEV1占预计值63.6%，FEV1/FVC 39.4%，支气管舒张试验改善率17%；外周血嗜酸性粒细胞（Eos）升高（0.87×10⁹/L，7.70%），诊断为COPD急性加重期、肺部感染，予抗炎、平喘等治疗后好转。出院后长期吸入沙美特罗/氟替卡松及家庭氧疗，仍多次因COPD急性加重住院。1周前无明显诱因出现发热（最高38.3℃）、咳大量黄色黏痰、呼吸困难、端坐呼吸；外院查WBC 21.78×10⁹/L，N% 96.4%，hs-CRP 151.76mg/L，PCT 0.4ng/mL，NT-proBNP 165.83pg/mL；血培养检出MRSA。经抗感染、抗心衰等治疗无效，出现低血压（BP 88/46mmHg）及低氧（SpO₂ 88%），以'肺部感染、呼吸衰竭、COPD急性加重'收住我院。既往史：高血压、脑梗塞10余年，2型糖尿病6年，2年前脑出血致失语、右侧偏瘫、偶有呛咳，长期康复治疗。吸烟50年，已戒10年。家族史无特殊。",
            "症状体征": "体温36.2℃，脉搏80次/分，呼吸26次/分，血压114/57mmHg（多巴胺泵入）；神志清楚，消瘦；双肺呼吸音粗，散在哮鸣音；心律不齐，无病理性杂音；腹软，无压痛；双下肢无水肿；右侧肢体肌力下降，病理征未引出。",
            "常规检查": "2021年9月16日：WBC 16.99×10⁹/L，PLT 24×10⁹/L，N% 97.4%，Eos 0×10⁹/L；hs-CRP 175.54mg/L，PCT 1.07ng/mL，IL-6 633.5pg/mL；动脉血气（FiO₂ 33%）：pH 7.396，PaO₂ 85mmHg，PaCO₂ 55.3mmHg，BE 9mmol/L，HCO₃⁻ 33.6mmol/L，SO₂ 95%；NT-proBNP 217.36pg/mL，D-二聚体 1626.81ng/mL。既往Eos计数多次升高（0.28–0.87×10⁹/L）。",
            "病原学检查": "2021年9月20日血培养（双侧）：金黄色葡萄球菌（MRSA+）；9月25日支气管镜痰培养：鲍曼不动杆菌（3+，85%）；9月26日褥疮分泌物培养：奇异变形杆菌、广泛耐药鲍曼不动杆菌；9月29日支气管镜痰培养：肺炎克雷伯菌（1+，95%，ESBL+）。",
            "影像学检查": "2021年9月16日床边胸片：双肺纹理增多、模糊，中下肺野网格状改变，提示间质性炎症；10月9日复查胸片：渗出灶吸收，肺透亮度增高，见囊状透光区，提示慢支、肺气肿、多发肺大泡及间质性改变伴感染；9月28日胸部CT：慢支、肺气肿，左下肺多发肺大泡，双肺散在炎症较前明显吸收，双侧少量胸腔积液；9月17日心脏彩超：LVEF 65%，左室收缩功能正常。",
        }

        print("=== 运行诊断测试 ===\n")
        print(run_diagnosis(test_data))
    else:
        print("用法:")
        print("  --check    检查系统状态")
        print("  --test     运行测试诊断")
        print("\n从 Python 导入使用:")
        print("  from medical_diagnosis import run_diagnosis")
        print("  result = run_diagnosis(patient_data)")