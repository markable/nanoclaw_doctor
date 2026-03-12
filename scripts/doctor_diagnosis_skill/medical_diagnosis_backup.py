import os
import json
import re
import sys

# Add parent directory to path for imports
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "extra", "doctor_agent"))

try:
    from retrieval_diagnosis.core.generate_ai_result_with_retrieval_optimized import *
    from eval_agent_memory.core.eval_agent_with_memory import refine_new_case_with_memory, ReflexionMemory
except ImportError as e:
    print(f"Warning: Import error: {e}")
    print("Make sure doctor_agent is mounted at /workspace/extra/doctor_agent/ in the container")
    raise



def get_txt(file_path):
    with open(file_path, 'r', encoding='utf-8') as f:
        txt = f.read()
        return txt 


def clean_and_parse_json(text: str) -> dict:
    """
    清理并解析 JSON 输出

    处理常见的 JSON 格式问题：
    - 移除 markdown 代码块标记
    - 移除多余文本
    - 修复尾随逗号
    """
    if not text:
        return {}

    # 移除 markdown 代码块标记
    text = re.sub(r'```json\s*', '', text)
    text = re.sub(r'```\s*', '', text)

    # 移除前导空白
    text = text.strip()

    # 尝试找到第一个 { 和最后一个 } 之间的内容
    start_idx = text.find('{')
    end_idx = text.rfind('}')

    if start_idx != -1 and end_idx != -1 and end_idx > start_idx:
        text = text[start_idx:end_idx + 1]

    # 修复常见的 JSON 格式问题：尾随逗号
    text = re.sub(r',(\s*[}\]])', r'\1', text)

    try:
        import json
        return json.loads(text)
    except Exception as e:
        print(f"⚠️ JSON解析失败: {e}")
        print(f"原始输出: {text[:200]}...")
        return {}


def _strip_think_tags(text: str) -> str:
    """
    去掉模型输出中的 <think>...</think> 思维链内容，只保留真正回答部分。
    """
    if not isinstance(text, str):
        return text
    cleaned = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL)
    return cleaned.strip()
     
if __name__ == '__main__':
    
    
    item = dict()
    item['患者病历'] = "患者男，84岁，主因'反复咳、痰十余年，加重伴发热、气促1周'于2021年9月16日入住深圳市人民医院。10余年前起反复慢性咳嗽、咳白色稀痰，受凉或感染后加重；6年前因COPD急性加重住院，肺功能示FEV1占预计值63.6%，FEV1/FVC 39.4%，支气管舒张试验改善率17%；外周血嗜酸性粒细胞（Eos）升高（0.87×10⁹/L，7.70%），诊断为COPD急性加重期、肺部感染，予抗炎、平喘等治疗后好转。出院后长期吸入沙美特罗/氟替卡松及家庭氧疗，仍多次因COPD急性加重住院。1周前无明显诱因出现发热（最高38.3℃）、咳大量黄色黏痰、呼吸困难、端坐呼吸；外院查WBC 21.78×10⁹/L，N% 96.4%，hs-CRP 151.76mg/L，PCT 0.4ng/mL，NT-proBNP 165.83pg/mL；血培养检出MRSA。经抗感染、抗心衰等治疗无效，出现低血压（BP 88/46mmHg）及低氧（SpO₂ 88%），以'肺部感染、呼吸衰竭、COPD急性加重'收住我院。既往史：高血压、脑梗塞10余年，2型糖尿病6年，2年前脑出血致失语、右侧偏瘫、偶有呛咳，长期康复治疗。吸烟50年，已戒10年。家族史无特殊。"
    item['症状体征'] = '体温36.2℃，脉搏80次/分，呼吸26次/分，血压114/57mmHg（多巴胺泵入）；神志清楚，消瘦；双肺呼吸音粗，散在哮鸣音；心律不齐，无病理性杂音；腹软，无压痛；双下肢无水肿；右侧肢体肌力下降，病理征未引出。'
    item['常规检查'] = '2021年9月16日：WBC 16.99×10⁹/L，PLT 24×10⁹/L，N% 97.4%，Eos 0×10⁹/L；hs-CRP 175.54mg/L，PCT 1.07ng/mL，IL-6 633.5pg/mL；动脉血气（FiO₂ 33%）：pH 7.396，PaO₂ 85mmHg，PaCO₂ 55.3mmHg，BE 9mmol/L，HCO₃⁻ 33.6mmol/L，SO₂ 95%；NT-proBNP 217.36pg/mL，D-二聚体 1626.81ng/mL。既往Eos计数多次升高（0.28–0.87×10⁹/L）。'
    item['病原学检查'] = '2021年9月20日血培养（双侧）：金黄色葡萄球菌（MRSA+）；9月25日支气管镜痰培养：鲍曼不动杆菌（3+，85%）；9月26日褥疮分泌物培养：奇异变形杆菌、广泛耐药鲍曼不动杆菌；9月29日支气管镜痰培养：肺炎克雷伯菌（1+，95%，ESBL+）。'
    item['影像学检查'] = '2021年9月16日床边胸片：双肺纹理增多、模糊，中下肺野网格状改变，提示间质性炎症；10月9日复查胸片：渗出灶吸收，肺透亮度增高，见囊状透光区，提示慢支、肺气肿、多发肺大泡及间质性改变伴感染；9月28日胸部CT：慢支、肺气肿，左下肺多发肺大泡，双肺散在炎症较前明显吸收，双侧少量胸腔积液；9月17日心脏彩超：LVEF 65%，左室收缩功能正常。'
    data_input = item
    # patient_ids = [8, 19, 23, 42, 64, 89, 115, 128, 177, 205]  # 可以修改为需要处理的患者ID列表
    # batch_process(patient_ids, top_k=30) # 批量处理，通过召回QA对进行LLM推理诊断，并保存诊断结果
    retriever = OptimizedReasoningQARetriever('/home/lianzhengnan/atlas_RAG/doctor_agent/dot_instruct_2/dot_instruct_merged.txt')
    


    memory = ReflexionMemory(memory_file='eval_agent_memory/core/memory/reflexion_memory.pkl') 
    memory.load_memory()
        # 接下来就是进行根据eval_agent评估反馈，进行诊断修正，并保存修正后的推理链
    
    
    qa_pairs,ai_result = ai_result_with_retrieval(data_input, top_k=30, retriever=retriever)
    REFINED_DIR = "refined_reasoning_chain"
    save_folder = "retrieval_reasoning_chain_ai_result"
        
    # 确保目录存在，如果不存在则创建
    if not os.path.exists(REFINED_DIR):
        os.makedirs(REFINED_DIR)
    if not os.path.exists(save_folder):
        os.makedirs(save_folder)
        
    print(f"\n{'='*80}")
    print(f"🆕 处理新病例 ID= test (无医生诊断)")
    print(f"{'='*80}")
    

    new_patient_case = data_input
    # import ipdb; ipdb.set_trace()
    initial_diagnosis = ai_result
        # import ipdb; ipdb.set_trace()
        # 使用记忆进行修正
    memory_refined_result = refine_new_case_with_memory(
        new_patient_case,
        initial_diagnosis,
        memory,
        top_k=3
    )

    # 初始化 refined_chain，防止后续使用时未定义
    refined_chain = ""
    # import ipdb; ipdb.set_trace()    
    if memory_refined_result:
        print("\n" + "="*80)
        print("✅ 基于记忆的修正结果:")
        print("="*80)
        print(json.dumps(memory_refined_result, ensure_ascii=False, indent=2))
                    # 保存修正后的推理链
        save_path = os.path.join(REFINED_DIR, f"memory_refined_chain_test.txt")
        with open(save_path, "w", encoding="utf-8") as f:
            refined_chain = memory_refined_result.get("refined_reasoning_chain", [])
            if isinstance(refined_chain, list):
                refined_chain_str = "\n".join(str(step) for step in refined_chain)
                f.write(refined_chain_str)
                refined_chain = refined_chain_str
            else:
                f.write(str(refined_chain))
                refined_chain = str(refined_chain)
        print(f"\n✓ 已保存记忆修正推理链到: {save_path}")
    else:
        print("\n❌ 记忆修正失败")
        # refined_chain就是重构推理链

    # 构建系统指令
    system_instruction = """你是临床呼吸疾病诊断专家，你需要根据输入的患者信息和相关推理问答对，输出准确的诊断结果。

        你的诊断过程应该：
        1. 仔细分析患者的病历、症状、检查结果
        2. 参考提供的推理问答对，进行系统性的临床推理
        3. 综合所有信息，给出准确的诊断结论

        请确保诊断结果包含：诊断及诊断依据、鉴别诊断、治疗建议、病种名称、病种描述"""

    bot = AssistantBot(system_instruction)

    # 构建查询
    query = f"""患者信息：
        {str(new_patient_case)}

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

    # 运行AI诊断
    print("正在生成AI诊断结果...\n")
    print(f"{'='*80}\n")

    for sub_reply in bot.run(query, 'doctor'):
        if sub_reply.startswith('[reason]'):
            # 打印推理过程
            reasoning = sub_reply[8:]
            print("【推理过程】")
            print(reasoning)
            print(f"\n{'='*80}\n")

            # 保存推理过程
            reasoning_file = os.path.join(save_folder, f'airesult_test.txt')
            with open(reasoning_file, 'w', encoding='utf-8') as f:
                f.write(reasoning)

        elif sub_reply.startswith('[answer]'):
            reply = sub_reply[8:]
            import ipdb; ipdb.set_trace()  
            # ai_result = re.search(r'<think>(.*?)</think>', reply, re.S).group(1).strip()
            ai_result = re.sub(r'<think>.*?</think>', '', reply, flags=re.S).strip()
            # ai_result = clean_and_parse_json(reply)
            # if not ai_result:
            #     # 解析失败，清理后再试
            #     clean_reply = _strip_think_tags(reply)
            #     ai_result = clean_and_parse_json(clean_reply)
            
            # 打印诊断结果
            print("【诊断结果】")
            print(ai_result)
            print(f"\n{'='*80}\n")

            # 保存诊断结果
            file_name = f'airesult_test.txt'
            file_path = os.path.join(save_folder, file_name)
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(ai_result)

            print(f"诊断结果已保存到: {file_path}")

    print(f"\n患者 test 处理完成！\n")


