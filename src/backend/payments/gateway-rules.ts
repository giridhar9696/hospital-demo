export function paymentEntity(value: unknown) {
  if(!value||typeof value!=="object")throw new Error("Missing provider payment.");
  const x=value as Record<string,unknown>;
  if(typeof x.id!=="string"||typeof x.order_id!=="string"||!Number.isSafeInteger(x.amount)||Number(x.amount)<=0||x.currency!=="INR"||!["captured","failed","authorized","created"].includes(String(x.status)))throw new Error("Invalid provider payment.");
  return {id:x.id,order_id:x.order_id,amount:x.amount as number,currency:x.currency as string,status:x.status as string};
}
