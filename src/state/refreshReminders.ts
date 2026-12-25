import { getAllScheduledNotificationsAsync } from 'expo-notifications';
import { PLATFORMS } from '@/platforms/platforms';
import { wordsFor } from '@/platforms/wordsFor';
import { idFor, scheduleReminder } from '@/reminders/reminder';
import { getItems, getProgress } from '@/store/progressStore';

// Each change reads the schedule after the previous replacements have finished.
let pending = Promise.resolve();

export function refreshReminders() {
  pending = pending.then(async () => {
    const requests = await getAllScheduledNotificationsAsync();
    // A failed replacement must not prevent updates to other moves.
    await Promise.allSettled(requests.map(refreshOne));
  }).catch(() => undefined);
  return pending;
}

async function refreshOne({ identifier, content }: import('expo-notifications').NotificationRequest) {
  const id = content.data?.progressId;
  if (typeof id !== 'string' || identifier !== idFor(id)) return;
  const progress = await getProgress(id);
  if (!progress?.left || !progress.resumeAt || progress.resumeAt <= Date.now()) return;
  const platform = PLATFORMS.find((p) => p.id === progress.platform);
  if (!platform) return;
  const body = wordsFor(platform.driver, await getItems(id)).reminderBody;
  if (content.body !== body) await scheduleReminder(id, new Date(progress.resumeAt), body);
}
