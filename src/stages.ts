import type { StageId } from './types';

export interface Stage { id: StageId; name: string; color: string; description: string; prompt: string }

export const STAGES: Stage[] = [
  { id: 'backlog', name: 'Backlog', color: '#64748b', description: 'Raw ideas, parked here first.', prompt: 'Jot the spark: what is the idea, and why might it matter?' },
  { id: 'research', name: 'Research', color: '#0891b2', description: 'Is it worth doing? Validate it.', prompt: 'Who has this problem? What exists already? Any proof people want it?' },
  { id: 'req', name: 'Requirement Gathering', color: '#2563eb', description: 'Define what it must do.', prompt: 'Who is it for, the must-have features, constraints, and what "done" looks like.' },
  { id: 'design', name: 'Design & Planning', color: '#7c3aed', description: 'Shape it and plan the build.', prompt: 'Screens or flows, tech stack, architecture, milestones and rough effort.' },
  { id: 'dev', name: 'Development', color: '#ca8a04', description: 'Being built.', prompt: 'What got built, blockers, decisions made, repo or branch links.' },
  { id: 'test', name: 'Testing & QA', color: '#db2777', description: 'Proving it works.', prompt: 'Test results, bugs found, feedback from first users.' },
  { id: 'deploy', name: 'Deployment', color: '#ea580c', description: 'Shipping to real users.', prompt: 'Hosting, release steps, domain, launch checklist.' },
  { id: 'prod', name: 'Production App', color: '#16a34a', description: 'Live and growing.', prompt: 'Usage, feedback, metrics, and ideas for the next version.' },
  { id: 'parked', name: 'Parked', color: '#78716c', description: 'On hold or dropped, kept for later.', prompt: 'Why it was parked, and what would bring it back.' },
];

export const stageIndex = (id: StageId) => STAGES.findIndex((s) => s.id === id);
export const stageOf = (id: StageId) => STAGES[stageIndex(id)] ?? STAGES[0];
