import React from 'react';

export interface PageHeadingProps {
  title: string;
  subTitle?: string;
}

// CSS-only entrance (.animate-rise) so the heading is visible without JavaScript.
const PageHeading: React.FC<PageHeadingProps> = ({ title, subTitle }) => {
  return (
    <div className="animate-rise">
      <h1 className="text-transparent-gradient w-fit">{title}</h1>
      <p className="max-w-3xl text-lg text-[var(--color-text-secondary)]">{subTitle}</p>
    </div>
  );
};

export default PageHeading;
