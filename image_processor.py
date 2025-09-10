import os
import sys
import json
import requests
from urllib.parse import urlencode
from pathlib import Path

# 配置参数
COOKIE = 'JSESSIONID=416421E885929563A18E4874F5EB41F2'
UPLOAD_URL = 'http://xiaoluo-dev.xiaoluoapp.com/file/cosUpload'
MAX_RETRIES = 3

# 请求头
HEADERS = {
    'User-Agent': 'Apifox/1.0.0 (https://apifox.com)',
    'Accept': '*/*',
    'Host': 'xiaoluo-dev.xiaoluoapp.com',
    'Connection': 'keep-alive',
    'Cookie': COOKIE
}

def upload_file(file_path):
    """
    上传文件到服务器
    :param file_path: 文件路径
    :return: 下载URL或None
    """
    try:
        with open(file_path, 'rb') as f:
            files = {'file': f}
            response = requests.post(UPLOAD_URL, headers=HEADERS, files=files)
            
        # 解析响应
        if response.status_code == 200:
            data = response.json()
            if data.get('code') == 200:
                return data.get('data', {}).get('url') or data.get('url')
        
        print(f"上传失败: {file_path}, 服务器返回: {response.text}")
        return None
    except Exception as e:
        print(f"上传失败: {file_path}, 错误: {str(e)}")
        return None

def download_file(url, output_path):
    """
    下载文件
    :param url: 下载链接
    :param output_path: 输出路径
    :return: 是否成功
    """
    try:
        response = requests.get(url)
        if response.status_code == 200:
            with open(output_path, 'wb') as f:
                f.write(response.content)
            return True
        else:
            print(f"下载失败: {url}, 状态码: {response.status_code}")
            return False
    except Exception as e:
        print(f"下载失败: {url}, 错误: {str(e)}")
        return False

def with_retry(func, *args, retries=MAX_RETRIES):
    """
    重试机制
    :param func: 要执行的函数
    :param args: 函数参数
    :param retries: 重试次数
    :return: 函数执行结果
    """
    for i in range(retries):
        try:
            return func(*args)
        except Exception as e:
            if i == retries - 1:
                raise e
            print(f"重试第 {i + 1} 次...")

def process_file(file_path, output_dir):
    """
    处理单个文件
    :param file_path: 文件路径
    :param output_dir: 输出目录
    :return: 是否成功
    """
    file_name = os.path.basename(file_path)
    print(f"开始处理文件: {file_name}")
    
    try:
        # 上传文件
        download_url = with_retry(upload_file, file_path)
        if not download_url:
            print(f"文件上传失败: {file_name}")
            return False
        
        print(f"文件上传成功: {file_name}, 下载地址: {download_url}")
        
        # 构造输出文件路径
        name, ext = os.path.splitext(file_name)
        output_file_name = f"{name}_uploaded{ext}"
        output_path = os.path.join(output_dir, output_file_name)
        
        # 下载文件
        success = with_retry(download_file, download_url, output_path)
        if not success:
            print(f"文件下载失败: {output_file_name}")
            return False
        
        print(f"文件下载成功: {output_file_name}")
        return True
    except Exception as e:
        print(f"处理文件失败: {file_name}, 错误: {str(e)}")
        return False

def get_image_files(directory):
    """
    获取目录中的所有图片文件
    :param directory: 目录路径
    :return: 图片文件路径列表
    """
    image_extensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp']
    files = os.listdir(directory)
    
    return [
        os.path.join(directory, f) for f in files
        if os.path.splitext(f.lower())[1] in image_extensions
    ]

def main():
    # 检查命令行参数
    if len(sys.argv) < 3:
        print("使用方法: python image_processor.py <输入目录> <输出目录>")
        sys.exit(1)
    
    input_dir = sys.argv[1]
    output_dir = sys.argv[2]
    
    # 检查输入目录是否存在
    if not os.path.exists(input_dir):
        print(f"输入目录不存在: {input_dir}")
        sys.exit(1)
    
    # 创建输出目录（如果不存在）
    os.makedirs(output_dir, exist_ok=True)
    
    # 获取所有图片文件
    image_files = get_image_files(input_dir)
    if not image_files:
        print("输入目录中没有找到图片文件")
        sys.exit(0)
    
    print(f"找到 {len(image_files)} 个图片文件")
    
    # 顺序处理文件
    success_count = 0
    for file_path in image_files:
        try:
            success = process_file(file_path, output_dir)
            if success:
                success_count += 1
        except Exception as e:
            file_name = os.path.basename(file_path)
            print(f"处理文件时发生未预期错误: {file_name}, 错误: {str(e)}")
    
    print(f"处理完成. 成功: {success_count}/{len(image_files)}")

if __name__ == "__main__":
    main()