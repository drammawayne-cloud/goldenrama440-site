'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup({ saved = null, reduced = false, storageBlocked = false } = {}) {
  const events = {}, mediaEvents = {}, activeTimers = new Map(), values = new Map();
  let timerId = 0;
  const element = () => ({
    attrs:{}, children:[], style:{}, events:{},
    append(...items) { this.children.push(...items); },
    setAttribute(name, value) { this.attrs[name] = value; },
    addEventListener(name, callback) { this.events[name] = callback; },
    contains() { return false; }
  });
  const button = element(), hero = element(), original = { replaceWith(slides) {hero.slides=slides;} };
  hero.querySelector = () => original;
  const root = {dataset:{}};
  const document = {documentElement:root,hidden:false,querySelector:selector => selector === '.campaign-hero' ? hero : button,createElement:element};
  const media = {matches:reduced,addEventListener(name,callback) { (mediaEvents[name] ||= []).push(callback); }};
  const window = {addEventListener(name,callback) { (events[name] ||= []).push(callback); },dispatchEvent(event) { for (const callback of events[event.type] || []) callback(event); }};
  const context = vm.createContext({document,window,matchMedia:()=>media,CustomEvent:class {constructor(type) {this.type=type;}},
    setInterval(callback) {const id=++timerId;activeTimers.set(id,callback);return id;},clearInterval(id) {activeTimers.delete(id);},
    localStorage:{getItem(){if(storageBlocked)throw Error('Blocked');return saved;},setItem(key,value){if(storageBlocked)throw Error('Blocked');values.set(key,value);}}
  });
  vm.runInContext(fs.readFileSync(require.resolve('../golden-slideshow.js'),'utf8'),context);
  vm.runInContext(fs.readFileSync(require.resolve('../golden-digital.js'),'utf8'),context);
  return {root,button,hero,activeTimers,values,media,mediaEvents};
}
test('pausing decorative motion also cancels automatic photo changes and survives reload', () => {
  const s=setup();
  assert.equal(s.root.dataset.goldenMotion,'running');assert.equal(s.activeTimers.size,1);
  s.button.events.click();
  assert.equal(s.root.dataset.goldenMotion,'paused');assert.equal(s.activeTimers.size,0);
  assert.equal(s.button.attrs['aria-label'],'Resume visual motion');
  assert.equal(s.values.get('goldenrama440-motion-paused'),'1');
  const restored=setup({saved:'1'});assert.equal(restored.activeTimers.size,0);
  assert.equal(restored.root.dataset.goldenMotion,'paused');
});
test('manual photo controls still work while visual motion is paused', () => {
  const s=setup({saved:'1'}), controls=s.hero.children[0];
  const next=controls.children.at(-1);next.onclick();
  assert.equal(controls.children[2].attrs['aria-current'],'true');
  assert.equal(s.activeTimers.size,0);
});
test('motion resume restarts exactly one photo timer', () => {
  const s=setup({saved:'1'});s.button.events.click();
  assert.equal(s.root.dataset.goldenMotion,'running');assert.equal(s.activeTimers.size,1);
  s.hero.events.mouseleave();assert.equal(s.activeTimers.size,1);
});
test('reduced motion disables animation and slideshow, including a live preference change', () => {
  const s=setup();s.media.matches=true;s.mediaEvents.change.forEach(fn=>fn());
  assert.equal(s.root.dataset.goldenMotion,'paused');assert.equal(s.activeTimers.size,0);assert.equal(s.button.hidden,true);
  const initial=setup({reduced:true});assert.equal(initial.activeTimers.size,0);assert.equal(initial.button.hidden,true);
});
test('blocked browser storage does not prevent motion controls from working', () => {
  const s=setup({storageBlocked:true});s.button.events.click();assert.equal(s.activeTimers.size,0);
  s.button.events.click();assert.equal(s.activeTimers.size,1);
});

test('the solo limo photo opens first and the camera operator photo follows second',()=>{
 const s=setup({saved:'1'}),images=s.hero.slides.children;
 assert.ok(images[0].src.endsWith('golden-rama-35.jpg'));
 assert.ok(images[1].src.endsWith('golden-rama-11.jpg'));
 assert.equal(images[0].attrs['aria-hidden'],'false');
 s.hero.children[0].children.at(-1).onclick();
 assert.equal(images[1].attrs['aria-hidden'],'false');
 const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
 assert.match(html,/<link rel="preload" as="image" href="[^"]*golden-rama-35\.jpg">/);
 assert.match(html,/<img class="hero-image golden-hero-limo" src="[^"]*golden-rama-35\.jpg"/);
});
