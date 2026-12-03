import assert from 'node:assert/strict';
import { example } from '../domain/target.js';
import { plate, equalPlates } from '../domain/plate.js';
import { luma } from '../domain/luma.js';
import { register } from '../domain/register.js';
import { normalized } from '../domain/normalize.js';
import { sample } from '../domain/sample-density.js';
import { compose } from '../domain/compose.js';
import { offsets } from '../domain/offsets.js';
import { alignmentReport } from '../domain/report.js';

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
};
const id = process.argv[2];
if (id && !(id in cases)) throw new Error('未知演示场景。');
console.log(JSON.stringify(Object.fromEntries((id ? [id] : Object.keys(cases)).map(key => [key,cases[key]()]))));
