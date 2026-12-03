(()=>{
 'use strict';
 const form=document.getElementById('booking-form'),error=document.getElementById('booking-error'),success=document.getElementById('booking-success'),submit=form.querySelector('[type=submit]');
 let requestId=crypto.randomUUID(),submittedPayload=null,busy=false;
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy||!form.reportValidity())return;
  error.hidden=true;const fields=Object.fromEntries(new FormData(form));fields.consent=form.elements.consent.checked;
  const payload=JSON.stringify(fields);if(submittedPayload!==null&&submittedPayload!==payload)requestId=crypto.randomUUID();submittedPayload=payload;
  busy=true;submit.disabled=true;submit.textContent='Saving your inquiry…';
  try{
   const r=await fetch('https://console.richrowrecords.com/api/addon/golden-booking/inquiries',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json','X-Rich-Row-Request':'1','X-Rich-Row-Site':'goldenrama440'},body:JSON.stringify({...fields,id:requestId}),signal:AbortSignal.timeout(30000)});
   const result=await r.json();if(!r.ok)throw Error(result.error||'Your inquiry could not be saved. Please try again.');
   const whatsapp=new URL(result.whatsappUrl);if(!result.saved||result.reference!==requestId||whatsapp.origin!=='https://wa.me'||whatsapp.pathname!=='/17723320034')throw Error('The booking confirmation could not be verified. Please try again.');
   document.getElementById('booking-reference').textContent=result.reference;document.getElementById('booking-whatsapp').href=whatsapp.href;
   form.hidden=true;success.hidden=false;success.focus();
  }catch(e){error.textContent=e.name==='TimeoutError'?'The request took too long. Try again; we will not save a duplicate inquiry.':e instanceof TypeError?'Unable to connect. Check your connection and try again, or contact the team on WhatsApp.':e.message;error.hidden=false;}
  finally{busy=false;submit.disabled=false;submit.textContent='Send booking inquiry';}
 });
 document.getElementById('booking-another').addEventListener('click',()=>{form.reset();requestId=crypto.randomUUID();submittedPayload=null;success.hidden=true;form.hidden=false;error.hidden=true;form.elements.name.focus();});
})();
