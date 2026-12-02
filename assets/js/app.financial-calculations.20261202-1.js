/* Calculs financiers partagés entre le planning et l'espace propriétaire. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.FinancialCalculations=api;})(typeof globalThis!=="undefined"?globalThis:this,function(){
"use strict";
const DAY=86400000,STATUSES=new Set(["arrhes","paye"]);
function dateValue(value){if(typeof value!=="string"||!value)return NaN;const m=value.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m)return NaN;const y=+m[1],mo=+m[2]-1,d=+m[3],v=Date.UTC(y,mo,d),x=new Date(v);return x.getUTCFullYear()===y&&x.getUTCMonth()===mo&&x.getUTCDate()===d?v:NaN;}
function getNights(b){const a=dateValue(b&&b.checkin),z=dateValue(b&&b.checkout);return Number.isFinite(a)&&Number.isFinite(z)?Math.max(0,Math.round((z-a)/DAY)):0;}
function hasNumericValue(v){return v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v));}
function getCommissionMode(b){if(!b)return null;const hasAmount=hasNumericValue(b.commissionAmount),hasPercent=hasNumericValue(b.commissionPercent);if(b.commissionMode==="amount"&&hasAmount)return "amount";if(b.commissionMode==="percent"&&hasPercent)return "percent";if(hasPercent)return "percent";if(hasAmount)return "amount";return null;}
function getCommissionAmount(b){if(!b)return null;const mode=getCommissionMode(b),total=b.total;if(mode==="amount")return Math.max(0,Number(b.commissionAmount));if(mode==="percent"&&hasNumericValue(total))return Math.max(0,Math.round(Number(total)*Number(b.commissionPercent))/100);return null;}
function isFinancial(b){return !!b&&STATUSES.has(String(b.status||"").toLowerCase());}
function hasTotal(b){return !!b&&b.total!==null&&b.total!==undefined&&b.total!==""&&Number.isFinite(Number(b.total));}
function bookingFinancialValues(b){const total=hasTotal(b)?Number(b.total):null,commission=getCommissionAmount(b)??0;return{total,commission,net:total===null?null:total-commission};}
function overlapNights(b,y,m){const a=dateValue(b&&b.checkin),z=dateValue(b&&b.checkout);if(!Number.isFinite(a)||!Number.isFinite(z)||z<=a)return 0;const start=m===null?Date.UTC(y,0,1):Date.UTC(y,m,1),end=m===null?Date.UTC(y+1,0,1):Date.UTC(y,m+1,1);return Math.max(0,Math.round((Math.min(z,end)-Math.max(a,start))/DAY));}
function getYearBookings(a,y){const start=Date.UTC(y,0,1),end=Date.UTC(y+1,0,1);return(a&&a.bookings||[]).filter(b=>{const ci=dateValue(b.checkin),co=dateValue(b.checkout);return Number.isFinite(ci)&&Number.isFinite(co)&&ci<end&&co>start;});}
function calculatePeriod(bookings,y,m){let revenue=0,commission=0,net=0,nights=0,pricedNights=0,count=0,incomplete=0;(bookings||[]).forEach(b=>{if(!isFinancial(b))return;const overlap=overlapNights(b,y,m);if(overlap<=0)return;const totalNights=getNights(b)||1,values=bookingFinancialValues(b);nights+=overlap;if(values.total===null){incomplete++;return;}pricedNights+=overlap;const ratio=overlap/totalNights;revenue+=values.total*ratio;commission+=values.commission*ratio;net+=values.net*ratio;const arrival=new Date(dateValue(b.checkin)),arrivalMonth=arrival.getUTCFullYear()<y?0:arrival.getUTCMonth();if(m===null||m===arrivalMonth)count++;});return{revenue,commission,net,nights,pricedNights,count,incomplete};}
return{dateValue,getNights,getCommissionMode,getCommissionAmount,isFinancial,hasTotal,bookingFinancialValues,overlapNights,getYearBookings,calculatePeriod};
});
