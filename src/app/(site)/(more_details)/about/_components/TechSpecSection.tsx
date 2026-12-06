import React from 'react';
import SectionHeading from '@/components/site/SectionHeading';
import { ISkill } from '@/lib/models/Skills';
import SkillCard from './SkillCard';
import { getSkills } from '@/lib/content';

const TechSpecSection = () => {
  const skillsByCategory = getSkills().reduce(
    (acc, skill) => {
      const category = skill.category || 'Other';
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push(skill);
      return acc;
    },
    {} as Record<string, ISkill[]>
  );
  const orderedSkills = Object.values(skillsByCategory).flat();

  return (
    <section>
      <SectionHeading heading="My Tech Stack" id="tech-spec-section" />
      <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
        {orderedSkills.map((skill) => (
          <SkillCard key={skill.name} skill={skill} />
        ))}
      </div>
    </section>
  );
};

export default TechSpecSection;
