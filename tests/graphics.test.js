import test from 'node:test';
import assert from 'node:assert/strict';
import {AdaptiveResolution, graphicsConfig, normalizeGraphics, resolutionBounds, viewDistances} from '../src/graphics.js';

const hardware={width:8192,height:8192};

test('Les réglages enregistrés et les cinq profils restent disponibles',()=>{
 const settings={quality:'high',sound:false,textures:'bogus'};
 normalizeGraphics(settings);
 assert.deepEqual(settings,{quality:'high',sound:false,textures:'preset',resolution:'preset',shadows:'preset',distance:'preset',effects:'preset'});
 const custom=graphicsConfig({...settings,textures:'low',effects:'off',distance:'max'});
 assert.deepEqual([custom.textures,custom.effects,viewDistances[custom.distance].town],['low','off',460]);
 for(const quality of ['low','medium','high','ultra','auto'])assert.equal(graphicsConfig({quality}).id,quality);
});

test('Ultra conserve les pixels natifs jusqu’à la limite réelle de WebGL',()=>{
 const ultra=graphicsConfig({quality:'ultra'});
 assert.equal(resolutionBounds(ultra,1920,1080,3,hardware).max,3);
 assert.equal(resolutionBounds(ultra,4000,2160,3,hardware).max,8192/4000);
 assert.equal(graphicsConfig({quality:'auto'},{mobile:true}).target,30);
 assert.equal(graphicsConfig({quality:'ultra',resolution:'native'},{safe:true}).shadows,'off');
});

test('La résolution automatique baisse par petits paliers et regagne du détail',()=>{
 const resolution=new AdaptiveResolution();
 resolution.reset(2,.6,true,60);
 for(let i=0;i<192;i++)resolution.sample(1/60,31);
 assert.ok(Math.abs(resolution.ratio-1.925)<1e-8);
 for(let i=0;i<720;i++)resolution.sample(1/60,60);
 assert.equal(resolution.ratio,2);
 for(let i=0;i<1000;i++)resolution.sample(.025,40);
 assert.ok(resolution.ratio>=.6);
 resolution.reset(1,.6,false,30);
 for(let i=0;i<500;i++)resolution.sample(.025,20);
 assert.equal(resolution.ratio,1);
});
