'use client';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { useLocale, useMessages } from '@/lib/i18n/client';
import { localeHomePath } from '@/lib/i18n/config';
import { cn } from '@/lib/utils';
import type { HistoryFilter, HistoryRow } from './use-matches-history';

type MatchArchiveTableProps = {
  rows: HistoryRow[];
  searchTerm: string;
  statusFilter: HistoryFilter;
  localCount: number;
  visibleCount: number;
  filterLabel: string;
  onSearchTermChange: (value: string) => void;
  onStatusFilterChange: (value: HistoryFilter) => void;
  onDeleteMatch: (matchId: string) => void;
};

const headerClassName =
  'px-4 py-3 align-top font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-muted-foreground';

const cellClassName = 'px-4 py-3 align-top max-md:p-0';

export function MatchArchiveSummary() {
  const t = useMessages();
  return (
    <section className="grid gap-6">
      <h2 className="m-0 flex items-baseline gap-3 font-sans text-[22px] font-bold leading-tight tracking-normal text-foreground">
        <span className="font-mono text-xs font-bold text-muted-foreground">
          01
        </span>
        <span>{t.history.archiveTitle}</span>
      </h2>

      <div className="grid gap-3 rounded-xl border bg-card px-6 py-[22px] text-sm leading-[1.6] text-foreground">
        <div className="max-w-[860px]">
          <p className="m-0 mb-3">
            <strong>{t.history.archiveIntroStrong}</strong>
            {t.history.archiveIntro}
          </p>
          <p className="m-0">
            {t.history.archiveFilters}
          </p>
        </div>
      </div>
    </section>
  );
}

export function MatchArchiveTable({
  rows,
  searchTerm,
  statusFilter,
  localCount,
  visibleCount,
  filterLabel,
  onSearchTermChange,
  onStatusFilterChange,
  onDeleteMatch
}: MatchArchiveTableProps) {
  const t = useMessages();
  const locale = useLocale();
  return (
    <section className="grid gap-6">
      <h2 className="m-0 flex items-baseline gap-3 font-sans text-[22px] font-bold leading-tight tracking-normal text-foreground">
        <span className="font-mono text-xs font-bold text-muted-foreground">
          02
        </span>
        <span>{t.history.allMatches}</span>
      </h2>

      <div className="grid gap-4">
        <div className="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-[minmax(0,1fr)_220px_220px]">
          <Label className="grid gap-2 text-sm font-semibold text-foreground">
            {t.history.search}
            <Input
              data-analytics-control="history_search"
              placeholder={t.history.searchPlaceholder}
              value={searchTerm}
              onChange={(event) => onSearchTermChange(event.target.value)}
            />
          </Label>

          <Label className="grid gap-2 text-sm font-semibold text-foreground">
            {t.history.status}
            <Select
              data-analytics-control="history_status_filter"
              value={statusFilter}
              onChange={(event) => onStatusFilterChange(event.target.value as HistoryFilter)}
            >
              <option value="all">{t.history.all}</option>
              <option value="setup">{t.labels.lobbyStatus.setup}</option>
              <option value="running">{t.labels.lobbyStatus.running}</option>
              <option value="finished">{t.labels.lobbyStatus.finished}</option>
            </Select>
          </Label>

          <div className="grid content-end gap-1 max-md:flex max-md:flex-wrap max-md:gap-x-4 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
            <span>
              {t.history.local} <strong className="text-foreground">{localCount}</strong>
            </span>
            <span>
              {t.history.visible} <strong className="text-foreground">{visibleCount}</strong>
            </span>
            <span>
              {t.history.filter} <strong className="text-foreground">{filterLabel}</strong>
            </span>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border bg-card">
          {/* On phones each match is a block, so its actions are not off-screen. */}
          <Table className="max-md:block">
            <colgroup className="max-md:hidden">
              <col className="w-[16%]" />
              <col className="w-[18%]" />
              <col className="w-[18%]" />
              <col className="w-[21%]" />
              <col className="w-[27%]" />
            </colgroup>
            <TableHeader className="bg-muted max-md:hidden">
              <TableRow className="hover:bg-transparent">
                <TableHead className={headerClassName}>{t.history.colMatch}</TableHead>
                <TableHead className={headerClassName}>{t.history.colStatus}</TableHead>
                <TableHead className={headerClassName}>{t.history.colRoster}</TableHead>
                <TableHead className={headerClassName}>{t.history.colUpdated}</TableHead>
                <TableHead className={headerClassName}>{t.history.colActions}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="max-md:block">
              {rows.length > 0 ? (
                rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="hover:bg-muted/30 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-x-4 max-md:gap-y-3 max-md:p-4"
                  >
                    <TableCell className={cellClassName}>
                      <strong className="block font-mono text-foreground">{row.code}</strong>
                      <small className="mt-0.5 block text-muted-foreground">
                        {row.phase} · {row.turn}
                      </small>
                    </TableCell>
                    <TableCell className={cn(cellClassName, 'max-md:justify-self-end')}>
                      <Badge>{row.status}</Badge>
                    </TableCell>
                    <TableCell className={cellClassName}>
                      <strong className="block text-foreground">{row.roster}</strong>
                    </TableCell>
                    <TableCell className={cn(cellClassName, 'max-md:text-right')}>
                      <strong className="block text-foreground">{row.updatedAt}</strong>
                      <small className="mt-0.5 block text-muted-foreground">{row.settings}</small>
                    </TableCell>
                    <TableCell className={cn(cellClassName, 'max-md:col-span-2')}>
                      <div className="flex flex-wrap gap-2">
                        <ButtonLink href={row.sessionHref} size="sm">
                          {row.primaryActionLabel}
                        </ButtonLink>
                        <ButtonLink href={row.duplicateHref} variant="outline" size="sm">
                          {t.history.duplicate}
                        </ButtonLink>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => onDeleteMatch(row.id)}
                        >
                          {t.history.remove}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow className="hover:bg-transparent max-md:block">
                  <TableCell colSpan={5} className="max-md:block px-4 py-8 align-top">
                    <div className="grid justify-items-start gap-3">
                      <p className="m-0 text-foreground">
                        {t.history.noMatches}
                      </p>
                      <ButtonLink href={localeHomePath(locale)} size="sm">
                        {t.history.newMatch}
                      </ButtonLink>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </section>
  );
}

export function UndoDeleteAlert({
  undoLabel,
  onUndoDelete
}: {
  undoLabel: string | null;
  onUndoDelete: () => void;
}) {
  const t = useMessages();
  if (!undoLabel) {
    return null;
  }

  return (
    <Alert>
      <AlertDescription>
        {t.history.deletedBanner(undoLabel)}{' '}
        <Button variant="outline" size="sm" onClick={onUndoDelete}>
          {t.history.undo}
        </Button>
      </AlertDescription>
    </Alert>
  );
}

export function HistoryInfoAlert({ infoMessage }: { infoMessage: string | null }) {
  if (!infoMessage) {
    return null;
  }

  return (
    <Alert>
      <AlertDescription>{infoMessage}</AlertDescription>
    </Alert>
  );
}
