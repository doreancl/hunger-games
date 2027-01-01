'use client';

import {
  HistoryInfoAlert,
  MatchArchiveSummary,
  MatchArchiveTable,
  UndoDeleteAlert
} from '@/app/_sessions/history-view';
import { useMatchesHistory } from '@/app/_sessions/use-matches-history';
import { useMessages } from '@/lib/i18n/client';

export function MatchesHistoryPage() {
  const history = useMatchesHistory();
  const t = useMessages();

  return (
    <main className="min-h-screen bg-background px-3 pb-9 pt-4 text-foreground transition-colors sm:px-6 sm:pt-7">
      <div className="mx-auto grid max-w-[1180px] gap-5">
        <header className="grid transition-colors md:border-b md:pb-7">
          <h1 className="m-0 font-sans text-[clamp(2.9rem,7vw,4.6rem)] font-extrabold leading-[0.95] tracking-[-0.04em] text-foreground max-md:text-2xl max-md:leading-tight max-md:tracking-[-0.03em] max-md:first-letter:uppercase">
            {t.history.h1}<span className="sr-only">{t.history.h1Sr}</span>
          </h1>
        </header>

        <MatchArchiveSummary />
        <MatchArchiveTable
          rows={history.rows}
          searchTerm={history.searchTerm}
          statusFilter={history.statusFilter}
          localCount={history.localCount}
          visibleCount={history.visibleCount}
          filterLabel={history.filterLabel}
          onSearchTermChange={history.setSearchTerm}
          onStatusFilterChange={history.setStatusFilter}
          onDeleteMatch={history.deleteMatch}
        />
        <UndoDeleteAlert
          undoLabel={history.undoLabel}
          onUndoDelete={history.undoDelete}
        />
        <HistoryInfoAlert infoMessage={history.infoMessage} />
      </div>
    </main>
  );
}
