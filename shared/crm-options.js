// The original Livance demo's choices, with the approved website's additional services.
export const STAGES=['new','contacted','qualified','proposal','negotiation','won','lost'];
export const SOLUTIONS=['Virtual office','Dedicated seat','Private cabin or team office','Hot desk','Day pass','Meeting room','Managed office','Site visit','Something else'];
export const CENTRES=[['gurgaon','Gurgaon (NH-8)'],['delhi','Delhi (Ghitorni)'],['not-sure','Not sure yet']];
export const SOURCES=['Website','CRM manual','Phone call','WhatsApp','Walk-in','Referral','Email','JustDial','IndiaMART','Google Ads','Meta Ads','LinkedIn','Partner / broker','Other','Renewal'];
export const PLANS=[['address','Business Address'],['gst','GST Registration'],['company','Company Registration']];
export const TIMELINES=['This week','This month','In 1 to 3 months','Just exploring'];
const aliases={virtual_office:'Virtual office',dedicated_desk:'Dedicated seat','dedicated desk':'Dedicated seat',dedicated_seat:'Dedicated seat',private_cabin:'Private cabin or team office','private cabin':'Private cabin or team office',meeting_room:'Meeting room',day_pass:'Day pass',hot_desk:'Hot desk',managed_office:'Managed office',site_visit:'Site visit',other:'Something else'};
export function solutionKey(v){const text=String(v||'').trim();return aliases[text.toLowerCase()]||SOLUTIONS.find(x=>x.toLowerCase()===text.toLowerCase())||text;}
export function centreKey(v){const text=String(v||'').trim();return ({gurugram:'gurgaon','nh-8':'gurgaon',ghitorni:'delhi','not_sure':'not-sure'})[text.toLowerCase()]||text;}
export function masterOptions(field,rows){const get=field==='solution'?solutionKey:field==='centre'?centreKey:v=>v;const master=field==='solution'?SOLUTIONS:field==='centre'?CENTRES.map(x=>x[0]):SOURCES;return [...new Set([...master,...rows.map(r=>get(r[field])).filter(Boolean)])];}
