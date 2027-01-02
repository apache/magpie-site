import{t as e}from"./react.D-UTsEVe.js";import{t}from"./createLucideIcon.DNgKFDqA.js";/* empty css                               */import{t as n}from"./jsx-runtime.DnhVv19e.js";var r={name:`rotate-ccw`,size:24,node:[[`path`,{d:`M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8`,key:`1357e3`}],[`path`,{d:`M3 3v5h5`,key:`1xhq8a`}]]};r.node;var i=t(r),a=e(),o=n(),s=[{title:`1/4 · Private intake`,proposal:`A reporter says a private export can be opened by another account.
Prepare an acknowledgement and keep the report in the private security workspace.`,details:`Record the report, the reporter’s contact details, and the affected component privately. Ask for version and reproduction details. Do not copy the report to a public issue.`,approved:`Acknowledgement draft approved in this simulation. Nothing sent. Continue with triage.`},{title:`2/4 · Triage`,proposal:`The fictional report includes a reproduction showing a missing ownership check.
Propose checking supported versions and recording the impact before deciding severity.`,details:`Evidence in this example: account B can read an export owned by account A. Affected versions and severity are still unconfirmed. The security team reviews those conclusions.`,approved:`Triage plan approved in this simulation. No checks were run. Continue with remediation.`},{title:`3/4 · Remediation`,proposal:`Propose checking export ownership before returning data.
Add regression checks for the owner, another account, and an anonymous request.`,details:`Prepare the fix privately. Run regression tests and verify supported versions before accepting it. This demo does not execute tests or claim that the fix is verified.`,approved:`Remediation plan approved in this simulation. No code changed. Continue with disclosure planning.`},{title:`4/4 · Coordinated disclosure`,proposal:`Prepare an advisory draft with impact, affected versions, and the fix.
Leave unverified fields pending. Coordinate the release, reporter notification, and any CVE steps with the security team.`,details:`Publication remains a separate maintainer decision after the fix and affected versions are verified. Approving here only records review of a fictional disclosure plan.`,approved:`Disclosure plan approved in this simulation. No advisory published, reporter contacted, or CVE requested. Security walkthrough complete.`}];function c(){return o.jsxs(`div`,{className:`t-codex-startup`,children:[o.jsxs(`strong`,{children:[o.jsx(`span`,{children:`>_`}),` OpenAI Codex `,o.jsx(`small`,{children:`(demo)`})]}),o.jsxs(`div`,{children:[o.jsx(`span`,{children:`model:`}),` gpt-5 `,o.jsx(`small`,{children:`/model to change`})]}),o.jsxs(`div`,{children:[o.jsx(`span`,{children:`directory:`}),` ~/example-project`]})]})}var l={kind:`muted`,text:`Magpie interactive demo
Fictional repository · simulated actions · no account required
Choose a task below or type help. No shell commands are executed.`},u={prs:`#142  Fix empty search results       → needs-review
      Adds an empty-state guard. Regression test included.
#145  Add export documentation      → ready-for-review
      Documentation only. No runtime changes.
#148  Upgrade runtime dependency    → needs-testing
      Compatibility evidence is missing. Ask the author for tests.`,issues:`#81   Export fails with an empty list → needs-reproduction
      Missing version and reproduction steps.
#84   Empty export crashes            → possible-duplicate
      Similar symptom to #81; maintainer confirmation needed.
#89   Improve keyboard focus          → enhancement
      Clear accessibility request with a focused scope.`},d=`Illustrative diff for PR #142

--- a/search.ts
+++ b/search.ts
@@
- return results[0].title;
+ return results.length ? results[0].title : "No results";

--- a/search.test.ts
+++ b/search.test.ts
@@
+ expect(firstTitle([])).toBe("No results");

Review note: confirm the empty-state text matches the product conventions.
No tests were executed in this simulation.`;function f(){let[e,t]=a.useState([l]),[n,r]=a.useState(`prs`),[f,p]=a.useState(0),[m,h]=a.useState(!1),[g,_]=a.useState(``),[v,y]=a.useState(!1),b=a.useRef(null),x=a.useRef(null),S=a.useRef(null);a.useEffect(()=>()=>{b.current&&clearTimeout(b.current)},[]),a.useEffect(()=>{x.current&&(x.current.scrollTop=x.current.scrollHeight)},[e]),a.useEffect(()=>{new URLSearchParams(window.location.search).get(`scenario`)===`security`&&w(`security`)},[]);function C(e,n){t(t=>[...t,{kind:e,text:n}])}function w(e){let t=e.trim();if(!t||v)return;_(``),C(`prompt`,`> ${t}`);let i=t.toLowerCase();if([`help`,`ajuda`,`?`].includes(i))C(`muted`,`Try: security · next · triage PRs · triage issues · details · diff · approve · reject · restart
You can also ask: “Review the open pull requests”.
This guided demo supports these tasks; it is not connected to an LLM.`);else if([`restart`,`reset`,`clear`,`reiniciar`].includes(i))T();else if(/security|vulnerability|private report/.test(i))r(`security`),p(0),h(!0),C(`result`,`${s[0].title}
${s[0].proposal}`),C(`gate`,`Review this proposal: details · approve · reject. Approval here only advances the simulation.`);else if(i===`next`){if(n!==`security`){C(`muted`,`Start the security walkthrough to follow its steps.`);return}if(m){C(`gate`,`Review and approve this proposal before continuing. Reject keeps it as a draft on this step.`);return}if(f===s.length-1){C(`muted`,`Walkthrough complete. Type security to start again, or choose another task.`);return}let e=f+1;p(e),h(!0),C(`result`,`${s[e].title}
${s[e].proposal}`),C(`gate`,`Review this proposal: details · approve · reject.`)}else if([`y`,`yes`,`approve`,`aprovar`].includes(i)){if(!m){C(`muted`,`There is no proposal waiting for approval. Start a triage first.`);return}if(n===`security`){C(`result`,s[f].approved),h(!1);return}C(`result`,n===`prs`?`Simulated approval recorded.
#142 → needs-review
#145 → ready-for-review
#148 → needs-testing

Audit: 3 proposed labels approved by you. No merge or external write occurred.`:`Simulated approval recorded.
#81 → needs-reproduction
#84 → possible-duplicate (left open)
#89 → enhancement

Audit: labels approved by you. No issues were closed or changed externally.`),h(!1)}else if([`n`,`no`,`reject`,`recusar`].includes(i)){if(!m){C(`muted`,`There is no pending proposal. Start a triage first.`);return}if(n===`security`){C(`muted`,`Proposal kept as a draft. The walkthrough stays on this step. Inspect details, approve when ready, or restart.`);return}C(`muted`,`Proposal kept as a draft. No labels applied.
You can inspect details, view the diff, or start another task.`),h(!1)}else if(/^(diff|patch|show diff|ver diff)$/.test(i)){if(n===`security`){C(`result`,`No code patch is included in this walkthrough. At remediation, Magpie proposes an ownership check and regression tests for private review.`);return}C(`result`,n===`prs`?d:`Issue triage has not produced a patch. Reproduce #81 first.
Switch to PR triage to inspect the sample diff for #142.`)}else if(/^(details|detail|why|explain|detalhes)$/.test(i)){if(n===`security`){C(`result`,s[f].details);return}C(`result`,n===`prs`?`Why #148 needs testing:
The runtime version changed, but the PR includes no compatibility tests.
Suggested next step: ask the author to run the supported runtime matrix.

Draft comment: “Could you include the compatibility results for the supported runtimes?”
This comment has not been posted.`:`Why #84 is only a possible duplicate:
Both reports mention empty exports, but neither supplies a full reproduction.
Ask for the version, sample input, and expected result before closing either issue.`)}else if(/triage|review|pull request|\bprs?\b|issues|backlog|revis|fila/.test(i)){let e=/issue|backlog/.test(i)?`issues`:`prs`;r(e),h(!1),y(!0),C(`muted`,`Reading the fictional project context and 3 ${e===`prs`?`pull requests`:`issues`}…`),b.current=setTimeout(()=>{C(`result`,u[e]),C(`gate`,`Apply these proposed labels? Type approve or reject.
Use details to inspect the reasoning before deciding.`),h(!0),y(!1),b.current=null},850)}else C(`muted`,`That request is outside this guided demo. Try “security”, “triage PRs”, “triage issues”, or “help”. No command was executed.`)}function T(){b.current&&clearTimeout(b.current),b.current=null,t([l]),h(!1),y(!1),_(``),r(`prs`),p(0),S.current?.focus()}return o.jsx(`div`,{className:`t-demo-page`,children:o.jsxs(`main`,{id:`main-content`,tabIndex:-1,className:`t-demo-main container`,children:[o.jsxs(`div`,{className:`t-demo-intro`,children:[o.jsxs(`div`,{children:[o.jsx(`span`,{children:`YOUR AGENT. YOUR CALL.`}),o.jsxs(`h1`,{children:[`Give it a task`,o.jsx(`br`,{}),`Keep the final say`]})]}),o.jsx(`p`,{children:`Explore a simulated maintainer session. Read the findings, inspect a diff, and choose what happens next.`})]}),o.jsxs(`div`,{className:`t-window t-interactive`,children:[o.jsxs(`div`,{className:`t-bar`,children:[o.jsx(`span`,{children:`magpie / example-project`}),o.jsx(`span`,{children:`SIMULATION`}),o.jsxs(`button`,{className:`button button-quiet button-small`,onClick:T,"aria-label":`Restart demo`,children:[o.jsx(i,{size:16,"aria-hidden":`true`}),`Restart`]})]}),o.jsxs(`div`,{className:`t-transcript`,ref:x,role:`log`,"aria-label":`Demo terminal output`,"aria-live":`polite`,"aria-relevant":`additions`,tabIndex:0,children:[o.jsx(c,{}),e.map((e,t)=>o.jsx(`pre`,{className:`t-${e.kind}`,children:e.text},t))]}),o.jsx(`div`,{className:`t-suggestions`,"aria-label":`Suggested demo commands`,children:(n===`security`&&m?[`details`,`approve`,`reject`]:m?[`details`,`diff`,`approve`,`reject`]:n===`security`&&f<s.length-1?[`next`,`details`,`triage PRs`,`triage issues`]:[`security`,`triage PRs`,`triage issues`,`help`]).map(e=>o.jsx(`button`,{className:`button button-secondary button-small`,disabled:v,onClick:()=>w(e),children:e},e))}),o.jsxs(`form`,{className:`t-prompt-form`,onSubmit:e=>{e.preventDefault(),w(g)},children:[o.jsx(`label`,{htmlFor:`terminal-input`,children:`›`}),o.jsx(`input`,{ref:S,id:`terminal-input`,"aria-label":`Command or request`,value:g,onChange:e=>_(e.target.value),onKeyDown:e=>{e.key===`Enter`&&!e.nativeEvent.isComposing&&(e.preventDefault(),w(e.currentTarget.value))},placeholder:v?`Preparing a proposal…`:`Ask Magpie, or type help`,autoComplete:`off`,spellCheck:!1,disabled:v,maxLength:500}),o.jsx(`button`,{className:`button button-small`,disabled:v||!g.trim(),type:`submit`,children:`Run`})]})]}),o.jsx(`p`,{className:`t-demo-disclaimer`,children:`Fictional data and simulated actions. Nothing connects to your terminal, repository, or agent account.`})]})})}export{f as default};