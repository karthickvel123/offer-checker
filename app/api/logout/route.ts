import { cookieHeader, SESSION_COOKIE, FLOW_COOKIE } from "@/lib/google-auth";
export async function POST(req: Request) {
  if(req.headers.get("origin")!==new URL(req.url).origin) return new Response("Forbidden",{status:403});
  const headers=new Headers({Location:"/","Cache-Control":"no-store", "Clear-Site-Data":'"cache", "storage"'});
  headers.append("Set-Cookie",cookieHeader(SESSION_COOKIE,"",0));
  headers.append("Set-Cookie",cookieHeader(FLOW_COOKIE,"",0));
  return new Response(null,{status:303,headers});
}
