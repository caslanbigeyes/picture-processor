#!/bin/bash

# 配置参数
COOKIE="JSESSIONID=416421E885929563A18E4874F5EB41F2"
UPLOAD_URL="http://xiaoluo-dev.xiaoluoapp.com/file/cosUpload"
MAX_RETRIES=3

# 请求头
USER_AGENT="Apifox/1.0.0 (https://apifox.com)"
ACCEPT="*/*"
HOST="xiaoluo-dev.xiaoluoapp.com"
CONNECTION="keep-alive"

# 日志函数
log_info() {
    echo "[INFO] $1"
}

log_error() {
    echo "[ERROR] $1" >&2
}

# 上传文件函数
upload_file() {
    local file_path="$1"
    local response_file=$(mktemp)
    
    # 使用curl上传文件
    curl -s -X POST \
        -H "User-Agent: $USER_AGENT" \
        -H "Accept: $ACCEPT" \
        -H "Host: $HOST" \
        -H "Connection: $CONNECTION" \
        -H "Cookie: $COOKIE" \
        -F "file=@$file_path" \
        -o "$response_file" \
        "$UPLOAD_URL"
    
    # 检查响应
    if [ -f "$response_file" ]; then
        # 尝试解析JSON响应
        local code=$(jq -r '.code' "$response_file" 2>/dev/null)
        if [ "$code" = "200" ]; then
            local url=$(jq -r '.data.url // .url // empty' "$response_file" 2>/dev/null)
            if [ -n "$url" ] && [ "$url" != "null" ]; then
                echo "$url"
                rm -f "$response_file"
                return 0
            fi
        fi
        # 输出错误信息
        log_error "上传失败: $file_path, 服务器返回: $(cat "$response_file")"
        rm -f "$response_file"
        return 1
    else
        log_error "上传失败: $file_path, 无法获取响应"
        return 1
    fi
}

# 下载文件函数
download_file() {
    local url="$1"
    local output_path="$2"
    
    curl -s -L "$url" -o "$output_path"
    local exit_code=$?
    
    if [ $exit_code -eq 0 ] && [ -f "$output_path" ]; then
        return 0
    else
        log_error "下载失败: $url, 退出码: $exit_code"
        return 1
    fi
}

# 重试机制
with_retry() {
    local func="$1"
    shift
    local retries=$MAX_RETRIES
    local count=0
    
    while [ $count -lt $retries ]; do
        if "$func" "$@"; then
            return 0
        else
            count=$((count + 1))
            if [ $count -lt $retries ]; then
                log_info "重试第 $count 次..."
                sleep 1
            fi
        fi
    done
    
    return 1
}

# 处理单个文件
process_file() {
    local file_path="$1"
    local output_dir="$2"
    local file_name=$(basename "$file_path")
    
    log_info "开始处理文件: $file_name"
    
    # 上传文件
    local download_url
    if download_url=$(with_retry upload_file "$file_path"); then
        log_info "文件上传成功: $file_name, 下载地址: $download_url"
    else
        log_error "文件上传失败: $file_name"
        return 1
    fi
    
    # 构造输出文件路径
    local name="${file_name%.*}"
    local ext="${file_name##*.}"
    local output_file_name="${name}_uploaded.${ext}"
    local output_path="$output_dir/$output_file_name"
    
    # 下载文件
    if with_retry download_file "$download_url" "$output_path"; then
        log_info "文件下载成功: $output_file_name"
        return 0
    else
        log_error "文件下载失败: $output_file_name"
        return 1
    fi
}

# 获取图片文件列表
get_image_files() {
    local dir="$1"
    find "$dir" -type f \( \
        -iname "*.jpg" -o \
        -iname "*.jpeg" -o \
        -iname "*.png" -o \
        -iname "*.gif" -o \
        -iname "*.bmp" -o \
        -iname "*.webp" \) 2>/dev/null
}

# 主函数
main() {
    # 检查命令行参数
    if [ $# -lt 2 ]; then
        log_error "使用方法: $0 <输入目录> <输出目录>"
        exit 1
    fi
    
    local input_dir="$1"
    local output_dir="$2"
    
    # 检查输入目录是否存在
    if [ ! -d "$input_dir" ]; then
        log_error "输入目录不存在: $input_dir"
        exit 1
    fi
    
    # 创建输出目录（如果不存在）
    mkdir -p "$output_dir"
    
    # 获取所有图片文件
    local image_files=($(get_image_files "$input_dir"))
    local file_count=${#image_files[@]}
    
    if [ $file_count -eq 0 ]; then
        log_info "输入目录中没有找到图片文件"
        exit 0
    fi
    
    log_info "找到 $file_count 个图片文件"
    
    # 顺序处理文件
    local success_count=0
    for file_path in "${image_files[@]}"; do
        if process_file "$file_path" "$output_dir"; then
            success_count=$((success_count + 1))
        fi
    done
    
    log_info "处理完成. 成功: $success_count/$file_count"
}

# 运行主函数
main "$@"