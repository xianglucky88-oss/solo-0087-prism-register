# 三片归色台产品规格

将三张分色灰片以绿片为参照，通过分布在画面的校准块估计红蓝平移，合成彩色画面并明确公共有效区域和残差。每片可由操作者分别圈出有效图像范围，剔除胶片齿孔与扫描黑框；配准比对、合成空白与点查都只在三片各自的有效区内进行。

主要用户为校对分色扫描的图像编辑者。领域对象包括分色板、参照像素、取样块、候选位移、块置信、通道变换、边缘、彩色合成、有效区。

## 输入、输出和规则

载入内置样例（含带黑框/齿孔的扫描样片）或选择三张同尺寸、不含透明像素的红绿蓝分色灰片。在每片预览上拖框圈选该片有效区，或重置回整片。自动估计红蓝平移，也可手动填写小数位移。选择裁到公共画幅或保留透明边，并下载 PNG 与 JSON 配准报告。

始终使用绿片作为坐标参照；校准块只布置在绿片有效区内，经标准化后评价相关峰。尝试每个候选位移时，只用同时落在两片有效区内的对应像素做遮罩标准化与相关计算；局部块可比像素不足时以 `occluded` 退出投票。两片都形成可靠位移（至少 3 个彼此一致的独立内点，单块不能决定全片位移）时才应用自动结果。重圈某片只重算依赖该片的通道证据。合成逐通道在对应位置取样，分数采样的协同像素也必须全部落在该片有效区内，画幅随三片有效区交集变化。有效图案不足导致无共识时，界面展示分原因统计，操作者可重圈范围或退回手动位移。

## 业务流程

| 流程 | 操作 | 可观察结果 | 边界 | 本地演示 |
| --- | --- | --- | --- | --- |
| 三片导入 | 选择三张对应颜色的灰片 | 尺寸一致才进入预览 | 拒绝尺寸不一致的组合 | `npm run demo -- plates` |
| 灰值读取 | 导入无透明区域的灰片 | 从图像读取对应灰值 | 拒绝包含透明像素的素材 | `npm run demo -- luma` |
| 校准块信息量 | 对平坦校准块尝试自动配准 | 常量块无法得到标准化纹理 | 平坦块不参与位移共识 | `npm run demo -- texture` |
| 红片自动平移 | 对内置样例运行自动配准 | 找出红片约四右三上的采样偏移 | 不一致的局部块不成为有效支持 | `npm run demo -- red` |
| 蓝片自动平移 | 在块证据里检查与红片不同的位移 | 找出蓝片约三左二下的偏移 | 通道的估计相互独立 | `npm run demo -- blue` |
| 缺少有效块 | 用平灰样片执行自动配准 | 缺少支持的通道保持无估计 | 不把平灰类比成有效配准 | `npm run demo -- noConsensus` |
| 分数坐标读取 | 填入半像素位移并应用 | 从相邻灰值重建分数坐标 | 边界外或有效区外的协同像素无法生成 | `npm run demo -- subpixel` |
| 裁到共同画幅 | 应用位移并选择裁切 | 内置样例按整数参考位移得到 121×95 的有效幅面 | 裁切输出不含无效边 | `npm run demo -- crop` |
| 保留原始画幅 | 取消裁切后导出 | 画布尺寸保持且无效区透明 | 缺任一通道时保留空像素 | `npm run demo -- transparency` |
| 分析与参数导出 | 运行配准或输入手工偏移后导出 | 报告记录块证据、三片有效区、应用位移与幅面 | 无效手工偏移被拒绝 | `npm run demo -- report` |
| 黑框与齿孔剔除 | 载入带黑框样片并圈出内部有效区 | 框带校准块不可靠，圈选后恢复正确位移 | 黑边主导的块不参与共识 | `npm run demo -- framed` |
| 局部遮挡退出 | 把移动片有效区圈到极小 | 只剩少量可比纹理的块标记遮挡退出 | 单块不能成为全片位移依据 | `npm run demo -- occluded` |
| 有效区不足提示 | 圈出容不下校准块的绿片有效区 | 配准中止并提示放大有效区 | 越界坐标夹取，过小有效区被拒绝 | `npm run demo -- roiBlank` |
| 有效区画幅与点查 | 收窄移动片有效区后合成 | 公共画幅为三片有效区交集，区外透明 | 点查在任一片有效区外返回空 | `npm run demo -- roiCompose` |

## 源码职责

`index.html` 加载 `ui/app.js`。`ui/` 处理表单、文件交互、有效区拖框圈选和页面呈现。`domain/` 处理领域模型及计算，以值、样本数组或显式状态传递结果。文件接口使用浏览器的本地读取和下载能力。构建工具检查生产模块并复制页面源码到 `dist/`，Node.js 服务从该目录提供资源。

| 流程 | 主要参与模块 |
| --- | --- |
| 三片导入 | `ui/gray-file.js`、`domain/plate.js`、`ui/import-plates.js`、`ui/plate-previews.js` |
| 灰值读取 | `ui/gray-file.js`、`domain/luma.js`、`domain/plate.js`、`ui/import-plates.js` |
| 有效区圈选 | `domain/roi.js`、`ui/roi-picker.js`、`ui/app.js` |
| 校准块信息量 | `domain/patch-read.js`、`domain/normalize.js`、`domain/patch-match.js`、`domain/patch-grid.js` |
| 红片自动平移 | `domain/register.js`、`domain/patch-match.js`、`domain/subpixel.js`、`domain/consensus.js` |
| 蓝片自动平移 | `domain/register.js`、`domain/patch-grid.js`、`domain/patch-match.js`、`domain/consensus.js` |
| 缺少有效块 | `domain/normalize.js`、`domain/patch-match.js`、`domain/consensus.js`、`ui/patch-table.js` |
| 分数坐标读取 | `domain/offsets.js`、`domain/sample-density.js`、`domain/sample-roi.js`、`domain/color-point.js`、`domain/compose.js` |
| 裁到共同画幅 | `domain/roi.js`、`domain/offsets.js`、`domain/common-area.js`、`domain/color-point.js`、`domain/compose.js` |
| 保留原始画幅 | `domain/common-area.js`、`domain/color-point.js`、`domain/compose.js`、`ui/exports.js` |
| 分析与参数导出 | `domain/offsets.js`、`domain/register.js`、`domain/report.js`、`ui/exports.js` |

## 验证范围

本地演示使用与浏览器入口相同的领域模块和内置素材，检查结果和边界，共十四项业务演示。专用测试套件留待后续开发。
