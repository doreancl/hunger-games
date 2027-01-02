import { RotateCcw } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useMessages } from '@/lib/i18n/client';

export function ResetRosterButton({ onReset }: { onReset: () => void }) {
  const t = useMessages();

  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button type="button" variant="ghost" size="sm" />}>
        <RotateCcw data-icon="inline-start" aria-hidden="true" />
        {t.roster.reset}
      </AlertDialogTrigger>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.roster.resetTitle}</AlertDialogTitle>
          <AlertDialogDescription>{t.roster.resetDescription}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t.roster.cancel}</AlertDialogCancel>
          <AlertDialogAction onClick={onReset}>{t.roster.reset}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
