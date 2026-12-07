import { JOBTRACK_VERSION } from '@jobtrack/shared';

export interface SdkClientConfig {
  baseUrl: string;
  token?: string;
}

export function getSdkMetadata(): { version: string; userAgent: string } {
  return {
    version: JOBTRACK_VERSION,
    userAgent: `jobtrack-sdk/${JOBTRACK_VERSION}`,
  };
}
