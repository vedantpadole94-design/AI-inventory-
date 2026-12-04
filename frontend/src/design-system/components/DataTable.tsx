import React, { useState, useMemo } from 'react';
import { cn } from '../utils';
import type { Column } from './Table';
import { Pagination } from './Pagination';
import { Input } from './Input';
import { Search } from 'lucide-react';

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string | number;
  searchableKey?: keyof T;
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  actions?: React.ReactNode;
  pageSize?: number;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  emptyMessage?: string;
  className?: string;
}

export function DataTable<T extends object>({
  columns,
  data,
  keyExtractor,
  searchableKey,
  searchPlaceholder = 'Search records...',
  filters,
  actions,
  pageSize: initialPageSize = 10,
  onRowClick,
  loading = false,
  emptyMessage = 'No records match your criteria.',
  className,
}: DataTableProps<T>) {
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [sortColumn, setSortColumn] = useState<string | undefined>(undefined);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Filtered and sorted data
  const processedData = useMemo(() => {
    let result = [...data];

    if (searchTerm.trim() && searchableKey) {
      const term = searchTerm.toLowerCase();
      result = result.filter((item) => {
        const val = item[searchableKey];
        return val ? String(val).toLowerCase().includes(term) : false;
      });
    }

    if (sortColumn) {
      const sortKey = columns.find((column) => String(column.key) === sortColumn)?.key;
      result.sort((a, b) => {
        if (sortKey === undefined) return 0;
        const aVal = a[sortKey as keyof T];
        const bVal = b[sortKey as keyof T];
        if (aVal === bVal) return 0;
        if (aVal == null) return 1;
        if (bVal == null) return -1;
        if (typeof aVal === 'number' && typeof bVal === 'number') {
          return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
        }
        return sortDirection === 'asc'
          ? String(aVal).localeCompare(String(bVal))
          : String(bVal).localeCompare(String(aVal));
      });
    }

    return result;
  }, [data, searchTerm, searchableKey, sortColumn, sortDirection]);

  const totalPages = Math.ceil(processedData.length / pageSize) || 1;
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return processedData.slice(start, start + pageSize);
  }, [processedData, currentPage, pageSize]);

  const handleSort = (columnKey: string) => {
    if (sortColumn === columnKey) {
      if (sortDirection === 'asc') setSortDirection('desc');
      else {
        setSortColumn(undefined);
        setSortDirection('asc');
      }
    } else {
      setSortColumn(columnKey);
      setSortDirection('asc');
    }
  };

  return (
    <div className={cn('flex flex-col gap-[14px]', className)}>
      <div className="flex flex-wrap items-center justify-between gap-[12px]">
        <div className="flex items-center gap-[10px] flex-1 max-w-[420px]">
          {searchableKey && (
            <Input
              prefix={<Search size={16} />}
              placeholder={searchPlaceholder}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="h-[36px]"
            />
          )}
          {filters}
        </div>
        {actions && <div className="flex items-center gap-[8px]">{actions}</div>}
      </div>

      <div className="data-table-wrap w-full overflow-x-auto rounded-xl border border-zinc-200/80 bg-white">
        <table className="w-full text-left border-collapse text-[13px]">
          <thead className="data-table-head sticky top-0 z-10 bg-zinc-50 border-b border-zinc-200/80 text-[10px] font-semibold text-zinc-500 uppercase tracking-[.08em]">
            <tr>
              {columns.map((column) => {
                const key = String(column.key);
                const isSorted = sortColumn === key;
                return (
                  <th
                    key={key}
                    scope="col"
                    aria-sort={isSorted ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined}
                    onClick={column.sortable ? () => handleSort(key) : undefined}
                    className={cn(
                      'px-4 py-3.5 font-semibold whitespace-nowrap',
                      column.sortable && 'cursor-pointer select-none'
                    )}
                    style={{ textAlign: column.align ?? 'left' }}
                  >
                    {column.header}
                    {isSorted && (sortDirection === 'asc' ? ' ↑' : ' ↓')}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {loading ? (
              <tr><td className="px-4 py-3.5 text-zinc-500" colSpan={columns.length}>Loading...</td></tr>
            ) : paginatedData.length === 0 ? (
              <tr><td className="px-4 py-3.5 text-zinc-500" colSpan={columns.length}>{emptyMessage}</td></tr>
            ) : (
              paginatedData.map((row) => (
                <tr
                  key={keyExtractor(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn('hover:bg-indigo-50/40 transition-colors', onRowClick && 'cursor-pointer')}
                >
                  {columns.map((column) => (
                    <td
                      key={String(column.key)}
                      className="px-4 py-3.5 text-zinc-700"
                      style={{ textAlign: column.align ?? 'left' }}
                    >
                      {column.render ? column.render(row) : String(row[column.key as keyof T] ?? '')}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        totalItems={processedData.length}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onPageSizeChange={(newSize) => {
          setPageSize(newSize);
          setCurrentPage(1);
        }}
      />
    </div>
  );
}
