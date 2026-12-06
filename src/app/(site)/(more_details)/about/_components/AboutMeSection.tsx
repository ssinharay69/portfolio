import React from 'react';
import SectionHeading from '@/components/site/SectionHeading';
import { getAboutMe } from '@/lib/content';

const AboutMeSection = () => {
  return (
    <section>
      <SectionHeading heading="Who I am" id="about-me-section" />
      <p className="max-w-3xl text-lg text-gray-400">{getAboutMe()}</p>
    </section>
  );
};

export default AboutMeSection;
