# 三片归色台

将三张分色灰片以绿片为参照，通过分布在画面的校准块估计红蓝平移，合成彩色画面并明确公共有效区域和残差。

## 启动

需要 Node.js 20 或更高版本及 npm。支持 Linux。使用原生 JavaScript、HTML 和 CSS，无 npm 第三方依赖。

```sh
npm run build
npm start
```

浏览器打开 `http://127.0.0.1:8080`。需要不同端口时可运行 `PORT=8081 npm start`。

## 使用

载入内置样例或选择三张同尺寸、不含透明像素的红绿蓝分色灰片。自动估计红蓝平移，也可手动填写小数位移。选择裁到公共画幅或保留透明边，并下载 PNG 与 JSON 配准报告。

## 验证

`npm run demo` 运行内置素材的十项业务演示并打印结果。`npm run demo -- plates` 只执行一项。专用测试套件留待后续开发。更多业务规则见 [PROJECT_SPEC.md](PROJECT_SPEC.md)。
