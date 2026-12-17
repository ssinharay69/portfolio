import { loadExperience, loadSkills } from '@/lib/admin/load';
import { splitList } from '@/lib/admin/schemas';
import { PageHead } from '../_ui/PageHead';
import { SkillsEditor } from './SkillsEditor';

export default async function Page() {
  const [initial, experience] = await Promise.all([loadSkills(), loadExperience()]);
  const seen = new Set<string>();
  const stack: string[] = [];
  for (const j of experience.jobs)
    for (const t of splitList(j.tech))
      if (!seen.has(t.toLowerCase())) {
        seen.add(t.toLowerCase());
        stack.push(t);
      }
  return (
    <>
      <PageHead slug="skills" />
      <SkillsEditor initial={initial} stack={stack} />
    </>
  );
}
