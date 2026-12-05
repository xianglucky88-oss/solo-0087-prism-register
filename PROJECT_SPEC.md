# 三片归色台产品规格

三张同底片分色灰片的红绿蓝标签已经脱落。操作者圈定当年色靶在底片上的区域并注明各区域哪一通道应更亮；系统在不预设哪张是绿片的前提下枚举三色版组合，配准后用靶区内有效的对应像素核对色阶，多解时交人工确认，确认后再合成，并让成片与任一点回查都指回实际使用的三张灰片。

主要用户为校对分色扫描的图像编辑者。领域对象包括匿名灰片、色靶区域、色阶关系、三色版排列、候选位移、块置信、通道变换、边缘、彩色合成、来源留档。

## 输入、输出和规则

载入内置样例或选择三张同尺寸、不含透明像素的匿名分色灰片（甲/乙/丙槽位不携带红绿蓝含义）。操作者为每个色靶区域录入“某通道亮于另一通道”的关系。系统枚举全部 6 种 [红,绿,蓝] 排列：每种排列把其中一张临时作为参照片，另外两张独立估计平移；靶区核对只采用在三张灰片对应坐标上都能取样的像素，偏移推出画幅的对应点跳过而非填充。

只有某排列的所有色靶关系都成立（通道平均灰值差距达到阈值）才算合格候选。合格候选恰好一个时仍须操作者点击确认；两个并列时全部保留、禁止静默选一张着色；没有合格候选时不产出成品。确认后可自动或手动（小数）位移，选择裁到公共画幅或保留透明边，下载 PNG 与 JSON 归色记录。回查任意画面坐标时返回三个通道实际取样的匿名灰片、坐标与灰值；任一通道越界则整点按公共画幅判为无效。

## 业务流程

| 流程 | 操作 | 可观察结果 | 边界 | 本地演示 |
| --- | --- | --- | --- | --- |
| 三片导入 | 选择三张匿名灰片 | 尺寸一致才进入预览 | 拒绝尺寸不一致的组合 | `npm run demo -- plates` |
| 灰值读取 | 导入无透明区域的灰片 | 从图像读取对应灰值 | 拒绝包含透明像素的素材 | `npm run demo -- luma` |
| 校准块信息量 | 对平坦校准块尝试自动配准 | 常量块无法得到标准化纹理 | 平坦块不参与位移共识 | `npm run demo -- texture` |
| 红片自动平移 | 对内置样例运行自动配准 | 找出红片约四右三上的采样偏移 | 不一致的局部块不成为有效支持 | `npm run demo -- red` |
| 蓝片自动平移 | 在块证据里检查与红片不同的位移 | 找出蓝片约三左二下的偏移 | 通道的估计相互独立 | `npm run demo -- blue` |
| 缺少有效块 | 用平灰样片执行自动配准 | 缺少支持的通道保持无估计 | 不把平灰类比成有效配准 | `npm run demo -- noConsensus` |
| 分数坐标读取 | 填入半像素位移并应用 | 从相邻灰值重建分数坐标 | 边界外的协同像素无法生成 | `npm run demo -- subpixel` |
| 裁到共同画幅 | 应用位移并选择裁切 | 内置样例按整数参考位移得到 121×95 的有效幅面 | 裁切输出不含无效边 | `npm run demo -- crop` |
| 保留原始画幅 | 取消裁切后导出 | 画布尺寸保持且无效区透明 | 缺任一通道时保留空像素 | `npm run demo -- transparency` |
| 分析与参数导出 | 运行配准或输入手工偏移后导出 | 报告记录块证据、应用位移与幅面 | 无效手工偏移被拒绝 | `npm run demo -- report` |
| 匿名三片归色 | 对匿名样片枚举六种排列并核对靶区 | 唯一合格排列与色靶真相一致 | 不预设绿片，偏移只取靶区有效对应像素 | `npm run demo -- identify` |
| 多解确认 | 对只约束单通道的样片归色 | 两个合格组合并列展示 | 未确认前不生成成品，非合格候选禁用 | `npm run demo -- ambiguity` |
| 任一点回查 | 输入画面坐标查看来源 | 显示三通道各自的匿名灰片与取样坐标 | 任一通道越界则整点无效 | `npm run demo -- trace` |
| 来源留档 | 确认后导出归色记录 | 记录全部候选证据与确认的三张来源灰片 | 未确认时导出按钮禁用 | `npm run demo -- provenance` |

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
| 匿名三片归色 | `domain/pair-register.js`、`domain/target-relation.js`、`domain/identify.js`、`domain/calibration-scene.js`、`ui/target-editor.js` |
| 多解确认 | `domain/identify.js`、`ui/candidates.js`、`ui/app.js` |
| 任一点回查 | `domain/trace-point.js`、`domain/sample-density.js`、`ui/app.js` |
| 来源留档 | `domain/report.js`、`domain/identify.js`、`domain/compose.js`、`ui/exports.js` |

## 验证范围

本地演示使用与浏览器入口相同的领域模块和内置素材，检查结果和边界。专用测试套件留待后续开发。
