const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../booking/booking.js'),'utf8');
function setup({fetchImpl,valid=true,blockNavigation=false}={}){
 const events=[],requests=[],urls=[],nodes={};let serial=0;
 const fields={name:'Booking QA',email:'qa@example.test',type:'Golden Rama performance',phone:'',eventDate:'',location:'Kingston & Toronto',venue:'',message:'TEST ONLY — music, family & community. No real booking.',website:'',consent:'on',internalRecipient:'MUST_NOT_BE_SHARED'};
 for(const key of ['booking-form','booking-error','booking-success','booking-reference','booking-whatsapp','submit'])nodes[key]={hidden:key==='booking-success',textContent:'',disabled:false,listeners:{},addEventListener(k,fn){this.listeners[k]=fn;},focus(){},scrollIntoView(options){assert.equal(this.hidden,false);assert.equal(options.block,'start');events.push('show-confirmation');}};
 const form=nodes['booking-form'];form.elements={consent:{checked:true}};form.reportValidity=()=>valid;form.querySelector=()=>nodes.submit;
 const context={document:{getElementById:k=>nodes[k]},crypto:{randomUUID:()=>`00000000-0000-4000-8000-${String(++serial).padStart(12,'0')}`},FormData:class{*[Symbol.iterator](){yield* Object.entries(fields);}},AbortSignal:{timeout:()=>undefined},window:{location:{assign:url=>{if(blockNavigation)throw Error('Navigation blocked');events.push('navigate');urls.push(url);}}},fetch:async(url,options)=>{const body=JSON.parse(options.body);requests.push({url,options,body});events.push('save');return fetchImpl?fetchImpl(body):{ok:true,json:async()=>({saved:true,reference:body.id,emailStatus:'sent'})};},Error,TypeError,encodeURIComponent};
 vm.runInNewContext(source,context);
 return {fields,nodes,requests,urls,events,submit:()=>form.listeners.submit({preventDefault(){}}),continue:()=>nodes['booking-whatsapp'].listeners.click()};
}
test('guest save completes before WhatsApp opens, using only the public destination and inquiry fields',async()=>{
 const f=setup();await f.submit();assert.deepEqual(f.events,['save','show-confirmation','navigate']);assert.equal(f.requests[0].options.credentials,'omit');assert.equal(f.nodes['booking-form'].hidden,true);assert.equal(f.nodes['booking-success'].hidden,false);
 const url=new URL(f.urls[0]);assert.equal(url.origin,'https://wa.me');assert.equal(url.pathname,'/17723320034');const message=url.searchParams.get('text');assert.match(message,/Kingston & Toronto/);assert.match(message,/TEST ONLY/);assert.match(message,new RegExp(f.requests[0].body.id));assert.doesNotMatch(message,/MUST_NOT_BE_SHARED|consent|website/);
 f.continue();assert.equal(f.urls.length,2);assert.equal(f.requests.length,1);
});
test('invalid fields and failed saves never open WhatsApp or claim success',async()=>{
 const invalid=setup({valid:false});await invalid.submit();assert.equal(invalid.requests.length,0);
 const f=setup({fetchImpl:async()=>({ok:false,json:async()=>({error:'Try again later'})})});await f.submit();assert.equal(f.urls.length,0);assert.equal(f.nodes['booking-success'].hidden,true);assert.equal(f.nodes['booking-error'].textContent,'Try again later');assert.equal(f.nodes.submit.disabled,false);
});
test('a mismatched server confirmation cannot hand off an unsaved inquiry',async()=>{
 const f=setup({fetchImpl:async()=>({ok:true,json:async()=>({saved:true,reference:'wrong-reference'})})});await f.submit();assert.equal(f.urls.length,0);assert.match(f.nodes['booking-error'].textContent,/could not be verified/);
});
test('network retries keep the same inquiry reference; edited inquiries receive a new one',async()=>{
 const f=setup({fetchImpl:async()=>{throw TypeError('Network failed');}});await f.submit();await f.submit();assert.equal(f.requests[0].body.id,f.requests[1].body.id);f.fields.name='Updated QA';await f.submit();assert.notEqual(f.requests[2].body.id,f.requests[1].body.id);
});
test('a blocked app handoff preserves the saved inquiry and never resubmits on Continue',async()=>{
 const f=setup({blockNavigation:true});await f.submit();assert.equal(f.nodes['booking-success'].hidden,false);assert.equal(f.nodes['booking-form'].hidden,true);assert.equal(f.nodes['booking-error'].hidden,true);f.continue();assert.equal(f.requests.length,1);
});
test('double taps cannot save or launch twice while the first save is pending',async()=>{
 let finish;const f=setup({fetchImpl:body=>new Promise(resolve=>{finish=()=>resolve({ok:true,json:async()=>({saved:true,reference:body.id})});})});const pending=f.submit();await f.submit();assert.equal(f.requests.length,1);finish();await pending;assert.equal(f.urls.length,1);
});
