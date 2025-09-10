const { ipcRenderer } = require('electron');

// DOM 元素
const inputFolderInput = document.getElementById('input-folder');
const outputFolderInput = document.getElementById('output-folder');
const selectInputBtn = document.getElementById('select-input-btn');
const selectOutputBtn = document.getElementById('select-output-btn');
const processBtn = document.getElementById('process-btn');
const openOutputBtn = document.getElementById('open-output-btn');
const progressSection = document.getElementById('progress-section');
const progressFill = document.getElementById('progress-fill');
const progressText = document.getElementById('progress-text');
const resultSection = document.getElementById('result-section');
const resultStats = document.getElementById('result-stats');
const resultDetails = document.getElementById('result-details');
const logSection = document.getElementById('log-section');
const logContent = document.getElementById('log-content');

// 状态变量
let inputDir = '';
let outputDir = '';
let isProcessing = false;

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    updateButtonStates();
});

// 设置事件监听器
function setupEventListeners() {
    selectInputBtn.addEventListener('click', selectInputFolder);
    selectOutputBtn.addEventListener('click', selectOutputFolder);
    processBtn.addEventListener('click', processImages);
    openOutputBtn.addEventListener('click', openOutputFolder);
}

// 选择输入文件夹
async function selectInputFolder() {
    try {
        const folderPath = await ipcRenderer.invoke('select-input-folder');
        if (folderPath) {
            inputDir = folderPath;
            inputFolderInput.value = folderPath;
            updateButtonStates();
        }
    } catch (error) {
        showError('选择输入文件夹失败: ' + error.message);
    }
}

// 选择输出文件夹
async function selectOutputFolder() {
    try {
        const folderPath = await ipcRenderer.invoke('select-output-folder');
        if (folderPath) {
            outputDir = folderPath;
            outputFolderInput.value = folderPath;
            updateButtonStates();
        }
    } catch (error) {
        showError('选择输出文件夹失败: ' + error.message);
    }
}

// 更新按钮状态
function updateButtonStates() {
    const canProcess = inputDir && outputDir && !isProcessing;
    processBtn.disabled = !canProcess;
    openOutputBtn.disabled = !outputDir;
}

// 处理图片
async function processImages() {
    if (!inputDir || !outputDir || isProcessing) return;

    isProcessing = true;
    updateButtonStates();
    
    // 显示进度条
    showProgress();
    updateProgress(0, '开始处理图片...');
    
    // 清空之前的结果
    hideResult();
    hideLog();
    
    try {
        // 调用主进程处理图片
        const result = await ipcRenderer.invoke('process-images', inputDir, outputDir);
        
        if (result.success) {
            updateProgress(100, '处理完成！');
            showResult(result);
            showLog(result.logs || []);
        } else {
            updateProgress(0, '处理失败');
            showError(result.error || '处理过程中发生未知错误');
        }
    } catch (error) {
        updateProgress(0, '处理失败');
        showError('处理图片时出错: ' + error.message);
    } finally {
        isProcessing = false;
        updateButtonStates();
    }
}

// 打开输出文件夹
async function openOutputFolder() {
    if (!outputDir) return;
    
    try {
        await ipcRenderer.invoke('open-output-folder', outputDir);
    } catch (error) {
        showError('打开输出文件夹失败: ' + error.message);
    }
}

// 显示进度条
function showProgress() {
    progressSection.style.display = 'block';
}

// 更新进度
function updateProgress(percentage, text) {
    progressFill.style.width = percentage + '%';
    progressText.textContent = text;
}

// 显示结果
function showResult(result) {
    resultSection.style.display = 'block';
    
    // 显示统计信息
    resultStats.innerHTML = `
        <div class="stat-item">
            <span class="stat-number">${result.totalFiles || 0}</span>
            <div class="stat-label">总文件数</div>
        </div>
        <div class="stat-item">
            <span class="stat-number">${result.successCount || 0}</span>
            <div class="stat-label">成功处理</div>
        </div>
        <div class="stat-item">
            <span class="stat-number">${result.failedCount || 0}</span>
            <div class="stat-label">处理失败</div>
        </div>
    `;
    
    // 显示下载链接
    if (result.downloadUrls && Object.keys(result.downloadUrls).length > 0) {
        const urlsHtml = Object.entries(result.downloadUrls).map(([fileName, downloadUrl]) => 
            `<div class="url-item">
                <div class="url-header">
                    <strong>${fileName}</strong>
                    <button class="btn-copy" onclick="copyToClipboard('${downloadUrl}')" title="复制链接">📋</button>
                </div>
                <div class="url-link">
                    <a href="${downloadUrl}" target="_blank">${downloadUrl}</a>
                </div>
            </div>`
        ).join('');
        
        resultDetails.innerHTML = `
            <div class="download-urls">
                <div class="urls-header">
                    <h4>下载链接：</h4>
                    <button class="btn btn-outline" onclick="copyAllUrls()" title="复制所有链接">复制全部</button>
                </div>
                ${urlsHtml}
            </div>
        `;
    }
}

// 隐藏结果
function hideResult() {
    resultSection.style.display = 'none';
}

// 显示日志
function showLog(logs) {
    if (logs && logs.length > 0) {
        logSection.style.display = 'block';
        logContent.textContent = logs.join('\n');
    }
}

// 隐藏日志
function hideLog() {
    logSection.style.display = 'none';
}

// 显示错误
function showError(message) {
    // 创建错误提示
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #dc3545;
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        z-index: 1000;
        max-width: 400px;
        word-wrap: break-word;
    `;
    errorDiv.textContent = message;
    
    document.body.appendChild(errorDiv);
    
    // 3秒后自动移除
    setTimeout(() => {
        if (errorDiv.parentNode) {
            errorDiv.parentNode.removeChild(errorDiv);
        }
    }, 5000);
}

// 复制单个链接到剪贴板
function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        showSuccess('链接已复制到剪贴板');
    }).catch(err => {
        console.error('复制失败:', err);
        showError('复制失败，请手动复制');
    });
}

// 复制所有链接到剪贴板
function copyAllUrls() {
    const urlItems = document.querySelectorAll('.url-item');
    const allUrls = Array.from(urlItems).map(item => {
        const fileName = item.querySelector('strong').textContent;
        const url = item.querySelector('a').href;
        return `${fileName}: ${url}`;
    }).join('\n');
    
    navigator.clipboard.writeText(allUrls).then(() => {
        showSuccess('所有链接已复制到剪贴板');
    }).catch(err => {
        console.error('复制失败:', err);
        showError('复制失败，请手动复制');
    });
}

// 显示成功提示
function showSuccess(message) {
    const successDiv = document.createElement('div');
    successDiv.className = 'success-message';
    successDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #28a745;
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        z-index: 1000;
        max-width: 400px;
        word-wrap: break-word;
    `;
    successDiv.textContent = message;
    
    document.body.appendChild(successDiv);
    
    // 3秒后自动移除
    setTimeout(() => {
        if (successDiv.parentNode) {
            successDiv.parentNode.removeChild(successDiv);
        }
    }, 3000);
}

// 模拟处理进度（实际项目中应该通过IPC接收实时进度）
function simulateProgress() {
    let progress = 0;
    const interval = setInterval(() => {
        progress += Math.random() * 20;
        if (progress >= 100) {
            progress = 100;
            clearInterval(interval);
        }
        updateProgress(progress, `处理中... ${Math.round(progress)}%`);
    }, 500);
}
