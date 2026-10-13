import {NextRequest,NextResponse} from 'next/server';
const HOSTS=new Set(['yt3.ggpht.com','yt4.ggpht.com','yt3.googleusercontent.com']);
export async function GET(request:NextRequest){
 const input=request.nextUrl.searchParams.get('src');
 if(!input||input.length>2048)return NextResponse.json({error:'invalid avatar URL'},{status:400});
 let url:URL;
 try{url=new URL(input);}catch{return NextResponse.json({error:'invalid URL'},{status:400});}
 if(url.protocol!=='https:'||!HOSTS.has(url.hostname)||url.port||url.username||url.password){return NextResponse.json({error:'avatar source not allowed'},{status:400});}
 try{
  const response=await fetch(url.toString(),{redirect:'error',signal:AbortSignal.timeout(7000),headers:{Accept:'image/*'},next:{revalidate:3600}});
  const type=response.headers.get('content-type')||'';
  const length=Number(response.headers.get('content-length')||'0');
  if(!response.ok||!type.startsWith('image/')||length>2_000_000)return new NextResponse(null,{status:404});
  const body=await response.arrayBuffer();
  if(body.byteLength>2_000_000)return new NextResponse(null,{status:413});
  return new NextResponse(body,{status:200,headers:{'Content-Type':type,'Cache-Control':'private, max-age=3600'}});
 }catch{return new NextResponse(null,{status:404});}
}
