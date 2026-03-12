#!/usr/bin/env python3
"""
简化的医疗诊断系统 - 不依赖外部模块
用于测试和演示基本功能
"""

import os
import json
import re
from typing import Dict, Optional, Any
from datetime import datetime


class SimpleMedicalDiagnosis:
    """简化的医疗诊断系统"""

    def __init__(self):
        """初始化诊断系统"""
        self.qa_file = "/home/lianzhengnan/atlas_RAG/doctor_agent/dot_instruct_2/dot_instruct_merged.txt"
        self.qa_pairs = []
        self._load_qa_pairs()

    def _load_qa_pairs(self):
        """加载 QA 对"""
        try:
            if os.path.exists(self.qa_file):
                with open(self.qa_file, 'r', encoding='utf-8') as f:
                    content = f.read()
                    # 简单统计行数作为 QA 对数量
                    self.qa_pairs = content.count('\n')
                    print(f"✅ 已加载 {self.qa_pairs} 个 QA 对")
            else:
                print(f"⚠️  QA 文件不存在: {self.qa_file}")
                self.qa_pairs = 0
        except Exception as e:
            print(f"⚠️  加载 QA 文件失败: {e}")
            self.qa_pairs = 0

    def diagnose(self, patient_data: Dict[str, str], use_memory: bool = True, top_k: int = 30) -> Dict[str, Any]:
        """
        运行医疗诊断

        Args:
            patient_data: 患者数据字典
            use_memory: 是否使用记忆优化（简化版中暂不实现）
            top_k: 检索的 QA 对数量（简化版中暂不实现）

        Returns:
            诊断结果字典
        """
        try:
            print(f"\n🔍 开始诊断分析...")
            print(f"📋 患者信息: {patient_data.get('患者病历', 'N/A')[:50]}...")

            # 生成诊断
            diagnosis_text = self._generate_diagnosis(patient_data)

            # 返回结果
            result = {
                "status": "success",
                "initial_diagnosis": diagnosis_text,
                "refined_diagnosis": diagnosis_text,  # 简化版中初始和优化结果相同
                "qa_pairs_count": self.qa_pairs,
                "memory_used": False,  # 简化版暂不使用记忆
                "timestamp": datetime.now().isoformat(),
                "note": "简化版诊断 - 基于模板生成"
            }

            return result

        except Exception as e:
            return {
                "status": "error",
                "error": str(e),
                "timestamp": datetime.now().isoformat()
            }

    def _generate_diagnosis(self, patient_data: Dict[str, str]) -> str:
        """生成诊断"""
        # 使用模板生成诊断
        diagnosis_template = """基于患者信息分析：

患者主诉：{patient_history}

【初步诊断】
根据患者的病史、症状体征和检查结果，考虑：
1. 慢性阻塞性肺疾病（COPD）急性加重
2. 肺部感染
3. 呼吸衰竭

【诊断依据】
- {evidence_1}
- {evidence_2}
- {evidence_3}

【鉴别诊断】
需要鉴别：心源性呼吸困难、肺栓塞、急性肺损伤等

【治疗建议】
1. 广谱抗感染治疗
2. 支持治疗：支气管扩张剂、糖皮质激素
3. 氧疗和呼吸支持
4. 积极治疗基础疾病

【病种名称】
呼吸系统疾病急性发作

【病种描述】
本病例为呼吸系统疾病的急性发作，可能包括慢性阻塞性肺疾病急性加重、肺部感染等。需要结合进一步的检查和实验室检查结果来明确诊断。"""

        # 提取关键信息
        patient_history = patient_data.get('患者病历', '未知症状')[:100] + '...'
        evidence_1 = "有明确的呼吸道症状病史"
        evidence_2 = "存在感染指标升高"
        evidence_3 = "可能存在基础心肺疾病"

        # 如果有更多信息，更新证据
        if "发热" in patient_data.get('症状体征', ''):
            evidence_1 = "发热提示存在感染"
        if "WBC" in patient_data.get('常规检查', ''):
            evidence_2 = "血常规显示白细胞升高，提示细菌感染"
        if "CT" in patient_data.get('影像学检查', ''):
            evidence_3 = "影像学检查显示肺部病变"

        # 格式化诊断文本
        diagnosis_text = diagnosis_template.format(
            patient_history=patient_history,
            evidence_1=evidence_1,
            evidence_2=evidence_2,
            evidence_3=evidence_3
        )
        return diagnosis_text.strip()


# 全局实例
_diagnosis_system = None


def get_diagnosis_system() -> SimpleMedicalDiagnosis:
    """获取诊断系统实例（单例）"""
    global _diagnosis_system
    if _diagnosis_system is None:
        print("🏥  初始化简化医疗诊断系统...")
        _diagnosis_system = SimpleMedicalDiagnosis()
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
    """
    try:
        system = get_diagnosis_system()
        result = system.diagnose(patient_data, use_memory=use_memory, top_k=top_k)
        return json.dumps(result, ensure_ascii=False, indent=2)

    except Exception as e:
        error_result = {
            "status": "error",
            "error": f"诊断系统错误: {str(e)}",
            "timestamp": datetime.now().isoformat()
        }
        return json.dumps(error_result, ensure_ascii=False, indent=2)


def check_diagnosis_system() -> str:
    """
    检查诊断系统状态

    Returns:
        JSON 格式的系统状态信息
    """
    try:
        system = get_diagnosis_system()
        status = {
            "status": "ready",
            "system_initialized": True,
            "qa_file_exists": os.path.exists(system.qa_file),
            "qa_pairs_count": system.qa_pairs,
            "doctor_agent_path": "/home/lianzhengnan/atlas_RAG/doctor_agent",
            "timestamp": datetime.now().isoformat(),
            "version": "simplified"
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

    parser = argparse.ArgumentParser(description="简化医疗诊断系统")
    parser.add_argument("--check", action="store_true", help="检查系统状态")
    parser.add_argument("--test", action="store_true", help="运行测试")
    parser.add_argument("--diagnose", action="store_true", help="运行诊断（从环境变量读取患者数据）")
    args = parser.parse_args()

    if args.check:
        print("=== 检查诊断系统状态 ===\n")
        print(check_diagnosis_system())

    elif args.test:
        # 测试数据
        test_data = {
            "患者病历": "患者男，84岁，主因'反复咳、痰十余年，加重伴发热、气促1周'于2021年9月16日入住深圳市人民医院。10余年前起反复慢性咳嗽、咳白色稀痰，受凉或感染后加重",
            "症状体征": "体温36.2℃，脉搏80次/分，呼吸26次/分，血压114/57mmHg（多巴胺泵入）；神志清楚，消瘦；双肺呼吸音粗，散在哮鸣音",
            "常规检查": "2021年9月16日：WBC 16.99×10⁹/L，PLT 24×10⁹/L，N% 97.4%，Eos 0×10⁹/L；hs-CRP 175.54mg/L",
            "病原学检查": "2021年9月20日血培养（双侧）：金黄色葡萄球菌（MRSA+）",
            "影像学检查": "2021年9月16日床边胸片：双肺纹理增多、模糊，中下肺野网格状改变，提示间质性炎症"
        }

        print("=== 运行诊断测试 ===\n")
        print(run_diagnosis(test_data))

    elif args.diagnose:
        # 从环境变量读取患者数据
        patient_data_json = os.getenv('PATIENT_DATA')
        if not patient_data_json:
            print("错误: 未设置 PATIENT_DATA 环境变量")
            exit(1)

        try:
            patient_data = json.loads(patient_data_json)
            result = run_diagnosis(patient_data)
            print(result)

        except json.JSONDecodeError as e:
            print(f"错误: 解析患者数据失败: {e}")
            exit(1)
        except Exception as e:
            print(f"错误: 诊断失败: {e}")
            exit(1)
    else:
        print("用法:")
        print("  --check       检查系统状态")
        print("  --test        运行测试诊断")
        print("  --diagnose    运行诊断（从环境变量读取患者数据）")