import { useEffect, useState } from "react";
import { Check, Copy, ChevronDown } from "lucide-react";
import { withBase } from "@/ui/lib/utils";

// The agents' own marks, as the home page shows them.
const AGENT_LOGOS: Record<string, string> = { claude: "claude.png", codex: "openai.png", antigravity: "antigravity.ico", cursor: "cursor.svg", copilot: "copilot.svg" };

export type InstallOption = { id: string; name: string; where: string; commands: string; detail: string; guide: string; verify: string };
function CopyText({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState("");
  return <button type="button" className="button button-secondary button-small copy-command" aria-label={label} onClick={async () => {
    try { await navigator.clipboard.writeText(text); setStatus("Copied"); }
    catch { setStatus("Select and copy the text below"); }
    setTimeout(() => setStatus(""), 2500);
  }}>{status === "Copied" ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}<span aria-live="polite">{status || "Copy"}</span></button>;
}
function CopyBlock({ text, label, code = false }: { text: string; label: string; code?: boolean }) {
  return <div className={`surface-card copy-block ${code ? "install-code" : "start-request"}`}>
    {code ? <pre tabIndex={0} aria-label="Installation commands"><code>{text}</code></pre> : <p>{text}</p>}
    <CopyText key={text} text={text} label={label} />
  </div>;
}
export default function StartGuide({ agents }: { agents: InstallOption[] }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [selected, setSelected] = useState(agents[0].id);
  const agent = agents.find(item => item.id === selected)!;
  const setupPrompt = "Set up Magpie for my own work on this project, including secure isolation and privacy settings. Show me the proposed changes before installing anything.";
  const reviewPrompt = "Install Magpie’s PR review workflows and help me review a pull request. Ask me for the PR, then prepare findings for my approval.";
  const repositoryPrompt = "Prepare this repository for agentic contributions. Score it first, then propose each change for my approval.";
  return <div className="start-guide">
    <div className="agent-choice"><label htmlFor="start-agent">Which agent do you use?</label><div className="agent-select">{AGENT_LOGOS[agent.id] && <img className="agent-select-logo" src={withBase(`/vendor-logos/${AGENT_LOGOS[agent.id]}`)} alt="" width="28" height="28" />}<div className="agent-select-field"><select className="field-control" disabled={!ready} id="start-agent" value={selected} onChange={event => setSelected(event.target.value)}>{agents.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select><ChevronDown className="agent-select-chevron" size={18} aria-hidden="true" /></div></div><a className="text-link" href={withBase('/docs/setup/marketplace-install')} target="_blank" rel="noreferrer">Another agent</a></div>
    <section id="install" className="start-step" aria-labelledby="install-title">
      <h2 id="install-title">Install Magpie in {agent.name}</h2>
      <p>{agent.where}</p>
      <CopyBlock text={agent.commands} label="Copy installation commands" code />
      <p>{agent.detail}</p>
      <p className="install-verify">{agent.verify} <a href={withBase(agent.guide)} target="_blank" rel="noreferrer">Installation details</a></p>
    </section>
    <section id="prepare" className="start-step" aria-labelledby="prepare-title">
      <h2 id="prepare-title">Let Magpie prepare your workspace</h2>
      <p>Open your project in the agent and send this request. Magpie checks what is missing and proposes the setup for you to review.</p>
      <CopyBlock text={setupPrompt} label="Copy workspace setup request" />
      <p>You approve the configuration and installation changes. <a href={withBase('/docs/setup/secure-agent-setup')} target="_blank" rel="noreferrer">See how isolation works</a>. Use sandbox auto-allow for fewer prompts. Never <code>--dangerously-skip-permissions</code>: it waves through everything your rules do not name, and Magpie reads text from strangers. <a href={withBase('/docs/quick-start/security#choosing-how-much-it-asks')} target="_blank" rel="noreferrer">Choose how much it asks</a>.</p>
    </section>
    <section id="try" className="start-step" aria-labelledby="try-title">
      <h2 id="try-title">Try it on a pull request</h2>
      <CopyBlock text={reviewPrompt} label="Copy first workflow request" />
      <p>Magpie prepares a review with evidence. You decide which findings to use and what to publish.</p>
      <a className="text-link" href={withBase('/docs/quick-start/families')} target="_blank" rel="noreferrer">Choose a different workflow</a>
    </section>
    <section id="repository" className="start-step" aria-labelledby="repository-title">
      <h2 id="repository-title">Prepare your repository for agentic contributions</h2>
      <p>Installing is all one person needs. Two further steps are for a repository’s maintainers, and they are independent of each other: adopting Magpie commits a recommended floor of plugins that everyone who clones the repository picks up, and preparing the repository leaves it ready for contributors who work with an agent, whichever agent they use and whether or not they use Magpie.</p>
      <CopyBlock text={repositoryPrompt} label="Copy repository preparation request" />
      <p>The <code>/magpie-utilities:prepare-for-agents</code> skill scores what is there, then proposes each change for you to confirm: a root <code>AGENTS.md</code> that every agent’s instruction file points at, the project’s own skills brought under budget and deduplicated, the right Magpie families, harness settings and local hooks, and contributor docs that say how AI-assisted work is disclosed, reviewed and attributed in commits.</p>
      <p>It works whether or not the repository has adopted Magpie; adoption is one change it can propose, and it still needs your explicit yes. Run it again later to re-check and improve a repository it already prepared.</p>
    </section>
    <div className="start-reference"><a href={withBase('/docs/quick-start')} target="_blank" rel="noreferrer">Read the full setup guide</a><a href={withBase('/docs/setup/team-adoption')} target="_blank" rel="noreferrer">Adopt Magpie as a team</a></div>
  </div>;
}
