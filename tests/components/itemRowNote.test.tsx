import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ItemRow } from '@/ui/ItemRow';
import type { StoredItem } from '@/store/progressStore';
import { ThemeProvider } from '@/theme/theme';

const base: StoredItem = {
  itemId: 'p', kind: 'playlist', title: 'Music', thumbnailUrl: null, data: null, work: null,
  picked: true, status: 'waiting', reason: 'A reason',
};
const show = (item: StoredItem, note?: string | null) =>
  render(
    <ThemeProvider>
      <ItemRow item={item} laterLabel="Tomorrow" height={56} note={note} onToggle={() => undefined} />
    </ThemeProvider>,
  );

describe('ItemRow note', () => {
  it('shows the reason when there is no note', async () => {
    await show(base);
    expect(await screen.findByText('A reason')).toBeTruthy();
    expect(screen.getByLabelText('Music')).toBeTruthy();
  });

  it('shows the note instead of the reason, and says it in the accessibility label', async () => {
    await show(base, '8 of 24 videos');
    expect(await screen.findByText('8 of 24 videos')).toBeTruthy();
    expect(screen.queryByText('A reason')).toBeNull();
    expect(screen.getByLabelText('Music, 8 of 24 videos')).toBeTruthy();
  });
});

describe('ItemRow picture', () => {
  it('shows the first letter of the name when the picture cannot be loaded', async () => {
    await show({ ...base, thumbnailUrl: 'https://i.ytimg.com/gone.jpg' });
    expect(screen.queryByText('M')).toBeNull();
    await fireEvent(await screen.findByTestId('row-picture'), 'error');
    expect(screen.getByText('M')).toBeTruthy();
    expect(screen.queryByTestId('row-picture')).toBeNull();
  });

  it('shows the first letter when there is no picture', async () => {
    await show(base);
    expect(await screen.findByText('M')).toBeTruthy();
  });
});
