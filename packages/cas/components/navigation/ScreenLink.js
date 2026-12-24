'use client';

import Link from 'next/link';
import { rememberValue } from '@pravyo/ui/rememberedState';
import { useCas } from '../layout/CasLayout.js';

/**
 * A link that opens another screen on one grade and exam. `to` is a screen from
 * publishGrades.js; `year` is the academic year to show there, for the screens
 * of this area (CasLayout keeps one per screen).
 */
export default function ScreenLink({ to, year, ...link }) {
  const { setYearId } = useCas();
  return (
    <Link
      {...link}
      href={to.href}
      onClick={() => {
        Object.entries(to.choices).forEach(([key, value]) => rememberValue(key, value));
        if (year) setYearId(year, to.href);
      }}
    />
  );
}
