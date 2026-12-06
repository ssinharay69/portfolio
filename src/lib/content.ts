import seed from './seed.json';
import type { IExperience } from './models/Experience';
import type { IEducation } from './models/Education';
import type { ISkill } from './models/Skills';

// Real profile content from seed.json. Phase 2 replaces these readers with
// database queries; pages only depend on these functions, not on the file.

export const getAboutMe = (): string => seed.user.aboutMe;

export const getExperience = (): IExperience[] =>
  [...seed.experience]
    .sort((a, b) => Date.parse(b.startDate) - Date.parse(a.startDate))
    .map((exp) => ({
      ...exp,
      startDate: new Date(exp.startDate),
      endDate: 'endDate' in exp && exp.endDate ? new Date(exp.endDate) : undefined,
    })) as unknown as IExperience[];

export const getEducation = (): IEducation[] =>
  seed.education.map((edu) => ({
    ...edu,
    startDate: new Date(edu.startDate),
    endDate: edu.endDate ? new Date(edu.endDate) : undefined,
  })) as unknown as IEducation[];

export const getSkills = (): ISkill[] => seed.skills as ISkill[];
