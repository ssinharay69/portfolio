import { IExperience } from '../lib/models/Experience';
import { ExperienceDisplay } from '@/components/site/ExperienceCard';

export const mapExperienceToDisplay = (exp: IExperience): ExperienceDisplay => ({
  type: 'work',
  title: exp.position,
  subtitle: exp.company,
  startDate: new Date(exp.startDate),
  endDate: exp.isCurrent || !exp.endDate ? undefined : new Date(exp.endDate),
  location: exp.location,
  details: [...exp.responsibilities, ...(exp.impact ?? [])],
  technologies: exp.technologies && exp.technologies.length > 0 ? [...exp.technologies] : undefined,
});
