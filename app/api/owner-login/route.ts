import { env } from "cloudflare:workers";
import { authConfig, startGoogleLogin, cookieHeader, FLOW_COOKIE } from "@/lib/google-auth";
export async function GET(req: Request) {
  const settings=env as unknown as Record<string,string>, config=authConfig(settings);
  if(import.meta.env.VITE_STANDALONE !== "true" || !config) return Response.json({error:"Owner sign-in is not configured."},{status:503,headers:{"Cache-Control":"no-store"}});
  if(new URL(req.url).origin!==config.origin) return new Response("Invalid origin",{status:400});
  const login=await startGoogleLogin(settings);
  return new Response(null,{status:302,headers:{Location:login.url,"Set-Cookie":cookieHeader(FLOW_COOKIE,login.flow,600),"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
}
