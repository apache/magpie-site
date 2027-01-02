var e=document.querySelector(`#wrapped-form`),t=`/`.replace(/\/$/,``),n=e?.dataset.wrappedData||`${t}/data/wrapped.json`,r=document.querySelector(`#wrapped-submit`),i=document.querySelector(`#wrapped-loading`),a=document.querySelector(`#wrapped-kicker`),o=document.querySelector(`#wrapped-bird-happy`),s=document.querySelector(`#wrapped-bird-sad`),c=document.querySelector(`#wrapped-stats`),l=document.querySelector(`#wrapped-footer`),u=document.querySelector(`#wrapped-actions`),d=document.querySelector(`#wrapped-github-empty`),f=document.querySelector(`#wrapped-contribute`),p=document.querySelector(`#wrapped-status`),m=document.querySelector(`#wrapped-result`),h=document.querySelector(`#wrapped-avatar`),g=document.querySelector(`#wrapped-avatar-initials`),_=document.querySelector(`#wrapped-name`),v=document.querySelector(`#wrapped-login`),y=document.querySelector(`#wrapped-year`),b=document.querySelector(`#wrapped-merged`),x=document.querySelector(`#wrapped-reviews`),S=document.querySelector(`#wrapped-title`),C=document.querySelector(`#wrapped-github`),w=document.querySelector(`#wrapped-save`),T=document.querySelector(`#wrapped-copy`),E=document.querySelector(`#wrapped-share-linkedin`),D=document.querySelector(`#wrapped-share-x`),O=null;function k(e,t){return e.split(/\s+/).filter(Boolean).slice(0,2).map(e=>e[0]?.toUpperCase()??``).join(``)||t[0]?.toUpperCase()||`M`}async function A(e){let n=getComputedStyle(document.documentElement),r=n.getPropertyValue(`--surface`).trim()||`#ffffff`,i=n.getPropertyValue(`--paper`).trim()||`#f6f8fa`,a=n.getPropertyValue(`--blue`).trim()||`#2563eb`,o=n.getPropertyValue(`--ink`).trim()||`#111827`,s=n.getPropertyValue(`--muted`).trim()||`#6b7280`,c=n.getPropertyValue(`--line`).trim()||`#d1d5db`,l=document.createElement(`canvas`);l.width=1080,l.height=1080;let u=l.getContext(`2d`);if(!u)throw Error(`Canvas is not available`);u.fillStyle=i,u.fillRect(0,0,1080,1080),u.fillStyle=r,u.strokeStyle=c,u.lineWidth=2,u.beginPath(),u.roundRect(72,72,936,936,32),u.fill(),u.stroke(),u.save(),u.beginPath(),u.roundRect(72,72,936,936,32),u.clip(),u.strokeStyle=a,u.globalAlpha=.14,u.lineWidth=2,u.beginPath(),u.arc(940,290,210,0,Math.PI*2),u.stroke(),u.globalAlpha=.06,u.lineWidth=28,u.beginPath(),u.arc(940,290,245,0,Math.PI*2),u.stroke(),u.restore();try{let e=new Image;await new Promise((n,r)=>{e.onload=()=>n(),e.onerror=()=>r(Error(`mark load failed`)),e.src=`${t}/mark.svg`}),u.drawImage(e,128,124,52,52)}catch{}u.fillStyle=o,u.font=`600 18px system-ui, -apple-system, sans-serif`,u.fillText(`Apache`,194,144),u.font=`700 34px system-ui, -apple-system, sans-serif`,u.fillText(`Magpie`,194,176);let d=String(e.year);u.font=`700 22px system-ui, -apple-system, sans-serif`,u.save(),u.fillStyle=a,u.globalAlpha=.14,u.beginPath(),u.roundRect(856,130,96,40,20),u.fill(),u.globalAlpha=.4,u.strokeStyle=a,u.lineWidth=1.5,u.stroke(),u.restore(),u.fillStyle=a,u.textAlign=`center`,u.fillText(d,904,158),u.textAlign=`left`,u.strokeStyle=c,u.lineWidth=1.5,u.beginPath(),u.moveTo(128,204),u.lineTo(952,204),u.stroke();try{let e=new Image;await new Promise((n,r)=>{e.onload=()=>n(),e.onerror=()=>r(Error(`bird load failed`)),e.src=`${t}/brand/magpie-flying.svg`});let n=e.naturalHeight/e.naturalWidth*240||180;u.save(),u.globalAlpha=.92,u.drawImage(e,722,218,240,n),u.restore()}catch{}let f=!1;if(e.avatar)try{let t=new Image;await new Promise((n,r)=>{t.onload=()=>n(),t.onerror=()=>r(Error(`avatar load failed`)),t.src=e.avatar}),u.save(),u.beginPath(),u.arc(184,286,56,0,Math.PI*2),u.clip(),u.drawImage(t,128,230,112,112),u.restore(),f=!0}catch{}if(!f){u.save(),u.fillStyle=a,u.globalAlpha=.18,u.beginPath(),u.arc(184,286,56,0,Math.PI*2),u.fill(),u.restore();let t=k(e.name,e.login);u.fillStyle=o,u.font=`700 40px system-ui, -apple-system, sans-serif`,u.textAlign=`center`,u.textBaseline=`middle`,u.fillText(t,184,288),u.textAlign=`left`,u.textBaseline=`alphabetic`}return u.strokeStyle=a,u.lineWidth=5,u.beginPath(),u.arc(184,286,56,0,Math.PI*2),u.stroke(),u.fillStyle=o,u.font=`700 44px system-ui, -apple-system, sans-serif`,u.fillText(e.name,268,282,684),u.fillStyle=s,u.font=`500 28px system-ui, -apple-system, sans-serif`,u.fillText(`@${e.login}`,268,326,684),u.fillStyle=s,u.font=`500 26px system-ui, -apple-system, sans-serif`,u.fillText(`Your year in open source`,128,438),u.fillStyle=a,u.font=`700 58px system-ui, -apple-system, sans-serif`,u.fillText(e.title,128,512,824),u.strokeStyle=c,u.lineWidth=2,u.beginPath(),u.moveTo(128,585),u.lineTo(952,585),u.moveTo(128,765),u.lineTo(952,765),u.stroke(),[{value:e.merged,label:`PRs merged`},{value:e.reviews,label:`PRs reviewed`}].forEach((e,t)=>{let n=128+t*412;u.fillStyle=o,u.font=`700 68px system-ui, -apple-system, sans-serif`,u.fillText(String(e.value),n,675),u.fillStyle=s,u.font=`500 26px system-ui, -apple-system, sans-serif`,u.fillText(e.label,n,725)}),u.fillStyle=o,u.font=`600 30px system-ui, -apple-system, sans-serif`,u.fillText(`Thanks for helping the community soar.`,128,860),u.fillStyle=s,u.font=`500 24px system-ui, -apple-system, sans-serif`,u.fillText(`magpie.apache.org/wrapped`,128,922),l}w?.addEventListener(`click`,async()=>{if(!O||!p)return;let e=O;try{let t=await A(e),n=document.createElement(`a`);n.download=`magpie-wrapped-${e.login}-${e.year}.png`,n.href=t.toDataURL(`image/png`),document.body.appendChild(n),n.click(),n.remove(),p.textContent=`Saved your Magpie Wrapped card as an image.`}catch{p.textContent=`Could not export the image in this browser. Try taking a screenshot.`}});var j;T?.addEventListener(`click`,async()=>{let e=T.querySelector(`span`);if(O&&e){try{let t=A(O).then(e=>new Promise((t,n)=>{e.toBlob(e=>e?t(e):n(Error(`PNG export failed`)),`image/png`)}));await navigator.clipboard.write([new ClipboardItem({"image/png":t})]),e.textContent=`Copied, now paste it`}catch{e.textContent=`Use Save image instead`}clearTimeout(j),j=setTimeout(()=>{e.textContent=`Copy image to share`},2500)}});var M=`${t}/pyodide/`,N=`${M}pyodide.js`,P=`
import json
import re
from datetime import datetime, timezone
from pyodide.http import pyfetch

HANDLE_PATTERN = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$")
_SNAPSHOT_CACHE = None


async def load_snapshot() -> dict:
    global _SNAPSHOT_CACHE
    if _SNAPSHOT_CACHE is not None:
        return _SNAPSHOT_CACHE
    response = await pyfetch(${JSON.stringify(n)})
    if not response.ok:
        raise RuntimeError("Could not load Magpie Wrapped stats right now. Please try again later.")
    _SNAPSHOT_CACHE = await response.json()
    return _SNAPSHOT_CACHE


async def unwrap_year(raw_handle: str) -> str:
    handle = (raw_handle or "").strip().lstrip("@")
    if not HANDLE_PATTERN.match(handle):
        raise ValueError("Enter a valid GitHub handle (letters, numbers, and single hyphens).")

    snapshot = await load_snapshot()
    year = snapshot.get("year") or datetime.now(timezone.utc).year
    contributors = snapshot.get("contributors") or {}
    entry = contributors.get(handle.lower())

    if entry:
        login = entry.get("login") or handle
        name = entry.get("name") or login
        avatar = entry.get("avatar") or ""
        merged = int(entry.get("merged") or 0)
        reviews = int(entry.get("reviews") or 0)
    else:
        login = handle
        name = handle
        avatar = ""
        merged = 0
        reviews = 0

    total = merged + reviews
    if total >= 100:
        title = "Magpie powerhouse"
    elif total >= 25:
        title = "Magpie community builder"
    elif total > 0:
        title = "Magpie contributor"
    else:
        title = "Ready for a year of Magpie"
    return json.dumps({
        "login": login,
        "name": name,
        "avatar": avatar,
        "htmlUrl": f"https://github.com/{login}",
        "year": year,
        "merged": merged,
        "reviews": reviews,
        "title": title,
    })
`,F=null;async function I(){return F||=(async()=>{await new Promise((e,t)=>{if(window.loadPyodide){e();return}let n=document.createElement(`script`);n.src=N,n.async=!0,n.onload=()=>e(),n.onerror=()=>t(Error(`Could not load Python (Pyodide) runtime.`)),document.head.appendChild(n)});let e=await(0,window.loadPyodide)({indexURL:M});return await e.runPythonAsync(P),e})()}function L(e,t){if(!e)return;if(matchMedia(`(prefers-reduced-motion: reduce)`).matches||t===0){e.textContent=String(t);return}let n=performance.now(),r=i=>{let a=Math.min(1,(i-n)/600),o=1-(1-a)**3;e.textContent=String(Math.round(o*t)),a<1&&requestAnimationFrame(r)};requestAnimationFrame(r)}e?.addEventListener(`submit`,async t=>{if(t.preventDefault(),!p||!m||!r)return;let n=new FormData(e).get(`handle`)?.toString().trim()??``;if(!n){p.textContent=`Enter a valid GitHub handle.`;return}let w=r.textContent??`Unwrap my year`;r.disabled=!0,r.textContent=`Unwrapping…`,p.textContent=``,i&&(i.hidden=!1),m.hidden=!0;try{let e=await(await I()).globals.get(`unwrap_year`)(n),t=JSON.parse(e),{merged:r,reviews:i,title:w}=t;O={login:t.login,name:t.name,avatar:t.avatar||``,year:t.year,merged:r,reviews:i,title:w},h&&g&&(t.avatar?(h.src=t.avatar,h.alt=`${t.name} GitHub avatar`,h.hidden=!1,g.hidden=!0):(h.hidden=!0,g.textContent=k(t.name,t.login),g.hidden=!1)),_&&(_.textContent=t.name),v&&(v.textContent=`@${t.login}`),y&&(y.textContent=String(t.year));let T=r+i>0;L(b,r),L(x,i),a&&(a.textContent=T?`Your year in open source`:`Apache Magpie community`),S&&(S.textContent=T?w:`Magpie is sad, Contribute now`),o&&(o.hidden=!T),s&&(s.hidden=T),c&&(c.hidden=!T),l&&(l.hidden=!T),u&&(u.hidden=!T),f&&(f.hidden=T),C&&(C.href=t.htmlUrl),d&&(d.href=t.htmlUrl);let A=`${window.location.origin}/wrapped`,j=`My ${t.year} Apache Magpie Wrapped: ${r} PRs merged and ${i} PRs reviewed across apache/magpie and apache/magpie-site!`;E&&(E.href=`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(A)}`),D&&(D.href=`https://x.com/intent/tweet?text=${encodeURIComponent(j)}&url=${encodeURIComponent(A)}`),p.textContent=`Counts include public activity in apache/magpie and apache/magpie-site from ${t.year}-01-01 through today.`,m.hidden=!1,m.scrollIntoView({behavior:`smooth`,block:`start`})}catch(e){let t=e instanceof Error?e.message:`Could not load Magpie Wrapped stats.`,n=`Could not load Magpie Wrapped stats right now. Please try again later.`;for(let e of[`ValueError:`,`RuntimeError:`])if(t.includes(e)){n=t.split(e).pop()?.trim().split(`
`)[0]||n;break}p.textContent=n}finally{i&&(i.hidden=!0),r.disabled=!1,r.textContent=w}});