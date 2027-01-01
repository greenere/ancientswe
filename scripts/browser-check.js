// Drive the installed Chrome in an isolated profile, with the same modules
// used by the manual browser checks. No user data or live service is needed.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const layout = process.argv[2];
if (process.argv.length > 3 || (layout !== undefined && !['desktop', 'touch'].includes(layout))) {
  throw Error('Usage: npm run test:browser [-- desktop|touch]');
}
const layouts = layout === undefined ? ['desktop', 'touch'] : [layout];

const profile=await mkdtemp(join(tmpdir(),'mase-chrome-'));
const chrome=process.env.CHROME_PATH || (process.platform==='darwin'?
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'google-chrome');
const port=Number(process.env.TEST_PORT || 18547);
const url='http://localhost:'+port+'/';
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port),
  MASE_DATABASE_URL:'',MASE_RATE_SECRET:'',MASE_API_ONLY:'0'},stdio:'inherit'});
const browser=spawn(chrome,['--headless=new','--no-first-run','--mute-audio','--disable-background-networking',
  '--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1160,740',
  ...(process.env.CI?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]),'about:blank'],{stdio:'ignore'});
let launchError, socket, seq=0;
browser.on('error',err=>{launchError=err;});
const pending=new Map(), errors=[];
async function until(test,what) {
  for(let i=0;i<500;i++){
    if(launchError) throw launchError;
    if(server.exitCode!==null || browser.exitCode!==null) throw Error('Browser or server exited');
    if(errors.length) throw Error(errors[0]);
    const result=await test();
    if(result) return result;
    await wait(200);
  }
  throw Error('Timeout waiting for '+what);
}
function send(method,params={}) {
  return new Promise((resolve,reject)=>{
    const id=++seq;
    pending.set(id,{resolve,reject});
    socket.send(JSON.stringify({method,params,id}));
  });
}
async function evaluate(expression) {
  const result=await send('Runtime.evaluate',{expression,awaitPromise:true,userGesture:true,returnByValue:true});
  if(result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
async function run(file,name) {
  const result=await evaluate("import('/tests/"+file+".js').then(m=>m."+name+"())");
  console.log(name,result);
  if(errors.length) throw Error(errors[0]);
}
async function visit(mobile) {
  await send('Emulation.setDeviceMetricsOverride',{mobile,deviceScaleFactor:1,width:mobile?393:1160,height:mobile?852:740});
  await send('Emulation.setTouchEmulationEnabled',{enabled:mobile,maxTouchPoints:5});
  const dest=url+'?check='+seq;
  await send('Page.navigate',{url:dest});
  await until(()=>evaluate('location.href==='+JSON.stringify(dest)+' && !!window.__museum'),'museum');
}
try {
  const debug=await until(async()=> {
    const file=await readFile(join(profile,'DevToolsActivePort'),'utf8').catch(()=>null);
    return file?.split('\n')[0];
  },'Chrome DevTools');
  const tabs=await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json();
  socket=new WebSocket(tabs.find(tab=>tab.type==='page').webSocketDebuggerUrl);
  await once(socket,'open');
  socket.onmessage=({data})=>{
    const {id,result,error,method,params}=JSON.parse(data);
    if(method==='Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description||params.exceptionDetails.text);
    if(method==='Runtime.consoleAPICalled' && params.type==='error') errors.push(params.args.map(a=>a.description||a.value).join(' '));
    if(!pending.has(id)) return;
    const job=pending.get(id); pending.delete(id);
    if(error) job.reject(Error(error.message));
    else job.resolve(result);
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setFocusEmulationEnabled',{enabled:true});
  for (const mode of layouts) {
    const mobile = mode === 'touch';
    console.log(mobile?'Touch':'Desktop');
    await visit(mobile);
    await run('gallery-access','checkAccess');
    if(!mobile) {
      await run('sky','checkStationPreview');
      await run('sky','checkMars');
      await run('lighting','checkLighting');
      await run('visit','checkMusic');
      // Run the visit with the vertical space left by laptop browser chrome.
      await send('Emulation.setDeviceMetricsOverride',{mobile,deviceScaleFactor:1,width:1128,height:554});
    }
    await run('visit','checkVisit');
    await visit(mobile);
    await run('visit','checkReturn');
    await run('visit','checkTitles');
    await run('inspection','checkReaders');
    await evaluate('localStorage.clear()');
  }
} finally {
  socket?.close();
  server.kill();
  if(browser.pid && browser.exitCode===null) {
    const stopped=once(browser,'exit');
    browser.kill(); await stopped;
  }
  await rm(profile,{recursive:true,force:true,maxRetries:3});
}
