const fs = require('fs');
const path = require('path');
const axios = require('axios');
const FormData = require('form-data');

// 配置参数
const COOKIE = 'JSESSIONID=416421E885929563A18E4874F5EB41F2';
const UPLOAD_URL = 'http://xiaoluo-dev.xiaoluoapp.com/file/cosUpload';
const MAX_RETRIES = 3;

// 请求头
const HEADERS = {
  'User-Agent': 'Apifox/1.0.0 (https://apifox.com)',
  'Accept': '*/*',
  'Host': 'xiaoluo-dev.xiaoluoapp.com',
  'Connection': 'keep-alive',
  'Cookie': COOKIE
};

/**
 * 上传文件到服务器
 * @param {string} filePath - 文件路径
 * @returns {Promise<string|null>} 返回下载URL或null
 */
async function uploadFile(filePath) {
  const formData = new FormData();
  formData.append('file', fs.createReadStream(filePath));
  
  try {
    const response = await axios.post(UPLOAD_URL, formData, {
      headers: {
        ...HEADERS,
        ...formData.getHeaders()
      }
    });
    
    // 解析响应
    if (response.data && response.data.code === 200) {
      const url = response.data.pathUrl || response.data.data?.url || response.data.url || null;
      return url;
    } else {
      console.error(`上传失败: ${filePath}, 服务器返回: ${JSON.stringify(response.data)}`);
      return null;
    }
  } catch (error) {
    console.error(`上传失败: ${filePath}, 错误: ${error.message}`);
    if (error.response) {
      console.error(`服务器响应状态: ${error.response.status}`);
      console.error(`服务器响应数据: ${JSON.stringify(error.response.data)}`);
    } else if (error.request) {
      console.error(`网络请求失败，无响应: ${JSON.stringify(error.request)}`);
    } else {
      console.error(`请求配置错误: ${error.message}`);
    }
    return null;
  }
}

/**
 * 下载文件
 * @param {string} url - 下载链接
 * @param {string} outputPath - 输出路径
 * @returns {Promise<boolean>} 是否成功
 */
async function downloadFile(url, outputPath) {
  try {
    const response = await axios({
      method: 'GET',
      url: url,
      responseType: 'stream'
    });
    
    const writer = fs.createWriteStream(outputPath);
    response.data.pipe(writer);
    
    return new Promise((resolve, reject) => {
      writer.on('finish', () => resolve(true));
      writer.on('error', reject);
    });
  } catch (error) {
    console.error(`下载失败: ${url}, 错误: ${error.message}`);
    return false;
  }
}

/**
 * 重试机制
 * @param {Function} fn - 要执行的函数
 * @param {number} retries - 重试次数
 * @returns {Promise<any>} 函数执行结果
 */
async function withRetry(fn, retries = MAX_RETRIES) {
  for (let i = 0; i < retries; i++) {
      try {
          return await fn();
      } catch (error) {
          console.error(`尝试第 ${i + 1} 次失败: ${error.message}`);
          if (i === retries - 1) throw error;
          console.log(`重试第 ${i + 1} 次...`);
      }
  }
}

/**
 * 处理单个文件
 * @param {string} filePath - 文件路径
 * @param {string} outputDir - 输出目录
 * @returns {Promise<{success: boolean, downloadUrl?: string, outputFileName?: string}>} 处理结果
 */
async function processFile(filePath, outputDir) {
  const fileName = path.basename(filePath);
  console.log(`开始处理文件: ${fileName}`);
  
  try {
    // 上传文件
    const downloadUrl = await withRetry(async () => {
      const result = await uploadFile(filePath);
      if (!result) {
        throw new Error(`上传失败，服务器未返回有效URL`);
      }
      return result;
    });
    
    console.log(`文件上传成功: ${fileName}, 下载地址: ${downloadUrl}`);
    
    // 构造输出文件路径
    const ext = path.extname(fileName);
    const name = path.basename(fileName, ext);
    const outputFileName = `${name}_uploaded${ext}`;
    const outputPath = path.join(outputDir, outputFileName);
    
    // 下载文件
    const success = await withRetry(() => downloadFile(downloadUrl, outputPath));
    if (!success) {
      console.error(`文件下载失败: ${outputFileName}`);
      return { success: false };
    }
    
    console.log(`文件下载成功: ${outputFileName}`);
    return { 
      success: true, 
      downloadUrl: downloadUrl, 
      outputFileName: outputFileName 
    };
  } catch (error) {
    console.error(`处理文件失败: ${fileName}, 错误: ${error.message}`);
    return { success: false };
  }
}

/**
 * 获取目录中的所有图片文件
 * @param {string} dir - 目录路径
 * @returns {Array<string>} 图片文件路径列表
 */
function getImageFiles(dir) {
  const files = fs.readdirSync(dir);
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'];
  
  return files
    .filter(file => {
      const ext = path.extname(file).toLowerCase();
      return imageExtensions.includes(ext);
    })
    .map(file => path.join(dir, file));
}

/**
 * 主函数
 */
async function main() {
  // 检查命令行参数
  if (process.argv.length < 4) {
    console.error('使用方法: node image_processor.js <输入目录> <输出目录>');
    process.exit(1);
  }
  
  const inputDir = process.argv[2];
  const outputDir = process.argv[3];
  
  // 存储下载地址的对象，格式为 {文件名: 下载链接}
  const downloadUrls = {};
  
  // 检查输入目录是否存在
  if (!fs.existsSync(inputDir)) {
    console.error(`输入目录不存在: ${inputDir}`);
    process.exit(1);
  }
  
  // 创建输出目录（如果不存在）
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  // 获取所有图片文件
  const imageFiles = getImageFiles(inputDir);
  if (imageFiles.length === 0) {
    console.log('输入目录中没有找到图片文件');
    process.exit(0);
  }
  
  console.log(`找到 ${imageFiles.length} 个图片文件`);
  
  // 顺序处理文件
  let successCount = 0;
  for (const filePath of imageFiles) {
    try {
      const result = await processFile(filePath, outputDir);
      if (result.success) {
        successCount++;
        const fileName = path.basename(filePath);
        downloadUrls[fileName] = result.downloadUrl;
      }
    } catch (error) {
      console.error(`处理文件时发生未预期错误: ${filePath}, 错误: ${error.message}`);
    }
  }
  
  // 保存下载地址到JSON文件
  const jsonFilePath = path.join(outputDir, 'download_urls.json');
  try {
    fs.writeFileSync(jsonFilePath, JSON.stringify(downloadUrls, null, 2), 'utf8');
    console.log(`下载地址已保存到: ${jsonFilePath}`);
  } catch (error) {
    console.error(`保存JSON文件失败: ${error.message}`);
  }
  
  console.log(`处理完成. 成功: ${successCount}/${imageFiles.length}`);
}

// 导出处理函数供Electron使用
async function processImages(inputDir, outputDir) {
  // 存储下载地址的对象，格式为 {文件名: 下载链接}
  const downloadUrls = {};
  
  // 检查输入目录是否存在
  if (!fs.existsSync(inputDir)) {
    throw new Error(`输入目录不存在: ${inputDir}`);
  }
  
  // 创建输出目录（如果不存在）
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  // 获取所有图片文件
  const imageFiles = getImageFiles(inputDir);
  if (imageFiles.length === 0) {
    return {
      success: true,
      totalFiles: 0,
      successCount: 0,
      failedCount: 0,
      downloadUrls: {},
      logs: ['输入目录中没有找到图片文件']
    };
  }
  
  const logs = [`找到 ${imageFiles.length} 个图片文件`];
  
  // 顺序处理文件
  let successCount = 0;
  for (const filePath of imageFiles) {
    try {
      const result = await processFile(filePath, outputDir);
      if (result.success) {
        successCount++;
        const fileName = path.basename(filePath);
        downloadUrls[fileName] = result.downloadUrl;
        logs.push(`✓ 处理成功: ${fileName}`);
      } else {
        logs.push(`✗ 处理失败: ${path.basename(filePath)}`);
      }
    } catch (error) {
      logs.push(`✗ 处理文件时发生错误: ${path.basename(filePath)}, 错误: ${error.message}`);
    }
  }
  
  // 保存下载地址到JSON文件
  const jsonFilePath = path.join(outputDir, 'download_urls.json');
  try {
    fs.writeFileSync(jsonFilePath, JSON.stringify(downloadUrls, null, 2), 'utf8');
    logs.push(`下载地址已保存到: ${jsonFilePath}`);
  } catch (error) {
    logs.push(`保存JSON文件失败: ${error.message}`);
  }
  
  logs.push(`处理完成. 成功: ${successCount}/${imageFiles.length}`);
  
  return {
    success: true,
    totalFiles: imageFiles.length,
    successCount: successCount,
    failedCount: imageFiles.length - successCount,
    downloadUrls: downloadUrls,
    logs: logs
  };
}

// 如果直接运行此文件，则执行命令行模式
if (require.main === module) {
  main().catch(error => {
    console.error(`程序执行出错: ${error.message}`);
    process.exit(1);
  });
}

// 导出函数
module.exports = {
  processImages,
  processFile,
  uploadFile,
  downloadFile,
  getImageFiles
};