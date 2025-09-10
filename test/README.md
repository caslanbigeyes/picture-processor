# 测试说明

这个目录包含了用于测试图片上传下载工具的示例文件。

## 目录结构

- `input/` - 包含待处理的测试图片
- `output/` - 工具处理后输出图片的目录

## 如何测试

1. 确保已经安装了所需的依赖
2. 运行工具处理input目录中的图片：
   
   Node.js版本：
   ```
   node ../image_processor.js input output
   ```

   Python版本：
   ```
   python ../image_processor.py input output
   ```

   Bash版本：
   ```
   ../image_processor.sh input output
   ```

3. 检查output目录中是否生成了处理后的图片

## 注意事项

- 请确保修改脚本中的COOKIE为有效的会话ID
- 测试图片仅为示例，实际使用时请替换为真实的图片文件