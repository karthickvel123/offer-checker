import { env } from "cloudflare:workers";
import { authConfig, completeGoogleLogin, cookieHeader, FLOW_COOKIE, SESSION_COOKIE } from "@/lib/google-auth";
export async function GET(req: Request) {
  const settings=env as unknown as Record<string,string>, config=authConfig(settings);
  const headers=new Headers({"Cache-Control":"no-store","Referrer-Policy":"no-referrer"});
  headers.append("Set-Cookie",cookieHeader(FLOW_COOKIE,"",0));
  try {
    if(import.meta.env.VITE_STANDALONE !== "true" || !config) throw Error();
    const token=await completeGoogleLogin(req,settings);
    headers.append("Set-Cookie",cookieHeader(SESSION_COOKIE,token,3600));
    headers.set("Location",config.origin+"/");
    return new Response(null,{status:303,headers});
  } catch {
    headers.append("Set-Cookie",cookieHeader(SESSION_COOKIE,"",0));
    return new Response("Sign-in failed or this account is not the workspace owner. Return to the homepage to try again.",{status:403,headers});
  }
}
