import { projectSeeds } from './Project';
import { slugify } from '../utils/slugify';

export type PortfolioProject = (typeof projectSeeds)[number] & {
  slug: string;
};

export const slugifyProjectTitle = slugify;

export const portfolioProjects: PortfolioProject[] = projectSeeds.map((project) => ({
  ...project,
  slug: slugifyProjectTitle(project.title),
}));

export const getProjectBySlug = (slug: string) =>
  portfolioProjects.find((project) => project.slug === slug);

export const getAdjacentProjects = (slug: string) => {
  const index = portfolioProjects.findIndex((project) => project.slug === slug);

  if (index === -1) {
    return { previous: null, next: null };
  }

  return {
    previous: portfolioProjects[index - 1] ?? null,
    next: portfolioProjects[index + 1] ?? null,
  };
};
