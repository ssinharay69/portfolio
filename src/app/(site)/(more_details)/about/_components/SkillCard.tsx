import React from 'react';
import { ISkill, ProficiencyLevel } from '@/lib/models/Skills';
import { Progress } from '@/components/ui/progress';
import SkillIcon from '@/components/site/SkillIcon';

interface SkillCardProps {
  skill: ISkill;
}

const proficiencyToValue = (proficiency: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert') => {
  switch (proficiency) {
    case 'Beginner':
      return 25;
    case 'Intermediate':
      return 50;
    case 'Advanced':
      return 75;
    case 'Expert':
      return 100;
  }
};

const SkillCard: React.FC<SkillCardProps> = ({ skill }) => {
  return (
    <div className="flex items-center gap-3 py-1">
      <SkillIcon name={skill.name} size={28} />
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-baseline justify-between gap-2">
          <h4 className="truncate text-sm font-semibold">{skill.name}</h4>
          <span className="text-muted shrink-0 text-xs">{skill.proficiency}</span>
        </div>
        {skill.category && (
          <p className="text-muted mb-1 text-[11px] tracking-wide uppercase">{skill.category}</p>
        )}
        <Progress value={proficiencyToValue(skill.proficiency as ProficiencyLevel)} />
      </div>
    </div>
  );
};

export default SkillCard;
