---
name: add-doctor-diagnosis
description: Add AI medical diagnosis pipeline to NanoClaw with RAG and memory-based refinement
---

# Medical Diagnosis Pipeline

This skill adds a comprehensive AI-powered medical diagnosis system to NanoClaw. It uses Retrieval-Augmented Generation (RAG) with memory-based refinement to provide clinical diagnosis suggestions.

## Features

- **RAG-based Diagnosis**: Retrieves relevant medical QA pairs from a knowledge base of 9000+ entries
- **Memory-based Refinement**: Uses Reflexion memory to learn from past diagnoses and improve accuracy
- **Multi-source Analysis**: Analyzes patient history, symptoms, lab results, and imaging studies
- **Optimized Retrieval**: Uses inverted index and caching for fast QA retrieval

## Architecture

```
NanoClaw Agent
    ↓
MedicalDiagnosisSkill (封装层)
    ├── API: run_diagnosis(patient_data)
    ├── API: check_diagnosis_system()
    └── API: run_diagnosis(patient_data, use_memory=True)
    ↓
Core Components (doctor_agent)
    ├── RetrievalSystem (9000+ QA pairs)
    ├── MemorySystem (Reflexion memory)
    └── LLM Integration (Qwen3-30B-A3B-Instruct)
```

## Installation

### Step 1: Apply the skill

```bash
npx tsx scripts/apply-skill.ts .claude/skills/add-doctor-diagnosis
```

### Step 2: Verify installation

```bash
# Check that the skill directory was created
ls -la doctor_diagnosis_skill/

# Should contain:
# - medical_diagnosis.py (main implementation)
# - __init__.py (package marker)
```

### Step 3: Copy to container scripts

```bash
cp -r doctor_diagnosis_skill/ groups/web/scripts/
```

### Step 4: Rebuild and restart

```bash
npm run build
systemctl --user restart nanoclaw
```

## Usage

### From NanoClaw Agent

After installation, you can ask the agent:

> "Run a medical diagnosis for an 84-year-old male with COPD exacerbation"

The agent will automatically:
1. Parse patient data
2. Call `run_diagnosis()` function
3. Return formatted results

### Direct Python API

The skill provides these main functions:

#### `run_diagnosis(patient_data, use_memory=True, top_k=30)`

Run a full medical diagnosis.

**Args:**
- `patient_data` (dict): Patient information with keys:
  - `患者病历` (str): Patient medical history
  - `症状体征` (str): Signs and symptoms
  - `常规检查` (str): Routine lab results
  - `病原学检查` (str): Pathology results
  - `影像学检查` (str): Imaging results
- `use_memory` (bool, optional): Enable memory refinement (default: True)
- `top_k` (int, optional): Number of QA pairs to retrieve (default: 30)

**Returns:**
- JSON string with diagnosis results

**Example:**

```python
from medical_diagnosis import run_diagnosis

patient_data = {
    "患者病历": "患者男，84岁，主因'反复咳、痰十余年，加重伴发热、气促1周'",
    "症状体征": "体温36.2℃，脉搏80次/分，呼吸26次/分",
    "常规检查": "WBC 16.99×10⁹/L，N% 97.4%，hs-CRP 175.54mg/L",
    "病原学检查": "血培养检出MRSA",
    "影像学检查": "胸部CT：慢支、肺气肿"
}

result = run_diagnosis(patient_data)
print(result)
```

#### `check_diagnosis_system()`

Check system status and availability.

**Returns:**
- JSON string with system status information

**Example:**

```python
from medical_diagnosis import check_diagnosis_system

status = check_diagnosis_system()
print(status)
# Output:
# {
#   "status": "ready",
#   "system_initialized": true,
#   "retriever_ready": true,
#   "memory_available": true,
#   ...
# }
```

## Output Format

The diagnosis output includes:

| Field | Description |
|-------|-------------|
| `status` | "success" or "error" |
| `initial_diagnosis` | Initial diagnosis based on retrieval |
| `refined_diagnosis` | Refined diagnosis using memory (if enabled) |
| `qa_pairs_count` | Number of QA pairs retrieved |
| `memory_used` | Whether memory was used |
| `timestamp` | ISO timestamp of diagnosis |

## Troubleshooting

### Import errors

**Error:** `ModuleNotFoundError: No module named 'retrieval_diagnosis'`

**Solution:**
1. Ensure doctor_agent directory is mounted at `/workspace/extra/doctor_agent/`
2. Check the container mount configuration
3. Verify required files exist:
   ```bash
   docker exec <container> ls /workspace/extra/doctor_agent/dot_instruct_2/dot_instruct_merged.txt
   docker exec <container> ls /workspace/extra/doctor_agent/retrieval_diagnosis/core/
   docker exec <container> ls /workspace/extra/doctor_agent/eval_agent_memory/core/
   ```

### Memory file not found

**Warning:** `记忆文件不存在，将不使用记忆优化`

**Solution:** This is a warning, not an error. The system will work without memory.

### Timeout during diagnosis

**Problem:** Diagnosis takes too long

**Solution:**
- Reduce `top_k` parameter (e.g., `top_k=10`)
- Disable memory for first run: `use_memory=False`
- Check LLM server connectivity

## Prerequisites

The skill requires:

### Files
- `/workspace/extra/doctor_agent/dot_instruct_2/dot_instruct_merged.txt` - QA knowledge base
- `/workspace/extra/doctor_agent/retrieval_diagnosis/core/retrieval_system_optimized.py` - Retrieval system
- `/workspace/extra/doctor_agent/eval_agent_memory/core/eval_agent_with_memory.py` - Memory system

### Python Modules
- `retrieval_diagnosis.core.retrieval_system_optimized`
- `eval_agent_memory.core.eval_agent_with_memory`
- `qwen_agent.agents` (for LLM integration)

### Environment Variables
Currently hardcoded in the implementation. To configure:

1. Edit `medical_diagnosis.py`
2. Update the `LLM_CONFIG` dictionary:
   ```python
   LLM_CONFIG = {
       'model': 'Qwen3-30B-A3B-Instruct-2507',
       'model_server': 'http://your-server:port/v1',
       'api_key': 'your-api-key',
   }
   ```

## Advanced Usage

### Custom QA file

You can specify a custom QA file:

```python
system = get_diagnosis_system(qa_file="/custom/path/qa.txt")
result = system.diagnose(patient_data)
```

### Disable memory for performance

```python
result = run_diagnosis(patient_data, use_memory=False)
```

### Retrieve fewer QA pairs for speed

```python
result = run_diagnosis(patient_data, top_k=10)
```

## Testing

### Test the installation

```bash
# Run system check
docker exec <container> python3 scripts/doctor_diagnosis_skill/medical_diagnosis.py --check

# Run test diagnosis
docker exec <container> python3 scripts/doctor_diagnosis_skill/medical_diagnosis.py --test
```

### Expected output

The `--check` command should show:
```
✅ 检索器初始化完成: 9000 个 QA 对
✅ 记忆系统初始化完成
{
  "status": "ready",
  "retriever_ready": true,
  "memory_available": true,
  ...
}
```

The `--test` command should show:
```
🔍 开始诊断分析...
📋 患者信息: 患者男，84岁，主因'反复咳...
📚 检索相关 QA 对 (top_k=30)...
🤖️  生成初始诊断...
🧠  使用记忆优化...
✅ 记忆优化完成
{
  "status": "success",
  "initial_diagnosis": "...",
  "refined_diagnosis": "...",
  ...
}
```

## Dependencies

The script requires:
- Python 3.8+
- Standard library (os, sys, json, re, typing, datetime)
- doctor_agent modules (retrieval_diagnosis, eval_agent_memory)
- qwen_agent (for LLM integration)

## Integration Notes

### Container Mounts

The skill expects the following mounts in the container:
```
/home/lianzhengnan/atlas_RAG/doctor_agent:/workspace/extra/doctor_agent:ro
```

Note: The mount is read-only (ro) for safety.

### Performance

- Retrieval from 9000+ QA pairs: < 1 second
- Memory refinement: Adds ~0.5-1 second
- Full diagnosis: Typically 2-5 seconds

### Memory Usage

- QA pairs index: ~100MB
- Reflexion memory: ~5MB (grows with usage)
- Total system overhead: ~50MB

## Security Notes

- Patient data is processed locally
- No data is sent to external services except LLM API
- Memory is stored in pickle format
- Consider encrypting memory files for production use