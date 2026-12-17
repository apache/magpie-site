import SectionHeading from "./SectionHeading";
import { useEffect, useEffectEvent, useRef, type RefObject } from "react";
import MagpieCard from "./MagpieCard";
import WorkflowCard from "./WorkflowCard";
import WorkflowStages from "./WorkflowStages";
import SequenceNavigation from "./SequenceNavigation";
import SequenceSlides from "./SequenceSlides";
import PuzzleFlow from "./PuzzleFlow";
import MobileWorkflows from "./MobileWorkflows";
import { useWorkflowSequence } from "./useWorkflowSequence";
import { taskBySlug, taskHref } from "../../data/repository-tasks";
import { withBase } from "@/ui/lib/utils";
import { ArrowRight, Boxes, FileText, Hourglass, ListOrdered, LockOpen, Minus, ShieldCheck, Sparkles, Bug, ClipboardCheck, Compass, FileCheck2, GitPullRequest, Inbox, MessageSquareText, Package, PackageCheck, SlidersHorizontal, UserRound, Wrench } from "lucide-react";

// The repository health tasks open their task pages in the docs' Repository
// health section.
const HARDENING_DOCS = taskHref(taskBySlug("harden-your-repository"));
const AGENTS_DOCS = taskHref(taskBySlug("optimize-for-agents"));
const CI_DOCS = taskHref(taskBySlug("cut-ci-time"));

const lifecycle = [
  { label: "Triage", inputIcon: Inbox, outputIcon: ClipboardCheck, input: "New reports keep arriving", frustration: "I can’t get ahead of this queue!", inputs: ["A user reports a failure.", "Another report looks familiar.", "Some details are missing."], work: ["Checks for duplicates", "Reproduces and classifies reports", "Drafts the next response"], outcome: "You know what to investigate", relief: "I know where to start!", outputs: ["The issue has steps to reproduce it.", "Missing information is requested in a draft.", "Related reports are linked."], links: [{label: "Triage issues", href: withBase("/docs/issue-management/readme#triage-issues")}] },
  { label: "Develop", inputIcon: Bug, outputIcon: FileCheck2, input: "A bug needs a fix", frustration: "Please don’t let this break again!", inputs: ["A user found a failing case.", "You need to prevent it happening again."], work: ["Reproduces the failure", "Writes a patch and regression test", "Runs checks and reviews the diff"], outcome: "You can review the proposed fix", relief: "I can see why this fix should work.", outputs: ["The patch addresses the failure.", "A test covers the regression.", "Check results accompany the change."], links: [{label: "Reproduce and fix an issue", href: withBase("/docs/issue-management/readme#reproduce-and-fix-an-issue")}] },
  { label: "Pull request review", inputIcon: GitPullRequest, outputIcon: MessageSquareText, input: "Contributors keep sending changes", frustration: "How will I ever catch up on reviews?", inputs: ["Someone fixes a bug.", "Another contributor adds a feature.", "More pull requests need a review.", "Your own pull requests stall on red CI."], work: ["Triages the review queue", "Reviews the code and drafts feedback", "Gets your own PRs to merge"], outcome: "You know where you’re needed", relief: "I know which changes need my attention.", outputs: ["Review findings are ready to approve.", "Requested changes are explained.", "Your own PRs are rebased and green."], links: [{label: "Review a pull request", href: withBase("/docs/pr-management/readme#review-a-pull-request")}] },
  { label: "Releases", inputIcon: Package, outputIcon: PackageCheck, input: "A release is coming", frustration: "How am I supposed to remember all this?", inputs: ["A candidate needs verification.", "The vote and announcement need preparing."], work: ["Verifies the release candidate", "Prepares the vote and tally", "Drafts the announcement"], outcome: "You can make the release decision", relief: "I can see what’s ready!", outputs: ["Verification results are collected.", "The vote is prepared for review.", "The announcement is ready to approve."], links: [{label: "Prepare an ASF release", href: withBase("/docs/release-management/readme")}] },
  { label: "Repository health", inputIcon: Boxes, outputIcon: Wrench, input: "The repository keeps changing", frustration: "Wasn’t this green yesterday?", inputs: ["Dependencies need updating.", "A workflow starts failing.", "CI runs take longer every week.", "A fork’s pull request can reach your secrets."], work: ["Audits dependencies and licences", "Checks workflows and CI cost", "Checks repository hardening"], outcome: "You can prioritise the next fix", relief: "I know what to tackle next!", outputs: ["Dependency risks are explained.", "Workflow and hardening gaps have findings.", "Suggested fixes are ready to assess."], links: [{label: "Audit and fix repository problems", href: withBase("/docs/repo-health/readme")}, {label: "Harden your repository", href: withBase(HARDENING_DOCS)}] },
  { label: "Grow", inputIcon: UserRound, outputIcon: Compass, input: "Someone wants to contribute", frustration: "Getting started shouldn’t be this hard!", inputs: ["They need a suitable first issue.", "They want to understand the code.", "They don’t know how changes land here."], work: ["Finds a suitable first issue", "Explains the code and how to test it", "Picks past PRs worth studying"], outcome: "They know how to get started", relief: "The first step feels doable.", outputs: ["The first task matches their experience.", "The code and its tests are explained.", "Annotated PRs show how changes land."], links: [{label: "Mentoring", href: withBase("/docs/mentoring/readme")}, {label: "Committer readiness and onboarding", href: withBase("/docs/contributor-growth/readme")}] },
];

function LifecycleExample({index, active, introduced}: {index:number; active:boolean; introduced:RefObject<boolean>}) {
  const phase = lifecycle[index];
  return <div className="lifecycle-detail">
      <PuzzleFlow className="lifecycle-flow" active={active} introduced={introduced}>
        <WorkflowCard className="lifecycle-incoming" title={phase.input} icon={<phase.inputIcon />} tone="manual" emphasis={phase.frustration} work={phase.inputs} checklistIcon={Minus} />
        <MagpieCard className="lifecycle-work" work={phase.work} emphasis="I’ve got a workflow for this." />
        <WorkflowCard className="lifecycle-ready" title={phase.outcome} icon={<phase.outputIcon />} tone="result" work={phase.outputs} emphasis={phase.relief} />
      </PuzzleFlow>
    </div>;
}

export function SoftwareLifecycle() {
  const puzzleIntroduced = useRef(false);
  const {active, contentRef, select} = useWorkflowSequence(lifecycle.length);
  return <div className="workflow-sequence software-lifecycle">
    <div className="software-workbench">
      <div className="lifecycle-heading"><SectionHeading id="choose-work-title" target="how-it-works" level="h2">Skills for the work you do every day</SectionHeading><p>Dozens of skills for bugs, reviews, releases and more. Pick the ones you need.</p></div>
      <div className="workflow-sequence-content" ref={contentRef}>
        <WorkflowStages phases={lifecycle} active={active} label="Software lifecycle phases" tabPrefix="lifecycle-tab-" panelPrefix="lifecycle-detail-" select={select} />
        <SequenceNavigation previousLabel="Previous workflow" nextLabel={active < lifecycle.length - 1 ? `Next workflow: ${lifecycle[active + 1].label}` : "Next workflow"} onPrevious={() => select(active - 1)} onNext={() => select(active + 1)} previousDisabled={active === 0} nextDisabled={active === lifecycle.length - 1} content={
        <SequenceSlides className="software-scenes" active={active}>{lifecycle.map((phase,index) => <section className="lifecycle-scene" key={phase.label} id={`lifecycle-detail-${index}`} role="tabpanel" aria-labelledby={`lifecycle-tab-${index}`} aria-hidden={active !== index} inert={active !== index} tabIndex={0}>
          <LifecycleExample index={index} active={active === index} introduced={puzzleIntroduced} />
        </section>)}</SequenceSlides>
        }>
          {lifecycle[active].links.map(link => <a key={link.href} className="button button-soft" href={link.href} target="_blank" rel="noreferrer"><span>{link.label}</span><ArrowRight className="cta-arrow" aria-hidden="true" /></a>)}
        </SequenceNavigation>
      </div>
      <MobileWorkflows name="lifecycle-mobile" items={lifecycle.map(phase => ({label:phase.label, prompt:phase.input, context:phase.inputs.join(" "), work:phase.work, outcome:phase.outcome, outputs:phase.outputs, links:phase.links}))} />
    </div>
  </div>;
}

export function ProjectRules() {
  return <><PuzzleFlow className="card-flow">
    <MagpieCard work={["Checks the changes and CI results", "Reviews the code for problems", "Drafts actionable feedback"]} emphasis="I don’t have to start from scratch!" />
    <WorkflowCard title="Your team’s rules" icon={<SlidersHorizontal />} emphasis="I don’t have to repeat myself.">
      <blockquote className="example-quote">Use our review checklist. Ask the owning team for a review. Include a changelog entry.</blockquote>
    </WorkflowCard>
  </PuzzleFlow>
  <div className="section-followup"><a className="button button-soft" href={withBase("/docs/setup/agentic-overrides")} target="_blank" rel="noreferrer"><span>See how project rules work</span><ArrowRight className="cta-arrow" aria-hidden="true" /></a></div></>;
}

// Repository health: three tasks for the repository itself, one slide each.
// Each task keeps its homepage anchor (#repo-hardening, …) on its heading,
// which stays in place while the slides move, so a link jumps to the section
// and then shows that task.
const repositoryHealth = [
  { id: "repo-hardening", label: "Harden the repository", title: "Harden the repository, not just the agent",
    intro: "Control who can push and release, and keep your secrets and cloud accounts out of reach of untrusted pull requests.",
    input: {title: "One weak setting from a breach", icon: LockOpen, emphasis: "Who just pushed a release in our name?!", points: ["Anyone with write access can tag a release.", "A leaked token still works months later.", "A stranger’s pull request can read your secrets."]},
    work: ["Finds who can push, merge and release", "Checks where secrets and cloud access live", "Drafts the file fixes for the gaps"],
    outcome: {title: "Every gap has a next step", icon: ShieldCheck, emphasis: "I know what still leaves us exposed.", outputs: ["The measures that apply are listed.", "Each gap goes to someone who can fix it.", "You approve the pull request before any push."]},
    link: {label: "Harden your repository", href: withBase(HARDENING_DOCS)} },
  { id: "optimize-for-agents", label: "Optimize for agents", title: "Optimize for agents",
    intro: "Tell agents once how your project works, and every contributor’s agent follows your rules on fewer tokens.",
    input: {title: "Agents don’t listen to you", icon: FileText, emphasis: "I told it not to do that!", points: ["Your rules are scattered across many files.", "Each agent reads a different one.", "Long instructions burn tokens every session."]},
    work: ["Writes your guidance into the appropriate AGENTS.md", "Points every agent’s own file at it", "Cuts token use, keeping every rule"],
    outcome: {title: "Ready for agentic contributions", icon: Sparkles, emphasis: "Any agent can pick this up.", outputs: ["Every agent follows your guidance.", "Each session spends fewer tokens.", "Contributors know how to disclose AI help."]},
    link: {label: "Optimize your repository", href: withBase(AGENTS_DOCS)} },
  { id: "cut-ci-time", label: "Cut your CI time", title: "Cut your CI time",
    intro: "Stop pull requests queuing for runners: find the CI work that costs time without adding coverage.",
    input: {title: "Every pull request waits", icon: Hourglass, emphasis: "Why is CI still running?!", points: ["Failing setup steps burn retries.", "The same checks run twice after a merge.", "Nobody knows which jobs are worth their cost."]},
    work: ["Reviews a week of workflow runs", "Finds broken and duplicate jobs", "Estimates what each change saves"],
    outcome: {title: "A plan to cut CI time", icon: ListOrdered, emphasis: "I know which jobs to cut first.", outputs: ["Broken jobs come first.", "Each finding points to its workflow line.", "You review one pull request at a time."]},
    link: {label: "Cut your CI time", href: withBase(CI_DOCS)} },
];

export function RepositoryHealth() {
  const puzzleIntroduced = useRef(false);
  const {active, contentRef, select} = useWorkflowSequence(repositoryHealth.length);
  // Follow the task anchors: on arrival with one in the URL, and when a link
  // on the page changes it.
  const follow = useEffectEvent(() => {
    const index = repositoryHealth.findIndex(task => `#${task.id}` === location.hash);
    if (index >= 0) select(index);
  });
  useEffect(() => {
    follow();
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, []);
  return <div className="workflow-sequence repository-health-sequence">
    <div className="repository-health-workbench">
      <div className="lifecycle-heading"><SectionHeading id="repository-health-title" target="repository-health" level="h2">Repository health</SectionHeading><p>Keep the repository itself secure, ready for agents and quick to test.</p></div>
      <div className="workflow-sequence-content" ref={contentRef}>
        <WorkflowStages phases={repositoryHealth} active={active} label="Repository health tasks" tabPrefix="health-tab-" panelPrefix="health-task-" select={select} />
        <div className="health-prompts">{repositoryHealth.map((task, index) => <div id={task.id} key={task.id} aria-hidden={active !== index}>
          <SectionHeading id={`${task.id}-title`} target={task.id} level="h3" className="sequence-prompt">{task.title}</SectionHeading>
        </div>)}</div>
        <SequenceNavigation previousLabel="Previous task" nextLabel={active < repositoryHealth.length - 1 ? `Next task: ${repositoryHealth[active + 1].label}` : "Next task"} onPrevious={() => select(active - 1)} onNext={() => select(active + 1)} previousDisabled={active === 0} nextDisabled={active === repositoryHealth.length - 1} content={
        <SequenceSlides className="health-scenes" active={active}>{repositoryHealth.map((task, index) => <section className="lifecycle-scene" key={task.id} id={`health-task-${index}`} role="tabpanel" aria-labelledby={`health-tab-${index} ${task.id}-title`} aria-hidden={active !== index} inert={active !== index} tabIndex={0}>
          <div className="lifecycle-detail"><PuzzleFlow className="lifecycle-flow" active={active === index} introduced={puzzleIntroduced}>
            <WorkflowCard title={task.input.title} icon={<task.input.icon />} tone="manual" emphasis={task.input.emphasis} work={task.input.points} checklistIcon={Minus} />
            <MagpieCard work={task.work} emphasis="I’ve got a workflow for this." />
            <WorkflowCard title={task.outcome.title} icon={<task.outcome.icon />} tone="result" work={task.outcome.outputs} emphasis={task.outcome.emphasis} />
          </PuzzleFlow></div>
        </section>)}</SequenceSlides>
        }>
          <a className="button button-soft" href={repositoryHealth[active].link.href} target="_blank" rel="noreferrer"><span>{repositoryHealth[active].link.label}</span><ArrowRight className="cta-arrow" aria-hidden="true" /></a>
        </SequenceNavigation>
      </div>
      <MobileWorkflows name="health-mobile" items={repositoryHealth.map(task => ({label:task.label, prompt:task.intro, context:task.input.points.join(" "), work:task.work, outcome:task.outcome.title, outputs:task.outcome.outputs, links:[task.link]}))} />
    </div>
  </div>;
}
