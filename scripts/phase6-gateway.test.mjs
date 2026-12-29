import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {paymentEntity} from "../src/backend/payments/gateway-rules.ts";
import {verifyRazorpaySignature,verifyRazorpayWebhookSignature} from "../src/backend/payments/razorpay.ts";
test("provider entity validation keeps only financial fields and rejects unsafe amount/currency/state",()=>{
 const entity={id:"pay_TEST",order_id:"order_TEST",amount:100000,currency:"INR",status:"captured"};
 assert.deepEqual(paymentEntity({...entity,email:"not-retained@example.test",notes:{secret:"not-retained"}}),entity);
 for(const extra of [{amount:1.1},{amount:0},{amount:"100000"},{currency:"USD"},{status:"refunded"},{id:null},{order_id:null}])assert.throws(()=>paymentEntity({...entity,...extra}));
 assert.throws(()=>paymentEntity(null));for(const status of ["failed","authorized","created"])assert.equal(paymentEntity({...entity,status}).status,status);
});
test("synthetic checkout and raw webhook signatures reject tampering, malformed input and missing secrets",t=>{
 const saved={key:process.env.RAZORPAY_KEY_SECRET,webhook:process.env.RAZORPAY_WEBHOOK_SECRET};
 t.after(()=>{for(const [name,value] of [["RAZORPAY_KEY_SECRET",saved.key],["RAZORPAY_WEBHOOK_SECRET",saved.webhook]]){if(value===undefined)delete process.env[name];else process.env[name]=value;}});
 const secret="synthetic-test-secret-only";process.env.RAZORPAY_KEY_SECRET=secret;process.env.RAZORPAY_WEBHOOK_SECRET=secret;
 const sign=s=>createHmac("sha256",secret).update(s).digest("hex"),signature=sign("order_TEST|pay_TEST"),raw='{"event":"payment.captured"}';
 assert.equal(verifyRazorpaySignature("order_TEST","pay_TEST",signature),true);assert.equal(verifyRazorpaySignature("order_OTHER","pay_TEST",signature),false);
 assert.equal(verifyRazorpayWebhookSignature(raw,sign(raw)),true);assert.equal(verifyRazorpayWebhookSignature(raw+" ",sign(raw)),false);
 for(const invalid of ["","x".repeat(64),"é".repeat(64),signature.slice(1)]){assert.equal(verifyRazorpaySignature("order_TEST","pay_TEST",invalid),false);assert.equal(verifyRazorpayWebhookSignature(raw,invalid),false);}
 delete process.env.RAZORPAY_KEY_SECRET;delete process.env.RAZORPAY_WEBHOOK_SECRET;assert.equal(verifyRazorpaySignature("order_TEST","pay_TEST",signature),false);assert.equal(verifyRazorpayWebhookSignature(raw,sign(raw)),false);
});
