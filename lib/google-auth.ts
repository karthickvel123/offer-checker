import { createRemoteJWKSet, jwtVerify, SignJWT, type JWTVerifyGetKey } from "jose";
import { randomBytes, createHash } from "node:crypto";
export const SESSION_COOKIE = "__Host-oc_session";
export const FLOW_COOKIE = "__Host-oc_oauth";
export type AuthEnv = Record<string, string>;
const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
export function authConfig(env: AuthEnv) {
  try {
    const origin = new URL(env.APP_ORIGIN);
    if (origin.protocol !== "https:" || origin.origin !== env.APP_ORIGIN || origin.username || origin.password ||
      !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.OWNER_EMAIL || !env.WORKSPACE_OWNER_ID ||
      (env.SESSION_SECRET?.length ?? 0) < 32) return null;
    return { origin: origin.origin, clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET,
      email: env.OWNER_EMAIL.toLowerCase(), merchant: env.WORKSPACE_OWNER_ID, key: new TextEncoder().encode(env.SESSION_SECRET) };
  } catch { return null; }
}
export function cookie(headers: Pick<Headers,"get">, name: string) {
  const values = (headers.get("cookie") ?? "").split(";").map(x=>x.trim()).filter(x=>x.startsWith(name+"="));
  return values.length === 1 ? values[0].slice(name.length+1) : "";
}
export function cookieHeader(name: string, value: string, seconds: number) {
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${seconds}`;
}
async function seal(payload: Record<string, unknown>, env: AuthEnv, audience: string, seconds: number) {
  const c=authConfig(env); if(!c) throw Error("Sign-in is not configured.");
  return new SignJWT(payload).setProtectedHeader({alg:"HS256"}).setIssuer(c.origin).setAudience(audience)
    .setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)+seconds).sign(c.key);
}
async function unseal(token: string, env: AuthEnv, audience: string) {
  const c=authConfig(env); if(!c) throw Error("Sign-in is not configured.");
  return (await jwtVerify(token,c.key,{algorithms:["HS256"],issuer:c.origin,audience,requiredClaims:["exp","iat"]})).payload;
}
export async function startGoogleLogin(env: AuthEnv) {
  const c=authConfig(env); if(!c) throw Error("Sign-in is not configured.");
  const state=randomBytes(32).toString("base64url"), nonce=randomBytes(32).toString("base64url"), verifier=randomBytes(32).toString("base64url");
  const flow=await seal({state,nonce,verifier},env,"oauth-flow",600);
  const url=new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search=new URLSearchParams({client_id:c.clientId,redirect_uri:c.origin+"/auth/callback",response_type:"code",scope:"openid email",state,nonce,
    code_challenge:createHash("sha256").update(verifier).digest("base64url"),code_challenge_method:"S256",prompt:"select_account"}).toString();
  return {url:url.toString(),flow};
}
export async function validateGoogleIdentity(token: string, nonce: string, env: AuthEnv, key: JWTVerifyGetKey=googleKeys) {
  const c=authConfig(env); if(!c) throw Error("Sign-in is not configured.");
  const {payload}=await jwtVerify(token,key,{algorithms:["RS256"],issuer:["https://accounts.google.com","accounts.google.com"],audience:c.clientId,
    requiredClaims:["sub","exp","iat","email","email_verified","nonce"]});
  if(payload.nonce!==nonce || payload.email_verified!==true || typeof payload.email!=="string" ||
    payload.email.toLowerCase()!==c.email || (payload.azp && payload.azp!==c.clientId)) throw Error("Owner access only.");
  return {sub:payload.sub!,email:c.email};
}
export async function completeGoogleLogin(req: Request, env: AuthEnv, exchange: typeof fetch=fetch, key?: JWTVerifyGetKey) {
  const c=authConfig(env); if(!c) throw Error("Sign-in is not configured.");
  const url=new URL(req.url);
  if(url.origin!==c.origin || url.searchParams.has("error")) throw Error("Sign-in was not completed.");
  const flow=await unseal(cookie(req.headers,FLOW_COOKIE),env,"oauth-flow");
  const state=url.searchParams.get("state"),code=url.searchParams.get("code");
  if(!state || state!==flow.state || !code || typeof flow.verifier!=="string" || typeof flow.nonce!=="string") throw Error("Invalid sign-in request.");
  const response=await exchange("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({client_id:c.clientId,client_secret:c.clientSecret,code,code_verifier:flow.verifier,grant_type:"authorization_code",redirect_uri:c.origin+"/auth/callback"}),signal:AbortSignal.timeout(15000)});
  if(!response.ok) throw Error("Sign-in exchange failed.");
  const tokens=await response.json() as {id_token?:string};
  if(!tokens.id_token) throw Error("Missing identity token.");
  const identity=await validateGoogleIdentity(tokens.id_token,flow.nonce,env,key);
  return seal({...identity,merchant:c.merchant},env,"owner-session",3600);
}
export async function googleUser(headers: Pick<Headers,"get">, env: AuthEnv) {
  const c=authConfig(env); if(!c) return null;
  try {
    const p=await unseal(cookie(headers,SESSION_COOKIE),env,"owner-session");
    if(p.email!==c.email || p.merchant!==c.merchant || typeof p.sub!=="string") return null;
    return {userId:c.merchant,email:c.email,displayName:c.email,fullName:null};
  } catch { return null; }
}
