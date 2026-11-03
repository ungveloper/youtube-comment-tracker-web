'use client';

import type {ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import {Providers} from './providers';

/** Public legal/branding pages must not start the protected YouTube API client. */
export function PublicAwareProviders({children}:{children:ReactNode}) {
  const pathname=usePathname();
  if(pathname==='/about'||pathname==='/privacy'||pathname==='/terms')return <>{children}</>;
  return <Providers>{children}</Providers>;
}
