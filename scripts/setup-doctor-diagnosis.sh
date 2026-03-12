#!/bin/bash

# Doctor Diagnosis Setup Script for NanoClaw
# This script sets up the medical diagnosis pipeline integration

set -e

echo "🏥 开始设置医疗诊断系统..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if we're in the right directory
if [ ! -f "package.json" ] || [ ! -f "src/index.ts" ]; then
    print_error "请在 NanoClaw 项目根目录运行此脚本"
    exit 1
fi

# Step 1: Apply the skill
print_status "步骤 1: 应用医疗诊断技能..."
npx tsx scripts/apply-skill.ts .claude/skills/add-doctor-diagnosis

if [ $? -ne 0 ]; then
    print_error "技能应用失败"
    exit 1
fi

# Step 2: Copy skill to groups
print_status "步骤 2: 复制技能到组目录..."
for group in web default; do
    if [ -d "groups/$group/scripts" ]; then
        cp -r doctor_diagnosis_skill/ groups/$group/scripts/
        print_status "已复制到 groups/$group/scripts/"
    else
        print_warning "组目录 groups/$group/scripts/ 不存在，跳过"
    fi
done

# Step 3: Build the project
print_status "步骤 3: 构建项目..."
npm run build

if [ $? -ne 0 ]; then
    print_error "构建失败"
    exit 1
fi

# Step 4: Check container mounts
print_status "步骤 4: 检查容器挂载..."
CONTAINER_ID=$(docker ps -q -f name=nanoclaw)

if [ -n "$CONTAINER_ID" ]; then
    # Check if doctor_agent is mounted
    if docker exec $CONTAINER_ID ls /workspace/extra/doctor_agent/dot_instruct_2/dot_instruct_merged.txt >/dev/null 2>&1; then
        print_status "doctor_agent 已正确挂载"
    else
        print_warning "doctor_agent 未正确挂载"
        print_warning "请确保在 container/Dockerfile 中有正确的挂载配置"
    fi
else
    print_warning "NanoClaw 容器未运行，跳过挂载检查"
fi

# Step 5: Test the system
print_status "步骤 5: 测试诊断系统..."
if command -v python3 &> /dev/null; then
    # Test system status
    print_status "检查系统状态..."
    if [ -n "$CONTAINER_ID" ]; then
        docker exec $CONTAINER_ID python3 scripts/doctor_diagnosis_skill/medical_diagnosis.py --check
    else
        print_warning "容器未运行，跳过测试"
    fi
else
    print_warning "Python3 不可用，跳过测试"
fi

# Step 6: Create test results directory
mkdir -p diagnosis_results
print_status "创建诊断结果目录: diagnosis_results/"

# Step 7: Show usage instructions
print_status ""
print_status "🎉 医疗诊断系统设置完成！"
print_status ""
print_status "使用方法："
print_status "1. 启动服务: systemctl --user restart nanoclaw"
print_status "2. 打开测试页面: open examples/websocket-diagnosis-test.html"
print_status "3. 发送诊断请求: 在网页中输入患者信息并点击'开始诊断'"
print_status ""
print_status "命令行测试："
print_status "- 检查系统: docker exec <container> python3 scripts/doctor_diagnosis_skill/medical_diagnosis.py --check"
print_status "- 运行测试: docker exec <container> python3 scripts/doctor_diagnosis_skill/medical_diagnosis.py --test"
print_status ""
print_status "注意事项："
print_status "- 确保 doctor_agent 已挂载到 /workspace/extra/doctor_agent/"
print_status("- 如果使用真实 LLM，请启动 LLM 服务器")
print_status("- 诊断结果将保存在 diagnosis_results/ 目录下")
print_status ""

# Ask if user wants to restart the service
read -p "是否现在重启 NanoClaw 服务？ (y/n): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    print_status "重启 NanoClaw 服务..."
    systemctl --user restart nanoclaw
    print_status "服务已重启"
fi

print_status "设置完成！"