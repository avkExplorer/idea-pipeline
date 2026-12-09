export type StageId = 'backlog' | 'research' | 'req' | 'design' | 'dev' | 'test' | 'deploy' | 'prod' | 'parked';
export type Priority = 'low' | 'med' | 'high';

export interface Idea {
  id: string;
  title: string;
  summary: string;
  stage: StageId;
  /** Sort key within a column; fractional, so inserts need no renumbering. */
  order: number;
  priority: Priority;
  tags: string[];
  links: { id: string; label: string; url: string }[];
  checklist: { id: string; text: string; done: boolean }[];
  notes: { id: string; stage: StageId; at: number; text: string }[];
  history: { stage: StageId; at: number }[];
  created: number;
  updated: number;
  /** Tombstone: a deleted idea is kept so the delete reaches other devices. */
  deleted?: boolean;
}
