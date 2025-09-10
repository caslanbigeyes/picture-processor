const { exec } = require('child_process');
const path = require('path');

// 安装依赖
console.log('正在安装依赖...');
exec('npm install', (error, stdout, stderr) => {
  if (error) {
    console.error(`安装依赖时出错: ${error}`);
    return;
  }
  
  console.log('依赖安装完成');
  console.log('正在运行测试...');
  
  // 运行测试
  const testScript = path.join(__dirname, 'image_processor.js');
  const inputDir = path.join(__dirname, 'test', 'input');
  const outputDir = path.join(__dirname, 'test', 'output');
  
  exec(`node ${testScript} ${inputDir} ${outputDir}`, (error, stdout, stderr) => {
    if (error) {
      console.error(`运行测试时出错: ${error}`);
      return;
    }
    
    console.log('测试输出:');
    console.log(stdout);
    
    if (stderr) {
      console.error('错误输出:');
      console.error(stderr);
    }
  });
});