import React from 'react';
import SectionHeading from '@/components/site/SectionHeading';
import ExperienceCard from '@/components/site/ExperienceCard';
import { mapExperienceToDisplay } from '@/utils/mapWorkExperience';
import { getExperience } from '@/lib/content';

const ExperienceSection = () => {
  const experiences = getExperience();

  return (
    <section>
      <SectionHeading heading="Work Experience" id="experience-section" />
      <div className="space-y-12">
        {experiences.map((experience) => (
          <ExperienceCard
            key={`${experience.company}-${experience.startDate.toISOString()}`}
            item={mapExperienceToDisplay(experience)}
          />
        ))}
      </div>
    </section>
  );
};

export default ExperienceSection;
