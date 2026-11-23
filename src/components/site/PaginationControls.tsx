'use client';

import React from 'react';
import { Button } from '@/components/ui/button';

interface Props {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
  showPageNumbers?: boolean;
}

const PaginationControls = ({
  page,
  totalPages,
  onPageChange,
  isLoading,
  showPageNumbers = false,
}: Props) => {
  if (totalPages <= 1) return null;

  if (!showPageNumbers) {
    return (
      <div className="mt-8 flex items-center justify-center gap-4">
        <Button
          type="button"
          variant="ghost"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1 || isLoading}
          aria-label="Previous page"
        >
          Previous
        </Button>

        <div className="text-muted-foreground text-sm">
          Page <span className="font-semibold">{page}</span> of <span>{totalPages}</span>
        </div>

        <Button
          type="button"
          variant="ghost"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages || isLoading}
          aria-label="Next page"
        >
          Next
        </Button>
      </div>
    );
  }

  return (
    <nav className="mt-8 flex flex-wrap items-center justify-center gap-2" aria-label="Projects pagination">
      <Button
        type="button"
        variant="outline"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1 || isLoading}
        aria-label="Previous page"
      >
        Previous
      </Button>

      {Array.from({ length: totalPages }, (_, index) => {
        const pageNumber = index + 1;
        const isCurrent = pageNumber === page;

        return (
          <Button
            key={pageNumber}
            type="button"
            variant={isCurrent ? 'default' : 'outline'}
            size="icon"
            onClick={() => onPageChange(pageNumber)}
            disabled={isLoading}
            aria-label={`Page ${pageNumber}`}
            aria-current={isCurrent ? 'page' : undefined}
          >
            {pageNumber}
          </Button>
        );
      })}

      <Button
        type="button"
        variant="outline"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages || isLoading}
        aria-label="Next page"
      >
        Next
      </Button>
    </nav>
  );
};

export default PaginationControls;
