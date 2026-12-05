import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, SignJWT, decodeJwt } from "jose";
import { startGoogleLogin, completeGoogleLogin, googleUser, validateGoogleIdentity, authConfig, cookieHeader, FLOW_COOKIE, SESSION_COOKIE } from "../lib/google-auth.ts";
const env={APP_ORIGIN:"https://offer.example",GOOGLE_CLIENT_ID:"client",GOOGLE_CLIENT_SECRET:"secret",OWNER_EMAIL:"owner@gmail.com",WORKSPACE_OWNER_ID:"existing-owner",SESSION_SECRET:"s".repeat(48)};
test("Google auth fails closed and ignores spoofed platform identity",async()=>{
 assert.equal(authConfig({...env,SESSION_SECRET:"short"}),null);
 assert.equal(authConfig({...env,APP_ORIGIN:"http://offer.example"}),null);
 assert.equal(await googleUser(new Headers({"oai-authenticated-user-id":"existing-owner","cf-access-jwt-assertion":"fake"}),env),null);
});
test("Google code flow binds state/nonce/PKCE and maps only verified owner to existing history",async()=>{
 const {privateKey,publicKey}=await generateKeyPair("RS256");
 const login=await startGoogleLogin(env),url=new URL(login.url),nonce=url.searchParams.get("nonce")!;
 assert.equal(url.searchParams.get("code_challenge_method"),"S256");
 assert.ok(cookieHeader(FLOW_COOKIE,login.flow,600).includes("HttpOnly; Secure; SameSite=Lax"));
 const token=await new SignJWT({email:env.OWNER_EMAIL,email_verified:true,nonce}).setProtectedHeader({alg:"RS256"}).setSubject("google-owner").setIssuer("https://accounts.google.com").setAudience(env.GOOGLE_CLIENT_ID).setIssuedAt().setExpirationTime("1h").sign(privateKey);
 let exchanges=0;
 const exchange=(async (_url:unknown,init:RequestInit)=>{exchanges++;const body=init.body as URLSearchParams;assert.equal(body.get("code_verifier"),decodeJwt(login.flow).verifier);return Response.json({id_token:token});}) as typeof fetch;
 const request=(state:string)=>new Request(env.APP_ORIGIN+"/auth/callback?code=test&state="+state,{headers:{cookie:FLOW_COOKIE+"="+login.flow}});
 await assert.rejects(()=>completeGoogleLogin(request("wrong"),env,exchange,async()=>publicKey));assert.equal(exchanges,0);
 const session=await completeGoogleLogin(request(url.searchParams.get("state")!),env,exchange,async()=>publicKey);
 assert.equal((await googleUser(new Headers({cookie:SESSION_COOKIE+"="+session}),env))?.userId,"existing-owner");
 assert.equal(await googleUser(new Headers({cookie:SESSION_COOKIE+"="+session}),{...env,OWNER_EMAIL:"other@gmail.com"}),null);
 assert.equal(await googleUser(new Headers({cookie:SESSION_COOKIE+"="+login.flow}),env),null);
 assert.equal(await googleUser(new Headers({cookie:SESSION_COOKIE+"="+session.slice(0,-8)+"invalid"}),env),null);
});
test("Google identity rejects other accounts, unverified email, wrong audience, nonce, expiry and signature",async()=>{
 const {privateKey,publicKey}=await generateKeyPair("RS256");
 const sign=async(overrides:Record<string,unknown>={},aud="client",exp="1h",iss="https://accounts.google.com")=>new SignJWT({email:env.OWNER_EMAIL,email_verified:true,nonce:"expected",...overrides}).setProtectedHeader({alg:"RS256"}).setSubject("user").setIssuer(iss).setAudience(aud).setIssuedAt().setExpirationTime(exp).sign(privateKey);
 for(const token of [await sign({email:"other@gmail.com"}),await sign({email_verified:false}),await sign({nonce:"wrong"}),await sign({},"wrong"),await sign({},"client","-1h"),await sign({},"client","1h","https://evil.example")]) await assert.rejects(()=>validateGoogleIdentity(token,"expected",env,async()=>publicKey));
 const other=await generateKeyPair("RS256");const token=await sign();await assert.rejects(()=>validateGoogleIdentity(token,"expected",env,async()=>other.publicKey));
 const expired=await new SignJWT({email:env.OWNER_EMAIL,merchant:env.WORKSPACE_OWNER_ID,sub:"user"}).setProtectedHeader({alg:"HS256"}).setIssuer(env.APP_ORIGIN).setAudience("owner-session").setIssuedAt().setExpirationTime("-1h").sign(new TextEncoder().encode(env.SESSION_SECRET));
 assert.equal(await googleUser(new Headers({cookie:SESSION_COOKIE+"="+expired}),env),null);
});
