# 图片上传下载工具

这个工具可以轮流上传图片到指定服务器，并将返回的生成图片下载到本地。

## 功能特性

- 顺序上传图片文件到服务器
- 支持文件名包含空格和中文的文件
- 自动重试机制（默认3次）
- 详细的日志记录
- 支持多种响应格式（URL、base64等）
- 跨平台支持（Node.js、Python、Bash）

## 使用说明

### Node.js 版本

#### 依赖安装
```bash
npm install
```

#### 运行方式
```bash
node image_processor.js <输入目录> <输出目录>
```

### Python 版本

#### 依赖安装
```bash
pip install -r requirements.txt
```

#### 运行方式
```bash
python image_processor.py <输入目录> <输出目录>
```

### Bash 版本

#### 依赖安装
需要系统已安装以下工具：
- curl
- jq

#### 运行方式
```bash
chmod +x image_processor.sh
./image_processor.sh <输入目录> <输出目录>
```

## 配置说明

### Cookie 配置
在各版本脚本中找到 `JSESSIONID` 变量并修改为实际值：
```javascript
const COOKIE = 'JSESSIONID=YOUR_ACTUAL_SESSION_ID';
```

```python
COOKIE = 'JSESSIONID=YOUR_ACTUAL_SESSION_ID'
```

```bash
COOKIE="JSESSIONID=YOUR_ACTUAL_SESSION_ID"
```

## 参数说明

- `<输入目录>`: 包含待处理图片的目录路径
- `<输出目录>`: 保存处理后图片的目录路径

## 支持的图片格式

- JPEG / JPG
- PNG
- GIF
- BMP
- WEBP

## 日志说明

工具会输出以下类型的日志信息：
- 上传开始/成功/失败
- 下载开始/成功/失败
- 最终处理汇总