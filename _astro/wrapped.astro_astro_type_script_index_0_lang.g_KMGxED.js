var e=document.querySelector(`#wrapped-form`),t=document.querySelector(`#wrapped-submit`),n=document.querySelector(`#wrapped-loading`),r=document.querySelector(`#wrapped-kicker`),i=document.querySelector(`#wrapped-bird-happy`),a=document.querySelector(`#wrapped-bird-sad`),o=document.querySelector(`#wrapped-stats`),s=document.querySelector(`#wrapped-footer`),c=document.querySelector(`#wrapped-actions`),l=document.querySelector(`#wrapped-github-empty`),u=document.querySelector(`#wrapped-contribute`),d=document.querySelector(`#wrapped-status`),f=document.querySelector(`#wrapped-result`),p=document.querySelector(`#wrapped-avatar`),m=document.querySelector(`#wrapped-avatar-initials`),h=document.querySelector(`#wrapped-name`),g=document.querySelector(`#wrapped-login`),_=document.querySelector(`#wrapped-year`),v=document.querySelector(`#wrapped-merged`),y=document.querySelector(`#wrapped-reviews`),b=document.querySelector(`#wrapped-title`),x=document.querySelector(`#wrapped-github`),S=document.querySelector(`#wrapped-save`),C=document.querySelector(`#wrapped-copy`),w=document.querySelector(`#wrapped-share-linkedin`),T=document.querySelector(`#wrapped-share-x`),E=null;function D(e,t){return e.split(/\s+/).filter(Boolean).slice(0,2).map(e=>e[0]?.toUpperCase()??``).join(``)||t[0]?.toUpperCase()||`M`}async function O(e){let t=getComputedStyle(document.documentElement),n=t.getPropertyValue(`--surface`).trim()||`#ffffff`,r=t.getPropertyValue(`--paper`).trim()||`#f6f8fa`,i=t.getPropertyValue(`--blue`).trim()||`#2563eb`,a=t.getPropertyValue(`--ink`).trim()||`#111827`,o=t.getPropertyValue(`--muted`).trim()||`#6b7280`,s=t.getPropertyValue(`--line`).trim()||`#d1d5db`,c=document.createElement(`canvas`),l=1080,u=1080;c.width=l,c.height=u;let d=c.getContext(`2d`);if(!d)throw Error(`Canvas is not available`);d.fillStyle=r,d.fillRect(0,0,l,u),d.fillStyle=n,d.strokeStyle=s,d.lineWidth=2,d.beginPath(),d.roundRect(72,72,936,936,32),d.fill(),d.stroke(),d.save(),d.beginPath(),d.roundRect(72,72,936,936,32),d.clip(),d.strokeStyle=i,d.globalAlpha=.14,d.lineWidth=2,d.beginPath(),d.arc(940,290,210,0,Math.PI*2),d.stroke(),d.globalAlpha=.06,d.lineWidth=28,d.beginPath(),d.arc(940,290,245,0,Math.PI*2),d.stroke(),d.restore();try{let e=new Image;await new Promise((t,n)=>{e.onload=()=>t(),e.onerror=()=>n(Error(`mark load failed`)),e.src=`/mark.svg`}),d.drawImage(e,128,124,52,52)}catch{}d.fillStyle=a,d.font=`600 18px system-ui, -apple-system, sans-serif`,d.fillText(`Apache`,194,144),d.font=`700 34px system-ui, -apple-system, sans-serif`,d.fillText(`Magpie`,194,176);let f=String(e.year);d.font=`700 22px system-ui, -apple-system, sans-serif`,d.save(),d.fillStyle=i,d.globalAlpha=.14,d.beginPath(),d.roundRect(856,130,96,40,20),d.fill(),d.globalAlpha=.4,d.strokeStyle=i,d.lineWidth=1.5,d.stroke(),d.restore(),d.fillStyle=i,d.textAlign=`center`,d.fillText(f,904,158),d.textAlign=`left`,d.strokeStyle=s,d.lineWidth=1.5,d.beginPath(),d.moveTo(128,204),d.lineTo(952,204),d.stroke();try{let e=new Image;await new Promise((t,n)=>{e.onload=()=>t(),e.onerror=()=>n(Error(`bird load failed`)),e.src=`/brand/magpie-flying.svg`});let t=e.naturalHeight/e.naturalWidth*240||180;d.save(),d.globalAlpha=.92,d.drawImage(e,722,218,240,t),d.restore()}catch{}let p=!1;if(e.avatar)try{let t=new Image;await new Promise((n,r)=>{t.onload=()=>n(),t.onerror=()=>r(Error(`avatar load failed`)),t.src=e.avatar}),d.save(),d.beginPath(),d.arc(184,286,56,0,Math.PI*2),d.clip(),d.drawImage(t,128,230,112,112),d.restore(),p=!0}catch{}if(!p){d.save(),d.fillStyle=i,d.globalAlpha=.18,d.beginPath(),d.arc(184,286,56,0,Math.PI*2),d.fill(),d.restore();let t=D(e.name,e.login);d.fillStyle=a,d.font=`700 40px system-ui, -apple-system, sans-serif`,d.textAlign=`center`,d.textBaseline=`middle`,d.fillText(t,184,288),d.textAlign=`left`,d.textBaseline=`alphabetic`}return d.strokeStyle=i,d.lineWidth=5,d.beginPath(),d.arc(184,286,56,0,Math.PI*2),d.stroke(),d.fillStyle=a,d.font=`700 44px system-ui, -apple-system, sans-serif`,d.fillText(e.name,268,282,684),d.fillStyle=o,d.font=`500 28px system-ui, -apple-system, sans-serif`,d.fillText(`@${e.login}`,268,326,684),d.fillStyle=o,d.font=`500 26px system-ui, -apple-system, sans-serif`,d.fillText(`Your year in open source`,128,438),d.fillStyle=i,d.font=`700 58px system-ui, -apple-system, sans-serif`,d.fillText(e.title,128,512,824),d.strokeStyle=s,d.lineWidth=2,d.beginPath(),d.moveTo(128,585),d.lineTo(952,585),d.moveTo(128,765),d.lineTo(952,765),d.stroke(),[{value:e.merged,label:`PRs merged`},{value:e.reviews,label:`PRs reviewed`}].forEach((e,t)=>{let n=128+t*412;d.fillStyle=a,d.font=`700 68px system-ui, -apple-system, sans-serif`,d.fillText(String(e.value),n,675),d.fillStyle=o,d.font=`500 26px system-ui, -apple-system, sans-serif`,d.fillText(e.label,n,725)}),d.fillStyle=a,d.font=`600 30px system-ui, -apple-system, sans-serif`,d.fillText(`Thanks for helping the community soar.`,128,860),d.fillStyle=o,d.font=`500 24px system-ui, -apple-system, sans-serif`,d.fillText(`magpie.apache.org/wrapped`,128,922),c}S?.addEventListener(`click`,async()=>{if(!E||!d)return;let e=E;try{let t=await O(e),n=document.createElement(`a`);n.download=`magpie-wrapped-${e.login}-${e.year}.png`,n.href=t.toDataURL(`image/png`),document.body.appendChild(n),n.click(),n.remove(),d.textContent=`Saved your Magpie Wrapped card as an image.`}catch{d.textContent=`Could not export the image in this browser. Try taking a screenshot.`}});var k;C?.addEventListener(`click`,async()=>{let e=C.querySelector(`span`);if(E&&e){try{let t=O(E).then(e=>new Promise((t,n)=>{e.toBlob(e=>e?t(e):n(Error(`PNG export failed`)),`image/png`)}));await navigator.clipboard.write([new ClipboardItem({"image/png":t})]),e.textContent=`Copied, now paste it`}catch{e.textContent=`Use Save image instead`}clearTimeout(k),k=setTimeout(()=>{e.textContent=`Copy image to share`},2500)}});var A=`/pyodide/`,j=`${A}pyodide.js`,M=`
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
    response = await pyfetch("/data/wrapped.json")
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
`,N=null;function P(){return new Promise((e,t)=>{if(window.loadPyodide){e();return}let n=document.createElement(`script`);n.src=j,n.async=!0,n.onload=()=>e(),n.onerror=()=>t(Error(`Could not load Python (Pyodide) runtime.`)),document.head.appendChild(n)})}async function F(){return N||=(async()=>{await P();let e=await(0,window.loadPyodide)({indexURL:A});return await e.runPythonAsync(M),e})()}function I(e,t){if(!e)return;if(matchMedia(`(prefers-reduced-motion: reduce)`).matches||t===0){e.textContent=String(t);return}let n=performance.now(),r=i=>{let a=Math.min(1,(i-n)/600),o=1-(1-a)**3;e.textContent=String(Math.round(o*t)),a<1&&requestAnimationFrame(r)};requestAnimationFrame(r)}e?.addEventListener(`submit`,async S=>{if(S.preventDefault(),!d||!f||!t)return;let C=new FormData(e).get(`handle`)?.toString().trim()??``;if(!C){d.textContent=`Enter a valid GitHub handle.`;return}let O=t.textContent??`Unwrap my year`;t.disabled=!0,t.textContent=`Unwrapping…`,d.textContent=``,n&&(n.hidden=!1),f.hidden=!0;try{let e=await(await F()).globals.get(`unwrap_year`)(C),t=JSON.parse(e),{merged:n,reviews:S,title:O}=t;E={login:t.login,name:t.name,avatar:t.avatar||``,year:t.year,merged:n,reviews:S,title:O},p&&m&&(t.avatar?(p.src=t.avatar,p.alt=`${t.name} GitHub avatar`,p.hidden=!1,m.hidden=!0):(p.hidden=!0,m.textContent=D(t.name,t.login),m.hidden=!1)),h&&(h.textContent=t.name),g&&(g.textContent=`@${t.login}`),_&&(_.textContent=String(t.year));let k=n+S>0;I(v,n),I(y,S),r&&(r.textContent=k?`Your year in open source`:`Apache Magpie community`),b&&(b.textContent=k?O:`Magpie is sad, Contribute now`),i&&(i.hidden=!k),a&&(a.hidden=k),o&&(o.hidden=!k),s&&(s.hidden=!k),c&&(c.hidden=!k),u&&(u.hidden=k),x&&(x.href=t.htmlUrl),l&&(l.href=t.htmlUrl);let A=`${window.location.origin}/wrapped`,j=`My ${t.year} Apache Magpie Wrapped: ${n} PRs merged and ${S} PRs reviewed across apache/magpie and apache/magpie-site!`;w&&(w.href=`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(A)}`),T&&(T.href=`https://x.com/intent/tweet?text=${encodeURIComponent(j)}&url=${encodeURIComponent(A)}`),d.textContent=`Counts include public activity in apache/magpie and apache/magpie-site from ${t.year}-01-01 through today.`,f.hidden=!1,f.scrollIntoView({behavior:`smooth`,block:`start`})}catch(e){let t=e instanceof Error?e.message:`Could not load Magpie Wrapped stats.`,n=`Could not load Magpie Wrapped stats right now. Please try again later.`;for(let e of[`ValueError:`,`RuntimeError:`])if(t.includes(e)){n=t.split(e).pop()?.trim().split(`
`)[0]||n;break}d.textContent=n}finally{n&&(n.hidden=!0),t.disabled=!1,t.textContent=O}});