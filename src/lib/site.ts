// Site-wide identity and contact details, kept in one place.
// Phase 2 moves these into the database so they can be edited from /admin.

export const siteConfig = {
  brand: 'Devfolio',
  name: 'Sayantan Sinharay',
  role: 'Frontend Engineer',
  description:
    'Sayantan Sinharay is a frontend engineer building fast, accessible web interfaces with React and Next.js.',
  email: 'sayantansinharay@gmail.com',
  location: 'Pune, Maharashtra, India',
  socials: {
    github: 'https://github.com/Sayantansinharay451',
    linkedin: 'https://www.linkedin.com/in/sayantan-sinharay',
  },
} as const;
