import React from 'react';
import SectionHeading from '@/components/site/SectionHeading';
import EducationCard from '@/components/site/ExperienceCard';
import { mapEducationToDisplay } from '@/utils/mapEductaionExpirenece';
import { getEducation } from '@/lib/content';

const EducationSection = () => {
  const educations = getEducation();

  return (
    <section>
      <SectionHeading heading="Education" id="education-section" />
      <div className="space-y-8">
        {educations.map((education) => (
          <EducationCard key={education.institution} item={mapEducationToDisplay(education)} />
        ))}
      </div>
    </section>
  );
};

export default EducationSection;
