import { allDocs, docTitle, docSlug } from '../lib/site';
import { REPOSITORY_TASKS, taskHref } from '../data/repository-tasks';
import { GROUP_META, sectionLabel } from '../lib/docs-sections';
export const prerender = true;
export async function GET() {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const docs = await allDocs();
  return new Response(JSON.stringify([{ title: "Install Magpie", path: `${base}/start`, section: "Getting started", text: "Get started with Claude Code, Codex CLI, Antigravity, Cursor or GitHub Copilot. Install and set up your workspace, then try a pull request review." }, ...REPOSITORY_TASKS.map(task => ({
    title: task.title,
    path: `${base}${taskHref(task)}`,
    section: GROUP_META['repo-health'].label,
    text: [...task.summary, ...task.problems, ...task.outcomes, task.prompt, ...task.skills.map(skill => `${skill.name} ${skill.purpose}`)].join(' '),
  })), ...docs.map(entry => ({
    title: docTitle(entry),
    path: `${base}/docs/${docSlug(entry)}`,
    section: sectionLabel(docSlug(entry)),
    text: (entry.body ?? '').replace(/<!--[\s\S]*?-->/g, '').replace(/```[\s\S]*?```/g, '').replace(/[#*`|<>]/g, ' ').replace(/\s+/g, ' ').slice(0, 22000),
  }))]), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
