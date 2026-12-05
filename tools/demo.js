import assert from 'node:assert/strict';
import { example } from '../domain/target.js';
import { plate, equalPlates } from '../domain/plate.js';
import { luma } from '../domain/luma.js';
import { register } from '../domain/register.js';
import { normalized } from '../domain/normalize.js';
import { sample } from '../domain/sample-density.js';
import { compose } from '../domain/compose.js';
import { offsets } from '../domain/offsets.js';
import { alignmentReport, buildRegistrationRecord } from '../domain/report.js';
import { registerEvidence } from '../domain/global-register.js';
import { classicPatches, halftonePatches, dotOnlyPatches, edgeDotPatches } from '../domain/patch-layout.js';
import { halftoneExample, dotOnlyExample, edgeDotExample } from '../domain/halftone-target.js';
import { inspectPatch, patchRelations } from '../domain/point-check.js';

const plates=example();
const shift={ red:{dx:4,dy:-3},blue:{dx:-3,dy:2} };
const cases={
  plates() { assert.deepEqual(equalPlates(plates),{width:128,height:100}); assert.throws(() => equalPlates({...plates,blue:plate(32,32,new Float32Array(1024))})); return plates.green.width; },
  luma() { const rgba=new Uint8ClampedArray(32*32*4).fill(255); assert.equal(luma(32,32,rgba).values[0],1); rgba[3]=0; assert.throws(() => luma(32,32,rgba)); return '透明片已拒绝'; },
  texture() { assert.equal(normalized(new Float64Array(169).fill(.5)),null); return normalized(Float64Array.from([.1,.2,.5,.8])).length; },
  red() { const entry=register(plates,7).red; assert(entry.estimate.inliers>=3); assert(Math.abs(entry.estimate.dx-4)<.3); assert(Math.abs(entry.estimate.dy+3)<.3); return entry.estimate; },
  blue() { const entry=register(plates,7).blue; assert(entry.estimate.inliers>=3); assert(Math.abs(entry.estimate.dx+3)<.3); assert(Math.abs(entry.estimate.dy-2)<.3); return entry.estimate; },
  noConsensus() { const flat=plate(128,100,new Float32Array(12800).fill(.4)); const result=register({red:flat,green:flat,blue:flat},7); assert.equal(result.red.estimate,null); return result.red.matches[0].status; },
  subpixel() { const value=sample(plates.green,33.5,44); assert(Math.abs(value-(sample(plates.green,33,44)+sample(plates.green,34,44))/2)<1e-10); assert.equal(sample(plates.green,-.1,0),null); return value; },
  crop() { const frame=compose(plates,shift,true); assert.deepEqual(frame.common,{x:3,y:3,width:121,height:95}); assert(frame.rgba.every((v,i) => i%4!==3 || v===255)); return frame.common; },
  transparency() { const frame=compose(plates,shift,false); assert.equal(frame.rgba[3],0); assert.equal(frame.rgba[4*(3+3*128)+3],255); return [frame.width,frame.height]; },
  report() { const analysis=register(plates,7), frame=compose(plates,shift,true); assert.throws(() => offsets({dx:25,dy:0},shift.blue,128,100)); const report=alignmentReport(analysis,shift,frame,'manual'); assert.equal(report.channels.red.matches.length,9); return report.frame; },
  classicEvidence() {
    const layout = classicPatches(plates.green.width, plates.green.height, 7);
    const analysis = registerEvidence(plates, { radius: 7, layout });
    assert.equal(analysis.red.decision, 'auto');
    assert.equal(analysis.blue.decision, 'auto');
    assert(Math.abs(analysis.red.estimate.dx - 4) < .2 && Math.abs(analysis.red.estimate.dy + 3) < .2);
    assert(Math.abs(analysis.blue.estimate.dx + 3) < .2 && Math.abs(analysis.blue.estimate.dy - 2) < .2);
    assert(analysis.red.checks[0].decisiveRegionCount >= 2 && analysis.red.checks[0].separated);
    return { red: analysis.red.estimate, blue: analysis.blue.estimate, regions: analysis.red.regions.length };
  },
  halftoneTrap() {
    const scene = halftoneExample();
    const layout = halftonePatches(176, 132, 11);
    const analysis = registerEvidence(scene, { radius: 11, layout });
    const red = analysis.red, blue = analysis.blue;
    // 两通道都必须由两个以上彼此分开的决定性区域自动定到真实位移，而不是网点整格别名。
    assert.equal(red.decision, 'auto', red.reason);
    assert.equal(blue.decision, 'auto', blue.reason);
    assert(Math.abs(red.estimate.dx - 4) < .35 && Math.abs(red.estimate.dy + 3) < .35, `red=${JSON.stringify(red.estimate)}`);
    assert(Math.abs(blue.estimate.dx + 3) < .35 && Math.abs(blue.estimate.dy - 2) < .35, `blue=${JSON.stringify(blue.estimate)}`);
    const redGate = red.checks.find(g => g.pass);
    assert(redGate && redGate.decisiveRegionCount >= 2 && redGate.separated);
    // 角落加密的 12 个网点块 + 邻近格网块必须归并为同一个区域（数量不产生区域发言权）。
    const cornerRegions = red.regions.filter(r => r.zone === '网点角');
    assert.equal(cornerRegions.length, 1);
    assert(cornerRegions[0].patchCount >= 12, `corner patches=${cornerRegions[0].patchCount}`);
    assert.equal(cornerRegions[0].level, 'periodic');
    assert(red.counts.periodic >= 10 && red.counts.discriminative >= 5);
    // 相隔一格的别名 (-3,-3) 与 (11,-3) 必须作为“仅周期支持”的候选保留，
    // 且被多个可分辨块回查排除，来源是网点角区域。
    const aliasAt = (dx, dy) => red.candidates.find(c => c.role === 'reported-alias' && Math.abs(c.dx - dx) < .01 && Math.abs(c.dy - dy) < .01);
    for (const [ax, ay] of [[-3, -3], [11, -3]]) {
      const alias = aliasAt(ax, ay);
      assert(alias, `缺少别名候选 (${ax},${ay})`);
      assert.equal(alias.backing, 'periodic-only');
      assert(alias.regionIds.length === 1 && alias.supportedRegions.includes('网点角区'));
      assert(alias.excludedBy.length >= 3, `别名 (${ax},${ay}) 缺少排除证据`);
    }
    // 真实位移 (4,-3) 与网点族相容：winner 来源里必须有周期块的 period-support。
    const winner = red.candidates.find(c => c.role === 'applied');
    assert(winner.sources.some(s => s.role === 'periodic-support' && s.zone === '网点角'));
    // 朴素“每块取单峰再计数”的角落票数会在多个整格位移间分裂——这正是不能靠角落数量定全局的原因。
    const cornerPatchIds = new Set(cornerRegions[0].patchIds);
    const tally = {};
    for (const ev of red.patches.filter(p => cornerPatchIds.has(p.id))) {
      const key = `${ev.best.dx},${ev.best.dy}`;
      tally[key] = (tally[key] ?? 0) + 1;
    }
    assert(Object.keys(tally).length >= 2, `角落单峰票数未分裂: ${JSON.stringify(tally)}`);
    // 点查视图：网点块无分辨力、标志块可排除其他位移。
    const dotView = inspectPatch(red, 'p-10');
    assert.equal(dotView.verdict, 'periodic');
    assert(dotView.aliases.length >= 2 && dotView.period?.pitch >= 5);
    assert(/没有分辨力|周期网点块/.test(dotView.conclusion));
    const markView = inspectPatch(red, 'p-22');
    assert.equal(markView.verdict, 'discriminative');
    assert(markView.margin > .1);
    const markRelations = patchRelations(red, 'p-22');
    assert(markRelations.excludes.length >= 1);
    // 合成与报告记录
    const shiftEst = { red: red.estimate, blue: blue.estimate };
    const frame = compose(scene, offsets(shiftEst.red, shiftEst.blue, 176, 132), true);
    assert(frame.common.width > 100 && frame.common.height > 70);
    const record = buildRegistrationRecord({ mode: 'auto', offsets: shiftEst, frame, analysis });
    assert.equal(record.autoComposable, true);
    assert(record.channels.red.candidates.some(c => c.dx === 11 && c.dy === -3 && c.sources.some(s => s.region === '网点角区')));
    return {
      red: { estimate: red.estimate, decision: red.decision, reason: red.reason },
      blue: { estimate: blue.estimate, decision: blue.decision },
      regions: red.regions.map(r => ({ id: r.id, label: r.label, level: r.level, patches: r.patchCount })),
      cornerNaiveTally: tally,
      aliasReported: red.candidates.filter(c => c.role === 'reported-alias').slice(0, 4).map(c => ({ shift: [c.dx, c.dy], sources: c.sources.length, excluded: c.excludedBy.length })),
      pointCheck: { dot: dotView.verdict, landmark: markView.verdict, landmarkExcludes: markRelations.excludes.length },
      common: frame.common,
    };
  },
  allDots() {
    const scene = dotOnlyExample();
    const layout = dotOnlyPatches(160, 120, 9);
    const analysis = registerEvidence(scene, { radius: 9, layout });
    for (const name of ['red', 'blue']) {
      const channel = analysis[name];
      assert.equal(channel.decision, 'manual');
      assert.equal(channel.reason, 'all-regions-repetitive');
      assert.equal(channel.estimate, null);
      assert.equal(channel.counts.discriminative, 0);
      assert.equal(channel.counts.periodic, 13);
      assert(channel.counts.regions >= 8 && channel.counts.decisiveRegions === 0);
    }
    const red = analysis.red;
    for (const [dx, dy] of [[3, -2], [9, -2], [-3, -2], [3, 4]]) {
      const candidate = red.candidates.find(c => Math.abs(c.dx - dx) < .01 && Math.abs(c.dy - dy) < .01);
      assert(candidate, `全周期场景缺少说得通的位移 (${dx},${dy})`);
      assert(candidate.sources.length >= 12, '候选必须带来自多个区域的来源');
      assert(candidate.excludedBy.length === 0, '全重复场景没有可排除其他位移的块');
    }
    const dotView = inspectPatch(red, 'g-1');
    assert.equal(dotView.verdict, 'periodic');
    assert(Math.abs(dotView.period.pitch - 6) < .6);
    // 人工确认其中一个候选后仍可走既有合成链路。
    const manualShift = { red: { dx: 3, dy: -2 }, blue: { dx: -2, dy: 3 } };
    const frame = compose(scene, offsets(manualShift.red, manualShift.blue, 160, 120), true);
    assert.deepEqual(frame.common, { x: 2, y: 2, width: 155, height: 115 });
    const record = buildRegistrationRecord({ mode: 'manual', offsets: manualShift, frame, analysis });
    assert.equal(record.autoComposable, false);
    return {
      redCandidates: red.candidates.map(c => [c.dx, c.dy]),
      blueCandidates: analysis.blue.candidates.map(c => [c.dx, c.dy]),
      decision: [analysis.red.decision, analysis.blue.decision],
      manualCommon: frame.common,
    };
  },
  edgeDots() {
    const scene = edgeDotExample();
    const layout = edgeDotPatches(160, 120, 8);
    const analysis = registerEvidence(scene, { radius: 8, layout });
    for (const name of ['red', 'blue']) {
      const channel = analysis[name];
      assert.equal(channel.decision, 'manual');
      assert.equal(channel.reason, 'edge-evidence-insufficient');
      assert.equal(channel.estimate, null);
      assert.equal(channel.counts.discriminative, 0);
      assert(channel.counts.flat >= 9);
      assert(channel.counts.edgeRegions >= 3);
      assert(channel.candidates.every(c => c.role !== 'applied'));
    }
    const red = analysis.red;
    assert(red.candidates.length >= 1, '窗边残网仍应报告说得通的位移');
    for (const candidate of red.candidates) {
      assert(candidate.sources.length >= 1);
      assert(candidate.sources.every(s => s.edge || String(s.patchId).startsWith('e-')), '边缘候选来源必须是贴边残网块');
    }
    const edgeView = inspectPatch(red, 'e-10');
    assert.equal(edgeView.edge, true);
    assert(edgeView.verdict === 'periodic' || edgeView.verdict === 'weak');
    return {
      decision: [analysis.red.decision, analysis.blue.decision],
      reason: analysis.red.reason,
      candidates: red.candidates.map(c => ({ shift: [c.dx, c.dy], sources: c.sources.map(s => s.patchId) })),
      edgeRegions: red.regions.filter(r => r.level === 'edge').map(r => r.label),
    };
  },
  pointCheck() {
    const scene = halftoneExample();
    const analysis = registerEvidence(scene, { radius: 11, layout: halftonePatches(176, 132, 11) });
    const periodicView = inspectPatch(analysis.red, 'p-10');
    const periodicRelations = patchRelations(analysis.red, 'p-10');
    const discriminativeView = inspectPatch(analysis.red, 'p-22');
    const discriminativeRelations = patchRelations(analysis.red, 'p-22');
    assert.equal(periodicView.verdict, 'periodic');
    assert(periodicView.aliases.length >= 2);
    assert.equal(discriminativeView.verdict, 'discriminative');
    assert(discriminativeView.margin >= .1);
    assert(discriminativeRelations.excludes.length >= 1);
    // 点查视图必须携带可绘制的相关面网格。
    assert(periodicView.scoreGrid && periodicView.scoreGrid.values.length === 23 * 23);
    return {
      periodicBlock: { id: periodicView.patchId, verdict: periodicView.verdict, label: periodicView.verdictLabel, period: periodicView.period, equivalent: periodicView.aliases.map(a => [a.dx, a.dy]), supports: periodicRelations.supports.length },
      discriminativeBlock: { id: discriminativeView.patchId, verdict: discriminativeView.verdict, label: discriminativeView.verdictLabel, best: [discriminativeView.best.refinedDx, discriminativeView.best.refinedDy], margin: discriminativeView.margin, excludes: discriminativeRelations.excludes.length },
    };
  },
};
const id = process.argv[2];
if (id && !(id in cases)) throw new Error('未知演示场景。');
console.log(JSON.stringify(Object.fromEntries((id ? [id] : Object.keys(cases)).map(key => [key,cases[key]()]))));
