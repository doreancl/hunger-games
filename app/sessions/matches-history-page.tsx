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
          <h1 className="m-0 font-sans text-2xl font-extrabold leading-tight tracking-[-0.03em] text-foreground md:text-3xl">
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
