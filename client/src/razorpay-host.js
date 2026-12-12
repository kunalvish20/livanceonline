// The visual site runs in a same-origin iframe. Standard Checkout belongs to
// the top-level document so its modal and payment flow are not nested in it.
let loading;
let active=false;

export function preloadRazorpay(){
 if(window.Razorpay)return Promise.resolve();
 if(!loading)loading=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='https://checkout.razorpay.com/v1/checkout.js';
  script.async=true;
  const timer=setTimeout(()=>fail('Payment window is taking too long to load. Please retry.'),15000);
  function fail(message){clearTimeout(timer);script.remove();reject(Error(message));}
  script.onload=()=>{clearTimeout(timer);if(window.Razorpay)resolve();else fail('Razorpay Checkout is unavailable.');};
  script.onerror=()=>fail('Razorpay Checkout could not load. Check your connection.');
  document.head.append(script);
 }).catch(error=>{loading=null;throw error;});
 return loading;
}

export function openRazorpay(options,onFailed){
 if(active)throw Error('A payment window is already open.');
 if(!window.Razorpay)throw Error('Razorpay Checkout is unavailable.');
 active=true;
 try{
  const checkout=new window.Razorpay({
   ...options,
   handler:response=>{active=false;options.handler(response);},
   modal:{...options.modal,ondismiss:()=>{active=false;options.modal?.ondismiss?.();}}
  });
  checkout.on('payment.failed',onFailed);
  checkout.open();
 }catch(error){active=false;throw error;}
}
