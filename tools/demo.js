import assert from 'node:assert/strict';
import { example } from '../domain/target.js';
import { plate, equalPlates } from '../domain/plate.js';
import { luma } from '../domain/luma.js';
import { register } from '../domain/register.js';
import { normalized } from '../domain/normalize.js';
import { sample } from '../domain/sample-density.js';
import { compose } from '../domain/compose.js';
import { offsets } from '../domain/offsets.js';
import { alignmentReport, identificationReport } from '../domain/report.js';
import { targetRegion } from '../domain/target-relation.js';
import { identify, confirmCandidate } from '../domain/identify.js';
import { tracePoint } from '../domain/trace-point.js';
import {
  anonymousScans, sceneRelations,
  ambiguousScans, ambiguousRelations,
} from '../domain/calibration-scene.js';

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
  identify() {
    const bundle = anonymousScans();
    const scans = { a: bundle.a, b: bundle.b, c: bundle.c };
    const regions = sceneRelations().map(d => targetRegion(d.x,d.y,d.size,d.relations));
    const result = identify(scans, regions, 7);
    assert.equal(result.candidates.length, 6);
    assert.equal(result.outcome, 'unique');
    assert.deepEqual(result.eligible[0].assignment, bundle.truth);
    assert(Math.abs(result.eligible[0].offsets.red.dx - 4) < .3);
    assert(Math.abs(result.eligible[0].offsets.blue.dx + 3) < .3);
    return { outcome: result.outcome, assignment: result.eligible[0].assignment };
  },
  ambiguity() {
    const bundle = ambiguousScans();
    const scans = { a: bundle.a, b: bundle.b, c: bundle.c };
    const regions = ambiguousRelations().map(d => targetRegion(d.x,d.y,d.size,d.relations));
    const result = identify(scans, regions, 7);
    assert.equal(result.outcome, 'ambiguous');
    assert.equal(result.eligible.length, 2);
    // 两个候选都满足色阶，不得静默选一张；非合格候选禁止确认。
    assert.throws(() => confirmCandidate(result, result.candidates.find(c => c.status === 'violated').assignment));
    const confirmed = confirmCandidate(result, result.eligible[0].assignment);
    return { outcome: result.outcome, eligible: result.eligible.map(c => c.assignment), confirmed: confirmed.assignment };
  },
  trace() {
    const bundle = anonymousScans();
    const scans = { a: bundle.a, b: bundle.b, c: bundle.c };
    const regions = sceneRelations().map(d => targetRegion(d.x,d.y,d.size,d.relations));
    const result = identify(scans, regions, 7);
    const confirmed = confirmCandidate(result, result.eligible[0].assignment);
    const point = tracePoint(confirmed, confirmed.offsets, 40, 40);
    assert.equal(point.valid, true);
    assert.equal(point.channels.red.scan, bundle.truth.red);
    assert.equal(point.channels.green.scan, bundle.truth.green);
    assert.equal(point.channels.blue.scan, bundle.truth.blue);
    // 边缘越界按公共画幅处理：任一片取越界即整点无效。
    const edge = tracePoint(confirmed, confirmed.offsets, 0, 0);
    assert.equal(edge.valid, false);
    return { valid: point.valid, sources: { red: point.channels.red.scan, green: point.channels.green.scan, blue: point.channels.blue.scan }, edgeValid: edge.valid };
  },
  provenance() {
    const bundle = anonymousScans();
    const scans = { a: bundle.a, b: bundle.b, c: bundle.c };
    const regions = sceneRelations().map(d => targetRegion(d.x,d.y,d.size,d.relations));
    const result = identify(scans, regions, 7);
    const confirmed = confirmCandidate(result, result.eligible[0].assignment);
    const frame = compose(confirmed.plates, confirmed.offsets, true);
    const report = identificationReport(result, confirmed, frame, 'auto');
    assert.equal(report.kind, 'anonymous-identification');
    assert.equal(report.candidates.length, 6);
    assert.deepEqual(report.confirmed.assignment, bundle.truth);
    assert.equal(report.confirmed.sources.find(s => s.role === 'green').scan, bundle.truth.green);
    return { candidates: report.candidates.length, confirmed: report.confirmed.assignment, frame: report.confirmed.frame };
  },
};
const id = process.argv[2];
if (id && !(id in cases)) throw new Error('未知演示场景。');
console.log(JSON.stringify(Object.fromEntries((id ? [id] : Object.keys(cases)).map(key => [key,cases[key]()]))));
