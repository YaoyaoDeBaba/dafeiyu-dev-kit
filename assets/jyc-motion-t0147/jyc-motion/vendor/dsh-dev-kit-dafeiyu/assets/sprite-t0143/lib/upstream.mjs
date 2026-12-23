// Generated only by the plugin build. No global skill, old bundle or source workspace required.
import * as core from '../../../dist/bundle/sprite-t0143.mjs';
import { fileURLToPath } from 'node:url';
import { hashFile } from './base.mjs';

export const pins = {
  html: core.htmlSHA256,
  algorithms: hashFile(fileURLToPath(new URL('../../../dist/bundle/sprite-t0143.mjs',import.meta.url)))
};
export const keyModule=core.keyModule;
export const watermarkModule=core.watermarkModule;
export const spriteMath=()=>core;
export function originalParams(color,greenToAlpha=25,plate=null){
  return {enabled:true,mode:'advanced',color:{r:color[0],g:color[1],b:color[2]},
    intensity:85,advIntensity:85,advSoftness:100,advDespill:70,advDespillAggr:true,advFeather:0,greenToAlpha,plate};
}
