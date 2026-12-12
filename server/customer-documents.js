// Documents are built only from authoritative, account-scoped database rows.
export const documentNumber=row=>'LV-R-'+String(row.id).replaceAll('-','').toUpperCase();
const labels={meeting_room:'Meeting room',day_pass:'Day pass',virtual_office:'Virtual office'};
export function paymentDocument(row){
 if(row.mode!=='live'||!row.paid_at||!row.razorpay_payment_id)return null;
 const refunded=['refunded','partially_refunded'].includes(row.status)?Number(row.refund_amount_paise||0):0;
 return {id:row.id,type:'receipt',number:documentNumber(row),description:labels[row.kind]||'Service',date:row.paid_at,customer_name:row.billing?.name||'',customer_email:row.member_email||'',amount_paise:Number(row.amount_paise),refunded_paise:refunded,status:row.status,payment_reference:row.razorpay_payment_id,order_reference:row.razorpay_order_id,booking_reference:row.booking_request_id,centre:row.selection?.centre||'',override:!!row.quote?.override};
}
export function internalDocument(row){return {id:row.id,type:'invoice',number:'LV-I-'+row.invoice_no,description:row.description,date:row.created_at,due_date:row.due_date,customer_name:row.customer_name,customer_email:row.customer_email,amount_paise:Number(row.amount_paise),status:row.status,payment_reference:row.payment_reference||''};}
