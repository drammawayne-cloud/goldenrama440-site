const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const store=()=>{const values=new Map();return {getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};};
function setup(){
 const persistent=store(),tab=store();
 const context={location:{reload(){context.reloaded=true;}}};
 vm.createContext(context);
 vm.runInContext(fs.readFileSync('account-assets/persistent-session.js','utf8').replace(/^export /gm,''),context);
 const sessions=context.createPersistentSession({persistent,tab,renew:async()=>{throw Error('Unexpected renewal');}});
 context.saveSession=sessions.save;
 vm.runInContext(fs.readFileSync('account-assets/shared-login.js','utf8').replace(/^import .*;\n/gm,'').replace(/^export /gm,''),context);
 return {context,sessions,persistent,tab};
}
const verified={access_token:'verified-access-fixture',refresh_token:'verified-refresh-fixture',expires_in:3600};
test('email-code login authorizes the first account request and survives a page reload after sign-out',async()=>{
 const f=setup();f.sessions.clear();
 await f.context.finishEmailCodeSignIn(verified,async()=>{
  assert.equal(await f.sessions.token(),verified.access_token,'the first protected request must use the verified account');
  assert.equal(f.tab.getItem('rr_artist_token'),verified.access_token);
  assert.equal(f.context.reloaded,undefined);
 });
 assert.equal(f.context.reloaded,true);
 const reopened=f.context.createPersistentSession({persistent:f.persistent,tab:store(),renew:async()=>{throw Error('Unexpected renewal');}});
 assert.equal(await reopened.token(),verified.access_token);
});
test('a failed account request keeps the accepted session and does not reload or consume another code',async()=>{
 const f=setup();
 await assert.rejects(f.context.finishEmailCodeSignIn(verified,async()=>{throw Error('Temporary account service error');}),/Temporary account/);
 assert.equal(f.context.reloaded,undefined);
 assert.equal(await f.sessions.token(),verified.access_token);
});
