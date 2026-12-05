# 三片归色台产品规格

将三张分色灰片以绿片为参照，通过分布在画面的校准块估计红蓝平移，合成彩色画面并明确公共有效区域和残差。

主要用户为校对分色扫描的图像编辑者。领域对象包括分色板、参照像素、取样块、候选位移、块置信、通道变换、边缘、彩色合成。

## 输入、输出和规则

载入内置样例或选择三张同尺寸、不含透明像素的红绿蓝分色灰片。自动估计红蓝平移，也可手动填写小数位移。选择裁到公共画幅或保留透明边，并下载 PNG 与 JSON 配准报告。

始终使用绿片作为坐标参照；校准块经标准化后评价相关峰。两片都形成可靠位移时才应用自动结果。合成逐通道在对应位置取样，画幅随可共同取样的区域变化。

## 周期网点歧义规则（新增）

扫描分色片常含大面周期网点，同一块可能在相隔一个网点格的多个整数位移上取得相近相关峰。系统按以下规则处理：

- 每个校准块输出完整峰表、周期向量/节距与同族等价位移，点查时可分辨“唯一峰排除其他位移”还是“周期多解无分辨力”；平坦块不参与。
- 周期块不投单一峰票：只有可分辨块的唯一峰能建立全局假设；周期族候选仅在与其他有效区域的假设相容时作为支持，否则作为仍说得通的别名保留，并由可分辨块回查给出排除证据。
- 校准块按空间邻近归并为区域；同一角落加密再多网点块也只算一个区域。自动合成要求唯一中选假设拥有至少两个彼此分开（中心距默认 ≥28 px）的决定性区域。
- 窗边/片窗边缘被裁切的残网块标记 `edge`，不作为决定性锚点；所有区域均为周期重复时没有锚点。这两类情形以及区域不足、多假设并列时，通道裁决为 `manual`、不自动套用位移，报告全部候选位移与来源，由用户点选候选或手填位移确认。
- 内置 `halftone`（网点角陷阱）、`dots`（全片周期）、`edge`（窗边残网）三个场景覆盖上述情形；启动默认载入 `halftone`。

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
| 周期网点陷阱 | 载入网点角陷阱样例并运行周期感知配准 | 红/蓝由两个以上分开的标志区自动定到真实位移；角落一格别名仅作候选并被排除 | 角落网点更多也不能把全片错移一格；同角 14 块只归一个区域 | `npm run demo -- halftoneTrap` |
| 全片周期重复 | 载入全网点样例运行配准 | 两通道转人工，报告 12 个晶格候选及全部来源 | 所有区域重复时不自动合成 | `npm run demo -- allDots` |
| 窗边残网 | 载入窗边残网样例运行配准 | 边缘证据不足转人工，候选只来自贴边块 | 贴边残网不充当决定性区域 | `npm run demo -- edgeDots` |
| 块点查分辨力 | 对周期块与标志块分别点查 | 周期块列出等价整格位移与周期；标志块给出峰差与排除的候选 | 点查结论必须区分“排除其他位移”与“多解无分辨力” | `npm run demo -- pointCheck` |
| 新管线回归经典样例 | 用周期感知管线跑经典内置样例 | 红约四右三上、蓝约三左二下，3 个分开决定性区域 | 新管线不改变既有十项演示结论 | `npm run demo -- classicEvidence` |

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
| 周期峰与晶格 | `domain/period.js`、`domain/patch-evidence.js` |
| 区域归并与门槛 | `domain/regions.js`、`domain/global-register.js` |
| 周期样例与布局 | `domain/halftone-target.js`、`domain/patch-layout.js` |
| 块点查视图 | `domain/point-check.js`、`ui/patch-inspector.js`、`ui/markers.js` |
| 裁决面板与可点查证据表 | `ui/decision-panel.js`、`ui/patch-table.js`、`ui/app.js` |

## 验证范围

本地演示使用与浏览器入口相同的领域模块和内置素材，检查结果和边界。`npm run demo` 共 15 项：原十项业务演示保持不变，新增 `classicEvidence`、`halftoneTrap`、`allDots`、`edgeDots`、`pointCheck` 覆盖周期歧义裁决、区域门槛、人工确认与块点查。UI 接线另用 Node DOM 垫片执行真实 `ui/app.js` 冒烟（启动配准、50 行证据表、点查峰图、绿片标记点选、场景切换、候选应用、手动位移与裁切）。专用测试套件留待后续开发。
