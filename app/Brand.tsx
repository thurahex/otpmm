import Image from 'next/image'

export default function Brand({name, inverse=false}:{name:string,inverse?:boolean}){
 if(name.trim().toLowerCase()!=='otpmm'){
  return <><Image src="/icon.svg" width={24} height={24} alt="" unoptimized/>{name}</>
 }
 return <span className={inverse?'otpBrand inverse':'otpBrand'}>
  <Image src="/logo.svg" width={132} height={30} alt={name} unoptimized/>
 </span>
}
