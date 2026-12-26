import { LANGUAGES } from '@/strings';
import { ar } from '@/strings/ar';

// Keep the test registration separate from both public language lists until spec 023's device checks pass.
beforeAll(() => {
  LANGUAGES.push({ code: 'ar', name: 'العربية', texts: ar, direction: 'rtl' });
});
afterAll(() => {
  LANGUAGES.pop();
});
