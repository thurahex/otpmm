export function checkCharge(displayed,price,balance){
 if(!Number.isSafeInteger(price)||price<1||price>1000000)return 'UNAVAILABLE'
 if(displayed!==price)return 'PRICE_CHANGED'
 if(balance!==undefined&&(!Number.isSafeInteger(balance)||balance<price))return 'INSUFFICIENT_FUNDS'
 return null
}