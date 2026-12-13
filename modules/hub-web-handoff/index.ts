import { requireOptionalNativeModule } from 'expo';

type HubWebHandoffModule = {
  open(url: string, packageName: string | null): Promise<boolean>;
};

export const HubWebHandoff = requireOptionalNativeModule<HubWebHandoffModule>('HubWebHandoff');
