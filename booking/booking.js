(()=>{
 'use strict';
 const form=document.getElementById('booking-form'),error=document.getElementById('booking-error'),success=document.getElementById('booking-success'),submit=form.querySelector('[type=submit]'),continueButton=document.getElementById('booking-whatsapp');
 let requestId=crypto.randomUUID(),submittedPayload=null,busy=false,whatsappUrl='';
 function openWhatsApp(){
  // Navigate in this tab: Safari can block new windows after the asynchronous save.
  try{if(whatsappUrl)window.location.assign(whatsappUrl);}catch{/* The saved screen keeps a manual Continue button available. */}
 }
 function prepareWhatsApp(fields,reference){
  const message=[
   'Golden Rama booking inquiry','Reference: '+reference,'Booking: '+fields.type,
   'Name: '+fields.name,'Email: '+fields.email,
   fields.phone?'Phone / WhatsApp: '+fields.phone:'',fields.eventDate?'Proposed date: '+fields.eventDate:'',
   fields.location?'City / country: '+fields.location:'',fields.venue?'Venue: '+fields.venue:'',
   '\nEvent details:\n'+fields.message,'\nThis is an inquiry, not a confirmed booking.'
  ].filter(Boolean).join('\n');
  return 'https://wa.me/17723320034?text='+encodeURIComponent(message);
 }
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy||!form.reportValidity())return;
  error.hidden=true;const fields=Object.fromEntries(new FormData(form));fields.consent=form.elements.consent.checked;
  const payload=JSON.stringify(fields);if(submittedPayload!==null&&submittedPayload!==payload)requestId=crypto.randomUUID();submittedPayload=payload;
  busy=true;submit.disabled=true;submit.textContent='Saving your inquiry…';
  try{
   const r=await fetch('https://console.richrowrecords.com/api/addon/golden-booking/inquiries',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json','X-Rich-Row-Request':'1','X-Rich-Row-Site':'goldenrama440'},body:JSON.stringify({...fields,id:requestId}),signal:AbortSignal.timeout(30000)});
   const result=await r.json();if(!r.ok)throw Error(result.error||'Your inquiry could not be saved. Please try again.');
   if(!result.saved||result.reference!==requestId)throw Error('The booking confirmation could not be verified. Please try again.');
   document.getElementById('booking-reference').textContent=result.reference;
   whatsappUrl=prepareWhatsApp(fields,result.reference);
   form.hidden=true;success.hidden=false;success.focus();
   // Keep the confirmation visible when returning from WhatsApp on iOS.
   success.scrollIntoView({block:'start',behavior:'instant'});
   // An open chat is not delivery confirmation; the visitor still presses Send.
   openWhatsApp();
  }catch(e){error.textContent=e.name==='TimeoutError'?'The request took too long. Try again; we will not save a duplicate inquiry.':e instanceof TypeError?'Unable to connect. Check your connection and try again, or contact the team on WhatsApp.':e.message;error.hidden=false;}
  finally{busy=false;submit.disabled=false;submit.textContent='Send booking inquiry';}
 });
 continueButton.addEventListener('click',openWhatsApp);
})();
