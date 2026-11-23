'use client';
import React, { useRef, useState } from 'react';
import PageHeading, { PageHeadingProps } from '../_components/PageHeading';
import ProjectCard from '@/components/site/ProjectCard';
import { projectSeeds } from '@/lib/mock/Project';
import PaginationControls from '@/components/site/PaginationControls';

const pageHeadingData: PageHeadingProps = {
  title: 'My Projects',
  subTitle:
    "A collection of projects I've worked on, showcasing my skills and passion for building great software",
};
type LocalProject = {
  _id?: string;
  title: string;
  shortDescription?: string;
  description: string;
  technologies: string[];
  tags?: string[];
  githubUrl?: string;
  liveUrl?: string;
  isFeatured?: boolean;
};

const projects = projectSeeds as unknown as LocalProject[];
const PAGE_SIZE = 4;

export default function ProjectsPage() {
  const [page, setPage] = useState(1);
  const gridRef = useRef<HTMLDivElement>(null);

  const totalPages = Math.max(1, Math.ceil(projects.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const visible = projects.slice(start, start + PAGE_SIZE);

  const handlePageChange = (nextPage: number) => {
    const bounded = Math.max(1, Math.min(nextPage, totalPages));
    setPage(bounded);
    gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div>
      <PageHeading {...pageHeadingData} />

      <section className="section-spacing !pt-4">
        <div ref={gridRef} className="grid scroll-mt-24 grid-cols-1 gap-5 md:grid-cols-2">
          {visible.map((project) => (
            <ProjectCard key={project.title} {...project} variant="summary" />
          ))}
        </div>

        <PaginationControls
          page={currentPage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
          showPageNumbers
        />
      </section>
    </div>
  );
}
