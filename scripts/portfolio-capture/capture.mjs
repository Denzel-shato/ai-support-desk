// Run only on a disposable checkout; never point this at a deployed application.
import { spawn, execFileSync } from "node:child_process";
import { randomBytes, scryptSync } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, writeFileSync, unlinkSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { resolve, join } from "node:path";
import { apiFixture, now, tickets } from "./fixtures.mjs";

process.env.TZ = "UTC";
const root = process.cwd();
if (!existsSync(join(root,"src","proxy.ts")) || !existsSync(join(root,".next","BUILD_ID"))) {
  throw new Error("Run from a clean, built AI Support Desk checkout (npm ci && npm run build).");
}
if (readdirSync(root).some(n => n.startsWith(".env") && n !== ".env.example")) {
  throw new Error("Refusing to capture in a checkout containing environment files. Use a fresh clone.");
}
const browserDir=process.env.PLAYWRIGHT_DIR;
if(!browserDir) throw new Error("Set PLAYWRIGHT_DIR to a separate npm prefix with playwright installed.");
const require=createRequire(join(resolve(browserDir),"package.json"));
const { chromium }=require("playwright");
const output=resolve(process.env.CAPTURE_OUTPUT || join(root,"portfolio-captures"));
mkdirSync(output,{recursive:true});
if(readdirSync(output).length) throw new Error("Capture output must be an empty directory.");
const port=await new Promise((ok,bad)=>{
  const s=createServer();
  s.once("error",bad);
  s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(err=>err?bad(err):ok(p));});
});
const origin="http://127.0.0.1:"+port;
const password=randomBytes(24).toString("hex"), salt=randomBytes(16);
const hash="scrypt:16384:8:1:"+salt.toString("base64")+":"+scryptSync(password,salt,64,{N:16384,r:8,p:1,maxmem:64*1024*1024}).toString("base64");
// Pass only safe runtime variables, not inherited cloud credentials or webhook secrets.
const env={PATH:process.env.PATH,HOME:process.env.HOME,TMPDIR:process.env.TMPDIR||"/tmp",
  NODE_ENV:"production",NEXT_TELEMETRY_DISABLED:"1",AUTH_USERNAME:"Demo operator",
  AUTH_PASSWORD_HASH:hash,AUTH_SESSION_SECRET:randomBytes(48).toString("hex")};
const server=spawn(process.execPath,[join(root,"node_modules","next","dist","bin","next"),"start","--hostname","127.0.0.1","--port",String(port)],{cwd:root,env,stdio:["ignore","pipe","pipe"]});
let log="";
for(const stream of [server.stdout,server.stderr]) stream.on("data",d=>{log=(log+d).slice(-12000);});
let browser;
const manifest={sourceCommit:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),fixtureClock:now.toISOString(),capturedAt:new Date().toISOString(),data:"Synthetic fixtures; real application UI; no live API or delivery verification.",files:[],complete:false};
let validatedCount=0;
function checkpoint(){writeFileSync(join(output,"manifest.json"),JSON.stringify(manifest,null,2)+"\n");}
const cases=[
  {id:"SD-00-overview",path:"/",ready:"Total tickets"},
  {id:"SD-01-blocked-reply",path:"/tickets/demo-sam",ready:"CSV export stuck on Preparing",focus:"Final response (what the customer will receive)"},
  {id:"SD-02-escalations",path:"/escalations",ready:"CSV export stuck on Preparing"},
  {id:"SD-03-knowledge",path:"/knowledge-base",ready:"Password reset email has not arrived",article:true,focus:"Before you request another email"},
  {id:"SD-04-delivery-unknown",path:"/tickets/demo-unknown",ready:"Payment confirmation not received",focus:"Final response (what the customer will receive)"},
];
try{
  let started=false;
  for(let i=0;i<120;i++){
    if(server.exitCode!==null) throw new Error("Next server exited: "+log);
    try{const r=await fetch(origin+"/login",{redirect:"manual"});if(r.ok){started=true;break;}}catch{}
    await new Promise(r=>setTimeout(r,500));
  }
  if(!started) throw new Error("Server did not become ready: "+log);
  browser=await chromium.launch({headless:true});
  for(const [label,width,height] of [["desktop",1440,900],["mobile",390,844]]){
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,
      timezoneId:"UTC",locale:"en-GB",reducedMotion:"reduce",serviceWorkers:"block"});
    const unexpected=[];
    await context.route("**/*",async route=>{
      const request=route.request(),u=new URL(request.url());
      if(u.origin!==origin||request.method()!=="GET"){
        unexpected.push("Blocked request: "+request.method()+" "+u.origin+u.pathname);
        return route.abort();
      }
      if(u.pathname.startsWith("/api/")){
        try{return await route.fulfill({status:200,json:apiFixture(u)});}
        catch(e){unexpected.push(String(e));return route.fulfill({status:404,json:{error:{code:"unexpected_capture_route",message:"Fixture not supplied"}}});}
      }
      // Next Link may prefetch the static shell for other dashboard routes and fixture tickets.
      const allowedPage = ["/","/login","/tickets","/escalations","/knowledge-base","/settings"].includes(u.pathname) || tickets.some(t => u.pathname === "/tickets/"+t.id);
      if(u.pathname.startsWith("/_next/")||u.pathname==="/favicon.ico"||allowedPage) return route.continue();
      unexpected.push("Blocked page or asset: "+u.pathname);return route.abort();
    });
    // Use the real local authentication route with a fresh, ephemeral password.
    // APIRequestContext is separate from page interception; it only contacts loopback here.
    const login=await context.request.post(origin+"/api/auth/login",{data:{username:env.AUTH_USERNAME,password},headers:{Origin:origin},maxRedirects:0});
    if(login.status()!==200)throw new Error("Local login failed: HTTP "+login.status());
    const page=await context.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.clock.setFixedTime(now);
    for(const scene of cases){
      await page.goto(origin+scene.path,{waitUntil:"domcontentloaded"});
      if(new URL(page.url()).pathname!==scene.path)throw new Error("Unexpected navigation: "+page.url());
      await page.getByText(scene.ready,{exact:true}).filter({visible:true}).first().waitFor({state:"visible",timeout:30000});
      if(scene.article){
        await page.getByRole("button",{name:/Password reset email has not arrived/}).click();
        await page.getByText("Before you request another email",{exact:true}).waitFor({state:"visible"});
      }
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(800); // allow chart layout and font rendering to settle
      if(await page.locator("body").evaluate(e=>e.scrollWidth>window.innerWidth+1))throw new Error("Horizontal overflow: "+scene.id+" "+label);
      await page.evaluate(()=>window.scrollTo(0,0));
      const name=scene.id+"-"+label+".png";
      await page.screenshot({path:join(output,name),animations:"disabled",caret:"hide"});
      manifest.files.push({file:name,viewport:[width,height],scale:2,kind:"viewport"});
      if(label==="mobile"&&scene.focus){
        const focus=page.getByText(scene.focus,{exact:true}).filter({visible:true}).first();
        await focus.waitFor({state:"visible"});
        await focus.evaluate(el=>window.scrollTo(0,Math.max(0,el.getBoundingClientRect().top+window.scrollY-90)));
        const crop=scene.id+"-mobile-detail.png";
        await page.screenshot({path:join(output,crop),animations:"disabled",caret:"hide"});
        manifest.files.push({file:crop,viewport:[width,height],scale:2,kind:"scrolled viewport"});
      }
      if(scene.id==="SD-01-blocked-reply"||scene.id==="SD-03-knowledge"||scene.id==="SD-04-delivery-unknown"){
        await page.evaluate(()=>window.scrollTo(0,0));
        const full=scene.id+"-"+label+"-full.png";
        await page.screenshot({path:join(output,full),fullPage:true,animations:"disabled",caret:"hide"});
        manifest.files.push({file:full,viewport:[width,height],scale:2,kind:"full page"});
      }
      if(unexpected.length||errors.length)throw new Error(JSON.stringify({unexpected,errors}));
      validatedCount=manifest.files.length;
      checkpoint();
      console.log("Captured",scene.id,label);
    }
    await context.close();
  }
  manifest.complete=true;
  checkpoint();
  console.log("Capture complete:",manifest.files.length,"images. All data synthetic.");
}catch(e){
  manifest.files=manifest.files.slice(0,validatedCount);
  manifest.complete=false;
  const valid=new Set(manifest.files.map(f=>f.file));
  for(const name of readdirSync(output)) if(name.endsWith(".png")&&!valid.has(name)) unlinkSync(join(output,name));
  if(validatedCount) checkpoint();
  console.error(log);throw e;
}
finally{if(browser)await browser.close();server.kill("SIGTERM");}
