# 三片归色台产品规格

将三张分色灰片以绿片为参照，通过分布在画面的校准块估计红蓝平移，合成彩色画面并明确公共有效区域和残差。

主要用户为校对分色扫描的图像编辑者。领域对象包括分色板、参照像素、取样块、候选位移、块置信、通道变换、边缘、彩色合成。

## 输入、输出和规则

载入内置样例或选择三张同尺寸、不含透明像素的红绿蓝分色灰片。自动估计红蓝平移，也可手动填写小数位移。选择裁到公共画幅或保留透明边，并下载 PNG 与 JSON 配准报告。

始终使用绿片作为坐标参照；校准块经标准化后评价相关峰。两片都形成可靠位移时才应用自动结果。合成逐通道在对应位置取样，画幅随可共同取样的区域变化。

## 业务流程

| 流程 | 操作 | 可观察结果 | 边界 | 本地演示 |
| --- | --- | --- | --- | --- |
| 三片导入 | 选择三张对应颜色的灰片 | 尺寸一致才进入预览 | 拒绝尺寸不一致的组合 | `npm run demo -- plates` |
| 灰值读取 | 导入无透明区域的灰片 | 从图像读取对应灰值 | 拒绝包含透明像素的素材 | `npm run demo -- luma` |
| 校准块信息量 | 对平坦校准块尝试自动配准 | 常量块无法得到标准化纹理 | 平坦块不参与位移共识 | `npm run demo -- texture` |
| 红片自动平移 | 对内置样例运行自动配准 | 找出红片约四右三上的采样偏移 | 不一致的局部块不成为有效支持 | `npm run demo -- red` |
| 蓝片自动平移 | 在块证据里检查与红片不同的位移 | 找出蓝片约三左二下的偏移 | 通道的估计相互独立 | `npm run demo -- blue` |
| 缺少有效块 | 用平灰样片执行自动配准 | 缺少支持的通道保持无估计 | 不把平灰类比成有效配准 | `npm run demo -- noConsensus` |
| 分数坐标读取 | 填入半像素位移并应用 | 从相邻灰值重建分数坐标 | 边界外的协同像素无法生成 | `npm run demo -- subpixel` |
| 裁到共同画幅 | 应用位移并选择裁切 | 内置样例按整数参考位移得到 121×95 的有效幅面 | 裁切输出不含无效边 | `npm run demo -- crop` |
| 保留原始画幅 | 取消裁切后导出 | 画布尺寸保持且无效区透明 | 缺任一通道时保留空像素 | `npm run demo -- transparency` |
| 分析与参数导出 | 运行配准或输入手工偏移后导出 | 报告记录块证据、应用位移与幅面 | 无效手工偏移被拒绝 | `npm run demo -- report` |

## 源码职责

`index.html` 加载 `ui/app.js`。`ui/` 处理表单、文件交互和页面呈现。`domain/` 处理领域模型及计算，以值、样本数组或显式状态传递结果。文件接口使用浏览器的本地读取和下载能力。构建工具检查生产模块并复制页面源码到 `dist/`，Node.js 服务从该目录提供资源。

| 流程 | 主要参与模块 |
| --- | --- |
| 三片导入 | `ui/gray-file.js`、`domain/plate.js`、`ui/import-plates.js`、`ui/plate-previews.js` |
| 灰值读取 | `ui/gray-file.js`、`domain/luma.js`、`domain/plate.js`、`ui/import-plates.js` |
| 校准块信息量 | `domain/patch-read.js`、`domain/normalize.js`、`domain/patch-match.js`、`domain/patch-grid.js` |
| 红片自动平移 | `domain/register.js`、`domain/patch-match.js`、`domain/subpixel.js`、`domain/consensus.js` |
| 蓝片自动平移 | `domain/register.js`、`domain/patch-grid.js`、`domain/patch-match.js`、`domain/consensus.js` |
| 缺少有效块 | `domain/normalize.js`、`domain/patch-match.js`、`domain/consensus.js`、`ui/patch-table.js` |
| 分数坐标读取 | `domain/offsets.js`、`domain/sample-density.js`、`domain/color-point.js`、`domain/compose.js` |
| 裁到共同画幅 | `domain/offsets.js`、`domain/common-area.js`、`domain/color-point.js`、`domain/compose.js` |
| 保留原始画幅 | `domain/common-area.js`、`domain/color-point.js`、`domain/compose.js`、`ui/exports.js` |
| 分析与参数导出 | `domain/offsets.js`、`domain/register.js`、`domain/report.js`、`ui/exports.js` |

## 验证范围

本地演示使用与浏览器入口相同的领域模块和内置素材，检查结果和边界。专用测试套件留待后续开发。
