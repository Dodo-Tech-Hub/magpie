import '../arabicTrial';
import { ar } from '@/strings/ar';
import { en } from '@/strings/en';
import { refreshReminders } from '@/state/refreshReminders';
import { closeStore, getOrCreateProgress, saveItems, setLimitHit } from '@/store/progressStore';
import { setLanguage } from '@/strings';
import { getAllScheduledNotificationsAsync, getPermissionsAsync, scheduleNotificationAsync } from '../mocks/expoNotifications';

const at = Date.now() + 3600000;
const planned = (progressId: string) => ({
  identifier: `progress-${progressId}`,
  content: { data: { progressId }, body: 'Old text' },
});

async function progress(id: string, resumeAt: number) {
  const key = await getOrCreateProgress('youtube', { id, name: id, handle: id, photoUrl: null }, null);
  await saveItems(key, [{ itemId: 'one', kind: 'playlist', title: 'Music', thumbnailUrl: null, data: null }]);
  await setLimitHit(key, Date.now(), resumeAt);
  return key;
}

afterEach(async () => {
  setLanguage('en');
  jest.clearAllMocks();
  await closeStore();
});

it('replaces only scheduled future reminders using saved time, identifier and current playlist wording', async () => {
  const id = await progress('future', at);
  const past = await progress('past', Date.now() - 1000);
  await progress('unscheduled', at);
  getAllScheduledNotificationsAsync.mockResolvedValueOnce([planned('gone'), planned(past), planned(id)]);
  getPermissionsAsync.mockResolvedValueOnce({ granted: true, canAskAgain: true });
  setLanguage('vi');
  await refreshReminders();
  expect(scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  expect(scheduleNotificationAsync).toHaveBeenCalledWith({
    identifier: `progress-${id}`,
    content: expect.objectContaining({ body: 'Bây giờ bạn có thể chuyển các kênh và danh sách phát còn lại.', data: { progressId: id } }),
    trigger: { type: 'date', date: new Date(at) },
  });
});

it('does not create reminders when none are scheduled', async () => {
  await progress('none', at);
  await refreshReminders();
  expect(getPermissionsAsync).not.toHaveBeenCalled();
  expect(scheduleNotificationAsync).not.toHaveBeenCalled();
});

it('waits for the previous refresh before reading the schedule again', async () => {
  let release!: () => void;
  getAllScheduledNotificationsAsync.mockImplementationOnce(() => new Promise((resolve) => {
    release = () => resolve([]);
  }));
  const first = refreshReminders();
  await Promise.resolve();
  const second = refreshReminders();
  await Promise.resolve();
  expect(getAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
  release();
  await Promise.all([first, second]);
  expect(getAllScheduledNotificationsAsync).toHaveBeenCalledTimes(2);
});

it('skips a reminder that expires while permission is checked', async () => {
  const id = await progress('expiring', at);
  getAllScheduledNotificationsAsync.mockResolvedValueOnce([planned(id)]);
  getPermissionsAsync.mockImplementationOnce(async () => {
    jest.spyOn(Date, 'now').mockReturnValue(at);
    return { granted: true, canAskAgain: true };
  });
  await refreshReminders();
  jest.restoreAllMocks();
  expect(getPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(scheduleNotificationAsync).not.toHaveBeenCalled();
});

it('still updates another reminder when one replacement fails', async () => {
  const a = await progress('a', at);
  const b = await progress('b', at);
  getAllScheduledNotificationsAsync.mockResolvedValueOnce([planned(a), planned(b)]);
  const permission = { granted: true, canAskAgain: true };
  getPermissionsAsync.mockResolvedValueOnce(permission).mockResolvedValueOnce(permission);
  scheduleNotificationAsync.mockRejectedValueOnce(new Error('Unavailable'));
  await refreshReminders();
  expect(scheduleNotificationAsync).toHaveBeenCalledTimes(2);
});

it('keeps the same reminder and time when switching to Arabic and back', async () => {
  const id = await progress('arabic', at);
  for (const [code, language] of [['ar', ar], ['en', en]] as const) {
    getAllScheduledNotificationsAsync.mockResolvedValueOnce([planned(id)]);
    getPermissionsAsync.mockResolvedValueOnce({ granted: true, canAskAgain: true });
    setLanguage(code);
    await refreshReminders();
    expect(scheduleNotificationAsync).toHaveBeenLastCalledWith({
      identifier: `progress-${id}`,
      content: expect.objectContaining({ body: language.youtube.withKind!.playlist!.reminderBody, data: { progressId: id } }),
      trigger: { type: 'date', date: new Date(at) },
    });
  }
  expect(scheduleNotificationAsync).toHaveBeenCalledTimes(2);
});
